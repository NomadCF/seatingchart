const ClassroomHome = (() => {
  const esc=escapeHtml;
  const metaKey='planner-home-v1';
  let dialog;
  const preferences=()=>{
    try {return JSON.parse(safeStorageGet('localStorage',metaKey)||'{}')||{};} catch {return {};}
  };
  const identity=(id,file)=>file?'drive:'+id:'class:'+id;
  function change(key,fields) {
    const data=preferences();
    data[key]={...data[key],...fields};
    safeStorageSet('localStorage',metaKey,JSON.stringify(data));
  }
  const visit=(id,file=false)=>change(identity(id,file),{at:Date.now()});
  function close(){
    if(dialog){dialog.close();dialog.remove();dialog=null;}
  }
  function panel(title,body,action) {
    if(uiState.pageLocked||uiState.visibilityMode)throw Error('Return to the unlocked teacher view first.');
    close();
    const node=document.createElement('dialog');
    node.id='classroomHub';
    node.setAttribute('aria-labelledby','hubTitle');
    node.className='no-print';
    node.innerHTML='<header><h2 id="hubTitle">'+esc(title)+'</h2><button type="button" class="secondary" data-hub="close">Close</button></header><section>'+body+'<p role="status" id="hubStatus"></p></section>';
    document.body.appendChild(node);
    dialog=node;
    const exit=(proceed=close)=>{
      if(node.dataset.dirty==='yes'){
        if(!node.querySelector('[data-discard]')){
          const warning=document.createElement('div');warning.className='hubBar discardPrompt';warning.dataset.discard='';
          warning.innerHTML='<strong>Discard unsaved changes?</strong><button type="button" class="danger">Discard</button><button type="button">Keep editing</button>';
          node.querySelector('header').after(warning);
          const [discard,keep]=warning.querySelectorAll('button');
          discard.onclick=()=>{delete node.dataset.dirty;warning.remove();proceed();};keep.onclick=()=>{warning.remove();node.querySelector('[data-hub=close]').focus();};keep.focus();
        }
        node.scrollTop=0;return;
      }
      proceed();
    };
    node.addEventListener('input',e=>{
      if(e.target.matches('#artPoints,#lessonName,#lessonNote,#teamMessage,#dailyJobs,#dirNickname,#dirNeeds,#dirUnlink,#dirFrom,#dirSay,#dirAccess,#dirUntil,[data-note],#bellOverride,[id^=bell][type=time]'))node.dataset.dirty='yes';
    });
    node.oncancel=event=>{event.preventDefault();exit();};
    node.onclick=async event=>{
      const button=event.target.closest('[data-hub]');
      if(!button)return;
      if(button.dataset.hub==='close')return exit();
      if(node.dataset.dirty==='yes'&&['directory','attendance','reviewDay','bells','focus'].includes(button.dataset.hub))return exit(()=>button.click());
      button.disabled=true;
      try{await action(button.dataset.hub,button,node);}
      catch(error){if(dialog===node)el('hubStatus').textContent=error.message;else setLiveStatusMessage(error.message);}
      finally{button.disabled=false;}
    };
    node.showModal();
    node.querySelector('[data-hub=close]').focus({preventScroll:true});
    return node;
  }
  const recoveryAllowed=()=>!uiState.visibilityMode&&!uiState.pageLocked&&SharedDriveCollaborationV64.currentUserCanEdit('recovery');
  function open(){
    persistActiveClass();
    const filters=['All','Favorites','My classrooms','Shared with me','Shared by me','Available offline','Recently opened','Archived','Needs attention'];
    const node=panel('My classrooms',`<div class="hubBar"><input type="search" id="hubFind" placeholder="Find a class or owner" aria-label="Find a class or owner"><select id="hubFilter" aria-label="Classroom list">${filters.map(s=>'<option>'+s+'</option>').join('')}</select><button data-hub="connect">Refresh Drive</button><button class="secondary" data-hub="browse">Open Drive file</button><button class="secondary" data-hub="periods">Periods &amp; schedules</button>${recoveryAllowed()?'<button class="secondary" data-hub="recovery">Data &amp; recovery</button>':''}<button class="secondary" data-hub="options">Workspace options</button><button class="secondary" data-hub="day">Today</button><button class="secondary" data-hub="directory">Student directory</button><button data-hub="new">New class</button></div>
      <div id="hubCards"></div>`,async(action,button)=>{
        const item=shown[Number(button.dataset.index)];
        if(action==='connect')return refresh();
        if(action==='browse'){close();return openGoogleDriveFileChooser();}
        if(action==='recovery')return RecoveryCenter.open();
        if(action==='options')return WorkspaceOptions.open();
        if(action==='day')return DailyClass.open();
        if(action==='directory')return StudentDirectory.open();
        if(action==='periods')return ClassPeriods.open();
        if(['new','archive'].includes(action)&&!SharedDriveCollaborationV64.currentUserCanEdit('classes'))throw Error('Class management access required.');
        if(action==='new'){close();return newClass();}
        if(!item)return;
        if(action==='star'){change(item.key,{star:!item.star});return render();}
        if(action==='offline')return RecoveryCenter.open();
        if(action==='recover'){
          if(!recoveryAllowed())throw Error('Recovery access required.');
          const copy=await DriveRecovery.read(item.id);
          if(copy&&dialog===node&&recoveryAllowed())downloadText('classroom-recovery.json',copy.payload);
          return;
        }
        if(action==='archive'){
          if(!button.dataset.review){
            button.dataset.review='yes';
            button.textContent=item.cls.archived?'Restore to active classes?':'Archive with roster and seats? Undo available.';
            return;
          }
          if(!item.cls.archived && !state.classes.some(c=>!c.archived&&c!==item.cls))throw Error('Keep at least one active class.');
          pushUndoSnapshot('Change class archive');
          item.cls.archived=!item.cls.archived;
          if(item.cls.archived&&item.id===state.activeClassId)switchClass(state.classes.find(c=>!c.archived).id);
          renderAll();scheduleLinkedAutoSave("Change class archive");render();return;
        }
        if(item.cls){
          close();switchClass(item.id);visit(item.id);Classroom.navigate('chart');return;
        }
        close();
        await openGoogleDriveFileChooser();
        uiState.googleDriveSelectedFileId=item.id;
        renderGoogleDriveFileList();listSelectedDriveFile();
      });
    let shown=[],files=[],copies=new Map();
    function render(){
      if(node!==dialog)return;
      const prefs=preferences(),filter=el('hubFilter').value,search=el('hubFind').value.toLowerCase().trim();
      const cfg=googleDriveConfig();
      const shared=['Shared with me','Shared drives'].includes(uiState.driveFileGroup)&&!!cfg.fileId;
      const records=state.classes.map(cls=>({cls,id:cls.id,name:cls.name,group:shared?'Shared with me':'My classrooms',
        info:[cls.academicYear,cls.term,cls.students.length+' students',cls.id===state.activeClassId?'Current':'',cfg.fileId?uiState.driveSyncLabel:'This browser'].filter(Boolean).join(' · '),
        pending:!!(cfg.fileId && (copies.get(cfg.fileId)?.pending || !hasUsableGoogleDriveToken()))}));
      for(const f of files)records.push({sharedByMe:f.ownedByMe&&f.shared,offline:copies.has(f.id),id:f.id,name:f.name,group:f.ownedByMe?'My classrooms':'Shared with me',
        info:[driveFileGroup(f),f.ownedByMe&&f.shared?'Shared by me':'',copies.has(f.id)?'Offline recovery available':'',f.owners?.[0]?.displayName,driveFileAccess(f),copies.get(f.id)?.pending?'Sync pending':'',cfg.fileId===f.id?uiState.driveTeamStatus:''].filter(Boolean).join(' · '),pending:copies.get(f.id)?.pending});
      if(filter==='Available offline'){
        for(const [id,row] of copies)if(!files.some(f=>f.id===id))records.push({id,offline:true,localOnly:true,name:'Encrypted recovery …'+id.slice(-8),info:row.pending?'Upload pending':'Offline recovery'});
      }
      shown=records.map(item=>{
        const key=identity(item.id,!item.cls);
        return {...item,key,...prefs[key]};
      }).filter(x=>(x.name+' '+x.info).toLowerCase().includes(search)&&(filter==='Archived'?x.cls?.archived:!x.cls?.archived&&
        (filter==='All'||filter==='Shared by me'&&x.sharedByMe||filter==='Available offline'&&x.offline||filter===x.group||filter==='Favorites'&&x.star||filter==='Recently opened'&&x.at||filter==='Needs attention'&&x.pending)));
      if(filter==='Recently opened')shown.sort((a,b)=>b.at-a.at);
      el('hubCards').innerHTML=shown.map((x,i)=>{
        const button=(a,label)=>'<button class="secondary" data-index="'+i+'" data-hub="'+a+'" '+(a==='open'&&!x.cls?'data-remote-class':'')+'>'+label+'</button>';
        if(x.localOnly)return '<article><h3>'+esc(x.name)+'</h3><p>'+esc(x.info)+'</p>'+button('offline','Review offline copies')+'</article>';
        const plan=x.cls?ClassroomFloor.plan(x.cls.freeformLayout,{prefix:'hub'+i}):'<strong>Drive file</strong>';
        return `<article><div class="hubPreview">${plan}</div><h3>${esc(x.name)}</h3><small>${esc(x.info)}</small>
        <div class="hubBar">${!x.cls?.archived?button('open','Open'):''}${button('star',x.star?'★ Favorite':'☆ Favorite')}${x.cls?button('archive',x.cls.archived?'Restore':'Archive'):copies.has(x.id)?button('recover','Download recovery'):''}</div></article>`;
      }).join('')||'<p>No matching classrooms.</p>';
    }
    async function refresh(){
      el('hubStatus').textContent='Checking Drive…';
      const result=await listGoogleDriveSaveFiles();
      if(dialog!==node)return;
      files=result;
      await Promise.all(files.map(async f=>{const copy=await DriveRecovery.read(f.id);if(copy&&recoveryAllowed())copies.set(f.id,{pending:copy.pending});}));
      if(dialog!==node)return;
      el('hubStatus').textContent=files.length+' authorized Drive files. Unlock a file to preview its rooms.';
      render();
    }
    el('hubFind').oninput=el('hubFilter').onchange=render;
    render();
    if(recoveryAllowed())void BrowserDataStore.recoveryRecords().then(rows=>{
      if(dialog!==node||!recoveryAllowed())return;
      for(const row of rows)copies.set(row.id,{pending:row.pending});
      render();
    }).catch(()=>{if(dialog===node)el('hubStatus').textContent='Offline recovery is unavailable.';});
    if(hasUsableGoogleDriveToken())void refresh().catch(e=>{if(node===dialog)el('hubStatus').textContent=e.message;});
  }
  return {open,panel,close,visit};
})();
