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
    const titles={chart:count?'Choose a student, then a desk or table.':'Add your class, then assign seats or shuffle.',design:'Drag furniture into place. Select a piece to customize it.',students:'Manage your roster, grades and individual seating needs.',groups:'Organize students and define where they can sit.',shuffle:'Randomize seats, make groups or pick one name.',review:'Check placements against the class rules.',tools:page==='tools'?esc(activeClassName())+' · '+esc(dailySummary().today):'',share:'Choose what to include and who will see it.'};
    let commands='';
    if(start&&page==='chart')commands=btn('import','Import roster','share')+btn('add','Add students','plus','primary');
    else if(page==='chart')commands=btn('seatTools','Seat options','list')+ib('undo','undo','Undo',!uiState.undoStack.length)+ib('redo','redo','Redo',!uiState.redoStack.length)+ib('print','print','Print chart')+
      '<div class="cp-seat-controls">'+fillControl('FillOrder')+btn(count?'assign':'add',count?'Shuffle seats':'Add students',count?'shuffle':'plus','primary')+'</div>';
    else if(page==='design')commands=btn('roomTools','Room tools','tools')+ib('advanced-room','design','Advanced room editor')+ib('undo','undo','Undo',!uiState.undoStack.length)+ib('redo','redo','Redo',!uiState.redoStack.length)+btn('templates','Layouts','logo')+btn('nav-chart','Done','check','primary');
    else if(page==='students')commands=btn('directory','Directory','search')+btn('section-students','Roster tools','list')+btn('import','Import','share')+btn('add','Add students','plus','primary');
    else if(page==='groups')commands=btn('section-manager','Groups & zones','move')+btn('split','Split into groups','groups','primary');
    else if(page==='tools')commands=btn('global','Find records','search')+btn('commands','Commands','tools');
    else if(page==='review')commands=btn('intelligence','Planning tools','tools')+btn('advanced-review','Full report','review')+btn('generate','Compare plans','shuffle','primary');
    return `<div class="cp-heading"><div><h1>${start&&page==='chart'?'Your classroom':pages[page]}</h1><p>${start&&page==='chart'?'Choose a layout or start with a roster. Open an existing class from My classrooms.':titles[page]}</p></div><div class="cp-actions">${btn('guide','Guide me','book','cp-guide')}${commands}</div></div>`;
  }
  function switchFile(mobile=false){
    const scope=WorkspaceSwitcher.current();
    const current=scope+' · '+activeClassName();
    const name=googleDriveConfig().fileName;
    const title=esc(['Switch file',current,name].filter(Boolean).join(' · '));
    const label=mobile?esc(current):'Switch file';
    const badge=mobile?'':'<span class="cp-file-scope">'+scope+'</span>';
    return `<button type="button" class="cp-switch-file" data-cp="switch-file" aria-haspopup="dialog" aria-controls="googleDriveFileModal" title="${title}" aria-label="${title}"><span>${label}</span>${badge}${icon('down')}</button>`;
  }
  function nav(){
    const areas={tools:'Today',students:'Students',design:'Classroom',chart:'Seating',share:'Share'};
    const link=k=>btn('nav-'+k,areas[k]||pages[k],k,k===page?'current':'',(k===page?'aria-current="page" ':'')+(k==='tools'?'id="cpToolkit"':''));
    return `<div class="cp-mast">${btn('menu','','menu','cp-square','aria-label="Menu" aria-expanded="'+drawer+'" aria-controls="cpAreas"')}<div class="cp-mobile-title">${switchFile(true)}<small id="cpMobileStatus">${esc(el('inlineSaveStatus')?.textContent||'')}</small></div>${ib('save','save','Save & backup')}</div>
      <div id="cpBackdrop" data-cp="menu"></div>
      <aside class="cp-rail">${brand}
        ${btn('home','My classrooms','logo','cp-home')}
        ${switchFile()}
        ${detail?'<div class="cp-dock-slot"></div>':`<div class="cp-class"><label for="cpClass">Current class</label><select id="cpClass">${state.classes.filter(c=>!c.archived||c.id===state.activeClassId).map(c=>option(c.id,c.name,state.activeClassId)).join('')}</select>${ib('classes','settings','Manage classes')}</div>`}
        ${googleDriveConfig().fileId && pageSettings().preferredStorage==='googleDrive' ? `<button id="driveTeamStatus" type="button" aria-haspopup="dialog" aria-describedby="driveTeamContext" title="${esc(googleDriveConfig().fileName || 'Work together in Drive')}">
          ${icon('cloud')}<span id="driveSyncLabel" role="status">${esc(uiState.driveSyncLabel || 'Google Drive')}</span>${icon('right')}
          <span id="driveTeamContext" hidden>${esc(uiState.driveFileGroup || 'Google Drive')} <span id="driveTeamActivity">${esc(uiState.driveTeamStatus || '')}</span></span></button>` : ''}
        <nav aria-label="Classroom areas" id="cpAreas">${Object.keys(areas).map(link).join('')}${btn('settings','Settings','settings')}</nav>
        <nav aria-label="Shortcuts" class="cp-shortcuts">
          ${page==='tools'?'':btn('commands','Find tools · Ctrl+K','search')}
          ${WorkspaceOptions.simple()?'':link('groups')+link('shuffle')+link('review')}
        </nav>
        <div class="cp-end">${btn('help','Help & guides','help')}
        <div class="cp-rule"></div>${btn('save','Save & backup','save')}<small role="status" id="cpStatus">${esc(el('inlineSaveStatus')?.textContent||'')}</small>${btn('lock','Lock planner','lock')}${btn('logout','Log out','logout')}</div>
      </aside>`;
  }
  function layouts(initial){
    const list=[['teams','Table groups','6 tables · 24 places'],['rows','Individual desks','4 rows · 24 desks'],['mixed','Mixed seating','12 desks · 3 tables'],['circle','Discussion circle','16 desks'],['empty','Empty room','Start from scratch']];
    return `<div class="cp-layouts">${list.map(([id,name,hint])=>`<button type="button" data-cp="layout-${id}"><div>${F.plan(E.template(id),{prefix:'p'+id})}</div><strong>${name}</strong><small>${hint}</small></button>`).join('')}
      ${initial?'<button type="button" data-cp="sample"><div>'+F.plan(E.template('teams'),{prefix:'sample'})+'</div><strong>Try a sample class</strong><small>24 fictional students</small></button>':''}</div>`;
  }
  function dashboard(){
    return `<div class="cp-panel cp-welcome"><div class="cp-between"><h2>Start with a room</h2>${btn('nav-shuffle','Quick shuffle','shuffle')}</div>${layouts(!state.students.length)}</div>`;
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
    const message=page==='design'?(armed?'Tap inside the room to place '+(armed==='set'?batch.length+' desks':StudioModel.furniture(armed)?.[0]||"item"):hits.size?hits.size+' overlapping items':selected.size?count:'Select furniture or drag to move'):(chosen?'Placing '+studentDisplay(getStudent(chosen)||{}) : alerts.length?alerts.length+' seating alert'+(alerts.length===1?'':'s'):'Select a student or an occupied seat');
    return `<div class="cp-board cp-panel">
      <div class="cp-bar">${page==='design'?ib('multi','multi','Select multiple items')+ib('rotate','rotate','Rotate 15°',!selected.size)+ib('copy','copy','Duplicate',!selected.size)+ib('remove','trash','Remove',!selected.size)+ib('snap','logo','Snap to grid'):btn('nav-design','Edit room','design')+btn('names',showNames?'Names':'Numbers','eye')}
        <b></b>${ib('minus','minus','Zoom out',zoom<=1)}${btn('fit',Math.round(zoom*100)+'%',null,'cp-pct','title="Fit room"')}${ib('plus','plus','Zoom in',zoom>=4)}${ib('focus','fit',focus?'Restore panels':'Expand room')}
      </div>
      <div id="cpViewport"><div id="cpPaper" style="width:${zoom*100}%;height:${zoom*100}%">
        ${F.plan(room,{people,selected,selectedStudent:chosen||(page==='chart'?NeedsPlacement.highlight():''),names:showNames,hits,design:page==='design'})}</div></div>
      <div class="cp-foot"><span>${esc(message)}</span>${page==='chart'?btn('nav-review','Review','review'):btn('clear','Deselect','close')}</div></div>`;
  }
