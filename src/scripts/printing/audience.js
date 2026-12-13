const Audience=(()=>{
  let screen,interval,source,mode,prior;
  function stop(){
    clearInterval(interval);
    if(screen&&!screen.closed)try{screen.document.body.replaceChildren();screen.close();}catch{/* The window navigated away. */}
    screen=null;el('endAudience')?.remove();
  }
  function safe(){
    return !uiState.pageLocked&&!uiState.visibilityMode&&SharedDriveCollaborationV64.currentInterfaceMode('share')!=='none';
  }
  function view(choice){
    const layout=ClassroomEngine.fresh(),people=seatingStudents();
    const current=new Set(people.map(s=>s.id));
    layout.physicalRoom=null;
    for(const o of layout.objects){
      o.label='';o.accessible=false;o.surface='standard';o.comment='';delete o.art;
      if(!current.has(o.assignedStudentId))o.assignedStudentId=null;
    }
    const names=choice==='names'?people.map(s=>({id:s.id,firstName:s.nickName||s.firstName,lastName:String(s.lastName||'').slice(0,1)})):[];
    return ClassroomFloor.plan(layout,{prefix:'audience',names:choice==='names',people:names});
  }
  function refresh(){
    if(!screen||screen.closed||!safe()||source!==activeClassRecord())return stop();
    try{
      const frame=view(mode);
      if(frame===prior)return;
      prior=frame;screen.document.body.innerHTML=frame;
    }catch{stop();}
  }
  function launch(choice){
    if(!safe())throw Error('Return to teacher view.');
    stop();screen=window.open('','_blank','popup,width=1120,height=760');
    if(!screen)throw Error('Allow popups for the classroom display.');
    screen.opener=null;source=activeClassRecord();mode=choice;prior='';
    const doc=screen.document;
    doc.title='Classroom display';
    const style=doc.createElement('style');style.textContent='body{margin:0;background:#10283d}svg.cf-floor{display:block;width:100vw;height:100vh}';doc.head.append(style);
    screen.addEventListener('keydown',e=>{if(e.key==='Escape')stop();});
    const button=document.createElement('button');button.id='endAudience';button.textContent='Hide display · Esc';button.onclick=stop;
    document.body.append(button);ClassroomHome.close();interval=setInterval(refresh,900);refresh();
  }
  function open(){
    if(!safe())throw Error('Sharing unavailable.');
    ClassroomHome.panel('Project & substitute',`<h3>Classroom display</h3><p>Separate window. No notes, custom artwork, accommodation markers or background images. Escape closes it.</p>
      <label>Show<select id="audienceMode"><option value="numbers">Seat numbers only</option><option value="names">Preferred or first name and last initial</option></select></label>
      <div id="audiencePreview"></div><div class="hubBar"><button data-hub="launch">Open display</button><button class="secondary" data-hub="hide">Hide display</button></div>
      <h3>Substitute copy</h3><p>Read-only download with names, grades, seats and public and substitute notes for students present. Copies do not expire. Share the password separately.</p>
      <details><summary>Review included students and notes</summary><div id="audienceNotes"></div></details>
      <label>Separate viewer password<input type="password" autocomplete="new-password" id="audienceKey"></label>
      <label>Confirm password<input type="password" autocomplete="new-password" id="audienceConfirm"></label>
      <button data-hub="subFile">Download encrypted viewer</button>`,async(a,b,panel)=>{
      if(!safe())return;
      if(a==='launch')return launch(el('audienceMode').value);
      if(a==='hide')return stop();
      const api=DistrictIntegrationsV57;
      const key=api.confirmedViewerPassword(el('audienceKey').value,el('audienceConfirm').value);
      if(key===currentSessionEncryptionKey())throw Error('Use a different password from the planner.');
      const html=await api.buildEncryptedReadOnlyHtml(key,'substitute');
      if(!panel.open||!safe())return;
      el('audienceKey').value=el('audienceConfirm').value='';
      downloadText('substitute-'+classroomDay()+'.html',html,'text/html');
    });
    const render=()=>{el('audiencePreview').innerHTML=view(el('audienceMode').value);};
    el('audienceMode').onchange=render;render();
    el('audienceNotes').textContent=seatingStudents().map(s=>[studentFullName(s),s.grade,s.notesPublic,s.notesSubstitute].filter(Boolean).join(' · ')).join(' / ');
  }
  document.addEventListener('classroom-updated',()=>{if(screen)refresh();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&screen)stop();},true);
  return {open,stop,view};
})();
