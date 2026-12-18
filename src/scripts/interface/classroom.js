window.Classroom=(()=>{
  'use strict';
  const E=ClassroomEngine,F=ClassroomFloor,esc=escapeHtml,$=id=>document.getElementById('cp'+id);
  const paths={
    logo:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    chart:'M3 4h18v16H3zM8 20v-8h13M13 4v8',design:'M4 20l4-1L21 6l-4-4L4 15zM14 5l4 4M3 3h6M3 7V3M12 21h9',
    students:'M9 12a4 4 0 1 0 0-8 4 4 0 1 0 0 8M2 21v-2q0-5 7-5t7 5v2M16 4q6 3 0 7M18 14q4 1 4 6',
    groups:'M9 2h6v6H9zM3 16h6v6H3zM15 16h6v6h-6zM12 8v4m-6 4v-4h12v4',
    shuffle:'M3 6h3c5 0 7 12 12 12h3m-4-4 4 4-4 4M3 18h3q2 0 4-4m4-5q2-3 4-3h3m-4-4 4 4-4 4',
    review:'M8 5H4v17h16V5h-4M9 2h6v5H9zM8 14l3 3 5-6',tools:'M4 7h16q2 0 2 2v10H2V9q0-2 2-2M8 7V4h8v3M3 12h18m-11-1v3h4v-3',
    print:'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM18 11h1',plus:'M5 12h14M12 5v14',
    close:'M6 6l12 12M6 18 18 6',undo:'M9 5 3 11l6 6M3 11h11q7 0 7 8',redo:'M15 5l6 6-6 6M21 11H10q-7 0-7 8',
    cloud:'M6 18a4.5 4.5 0 0 1-.4-9A6.5 6.5 0 0 1 18 10a4 4 0 0 1 0 8Z',check:'M4 12l5 5L20 6',right:'M9 5l7 7-7 7',down:'M5 9l7 7 7-7',up:'M5 15l7-7 7 7',
    search:'M10 18a8 8 0 1 0 0-16 8 8 0 1 0 0 16M16 16l6 6',menu:'M3 6h18M3 12h18M3 18h18',
    logout:'M10 3H4v18h6M9 12h12m-5-5 5 5-5 5',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',save:'M3 3h14l4 4v14H3zM7 3v6h9V3M7 21v-7h10v7',
    settings:'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11M8 4h4v4H8zM13 10h4v4h-4zM6 16h4v4H6z',
    help:'M12 22a10 10 0 1 1 0-20 10 10 0 1 1 0 20M9 9a3 3 0 1 1 4 3q-1 0-1 2m0 3h.1',minus:'M5 12h14',
    fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',copy:'M9 9h12v12H9zM15 6V3H3v12h3',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4 0v7',
    rotate:'M20 10a8 8 0 1 0-3 8M20 4v6h-6',book:'M2 4q5-2 10 1 5-3 10-1v16q-5-2-10 1-5-3-10-1zM12 5v16',
    eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',share:'M12 16V2m-5 5 5-5 5 5M4 12v9h16v-9',
    multi:'M2 2h8v8H2zM14 2h8v8h-8zM2 14h8v8H2zM14 18l3 3 6-7',move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3'
  };
  const icon=k=>`<svg class="cp-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]||paths.logo}"/></svg>`;
  const btn=(a,label,k='',cl='',extra='')=>`<button type="button" data-cp="${a}" class="${cl}" ${extra}>${k?icon(k):''}${label}</button>`;
  const ib=(a,k,title,off=false)=>btn(a,'',k,'cp-square',`title="${title}" aria-label="${title}" ${off?'disabled':''}`);
  const option=(v,label,selected)=>`<option value="${esc(String(v))}" ${v===selected?'selected':''}>${esc(String(label))}</option>`;
  const check=(id,label,value=false)=>`<label class="cp-check"><input type="checkbox" id="cp${id}" ${value?'checked':''}>${label}</label>`;
  const field=(id,label,value='',attr='')=>`<label>${label}<input id="cp${id}" value="${esc(String(value))}" ${attr}></label>`;
  const find=(id,placeholder)=>`<label class="cp-search">${icon('search')}<input type="search" id="cp${id}" aria-label="${placeholder}" placeholder="${placeholder}" autocomplete="off"></label>`;
  const brand=`<div class="cp-brand"><i>${icon('logo')}</i><div>Seating Planner<small>CLASSROOM · ${APP_REVISION.replace(/\.0$/,'')}</small></div></div>`;
  const names=['Avery Chen','Miles Park','Nora Reed','Eli Brooks','Zoe Lopez','Caleb Gray','Layla Patel','Ian Cole','Isla Davis','Omar Ali','Ella Kim','Kai Lewis','Mia Bell','Jack Ross','Aria Cruz','Liam Scott','Priya Shah','Noah Day','Sam Hill','Maya Lee','Anna King','Max Wells','Ava Perry','Ben Wright'];
  const pages={chart:'Seating chart',design:'Room designer',students:'Students',groups:'Groups & rules',shuffle:'Quick shuffle',review:'Review',tools:'Today',share:'Print & share'};
  let batch=null,root,page='chart',live=false,installed=false,room,chosen='',zoom=1,showNames=true,groupFilter='',query='',onlyWaiting=false,inspected='',selected=new Set(),armed='',multi=false,drag=null,frame=0,toastTimer,activeId='',start=false,drawer=false,focus=false;
  const tasks={
    setup:['students','Roster tools'],room:['design','Room designer'],seating:['chart','Seat students'],
    review:['review','Seating report'],share:['share','Print & share']
  };
  const newRooms=new Set();
  const desktop=matchMedia('(min-width:1021px)');
  let detail='',resumeTask='',dock,dockHome,toolQuery='',toolGroup='';
  const seatList=()=>E.seats(room);
  const get=id=>room.objects.find(o=>o.id===id);
  const assigned=id=>seatList().find(o=>o.assignedStudentId===id);
  const visible=()=>installed&&!uiState.pageLocked&&!uiState.visibilityMode&&uiState.appReady&&!uiState.startupRecoveryPending&&!el('welcomeSecurityModal').classList.contains('show');
  const allowed=()=>['setup','room','seating','review','share','save'].every(a=>SharedDriveCollaborationV64.currentUserCanEdit(a));
  const notify=msg=>{
    $('Notice').textContent=msg;$('Notice').hidden=false;clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('Notice').hidden=true,4600);
  };
  function guard(){
    if(!visible()||!allowed()||!CrossTabCoordinator.canWrite({announce:false}))throw Error('Editing is unavailable. Check your access and other open planner tabs.');
    if(activeId!==state.activeClassId)throw Error('The class changed. Reopen the chart.');
  }
  function reset(){
    chosen=armed=inspected=groupFilter=query='';onlyWaiting=multi=drawer=focus=false;
    zoom=1;selected.clear();drag=batch=null;
  }
  function conceal(){
    if(!installed)return;
    NeedsPlacement.clear();
    window.GuidedLearning?.closeLesson();
    resumeTask=uiState.visibilityMode&&!uiState.pageLocked?(detail||resumeTask):'';
    leaveDetail();root.hidden=true;root.replaceChildren();room=null;reset();$('Return').hidden=true;$('Notice').hidden=true;
    document.body.classList.remove('cp-live');
    if($('Popover'))$('Popover').remove();
  }
  function enter(){
    if(!visible())return;
    if(!allowed()){live=false;conceal();return;}
    resumeTask='';leaveDetail();live=true;reset();page='chart';activeId=state.activeClassId;
    start=!state.students.length&&!!state.freeformLayout?.pendingLayout;
    render();
  }
  function refresh(){
    if(!installed)return;
    if(!live)return;
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(!live)return;
      if(!visible()||!allowed()){conceal();return;}
      if(resumeTask){
        detail=resumeTask;resumeTask='';
        document.body.classList.add('cp-detail');
        syncDetail();return;
      }
      if(drag)return;
      if(activeId!==state.activeClassId){
        if(!detail)return enter();
        activeId=state.activeClassId;reset();start=false;
      }
      if(root.hidden||page!=='shuffle')render({background:true});
    });
  }
  // @include:interface/classroom/navigation.js
  // @include:interface/classroom/header-and-dashboard.js
  // @include:interface/classroom/roster-and-inspector.js

  // @include:students/quick-shuffle-and-directory.js
  // @include:teaching/daily-tasks.js
  // @include:interface/classroom/tools.js
  // @include:interface/classroom/render.js
  // @include:seating/classroom-setup.js


  // @include:room/furniture-and-attachments.js
  // @include:seating/seat-actions.js
  // @include:room/desk-patterns.js
  // @include:seating/waiting-list.js
  // @include:printing/room-map.js


  // @include:interface/classroom/actions.js
  // @include:interface/classroom/input.js
  function install(){
    WorkspaceOptions.apply();
    if(installed)return;
    installed=true;root=el('classroom');showCover();
    const fit=document.createElement('button');
    fit.id='cpFitRoom';fit.type='button';fit.className='secondary tiny';fit.hidden=true;
    fit.innerHTML=icon('fit')+'Fit room';
    fit.onclick=()=>el('fitFreeformRoomBtn').click();
    el('studioArtToggle').after(fit);
    dock=document.querySelector('.v4-class-dock');
    dockHome=document.createComment('Class selector');
    dock.before(dockHome);
    const head=document.createElement('div');
    head.id='cpDetailedHead';
    head.innerHTML=`<button type="button" id="cpDetailMenu" aria-label="Menu">${icon('menu')}</button><strong id="cpDetailTitle"></strong>`;
    document.querySelector('.v4-topbar').prepend(head);
    const shortcut=document.createElement('button');
    shortcut.id='cpReturn';shortcut.type='button';shortcut.hidden=true;
    head.append(shortcut);
    const guide=document.createElement('button');
    guide.type='button';guide.id='cpDetailGuide';
    guide.innerHTML=icon('book')+'<span>Guide me</span>';guide.title='Guide me';guide.setAttribute('aria-label','Guide me');
    guide.onclick=()=>window.GuidedLearning.forPage(page);
    head.append(guide);
    $('Return').innerHTML=icon('chart')+'<span>Chart</span>';
    $('Return').setAttribute('aria-label','Seating chart');
    $('Return').title='Seating chart';
    $('Return').onclick=()=>go('chart');
    $('DetailMenu').onclick=()=>action('menu');
    $('DetailMenu').setAttribute('aria-controls','classroom');
    $('DetailMenu').setAttribute('aria-expanded','false');
    desktop.addEventListener('change',()=>{
      drawer=false;root.classList.remove('cp-open');positionDock();
    });
    const taskObserver=new MutationObserver(syncDetail);
    taskObserver.observe(document.body,{attributes:true,attributeFilter:['data-workflow']});
    if(el('classSetupTitle'))taskObserver.observe(el('classSetupTitle'),{childList:true});
    if(el('inlineSaveStatus'))new MutationObserver(()=>{
      for(const key of ['Status','MobileStatus'])if($(key))$(key).textContent=el('inlineSaveStatus').textContent;
    }).observe(el('inlineSaveStatus'),{childList:true,subtree:true,characterData:true});
    document.addEventListener('click',click);
    document.addEventListener('keydown',key,true);
    root.addEventListener('input',e=>{
      if(e.target===$('ToolSearch')){toolQuery=e.target.value;$('ToolList').innerHTML=toolResults();}
      if(e.target===$('Filter')){query=e.target.value;$('List').innerHTML=studentList();}
      if(e.target===$('Roster')){query=e.target.value;$('Rows').innerHTML=rosterRows();}
    });
    root.addEventListener('change',e=>run(()=>{
      if(e.target===$('Class')){switchClass(e.target.value);enter();}
      if(e.target===$('FillOrder'))saveFillOrder(e.target);
      if(e.target===$('Group')){groupFilter=e.target.value;$('List').innerHTML=studentList();}
      if(e.target===$('Waiting')){onlyWaiting=e.target.checked;$('List').innerHTML=studentList();}
      if(e.target===$('Target')&&e.target.value!=='')assignTo(room.objects[Number(e.target.value)]);
    }));
    root.addEventListener('pointerdown',down);
    root.addEventListener('pointermove',move);
    root.addEventListener('pointercancel',up);
    root.addEventListener('pointerup',up);
    root.addEventListener('dragstart',e=>{
      const b=e.target.closest('[data-kit],[data-pupil],[data-room-set]'),o=objectAt(e.target);
      const id=b?.hasAttribute('data-pupil')?state.students[Number(b.dataset.pupil)].id:o?.assignedStudentId;
      if(drag||(!b?.dataset.kit&&!b?.dataset.roomSet&&!id)){e.preventDefault();return;}
      transfer={kit:b?.dataset.kit,set:b?.dataset.roomSet,id};e.dataTransfer.effectAllowed='move';
      e.dataTransfer.setData('text/plain','Classroom item');e.stopPropagation();
    });
    root.addEventListener('dragover',e=>{if(transfer&&e.target.closest('#cpPaper')){e.preventDefault();e.dataTransfer.dropEffect='move';}});
    root.addEventListener('drop',drop,true);
    root.addEventListener('dragend',()=>transfer=null);
    const welcome=el('welcomeSecurityModal');
    let wasOpen=welcome.classList.contains('show');
    new MutationObserver(()=>{
      const open=welcome.classList.contains('show');
      if(open===wasOpen)return;
      wasOpen=open;
      if(open){conceal();showCover();}
      else{showCover();enter();}
    }).observe(welcome,{attributes:true,attributeFilter:['class']});
    document.body.classList.remove('cp-boot');
    if(visible())enter();
  }
  return {install,conceal,refresh,enter,openWorkspace,showTask,dailyAction,navigate,
    command:id=>run(()=>action(id)),tools:()=>directories,currentPage:()=>page, available:()=>live&&visible()&&allowed()};
})();
