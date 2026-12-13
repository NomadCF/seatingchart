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
    check:'M4 12l5 5L20 6',right:'M9 5l7 7-7 7',down:'M5 9l7 7 7-7',up:'M5 15l7-7 7 7',
    search:'M10 18a8 8 0 1 0 0-16 8 8 0 1 0 0 16M16 16l6 6',menu:'M3 6h18M3 12h18M3 18h18',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',save:'M3 3h14l4 4v14H3zM7 3v6h9V3M7 21v-7h10v7',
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
  const brand=`<div class="cp-brand"><i>${icon('logo')}</i><div>Seating Planner<small>CLASSROOM</small></div></div>`;
  const names=['Avery Chen','Miles Park','Nora Reed','Eli Brooks','Zoe Lopez','Caleb Gray','Layla Patel','Ian Cole','Isla Davis','Omar Ali','Ella Kim','Kai Lewis','Mia Bell','Jack Ross','Aria Cruz','Liam Scott','Priya Shah','Noah Day','Sam Hill','Maya Lee','Anna King','Max Wells','Ava Perry','Ben Wright'];
  const pages={chart:'Seating chart',design:'Room designer',students:'Students',groups:'Groups & rules',shuffle:'Quick shuffle',review:'Review',tools:'Teaching tools',share:'Print & share'};
  const palettes={seating:['seat','table','round','teacher','teacherArea','board'],structure:['wall','door','window','walkway','ada','blocked'],furniture:['carpet','plant','light','shelf','sofa','cushion','cabinet','sink','station','lab','projector']};
  let batch=null,root,page='chart',live=false,installed=false,room,chosen='',zoom=1,showNames=true,groupFilter='',query='',onlyWaiting=false,inspected='',selected=new Set(),armed='',multi=false,drag=null,frame=0,toastTimer,activeId='',start=false,drawer=false,focus=false;
  const tasks={
    setup:['students','Class setup'],room:['design','Room views'],seating:['chart','Seat students'],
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
    resumeTask=uiState.visibilityMode&&!uiState.pageLocked?(detail||resumeTask):'';
    leaveDetail();root.hidden=true;root.replaceChildren();room=null;reset();$('Return').hidden=true;$('Notice').hidden=true;
    document.body.classList.remove('cp-live');
    if($('Popover'))$('Popover').remove();
  }
  function enter(){
    if(!visible())return;
    if(!allowed()){live=false;conceal();return;}
    resumeTask='';leaveDetail();live=true;reset();page='chart';activeId=state.activeClassId;
    start=state.layoutMode==='grid'&&!state.students.length&&!state.freeformLayout?.initialized&&state.rows===5&&state.cols===6&&Object.values(state.cells).every(c=>c.type==='seat'&&!c.comment&&!c.zoneIds?.length);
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
      if(root.hidden||page!=='shuffle')render();
    });
  }
  // Reuse the same class selector and its event handlers at every breakpoint.
  function positionDock(){
    if(!dock)return;
    const slot=root.querySelector('.cp-dock-slot');
    if(detail&&desktop.matches&&slot){
      if(!slot.contains(dock))slot.append(dock);
    }else if(dock.previousSibling!==dockHome)dockHome.after(dock);
  }
  function leaveDetail(){
    if(!detail)return;
    detail='';positionDock();
    document.body.classList.remove('cp-detail');
    $('Return').hidden=true;
    el('v4ClassMenu')?.classList.remove('show');
    el('v4MoreMenu')?.classList.remove('show');
  }
  function syncDetail(){
    if(!detail||!live||!visible())return;
    const key=document.body.dataset.workflow;
    if(tasks[key])detail=key;
    const section=detail==='setup'?el('classSetupMobileSectionSelect')?.value:'';
    const titles={import:'Import roster',students:'Roster tools',rules:'Groups & rules',requirements:'Student needs',zones:'Seating zones',manager:'Groups & zones',review:'Review setup'};
    const parent=['rules','manager','zones'].includes(section)?'groups':tasks[detail][0];
    const title=titles[section]||tasks[detail][1];
    page=parent;
    $('DetailTitle').textContent=title;
    $('FitRoom').hidden=state.layoutMode!=='freeform';
    // Fit new classroom templates once, then leave each teacher's zoom alone.
    if(state.layoutMode==='freeform'&&['room','review','seating'].includes(key)&&newRooms.has(activeId)){
      const id=activeId;
      requestAnimationFrame(()=>{
        if(!(detail&&visible()&&id===activeId&&newRooms.has(id)&&state.layoutMode==='freeform'))return;
        const scroller=freeformScroller();
        if(!scroller||scroller.clientHeight<90||scroller.clientWidth<90)return;
        newRooms.delete(id);
        const canvas=state.freeformLayout.canvas;
        if(canvas.zoom!==1)return;
        const style=getComputedStyle(scroller);
        const gap=key=>parseFloat(style[key])||0;
        const width=scroller.clientWidth-gap('paddingLeft')-gap('paddingRight');
        const height=scroller.clientHeight-gap('paddingTop')-gap('paddingBottom');
        const fit=Math.min((width-24)/canvas.width,(height-24)/canvas.height);
        if(fit<1){
          canvas.zoom=clampNumber(fit,.1,1);
          renderFreeformLayout();syncSeatDisplayControls();
        }
      });
    }
    if(!root.classList.contains('cp-integrated')||root.hidden){
      root.className='cp-integrated';
      root.innerHTML=nav();
      root.hidden=false;
      root.scrollTop=0;
    }
    root.querySelectorAll('nav button').forEach(node=>{
      const active=node.dataset.cp==='nav-'+parent;
      node.classList.toggle('current',active);
      if(active)node.setAttribute('aria-current','page');else node.removeAttribute('aria-current');
    });
    positionDock();
    $('Return').hidden=false;
  }
  function showTask(workflow){
    if(!live||!visible()||!allowed()||!tasks[workflow]||detail)return;
    reset();detail=workflow;
    document.body.classList.remove('cp-live');
    document.body.classList.add('cp-detail');
    syncDetail();
  }
  function openWorkspace(workflow='setup',section=''){
    if(!live||!visible()||!allowed()||!tasks[workflow])return;
    ProductExperience.setWorkflow(workflow);
    if(section)ClassSetupWorkspaceV54.setSection(section);
    syncDetail();
    renderAll();
  }
  function go(key){
    if(detail&&uiState.designMode){
      uiState.designMode=false;hideDesignModeTooltip();applyDesignModeUi();
    }
    if(detail&&uiState.gridResizeModeActive)cancelGridResizeMode({announce:false});
    leaveDetail();reset();page=key;toolQuery=toolGroup='';
    if(state.students.length||state.freeformLayout?.initialized)start=false;
    render();root.scrollTop=0;
  }
  function modal(title,html){
    $('Popover')?.remove();
    const d=document.createElement('div');
    d.className='modal-backdrop show cp-modal no-print';d.id='cpPopover';
    d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','cpDialogTitle');
    d.innerHTML=`<div class="modal cp-dialog"><div class="cp-between"><h2 id="cpDialogTitle">${title}</h2>${ib('dismiss','close','Close')}</div>${html}<p id="cpError" role="alert" hidden></p></div>`;
    d.querySelector('[data-cp=dismiss]').setAttribute('data-dialog-close','');
    document.body.append(d);DialogManager.synchronize();
    d.querySelector('textarea,input:not([type=checkbox])')?.focus();
  }
  function dismiss(){$('Popover')?.remove();DialogManager.synchronize();}
  function header(){
    const count=seatingStudents().length;
    const titles={chart:count?'Choose a student, then a desk or table.':'Add your class, then assign seats or shuffle.',design:'Drag furniture into place. Select a piece to customize it.',students:'Manage your roster, grades and individual seating needs.',groups:'Organize students and define where they can sit.',shuffle:'Randomize seats, make groups or pick one name.',review:'Check placements against the class rules.',tools:'Find a task or browse by what you need to do.',share:'Choose what to include and who will see it.'};
    let commands='';
    if(start&&page==='chart')commands=btn('add','Add students','plus','primary');
    else if(page==='chart')commands=btn('advanced-seating','Seat options','list')+ib('undo','undo','Undo',!uiState.undoStack.length)+ib('redo','redo','Redo',!uiState.redoStack.length)+ib('print','print','Print chart')+btn(count?'assign':'add',count?'Shuffle seats':'Add students',count?'shuffle':'plus','primary');
    else if(page==='design')commands=btn('advanced-room','Room views','chart')+ib('undo','undo','Undo',!uiState.undoStack.length)+ib('redo','redo','Redo',!uiState.redoStack.length)+btn('templates','Layouts','logo')+btn('nav-chart','Done','check','primary');
    else if(page==='students')commands=btn('section-students','Roster tools','list')+btn('import','Import','share')+btn('add','Add students','plus','primary');
    else if(page==='groups')commands=btn('section-manager','Manage zones','move')+btn('section-requirements','Student needs','list')+btn('split','Split into groups','groups','primary');
    else if(page==='tools')commands=btn('global','Find planner data','search')+btn('commands','Commands','tools');
    else if(page==='review')commands=btn('intelligence','Planning tools','tools')+btn('advanced-review','Full report','review')+btn('generate','Compare plans','shuffle','primary');
    return `<div class="cp-heading"><div><h1>${start&&page==='chart'?'Your classroom':pages[page]}</h1><p>${start&&page==='chart'?'Choose a starting layout. You can change every item.':titles[page]}</p></div><div class="cp-actions">${commands}</div></div>`;
  }
  function nav(){
    const link=k=>btn('nav-'+k,pages[k],k,k===page?'current':'',(k===page?'aria-current="page" ':'')+(k==='tools'?'id="cpToolkit"':''));
    return `<div class="cp-mast">${ib('menu','menu','Menu')}${brand}${ib('save','save','Save & backup')}</div>
      <div id="cpBackdrop" data-cp="menu"></div>
      <aside class="cp-rail">${brand}
        ${detail?'<div class="cp-dock-slot"></div>':`<div class="cp-class"><label for="cpClass">Current class</label><select id="cpClass">${state.classes.filter(c=>!c.archived||c.id===state.activeClassId).map(c=>option(c.id,c.name,state.activeClassId)).join('')}</select>${ib('classes','settings','Manage classes')}</div>`}
        <nav>${link('chart')}${link('design')}${link('students')}${link('groups')}
        <div class="cp-rule"></div>${link('shuffle')}${link('review')}${link('tools')}${link('share')}
        </nav>
        <div class="cp-end">${btn('settings','Settings','settings')}${btn('help','Help & guides','help')}
        <div class="cp-rule"></div>${btn('save','Save & backup','save')}<small id="cpStatus">${esc(el('inlineSaveStatus')?.textContent||'')}</small>${btn('lock','Lock planner','lock')}</div>
      </aside>`;
  }
  function layouts(initial){
    const list=[['teams','Table groups','6 tables · 24 places'],['rows','Individual desks','4 rows · 24 desks'],['mixed','Mixed seating','12 desks · 3 tables'],['circle','Discussion circle','16 desks'],['empty','Empty room','Start from scratch']];
    return `<div class="cp-layouts">${list.map(([id,name,hint])=>`<button type="button" data-cp="layout-${id}"><div>${F.plan(E.template(id),{prefix:'p'+id})}</div><strong>${name}</strong><small>${hint}</small></button>`).join('')}
      ${initial?'<button type="button" data-cp="sample"><div>'+F.plan(E.template('teams'),{prefix:'sample'})+'</div><strong>Try a sample class</strong><small>24 fictional students</small></button>':''}</div>`;
  }
  function dashboard(){
    return `<div class="cp-panel cp-welcome"><div class="cp-between"><h2>Start with a room</h2>${btn('nav-shuffle','Just pick seats','shuffle')}</div>${layouts(!state.students.length)}<div class="cp-between"><span>Prefer a simple grid?</span>${btn('grid','Use 5 × 6 grid','logo')}</div></div>`;
  }
  function stats(){
    const ss=seatList(),people=seatingStudents(),taken=new Set(ss.map(o=>o.assignedStudentId));
    const n=people.filter(p=>taken.has(p.id)).length;
    const parts=page==='design'?[[ss.length,'Places','chart'],[room.objects.filter(o=>o.type==='table').length,'Tables','logo'],[ss.filter(o=>o.accessible).length,'Accessible','check']]:
      [[people.length,'Students','students'],[n,'Seated','check'],[ss.filter(o=>!o.assignedStudentId&&!E.fixed(room,o)).length,'Open seats','chart']];
    return '<div class="cp-stats">'+parts.map(([v,label,k])=>`<div><i>${icon(k)}</i><strong>${v}</strong><span>${label}</span></div>`).join('')+'</div>';
  }
  const quantity=(n,label)=>n+' '+label+(n===1?'':'s');
  function diagram(){
    const hits=page==='design'?E.hits(room):new Set();
    const people=state.students;
    const alerts=E.alerts(room);
    const table=page==='design'&&get(inspected);
    const count=table?.type==='table'&&selected.size===E.linked(room,table).length?E.title(table)+' · '+quantity(E.chairs(room,table).length,'chair'):selected.size+' selected';
    const message=page==='design'?(armed?'Tap inside the room to place '+(armed==='set'?batch.length+' desks':E.catalog[armed][0]):hits.size?hits.size+' overlapping items':selected.size?count:'Select furniture or drag to move'):(chosen?'Placing '+studentDisplay(getStudent(chosen)||{}) : alerts.length?alerts.length+' seating alert'+(alerts.length===1?'':'s'):'Select a student or an occupied seat');
    return `<div class="cp-board cp-panel">
      <div class="cp-bar">${page==='design'?ib('multi','multi','Select multiple items')+ib('rotate','rotate','Rotate 15°',!selected.size)+ib('copy','copy','Duplicate',!selected.size)+ib('remove','trash','Remove',!selected.size)+ib('snap','logo','Snap to grid'):btn('nav-design','Edit room','design')+btn('names',showNames?'Names':'Numbers','eye')}
        <b></b>${ib('minus','minus','Zoom out',zoom<=1)}${btn('fit',Math.round(zoom*100)+'%',null,'cp-pct','title="Fit room"')}${ib('plus','plus','Zoom in',zoom>=4)}${ib('focus','fit',focus?'Restore panels':'Expand room')}
      </div>
      <div id="cpViewport"><div id="cpPaper" style="width:${zoom*100}%;height:${zoom*100}%">
        ${F.plan(room,{people,selected,selectedStudent:chosen,names:showNames,hits,design:page==='design'})}</div></div>
      <div class="cp-foot"><span>${esc(message)}</span>${page==='chart'?btn('nav-review','Review','review'):btn('clear','Deselect','close')}</div></div>`;
  }
  function studentList(){
    const enrolled=seatingStudents(),match=rosterMatcher(query);
    const g=state.groups.find(g=>g.id===groupFilter);
    const places=new Map(seatList().map((s,i)=>[s.assignedStudentId,i]));
    const people=enrolled.filter(s=>match(s)&&(!g||g.studentIds.includes(s.id))&&(!onlyWaiting||!places.has(s.id)));
    people.sort((a,b)=>Number(places.has(a.id))-Number(places.has(b.id)));
    return people.map(s=>{
      const i=state.students.indexOf(s),index=places.get(s.id),name=studentDisplay(s);
      return `<button draggable="true" type="button" data-pupil="${i}" data-cp="pick-${i}" aria-pressed="${chosen===s.id}">
        <i>${esc((s.firstName[0]||'')+(s.lastName[0]||'')||name.slice(0,2))}</i><b>${esc(name)}</b><small>${index===undefined?'Waiting':'#'+(index+1)}</small></button>`;
    }).join('')||'<p class="cp-muted">'+(enrolled.length?'No matches. Check filters or attendance.':'No students yet. Paste names to begin.')+'</p>';
  }
  function rosterPanel(){
    const pupil=getStudent(chosen),s=pupil&&assigned(chosen);
    const targetList=pupil?`<div class="cp-target"><b>${esc(studentDisplay(pupil))}</b><select id="cpTarget" aria-label="Choose a desk or table"><option value="">Choose a desk or table…</option>${room.objects.map((o,i)=>o.type==='table'||o.type==='seat'?option(i,o.type==='table'?E.title(o)+' · '+E.chairs(room,o).filter(s=>!s.assignedStudentId&&!E.fixed(room,s)).length+' open':'#'+(seatList().indexOf(o)+1)+' · '+(E.tableOf(room,o)?.label||o.label||'Desk')+(o.assignedStudentId?' · Occupied':'')):'').join('')}</select>
      <div class="cp-actions">${s?btn('unseat','Unseat')+btn('pin',E.fixed(room,s)?'Unlock':'Lock','',''):''}${ib('cancel','close','Stop placing')}</div></div>`:'';
    return `<div class="cp-between"><h2>Students</h2>${ib('add','plus','Add students')}</div>
      ${targetList}${find('Filter','Name, ID or grade')}${state.groups.length?'<select id="cpGroup" aria-label="Filter by group"><option value="">All groups</option>'+state.groups.map(g=>option(g.id,g.name,groupFilter)).join('')+'</select>':''}
      ${check('Waiting','Waiting only',onlyWaiting)}<div id="cpList">${studentList()}</div>
      ${state.students.length?'<div class="cp-between">'+btn('fill','Seat waiting','shuffle','primary')+ib('today','students','Attendance')+'</div>':btn('add','Paste names','plus','primary')}`;
  }
  function palette(){
    const o=get(inspected);
    if(o)return inspector(o);
    return `<div class="cp-between"><h2>Furniture</h2>${ib('roomSize','settings','Room settings')}</div>
      <div class="cp-muted">Drag an item or tap it, then tap the floor.</div>
      ${btn('deskSet','Add a set of desks','plus')}<div class="cp-catalog">${Object.entries(palettes).map(([key,types])=>'<h3>'+({seating:'Classroom',structure:'Walls & access',furniture:'Furniture & lighting'}[key])+'</h3><div>'+types.map(k=>
        `<button type="button" draggable="true" data-kit="${k}" data-cp="kit-${k}" aria-pressed="${armed===k}">${F.miniature(k)}<span>${E.catalog[k][0]}</span></button>`).join('')+'</div>').join('')}</div>${btn('roomSize','Room settings','settings')}`;
  }
  const num='type="number" step="1"';
  function inspector(o){
    const t=o.type==='table',s=o.type==='seat',members=E.chairs(room,o);
    const locks=[...selected].some(id=>get(id)&&E.fixed(room,get(id)));
    const unit=E.linked(room,o),extras=unit.filter(a=>!['table','seat'].includes(a.type));
    const many=selected.size!==unit.length||[...selected].some(id=>!unit.some(a=>a.id===id));
    const tables=current().filter(a=>a.type==='table');
    const canAttach=many&&tables.length===1&&current().some(a=>!['table','seat'].includes(a.type))&&current().every(a=>a.type!=='seat'||a.tableRef===tables[0].id);
    const attached=t&&!many?extras.map(a=>`<div class="cp-between cp-attached"><span>${esc(E.title(a))}</span>${btn('detach-'+room.objects.indexOf(a),'Detach','','',locks?'disabled':'')}</div>`).join(''):'';
    return `<div class="cp-between"><h2>${many?'Selection':esc(E.catalog[o.type]?.[0]||'Object')}</h2>${ib('clear','close','Back to furniture')}</div>
      <div class="cp-fields">
      ${many?selected.size+' objects selected':field('Label','Name',o.label,'maxlength="60"')+
        (t?`<div class="cp-duo">${field('Capacity','Capacity',members.length||4,num+' min="1" max="16"')}<label>Shape<select id="cpShape">${option('rect','Rectangle',o.shape)}${option('round','Round',o.shape)}</select></label></div>
         <small>${members.filter(m=>m.assignedStudentId).length} seated · 1–16 places</small>`:'')+
        (t||s?`<label>Surface height<select id="cpHeight">${option('standard','Standard',o.surface)}${option('high','High top',o.surface)}</select></label>
          ${check('ADA','Accessible (ADA)',o.accessible)}<small>Mark only places you’ve checked for access.</small>`:'')+
        `<div class="cp-duo">${field('W','Width',Math.round(o.width),num)}${field('H','Depth',Math.round(o.height),num)}</div>
        ${field('Degrees','Rotation (°)',Math.round(o.rotation),num)}
        ${btn('update','Apply changes','check','primary',locks?'disabled':'')}`}
        ${canAttach?btn('attach','Attach to '+esc(E.title(tables[0])),'groups','primary',locks?'disabled':''):''}
        ${t&&!many?`<small>This table moves with ${quantity(members.length,'chair')}${extras.length?' and '+quantity(extras.length,'attached item'):''}.</small>${attached}${btn('addLink','Attach an item','plus','',locks?'disabled':'')}`:''}
        <div class="cp-duo">${btn('pin',locks?'Unlock':'Lock','lock')}${btn('copy','Copy','copy')}</div>
        ${[...selected].some(id=>get(id)?.type==='seat')?btn('zone','Create zone','groups'):''}
        ${btn('remove','Remove','trash','cp-danger')}
      </div>`;
  }

  function quick(guest=false){
    return `<div class="cp-quick">
      <div class="cp-between"><h2>Quick shuffle</h2>${guest?btn('back','Back','close'):btn('reload','Use class','students')}</div>
      <p class="cp-muted">One name per line. This list stays separate from your saved charts.</p>
      <div class="cp-quick-grid"><div>
      <label>Names<textarea id="cpNames" rows="9" placeholder="Avery Chen&#10;Miles Park&#10;Nora Reed" autocomplete="off" spellcheck="false">${guest?'':esc(seatingStudents().map(s=>studentDisplay(s)).join('\n'))}</textarea></label>
      <div class="cp-actions">${btn('random','Random seats','shuffle','primary')}${btn('one','Pick one','students')}</div>
      <div class="cp-actions">${field('Size','Group size',4,num+' min="1" max="100"')}${btn('teams','Make groups','groups')}</div></div>
      <div id="cpResults" aria-live="polite"><p class="cp-muted">Your results will appear here.</p></div></div>
      <div class="cp-between">${btn('erase','Clear list','trash')}${guest?'':btn('nav-chart','Back to chart','chart')}</div>
    </div>`;
  }
  const listNames=id=>$(id).value.split(/\r?\n/).map(n=>n.trim()).filter(Boolean);
  function random(action){
    const people=E.shuffled(listNames('Names')),size=Number($('Size').value),result=$('Results');
    if(!people.length){result.textContent='Add a name to get started.';$('Names').focus();return;}
    if(action==='one')result.innerHTML=`<h3>Selected student</h3><h2>${esc(people[0])}</h2>`;
    else if(action==='teams'){
      if(!$('Size').reportValidity()||size<1)return;
      const n=Math.ceil(people.length/size),sets=Array.from({length:n},()=>[]);
      people.forEach((s,i)=>sets[i%n].push(s));
      result.innerHTML=Array.from({length:n},(_,i)=>`<h3>Group ${i+1}</h3><p>${sets[i].map(esc).join(', ')}</p>`).join('');
    }else result.innerHTML='<h3>Seat assignments</h3><ol>'+people.map(name=>'<li>'+esc(name)+'</li>').join('')+'</ol>';
    result.scrollTop=0;
  }
  function rosterRows(){
    const match=rosterMatcher(query),seats=seatList(),byStudent=new Map(seats.map(a=>[a.assignedStudentId,a]));
    return state.students.map((s,i)=>{
      if(!match(s))return '';
      const r=effectiveStudentRequirements(s),a=byStudent.get(s.id);
      const notes=[r.ada?'Accessible':'',r.surface==='high'?'High top':r.surface==='standard'?'Standard':'',r.front!=='none'?'Front':'',r.aisle?'Aisle':'',r.nearTeacher?'Near teacher':'',r.side!=='none'?r.side:'',r.awayDoor?'Away from door':'',r.awayWindow?'Away from window':'',r.preferredZoneIds.length||r.excludedZoneIds.length?'Zones':'',r.minDistanceStudentIds.length?'Spacing':''].filter(Boolean);
      return `<tr><td><div class="cp-person"><i>${esc((s.firstName[0]||'')+(s.lastName[0]||'')||'•')}</i><div><strong>${esc(studentDisplay(s))}</strong>${/^student-[a-f0-9-]{32,}$/i.test(s.id)?'':'<small>'+esc(s.id)+'</small>'}</div></div></td><td>${esc(s.grade||'—')}</td>
        <td>${a?esc((E.tableOf(room,a)?.label||a.label||'Desk')+' · #'+(seats.indexOf(a)+1)):(s.archived?'Archived':'Unseated')}</td>
        <td class="${notes.length?'':'cp-noNeeds'}">${esc(notes.join(' · ')||'—')}</td><td>${btn('edit-'+i,'Edit','design')}</td></tr>`;
    }).join('')||'<tr><td colspan="5">No students to display.</td></tr>';
  }
  function students(){
    return `<div class="cp-panel"><div class="cp-bar">${find('Roster','Name, ID or grade (e.g. grade:5)')}<b></b>${btn('today','Attendance','students')}</div>
      <div class="cp-table"><table><thead><tr><th>Student</th><th>Grade</th><th>Seat</th><th>Needs</th><th></th></tr></thead>
      <tbody id="cpRows">${rosterRows()}</tbody></table></div></div>`;
  }
  // The quick tools and the detailed workspaces share the same class and dialogs.
  function dailyAction(key, message=''){
    if(!live||!visible()||!allowed())return false;
    if(detail&&key==='generate')return false;
    run(()=>{
      if(detail)go('chart');
      room=E.fresh();
      action(key);
      if(message)notify(message);
    });
    return true;
  }
  function dailySummary(){
    const people=seatingStudents().length,places=seatList().length;
    const today=state.todaySession,plans=state.seatingPlans.length;
    const stations=room.objects.filter(o=>['station','lab','table'].includes(o.type)).length;
    const rotation=room.stationRotations?.plans?.find(p=>p.id===room.stationRotations.activePlanId);
    const layouts=room.activityLayouts?.layouts||[];
    const active=layouts.find(l=>l.id===room.activityLayouts.activeId);
    return {
      today:today.active?`${today.date===classroomDay()?'':today.date+' · '}${people} present · ${today.absentStudentIds.length} absent`:`${people} on roster`,
      plans:plans?`${plans} saved`:'Save your first plan',
      generate:!people?'No students to seat':`${people} students · ${places} places`,
      activities:active?active.name:state.layoutMode==='grid'?'Grid layout':'Current room',
      rotations:rotation?`${rotation.name} · Round ${rotation.currentRound+1}`:stations<2?'Needs 2 tables or stations':`${stations} stations available`,
      test:places?`${places} places · Preview first`:'Add desks or tables'
    };
  }
  function emptyTask(title,copy,key,label,iconName){
    modal(title,`<p>${copy}</p><div class="cp-actions">${btn(key,label,iconName,'primary')}${btn('dismiss','Cancel')}</div>`);
  }
  function generateSeating(){
    dismiss();
    if(!seatingStudents().length){
      if(state.todaySession.active&&state.todaySession.absentStudentIds.length)
        return emptyTask('No students marked present','Check attendance or add a guest before generating seats.','today','Review attendance','students');
      return emptyTask('Add students first','Paste a class list, then compare seating options for the students in this class.','add','Add students','plus');
    }
    if(!seatList().length)return emptyTask('Add places to sit','Place desks or tables in the room before generating seats.','nav-design','Open room designer','design');
    el('generateBtn').click();
  }
  const roomTasks=()=>({twin:window.ClassroomDigitalTwinV700,activities:window.ActivityLayoutsV701,rotations:window.StationRotationsV702,test:window.TestingModeV703});
  function openRoomTask(key,confirmed=false){
    dismiss();
    const tool=roomTasks()[key];
    const saved=state.freeformLayout?.initialized&&state.freeformLayout.objects.length;
    if(state.layoutMode==='grid'){
      if(!confirmed){
        const copy=saved?'A room is already saved for this class. Open it and sync the grid seating to matching places. Your existing furniture will stay in the room.':
          'This tool needs movable furniture. Create a room from this grid and keep its seating. You can switch back to the grid in Room controls.';
        return emptyTask(roomTaskTitle(key),copy,'roomTask-'+key,saved?'Open saved room':'Use grid as room','design');
      }
      guard();
      if(saved)switchLayoutMode('freeform');
      else saveEdit('Convert to Freeform');
      room=E.fresh();
    }
    if(key==='test'&&!seatList().length)
      return emptyTask('Add places to test','Add desks or tables to preview student spacing.','nav-design','Open room designer','design');
    tool.open();
  }
  function roomTaskTitle(key){
    return directories[0][1].find(entry=>entry[0]===key)?.[1]||'Room measurements';
  }


  function cards(items,summary={}){
    return '<div class="cp-cards">'+items.map(([action,label,note,k])=>btn(action,`<div><strong>${label}</strong><small>${note}</small>${summary[action]?`<span class="cp-task-status">${esc(summary[action])}</span>`:''}</div>`,k,'cp-tile')).join('')+'</div>';
  }
  function other(){
    if(page==='shuffle')return '<div class="cp-panel cp-fill">'+quick()+'</div>';
    if(page==='students')return stats()+students();
    if(page==='groups')return cards([
      ['groups','Manage groups','Keep students together, apart or near a fixture.','groups'],
      ['zones','Seating zones','Define areas, reserve places and assign groups.','design'],
      ['nav-students','Individual needs','Edit access, height, distance and preferences.','students']
    ])+`<div class="cp-panel cp-fill"><h2>Class groups</h2>${state.groups.map(g=>`<div class="cp-line"><strong>${esc(g.name)}</strong><small>${esc(g.type)} · ${g.studentIds.length} students</small><p>${g.studentIds.map(getStudent).filter(Boolean).map(s=>esc(studentDisplay(s))).join(', ')}</p></div>`).join('')||'<p>Split the class into smaller groups or create a group to set a seating rule.</p>'}
      <h2>Zones</h2>${room.zones.map(z=>`<p>${esc(z.name)} · ${seatList().filter(s=>s.zoneIds.includes(z.id)).length} places</p>`).join('')||'<p>Select desks or tables in Room designer and choose Create zone.</p>'}</div>`;
    if(page==='review'){
      const waiting=seatingStudents().filter(s=>!assigned(s.id)),alerts=E.alerts(room);
      return stats()+`<div class="cp-panel cp-fill"><div class="cp-between"><h2>Waiting · ${waiting.length}</h2>${btn('nav-chart','Assign seats','chart')}</div>
        <p>${waiting.map(s=>esc(studentDisplay(s))).join(', ')||'No students waiting.'}</p>
        <h2>Seating checks · ${alerts.length}</h2>${alerts.map(a=>`<p class="cp-line">${esc(a.message)}</p>`).join('')||'<p>No conflicts found for seated students.</p>'}
        <div class="cp-between"><h2>Room check</h2>${btn('nav-design','Edit room','design')}</div>
        <p>${E.hits(room).size} items overlap. Check walking space and accessibility in the actual classroom.</p></div>`;
    }
    if(page==='share')return cards([
      ['print','Print the room','Save the floor plan as SVG or print a copy.','print'],
      ['printOptions','All print options','Choose student details or prepare substitute notes.','list'],
      ['safe','Safe sharing','Review fields and select a sharing preset.','share'],
      ['export','Export data','Save lists, reports or images.','list'],
      ['save','Save & backup','Protect your classes with an encrypted copy.','save'],
      ['advanced-share','Sharing workspace','Presentation, printing and collaboration.','tools']
    ]);
    return toolsPage();
  }
  const directories=[
    ['Daily tasks',[
      ['today','Attendance','Mark absences, add guests and save notes.','students','today present guest'],
      ['plans','Seating plans','Save, compare or restore a plan.','chart','history versions'],
      ['generate','Generate seating','Compare seat assignments against your rules.','shuffle','random shuffle seats'],
      ['activities','Activity layouts','Switch the room for a new activity.','logo','lesson arrangements'],
      ['rotations','Station rotations','Build teams and time each round.','rotate','rotation timer'],
      ['test','Testing mode','Check seat spacing for exams.','review','test spacing assessment']
    ]],
    ['Class & students',[
      ['advanced-setup','Class setup','See progress and next steps.','list','overview'],
      ['import','Import roster','Map columns and reconcile changes.','share','csv upload student file'],
      ['section-students','Roster tools','Search by grade, edit or archive students.','students','pupil names filters'],
      ['section-requirements','Student needs','Review individual seating requirements.','review','ada height accessible accommodation preferences'],
      ['section-rules','Groups & rules','Keep students together or apart.','groups','separate proximity'],
      ['section-manager','Groups & zones','Drag students into groups and areas.','move','membership'],
      ['split','Split into groups','Create teams and subgroups.','shuffle','divide'],
      ['section-review','Review setup','Check for missing or conflicting details.','check','issues'],
      ['classes','Manage classes','Create, rename or copy a class.','copy','delete duplicate'],
      ['connections','Roster connections','Import OneRoster, Microsoft Education or SIS data.','share','excel csv district'],
      ['nav-shuffle','Quick shuffle','Pick a name, seats or teams.','shuffle','random selector'],
      ['add','Add students','Paste names or start a new list.','plus','new class list']
    ]],
    ['Room & seating',[
      ['advanced-room','Room views','Edit a Grid or Freeform floor plan.','design','design layouts desk table preset wall furniture'],
      ['studio','Room Studio','Arrange and align furniture in layers.','logo','build pods table'],
      ['advanced-seating','Seat options','Place students, lock seats and swap.','move','manual assignments seats'],
      ['zones','Seating zones','Reserve areas and assign groups.','chart','locations'],
      ['twin','Room measurements','Set dimensions and check clearances.','design','digital twin ada accessibility'],
      ['advanced-review','Seating report','Check rules, conflicts and placements.','review','review insights analysis'],
      ['intelligence','Classroom Intelligence','Explore scenarios and repair conflicts.','tools','planning tools insights'],
      ['nav-design','Room designer','Move and attach furniture to tables.','design','rotate layout floor plan'],
      ['nav-chart','Seating chart','Place or swap students directly.','chart','assign']
    ]],
    ['Save & share',[
      ['advanced-share','Print & share','Present your chart or work together.','share','presentation collaboration drive'],
      ['printOptions','Print options','Choose details and substitute notes.','print','pdf'],
      ['safe','Safe sharing','Review fields before sharing.','eye','privacy redaction'],
      ['export','Export data','Download lists, reports and images.','list','csv png'],
      ['save','Save & backup','Save to this device, a file or Drive.','save','restore encrypted load'],
      ['snapshot','Take a snapshot','Create a restore point for this class.','copy','history recovery'],
      ['packs','Planner packs','Reuse activities and classroom resources.','book','templates'],
      ['settings','Settings','Manage defaults, security and storage.','settings','preferences password'],
      ['guides','Guides & shortcuts','Explore step-by-step help.','help','tutorial']
    ]]
  ];
  function toolResults(){
    const words=toolQuery.toLowerCase().trim().split(/\s+/);
    return directories.map(([name,entries],index)=>{
      if(toolGroup&&toolGroup!==String(index))return '';
      const matches=entries.filter(([,label,note,,tags])=>{
        const text=[name,label,note,tags].join(' ').toLowerCase();
        return words.every(word=>text.includes(word));
      });
      return matches.length?`<section class="cp-panel cp-directory"><h2>${name}</h2>${cards(matches,index===0?dailySummary():{})}</section>`:'';
    }).join('')||`<div class="cp-panel cp-fill"><h2>No matching tools</h2><p>Try a shorter word or browse every category.</p>${btn('clearTools','Reset search','search')}</div>`;
  }
  function toolsPage(){
    const filters=['Everything',...directories.map(d=>d[0])].map((name,index)=>{
      const group=index?String(index-1):'';
      return btn('filterTools-'+group,name,'','',`aria-pressed="${toolGroup===group}"`);
    }).join('');
    return `<div class="cp-panel cp-tool-filters">${find('ToolSearch','Search tools, e.g. grade or testing')}<div class="cp-actions">${filters}</div></div>
      <div id="cpToolList" aria-live="polite">${toolResults()}</div>`;
  }
  function render(){
    if(!live||!visible())return;
    if(detail)return syncDetail();
    const scroll=['Viewport','List','Roster','Filter'].map(k=>[k,$(k)?.scrollLeft||0,$(k)?.scrollTop||0]);
    const catalog=root.querySelector('.cp-catalog')?.scrollTop||0;
    const input=root.contains(document.activeElement)?document.activeElement:null;
    const caret=input?.selectionStart;
    room=E.fresh();
    if(chosen&&!getStudent(chosen))chosen='';
    for(const id of selected)if(!get(id))selected.delete(id);
    if(!get(inspected))inspected='';
    $('Return').hidden=true;root.hidden=false;document.body.classList.add('cp-live');
    root.className=(drawer?'cp-open ':'')+(focus?'cp-focus ':'')+'cp-page-'+page;
    const main=page==='chart'&&start?dashboard():page==='chart'||page==='design'?
      stats()+`<div class="cp-work">${diagram()}<div class="cp-panel cp-side">${page==='design'?palette():rosterPanel()}</div></div>`:other();
    root.innerHTML=nav()+`<section class="cp-main">${header()}${main}</section>`;
    for(const [key,x,y] of scroll)if($(key))$(key).scrollTo(x,y);
    if(root.querySelector('.cp-catalog'))root.querySelector('.cp-catalog').scrollTop=catalog;
    if($('Filter'))$('Filter').value=query;
    if($('Roster'))$('Roster').value=query;
    if($('ToolSearch'))$('ToolSearch').value=toolQuery;
    if($('Group'))$('Group').value=groupFilter;
    for(const [id,val] of [['multi',multi],['snap',room.canvas.snap]])root.querySelector('[data-cp="'+id+'"]')?.setAttribute('aria-pressed',String(val));
    if(input?.id&&el(input.id)&&input.tagName==='INPUT'&&caret!=null){el(input.id).focus({preventScroll:true});el(input.id).setSelectionRange(caret,caret);}
  }
  function showCover(guest=false){
    el('welcomeSecurityModal').classList.toggle('cp-guest',guest);
    $('Cover').innerHTML=guest?quick(true):`${brand}<div class="cp-preview">${F.plan(E.template('teams'),{prefix:'cover'})}</div>
      <div class="cp-intro"><strong>Just need random seats?</strong><span>Paste a list, pick a name or make groups without saving a class.</span></div>
      ${btn('guest','Quick shuffle','shuffle')}`;
  }
  function addNames(){
    modal('Add students',`<p>Paste one student per line. Use First Last or Last, First.</p>
      <label>Student names<textarea id="cpPaste" rows="7" placeholder="Avery Chen&#10;Miles Park" autocomplete="off"></textarea></label>
      ${field('Grade','Grade for this list (optional)','','maxlength="30"')}
      <div class="cp-actions">${btn('import','Import file','share')}${btn('append','Add only')}${btn('append-assign','Add & seat','shuffle','primary')}</div>`);
  }
  function parseStudent(name,grade){
    const parts=name.split(/\s+/),comma=name.indexOf(',');
    return normalizeStudent(comma>=0?{firstName:name.slice(comma+1),lastName:name.slice(0,comma),grade}:
      {firstName:parts.shift(),lastName:parts.join(' '),grade});
  }
  function populate(auto){
    guard();
    const next=listNames('Paste').map(n=>parseStudent(n,$('Grade').value)).filter(s=>s.firstName||s.lastName);
    if(!next.length)throw Error('Enter at least one name.');
    const l=start?E.template('rows',Math.max(6,Math.min(next.length,240))):room;
    E.commit(l,'Add students',start,next);
    start=false;
    dismiss();renderAll();go('chart');
    if(auto)shuffleSeats();
  }
  function shuffleSeats(){
    guard();
    if(!seatList().length)throw Error('Add desks or tables in Room designer first.');
    const waiting=E.arrange(room);
    E.commit(room,'Shuffle seats');
    const checks=E.alerts(room).length;
    chosen='';render();
    notify((waiting?waiting+' waiting for a suitable place.':'Seats shuffled.')+(checks?' Review '+checks+' seating alerts.':''));
  }
  function loadLayout(kind,sample=false){
    guard();
    if(sample&&state.students.length)throw Error('Use an empty class for sample data.');
    const l=E.template(kind);
    if(!start&&!sample){
      if(room.objects.some(o=>E.fixed(room,o)||o.anchorGroupIds?.length||o.comment))throw Error('Save a copy and clear locks, reservations and comments before replacing this room.');
      if(!window.confirm('Replace the active room and clear seat assignments? Your students and groups will stay in this class.'))return;
    }
    for(const key of ['activityLayouts','stationRotations','testingMode','physicalRoom','zones'])l[key]=room[key];
    const people=sample?names.map(n=>parseStudent(n,'5')):[];
    if(sample)E.seats(l).forEach((s,i)=>s.assignedStudentId=people[i].id);
    E.commit(l,'Create room',true,people);
    newRooms.add(activeId);
    start=false;dismiss();renderAll();go(kind==='empty'||page==='design'?'design':'chart');
  }


  const current=()=>room.objects.filter(o=>selected.has(o.id));
  function select(o,extend=false){
    if(!extend)selected.clear();
    if(o){
      const linked=E.linked(room,o),drop=extend&&selected.has(o.id);
      for(const item of linked)drop?selected.delete(item.id):selected.add(item.id);
      inspected=drop?'':E.unit(room,o).id;
    }
    if(!o||!inspected)inspected=selected.size?E.unit(room,current()[0]).id:'';
    armed='';
  }
  function locked(items){
    if(items.some(o=>E.fixed(room,o)))throw Error('Unlock this selection before editing it.');
  }
  function adjust(items){
    if(items.length&&!StudioModel.constrain(items,room.canvas))throw Error('This selection needs a larger room or smaller dimensions.');
  }
  function saveEdit(label,geometry=true){
    guard();E.commit(room,label,geometry);start=false;render();
  }
  function placeObject(type,point){
    guard();
    const o=E.add(room,type,point.x,point.y);
    select(o);saveEdit('Place '+E.catalog[type][0]);
  }
  function updateObject(){
    const o=get(inspected),items=current();locked(items);
    const seat=o.type==='seat';
    const w=Number($('W').value),h=Number($('H').value);
    if(![w,h].every(Number.isInteger)||w<(seat?160:28)||h<(seat?100:24)||Math.max(w,h)>2000)throw Error('Choose dimensions from '+(seat?'160 × 100':'28 × 24')+' to 2000 × 2000.');
    o.label=$('Label').value.trim();
    const resized=w!==Math.round(o.width)||h!==Math.round(o.height);
    const angle=Number($('Degrees').value);
    if(!Number.isFinite(angle))throw Error('Enter a rotation in degrees.');
    const delta=angle===Math.round(o.rotation)?0:angle-o.rotation;
    if(delta)StudioModel.turn(items,delta);
    if(resized)E.resizeAround(o,w,h);
    if(seat||o.type==='table'){o.surface=$('Height').value;o.accessible=$('ADA').checked;}
    if(o.type==='table'){
      if(o.shape!==$('Shape').value&&$('Shape').value==='round')E.resizeAround(o,Math.min(w,h),Math.min(w,h));
      const n=Number($('Capacity').value);
      if(resized||o.shape!==$('Shape').value||n!==E.chairs(room,o).length){
        o.shape=$('Shape').value;E.table(room,o,n);
      }else for(const chair of E.chairs(room,o)){chair.surface=o.surface;chair.accessible=o.accessible;}
      select(o);
    }
    adjust(current());saveEdit('Edit room item');notify('Changes applied.');
  }
  function attachItems(table,items){
    locked([...E.linked(room,table),...items]);
    if(!items.length||items.some(a=>a.type==='seat'||a.type==='table'||a.tableRef&&a.tableRef!==table.id))throw Error('Choose furniture that is not already attached to another table.');
    if(!table.groupId){
      table.groupId=uid('table');
      room.groups.push({id:table.groupId,name:E.title(table),locked:false,color:'#3071a9'});
    }
    for(const item of items){item.tableRef=table.id;item.groupId=table.groupId;}
    multi=false;select(table);saveEdit('Attach furniture to table');dismiss();
    notify('Attached. Move or rotate the table to move the set.');
  }
  function attachmentPicker(){
    const t=get(inspected),c=E.center(t);
    const candidates=room.objects.filter(a=>!['empty','seat','table'].includes(a.type)&&!a.tableRef&&!a.groupId&&!E.fixed(room,a));
    const distance=a=>Math.hypot(E.center(a).x-c.x,E.center(a).y-c.y);
    candidates.sort((a,b)=>distance(a)-distance(b));
    if(!candidates.length)return notify('Place another item in the room first, then attach it to this table.');
    modal('Attach to '+esc(E.title(t)),`<p>Choose an item already in the room. The closest items are listed first.</p>
      <label>Item<select id="cpLink">${candidates.map(a=>option(room.objects.indexOf(a),E.title(a)+' · '+Math.round(E.center(a).x)+', '+Math.round(E.center(a).y))).join('')}</select></label>
      <div id="cpLinkMap"></div>${btn('confirmLink','Attach item','check','primary')}`);
    $('Link').onchange=()=>$('LinkMap').innerHTML=F.plan(room,{prefix:'attach',selected:new Set([t.id,room.objects[Number($('Link').value)].id]),names:false});
    $('Link').onchange();
  }
  function duplicate(){
    const items=current(),ids=new Map(),groups=new Map(),copies=[];
    if(!items.length)return;
    for(const o of items)ids.set(o.id,uid('room'));
    for(const o of items){
      if(o.groupId&&!groups.has(o.groupId)){
        const g={id:uid('table'),name:'Copy',locked:false,color:'#4188bf'};
        room.groups.push(g);groups.set(o.groupId,g.id);
      }
      const c={...deepClone(o),id:ids.get(o.id),assignedStudentId:null,manual:false,locked:false,cellKey:'',zoneIds:[],anchorGroupIds:[],comment:'',
        tableRef:ids.get(o.tableRef)||'',groupId:groups.get(o.groupId)||'',zIndex:room.objects.length+1};
      if(o.type==='table'){
        let j=1;while(room.objects.some(t=>t.label==='Table '+j))j++;
        c.label='Table '+j;
      }
      copies.push(c);room.objects.push(c);
    }
    const b=StudioModel.bounds(copies);
    const delta=[[b.width+35,0],[0,b.height+35],[-b.width-35,0],[0,-b.height-35]].find(([x,y])=>
      b.left+x>=0&&b.right+x<=room.canvas.width&&b.top+y>=0&&b.bottom+y<=room.canvas.height)||[60,60];
    if(!StudioModel.freePosition(copies,room,{exclude:new Set(copies.map(c=>c.id))}))StudioModel.move(copies,...delta);
    adjust(copies);
    selected=new Set(ids.values());inspected=ids.get(inspected)||copies[0].id;saveEdit('Duplicate furniture');
  }
  function pin(){
    const items=page==='design'?current():[assigned(chosen)].filter(Boolean);
    const value=!items.some(o=>E.fixed(room,o));
    if(!value)for(const g of room.groups)if(items.some(o=>o.groupId===g.id)){
      if(page!=='design'&&g.locked)throw Error('Unlock the furniture group in Room designer.');
      g.locked=false;
    }
    for(const o of items){
      if(page==='design'||!value)o.locked=page==='design'&&value;
      if(o.type==='seat')o.manual=value;
    }
    saveEdit(value?'Lock':'Unlock',page==='design');
  }
  function assignTo(o){
    guard();
    if(!o)return;
    if(!chosen){
      if(o.type==='seat'&&o.assignedStudentId)chosen=o.assignedStudentId;
      else notify('Choose a student from the list first.');
      return render();
    }
    if(!seatingStudents().some(s=>s.id===chosen))throw Error('Check attendance before assigning this student.');
    const was=assigned(chosen);
    if(was===o){chosen='';return render();}
    if(o.type==='table'){
      const list=E.chairs(room,o);
      if(!list.length)throw Error('Give this table places in Room designer first.');
      const candidates=list.filter(s=>!s.assignedStudentId&&!E.fixed(room,s));
      if(!candidates.length)throw Error('This table has no open places.');
      o=candidates[0];
    }
    if(o.type!=='seat')throw Error('Choose a desk, table or chair.');
    if([o,was].some(p=>p&&E.fixed(room,p)))throw Error('Unlock the seat before moving a student.');
    const other=o.assignedStudentId;
    if(other&&!was&&!window.confirm('Return '+studentDisplay(getStudent(other))+' to the waiting list?'))return;
    const before=new Set(E.alerts(room).map(a=>a.id));
    if(was)was.assignedStudentId=other||null;
    o.assignedStudentId=chosen;
    const warnings=E.alerts(room).filter(a=>!before.has(a.id)&&a.studentIds.some(id=>id===chosen||id===other));
    if(warnings.length&&!window.confirm(warnings.map(w=>w.message).join('\n')+'\nPlace anyway?')){
      room=E.fresh();return render();
    }
    chosen='';saveEdit(other?'Change seats':'Assign student',false);
  }
  function roomSize(){
    const c=room.canvas;
    modal('Room settings',`<p>Use the same units as the furniture. A standard desk is 188 × 130. Set the physical scale under Room measurements.</p>
      <div class="cp-duo">${field('RoomW','Width',c.width,num+' min="400" max="10000"')}${field('RoomH','Depth',c.height,num+' min="300" max="10000"')}</div>
      <label>Front of room<select id="cpFront">${['top','right','bottom','left'].map(v=>option(v,v[0].toUpperCase()+v.slice(1),c.frontSide)).join('')}</select></label>
      ${field('Step','Snap spacing',c.gridSize,num+' min="5" max="80"')}${check('Snap','Snap furniture to grid',c.snap)}
      <div class="cp-actions">${btn('twin','Room measurements','design')}${btn('resize','Apply','check','primary')}</div>`);
  }
  function resize(){
    const c=room.canvas;
    for(const id of ['RoomW','RoomH','Step'])if(!$(id).value||!$(id).reportValidity())throw Error('Check the room dimensions and grid spacing.');
    Object.assign(c,{width:Number($('RoomW').value),height:Number($('RoomH').value),frontSide:$('Front').value,gridSize:Number($('Step').value),snap:$('Snap').checked});
    if(room.objects.length){
      const b=StudioModel.bounds(room.objects);
      if(b.right>c.width+.01||b.bottom>c.height+.01)throw Error('Move items inside the new room before shrinking it.');
    }
    saveEdit('Resize room');dismiss();
  }

  function patternDialog(){
    modal('Place a set of desks',`<p>Pick an arrangement, then tap the floor. The desks stay selected so you can move, rotate or copy them together.</p>
      <label>Arrangement<select id="cpPattern">${Object.entries(StudioModel.patterns).filter(([id])=>id!=='pod').map(([id,name])=>option(id,name,'row')).join('')}</select></label>
      <div class="cp-duo">${field('Quantity','Desks',4,num+' min="2" max="36"')}${field('Angle','Rotation (°)',0,num)}</div>
      <label>Spacing<select id="cpGap">${[16,36,65,110].map((n,i)=>option(n,['Close','Standard','Wide','Extra wide'][i],36)).join('')}</select></label>
      ${btn('armSet','Choose location','move','primary')}`);
  }
  function armSet(){
    const n=Number($('Quantity').value),a=Number($('Angle').value);
    if(!Number.isInteger(n)||n<2||n>36||!Number.isFinite(a))throw Error('Choose 2 to 36 desks and a rotation in degrees.');
    const items=StudioModel.pattern($('Pattern').value,n,Number($('Gap').value));
    StudioModel.turn(items,a%360);
    const b=StudioModel.bounds(items);
    if(b.width>room.canvas.width||b.height>room.canvas.height)throw Error('This set needs more room. Try a different arrangement or fewer desks.');
    select(null);batch=items;armed='set';dismiss();render();
  }
  function placeSet(p){
    guard();
    if(!batch||!StudioModel.place(batch,p,room.canvas))throw Error('This set needs more room.');
    selected=new Set(batch.map(o=>o.id));inspected=batch[0].id;
    for(const item of batch){
      item.zIndex=room.objects.length+1;
      room.objects.push(item);
    }
    batch=null;armed='';saveEdit('Place desks');
  }
  function waitingMatches(){
    const match=rosterMatcher(query),g=state.groups.find(g=>g.id===groupFilter);
    const taken=new Set(seatList().map(s=>s.assignedStudentId));
    return seatingStudents().filter(s=>match(s)&&(!g||g.studentIds.includes(s.id))&&!taken.has(s.id));
  }
  function fillDialog(){
    const list=waitingMatches();
    if(!list.length)throw Error('No waiting students match your filters.');
    const tables=room.objects.filter(o=>o.type==='table'&&E.chairs(room,o).length);
    const spaces=l=>l.filter(s=>!s.assignedStudentId&&!E.fixed(room,s)).length;
    modal('Seat waiting students',`<p>Only these ${list.length} matching students will be seated. Everyone else keeps their place.</p>
      <small>${list.slice(0,12).map(s=>esc(studentDisplay(s))).join(', ')}${list.length>12?' and '+(list.length-12)+' more':''}</small>
      <label>Where should they sit?<select id="cpDestination">
      ${option('','Anywhere · '+spaces(seatList())+' open')}
      ${tables.map(t=>option('t'+t.id,E.title(t)+' · '+spaces(E.chairs(room,t))+' open')).join('')}
      ${room.zones.map(z=>option('z'+z.id,z.name+' · '+spaces(seatList().filter(s=>s.zoneIds.includes(z.id)))+' open')).join('')}
      </select></label><small>Students without a suitable place will stay on the waiting list.</small>
      ${btn('fillNow','Seat students','shuffle','primary')}`);
  }
  function fillNow(){
    guard();
    const dest=$('Destination').value,ids=new Set(waitingMatches().map(s=>s.id));
    const target=new Set(seatList().filter(s=>!dest||'t'+s.tableRef===dest||s.zoneIds.some(z=>'z'+z===dest)).map(s=>s.id));
    const waiting=E.arrange(room,{ids,target});
    if(waiting===ids.size)throw Error('No suitable open places here. Choose another area or check the requirements.');
    chosen='';saveEdit('Seat waiting students',false);dismiss();
    notify((ids.size-waiting)+' placed · '+waiting+' still waiting.');
  }
  function previewMap(){
    const include=$('MapNames').value;
    const copy=deepClone(room);
    if(copy.physicalRoom?.background)copy.physicalRoom.background.visible=false;
    for(const o of copy.objects){
      o.accessible=o.locked=o.manual=false;o.surface='standard';
      if(include==='blank')o.assignedStudentId=null;
      if(!$('MapLabels').checked)o.label='';
    }
    const svg=F.plan(copy,{people:include==='names'?state.students:[],prefix:'output',names:include==='names'});
    $('Map').innerHTML=svg;
    $('Map').querySelector('svg').setAttribute('font-family','Arial, sans-serif');
    $('Map').querySelectorAll('[data-item]').forEach(n=>{n.removeAttribute('data-item');n.removeAttribute('data-kind');});
  }
  function mapDialog(){
    modal('Print the room',`<div class="cp-duo">
      <label>Seat labels<select id="cpMapNames">${option('numbers','Numbers only','numbers')}${option('names','Student names')}${option('blank','Empty room with seat numbers')}</select></label>
      ${check('MapLabels','Furniture labels',true)}</div>
      <div id="cpMap"></div><small>Review the preview before sharing. This copy omits background photos, notes, accessibility tags and locks.</small>
      <div class="cp-actions">${btn('printOptions','All print options')}${btn('saveMap','Download SVG','share')}${btn('printMap','Print / PDF','print','primary')}</div>`);
    $('MapLabels').onchange=$('MapNames').onchange=previewMap;previewMap();
  }
  function printMap(){
    const wrap=document.createElement('div'),style=document.createElement('style');
    wrap.id='cpPrintedRoom';// Unique gradient and pattern IDs keep the printed SVG independent of the hidden preview.
    wrap.innerHTML=$('Map').innerHTML.replaceAll('id="outputcf','id="printcf').replaceAll('url(#outputcf','url(#printcf');
    style.textContent='@page {size:landscape;margin:0.35in}';
    document.body.append(wrap,style);
    const clean=()=>{wrap.remove();style.remove();window.removeEventListener('afterprint',clean);};
    window.addEventListener('afterprint',clean);
    try{window.print();}catch(error){clean();throw error;}
  }


  function action(a){
    if(a==='guest'||a==='back'){
      showCover(a==='guest');
      if(a==='guest')$('Names').focus();else el('welcomeEncryptionKeyInput').focus();
      return;
    }
    if(['teams','one','random'].includes(a))return random(a);
    if(a==='erase'||a==='reload'){
      $('Names').value=a==='erase'?'':seatingStudents().map(s=>studentDisplay(s)).join('\n');
      $('Results').textContent='';$('Names').focus();return;
    }
    if(!live||!visible())return;
    if(a==='dismiss')return dismiss();
    if(a==='menu'){
      drawer=!drawer;root.classList.toggle('cp-open',drawer);
      $('DetailMenu').setAttribute('aria-expanded',String(drawer));
      if(drawer&&detail)root.querySelector('nav .current')?.focus();
      return;
    }
    drawer=false;root.classList.remove('cp-open');$('DetailMenu').setAttribute('aria-expanded','false');
    if(a.startsWith('nav-')){dismiss();if(a==='nav-design'&&start){go('design');return loadLayout('empty');}return go(a.slice(4));}
    if(a.startsWith('advanced-'))return openWorkspace(a.slice(9),a==='advanced-setup'?'overview':'');
    if(a.startsWith('section-'))return openWorkspace('setup',a.slice(8));
    if(a.startsWith('filterTools-')||a==='clearTools'){
      toolGroup=a==='clearTools'?'':a.slice(12);
      if(a==='clearTools')toolQuery='';
      render();root.querySelector('[data-cp="filterTools-'+toolGroup+'"]')?.focus({preventScroll:true});return;
    }
    if(a.startsWith('layout-'))return loadLayout(a.slice(7));
    if(a.startsWith('detach-')){
      const item=room.objects[Number(a.slice(7))];
      if(!item||item.type==='seat'||item.type==='table')return;
      locked(current());item.tableRef='';item.groupId='';select(item);return saveEdit('Detach furniture');
    }
    if(a.startsWith('pick-')){
      const id=state.students[Number(a.slice(5))].id;chosen=id===chosen?'':id;return render();
    }
    if(a.startsWith('edit-'))return openStudentEditModal(state.students[Number(a.slice(5))].id);
    if(a.startsWith('kit-')){armed=armed===a.slice(4)?'':a.slice(4);return render();}
    const native={undo:'undoBtn',redo:'redoBtn',settings:'settingsBtn',lock:'pageLockBtn',export:'openExportSupportBtn',
      newClass:'newClassBtn',renameClass:'renameClassBtn',copyClass:'duplicateClassBtn',deleteClass:'deleteClassBtn'};
    if(native[a]){
      dismiss();el(native[a]).click();
      if(['undo','redo'].includes(a)){reset();refresh();}
      return;
    }
    if(a==='generate')return generateSeating();
    if(a.startsWith('roomTask-'))return openRoomTask(a.slice(9),true);
    if(roomTasks()[a])return openRoomTask(a);
    switch(a){
      case 'print':return mapDialog();
      case 'printMap':return printMap();
      case 'saveMap':return downloadText('Room-plan.svg',$('Map').firstElementChild.outerHTML,'image/svg+xml;charset=utf-8');
      case 'printOptions':dismiss();openWorkspace('share');return el('printBtn').click();
      case 'deskSet':return patternDialog();
      case 'armSet':return armSet();
      case 'fill':return fillDialog();
      case 'fillNow':return fillNow();
      case 'connections':return el('openInteroperabilityV69MenuBtn').click();
      case 'intelligence':
        el('openPlanningToolsBtn').click();
        return document.querySelector('#planningToolsModal [data-intelligence-tab]')?.click();
      case 'snapshot':return el('snapshotQuickBtn').click();
      case 'studio':return RoomStudio.open('build');
      case 'global':return ClassroomWorkflowV53.openGlobalSearch();
      case 'commands':return ProductExperience.openCommandPalette();
      case 'import':dismiss();return openWorkspace('setup','import');
      case 'zones':return openWorkspace('setup','zones');
      case 'split':return TeamBuilder.open();
      case 'groups':return openGroupManagerModal();
      case 'save':return openSaveSetupModal();
      case 'help':return modal('Using the planner',`
        <p><strong>Quick shuffle</strong> works with a temporary list. To save a class, use Students and paste names or import a roster.</p>
        <p><strong>Room designer</strong> lets you drag furniture onto the floor or tap an item and tap its destination. Set a table’s capacity, surface height and access, then apply your changes. Shift-click or use the first toolbar button to select several items.</p>
        <p><strong>Seating chart</strong> lets you choose a student and then a table or desk. Tap two occupied seats to swap. Lock a seat to keep it during shuffles. Filter by grade or group and choose Seat waiting to fill a table or zone.</p>
        <p><strong>Review</strong> shows conflicts and students still waiting. Check that any marked access areas and routes are usable in the room.</p>
        <p>Chairs move with their table. Choose <strong>Attach an item</strong> to bring a nearby plant or other item with it. Detach an item to move it separately.</p>
        <p><strong>Teaching tools</strong> finds tasks by name or topic. Use Room views for grid editing or Seat options for detailed placement. Choose any page in the menu to switch tasks.</p>
        <div class="cp-actions">${btn('guides','Full guides','book')}${btn('dismiss','Done','check','primary')}</div>`);
      case 'guides':dismiss();return openHelpGuideModal();
      case 'today':dismiss();return ClassroomWorkflowV53.openTodayMode();
      case 'plans':return ClassroomWorkflowV53.openSeatingPlans();
      case 'safe':return ModernizationSuite.openSafeShare();
      case 'packs':return window.PlannerPacksV720.open();
      case 'classes':return modal('Manage classes','<p>'+esc(state.classes.find(c=>c.id===state.activeClassId)?.name||'')+'</p><div class="cp-duo">'+btn('newClass','New class','plus','primary')+btn('renameClass','Rename','design')+btn('copyClass','Duplicate','copy')+btn('deleteClass','Delete','trash','cp-danger')+'</div>');
      case 'grid':start=false;return go('chart');
      case 'sample':return loadLayout('teams',true);
      case 'templates':return modal('Choose a layout',layouts(false));
      case 'add':return addNames();
      case 'append':case 'append-assign':return populate(a==='append-assign');
      case 'assign':return shuffleSeats();
      case 'cancel':chosen='';break;
      case 'names':showNames=!showNames;break;
      case 'minus':zoom=Math.max(1,zoom-.25);break;
      case 'plus':zoom=Math.min(4,zoom+.25);break;
      case 'fit':zoom=1;break;
      case 'focus':focus=!focus;break;
      case 'multi':multi=!multi;break;
      case 'clear':select(null);multi=false;break;
      case 'snap':room.canvas.snap=!room.canvas.snap;return saveEdit('Change snap');
      case 'roomSize':return roomSize();
      case 'resize':return resize();
      case 'pin':return pin();
      case 'unseat':{
        const s=assigned(chosen);locked([s]);s.assignedStudentId=null;chosen='';
        return saveEdit('Return to waiting list',false);
      }
      case 'update':return updateObject();
      case 'addLink':return attachmentPicker();
      case 'confirmLink':return attachItems(get(inspected),[room.objects[Number($('Link').value)]]);
      case 'attach':return attachItems(current().find(a=>a.type==='table'),current().filter(a=>a.type!=='table'&&a.type!=='seat'&&!a.tableRef));
      case 'rotate':locked(current());StudioModel.turn(current(),15);adjust(current());return saveEdit('Rotate furniture');
      case 'copy':return duplicate();
      case 'remove':{
        locked(current());
        if(current().some(o=>o.assignedStudentId||o.comment||o.anchorGroupIds?.length))throw Error('Move students or clear comments and reservations first.');
        room.objects=room.objects.filter(o=>!selected.has(o.id));select(null);return saveEdit('Remove furniture');
      }
      case 'zone':return modal('Create zone',field('Zone','Zone name','','maxlength="32" placeholder="Reading group"')+btn('makeZone','Create zone','plus','primary'));
      case 'makeZone':{
        const z=normalizeZoneRecord({name:$('Zone').value},room.zones.length);
        room.zones.push(z);current().filter(o=>o.type==='seat').forEach(o=>o.zoneIds.push(z.id));
        saveEdit('Create zone');dismiss();notify('Zone created. Set preferences in Groups & rules.');return;
      }
    }
    render();
  }


  function run(fn){
    try{return fn();}
    catch(err){
      if(room&&live)room=E.fresh();
      if($('Error')){$('Error').textContent=err.message;$('Error').hidden=false;}
      else notify(err.message);
      if(!(err instanceof Error)||err.name!=='Error')console.error(err);
    }
  }
  function point(e){
    const svg=$('Paper').querySelector('svg');
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const d=room.canvas.snap?room.canvas.gridSize:1;
    return {x:Math.round(p.x/d)*d,y:Math.round(p.y/d)*d};
  }
  function objectAt(target){
    const g=target?.closest?.('#cpPaper [data-item]');
    return g?room.objects[Number(g.dataset.item)]:null;
  }
  let skipClick=false,transfer=null;
  function down(e){
    skipClick=false;
    if(armed||e.button!==0||!live||!e.isPrimary)return;
    const o=objectAt(e.target);
    if(!o)return;
    if(page==='chart'&&o.assignedStudentId){
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,o,moved:false,student:o.assignedStudentId};
      e.target.setPointerCapture(e.pointerId);
      return;
    }
    if(page!=='design')return;
    const extend=multi||e.shiftKey||e.ctrlKey||e.metaKey;
    const items=selected.has(o.id)?current():[...new Set([...(extend?current():[]),...E.linked(room,o)])];
    const ids=new Set(items.map(s=>room.objects.indexOf(s)));
    const nodes=Array.from($('Paper').querySelectorAll('[data-item]')).filter(g=>ids.has(+g.dataset.item)).map(g=>[g,g.getAttribute('transform')]);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,point:point(e),items,nodes,moved:false,o,extend};
    e.target.setPointerCapture(e.pointerId);
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
    if(drag.student){
      if(!drag.moved){
        const tag=document.createElement('div');
        tag.id='cpFloatingName';tag.textContent=studentDisplay(getStudent(drag.student));
        root.append(tag);drag.moved=true;
      }
      const label=$('FloatingName');
      label.style.left=e.clientX+'px';label.style.top=e.clientY+'px';
      root.querySelector('.drop-here')?.classList.remove('drop-here');
      document.elementFromPoint(e.clientX,e.clientY)?.closest('#cpPaper :is([data-kind=seat],[data-kind=table])')?.classList.add('drop-here');
      return;
    }
    const p=point(e);drag.moved=true;
    drag.dx=p.x-drag.point.x;drag.dy=p.y-drag.point.y;
    for(const [g,tr] of drag.nodes)g.setAttribute('transform',`translate(${drag.dx} ${drag.dy}) ${tr}`);
  }
  function up(e){
    if(!drag||drag.id!==e.pointerId)return;
    const d=drag;drag=null;
    if(e.type==='pointercancel'){render();return;}
    if(!d.moved)return;
    skipClick=true;
    if(d.student){
      $('FloatingName')?.remove();
      root.querySelector('.drop-here')?.classList.remove('drop-here');
      const o=objectAt(document.elementFromPoint(e.clientX,e.clientY));
      if(!o||o===d.o)return;
      run(()=>{chosen=d.student;assignTo(o);});
      if(chosen)render();
      return;
    }
    for(const [g,tr] of d.nodes)g.setAttribute('transform',tr);
    run(()=>{
      locked(d.items);selected=new Set(d.items.map(o=>o.id));inspected=E.unit(room,d.o).id;
      StudioModel.move(d.items,d.dx,d.dy);adjust(d.items);saveEdit('Move furniture');
    });
  }
  function click(e){
    const b=e.target.closest('[data-cp]');
    if(b&&b.closest('#classroom,#cpPopover,#cpCover')){
      e.preventDefault();run(()=>action(b.dataset.cp));return;
    }
    if(!live||!e.target.closest('#cpPaper')||skipClick)return;
    const o=objectAt(e.target);
    run(()=>{
      if(page==='design'){
        if(armed==='set')return placeSet(point(e));
        if(armed)return placeObject(armed,point(e));
        select(o,multi||e.shiftKey||e.ctrlKey||e.metaKey);render();
      }else if(o)assignTo(o);
      else{chosen='';render();}
    });
  }
  function drop(e){
    if(!transfer||!e.target.closest('#cpPaper'))return;
    e.preventDefault();e.stopPropagation();
    const data=transfer;transfer=null;
    run(()=>{
      if(data.kit)return placeObject(data.kit,point(e));
      if(!data.id)return;
      const o=objectAt(e.target);
      if(!o)return notify('Drop on a desk, table or chair.');
      chosen=data.id;assignTo(o);
    });
  }
  function key(e){
    if(detail){
      if(e.key==='Escape'&&drawer){action('menu');$('DetailMenu').focus();}
      return;
    }
    if(!live||!visible()||document.querySelector('.modal-backdrop.show')||e.target.closest('textarea,input,select,[contenteditable]'))return;
    if(e.key==='Escape'){reset();render();return;}
    if(page!=='design'||!selected.size)return;
    const shifts={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(!shifts[e.key]&&e.key!=='Delete'&&!(e.key.toLowerCase()==='d'&&(e.metaKey||e.ctrlKey)))return;
    e.preventDefault();e.stopImmediatePropagation();
    run(()=>{
      if(e.key==='Delete')return action('remove');
      if(!shifts[e.key])return duplicate();
      locked(current());
      const d=e.shiftKey?1:room.canvas.gridSize;
      StudioModel.move(current(),...shifts[e.key].map(x=>x*d));adjust(current());saveEdit('Nudge selection');
    });
  }
  function install(){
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
      if($('Status'))$('Status').textContent=el('inlineSaveStatus').textContent;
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
      if(e.target===$('Group')){groupFilter=e.target.value;$('List').innerHTML=studentList();}
      if(e.target===$('Waiting')){onlyWaiting=e.target.checked;$('List').innerHTML=studentList();}
      if(e.target===$('Target')&&e.target.value!=='')assignTo(room.objects[Number(e.target.value)]);
    }));
    root.addEventListener('pointerdown',down);
    root.addEventListener('pointermove',move);
    root.addEventListener('pointercancel',up);
    root.addEventListener('pointerup',up);
    root.addEventListener('dragstart',e=>{
      const b=e.target.closest('[data-kit],[data-pupil]'),o=objectAt(e.target);
      const id=b?.hasAttribute('data-pupil')?state.students[Number(b.dataset.pupil)].id:o?.assignedStudentId;
      if(drag||(!b?.dataset.kit&&!id)){e.preventDefault();return;}
      transfer={kit:b?.dataset.kit,id};e.dataTransfer.effectAllowed='move';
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
      else{showCover();requestAnimationFrame(enter);}
    }).observe(welcome,{attributes:true,attributeFilter:['class']});
    document.body.classList.remove('cp-boot');
    if(visible())enter();
  }
  return {install,conceal,refresh,enter,openWorkspace,showTask,dailyAction};
})();
