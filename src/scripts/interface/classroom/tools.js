  const roomTasks=()=>({twin:window.ClassroomDigitalTwinV700,activities:window.ActivityLayoutsV701,rotations:window.StationRotationsV702,test:window.TestingModeV703});
  function openRoomTask(key){
    dismiss();
    const tool=roomTasks()[key];
    if(key==='test'&&!seatList().length)
      return emptyTask('Add places to test','Add desks or tables to preview student spacing.','nav-design','Open room designer','design');
    tool.open();
  }
  function cards(items,summary={}){
    return '<div class="cp-cards">'+items.map(([action,label,note,k])=>btn(action,`<div><strong>${label}</strong><small>${note}</small>${summary[action]?`<span class="cp-task-status">${esc(summary[action])}</span>`:''}</div>`,k,'cp-tile')).join('')+'</div>';
  }
  function other(){
    if(page==='shuffle')return '<div class="cp-panel cp-fill">'+quick()+'</div>';
    if(page==='students')return stats()+students();
    if(page==='groups')return cards([
      ['section-rules','Edit group rules','Keep students together, apart or near a fixture.','groups'],
      ['zones','Seating zones','Define areas, reserve places and assign groups.','design'],
      ['section-requirements','Student needs','Review access, height, distance and preferences.','students']
    ])+`<div class="cp-panel cp-fill"><h2>Class groups</h2>${state.groups.map(g=>`<div class="cp-line"><strong>${esc(g.name)}</strong><small>${esc(typeLabel(g.type))} · ${g.studentIds.length} students</small><p>${g.studentIds.map(getStudent).filter(Boolean).map(s=>esc(studentDisplay(s))).join(', ')}</p></div>`).join('')||'<p>Split the class into smaller groups or create a group to set a seating rule.</p>'}
      <h2>Zones</h2>${room.zones.map(z=>`<p>${esc(z.name)} · ${seatList().filter(s=>s.zoneIds.includes(z.id)).length} places</p>`).join('')||'<p>Select desks or tables in Room designer and choose Create zone.</p>'}</div>`;
    if(page==='review'){
      const waiting=seatingStudents().filter(s=>!assigned(s.id)),alerts=E.alerts(room);
      return stats()+`<div class="cp-panel cp-fill"><div class="cp-between"><h2>Waiting · ${waiting.length}</h2>${btn('nav-chart','Assign seats','chart')}</div>
        ${btn('seatReview','Preview repairs & alternatives','review')}
        <p>${waiting.map(s=>esc(studentDisplay(s))).join(', ')||'No students waiting.'}</p>
        <h2>Seating checks · ${alerts.length}</h2>${alerts.map(a=>`<p class="cp-line">${esc(a.message)}</p>`).join('')||'<p>No conflicts found for seated students.</p>'}
        <div class="cp-between"><h2>Room check</h2>${btn('nav-design','Edit room','design')}</div>
        <p>${E.hits(room).size} items overlap. Check walking space and accessibility in the actual classroom.</p></div>`;
    }
    if(page==='share')return '<div data-drive-signin><button type="button" data-cp="drive-connect" class="secondary">Connect Google Drive</button> Sign in here to open a classroom without uploading your planner.</div>'+cards([
      ['audience','Project & substitute','Preview a separate window or encrypted copy.','share'],
      ['drive-shared','Open a shared classroom','Find a Drive invitation by owner, browse shared files or paste a link.','share'],
      ['drive-files','Drive classrooms','Open your own saves or browse all accessible files.','save'],
      ['drive-copy','Share a classroom copy','Create a separate file for selected classes with its own password. Personal settings stay private.','copy'],
      ['drive-invite','Share workspace','Invite people to every class in this file or manage existing access.','share'],
      ['team-log','History & team activity','See who changed this class, review moves or leave a comment.','list'],
      ['drive-team','Work together','Follow saved changes, see editors or review a conflict.','share'],
      ...(APP_CONFIG.district.rosterPrint?[['rollCall','Emergency roster','Check names, attendance marks and guests.','list']]:[]),
      ['print','Print the room','Save the floor plan as SVG or print a copy.','print'],
      ['printOptions','All print options','Choose student details or prepare substitute notes.','list'],
      ['safe','Safe sharing','Review fields and select a sharing preset.','share'],
      ['export','Export data','Save lists, reports or images.','list'],
      ['advanced-share','Presentation & collaboration','Show the chart to students or work with colleagues.','tools']
    ]);
    return toolsPage();
  }
  const directories=[
    ['Daily tasks',[
      ['today','Attendance','Mark absences, add guests and save notes.','students','today present guest'],
      ['plans','Seating plans','Save, compare or restore a plan.','chart','history versions'],
      ['generate','Generate seating','Compare seat assignments against your rules.','shuffle','random shuffle seats'],
      ['lessons','Lesson setups','Recall seating, jobs and lesson instructions.','book','activities lessons modes'],
      ['activities','Activity layouts','Switch the room for a new activity.','logo','lesson arrangements'],
      ['rotations','Station rotations','Build teams and time each round.','rotate','rotation timer'],
      ['test','Testing mode','Check seat spacing for exams.','review','test spacing assessment']
    ]],
    ['Class & students',[
      ['daily','Daily classroom','Partners, jobs, desk labels and substitute sheets.','list','display spotlight'],
      ['directory','Student directory','Review profiles, links, needs and transfers.','students','person enrollments transfer'],
      ['periods','Periods & schedules','Link rooms, start a school year or rotate seats.','room','rollover temporary history calendar fairness school year quarter trimester semester schedule rotation'],
      ['import','Import roster','Map columns and reconcile changes.','share','csv upload student file'],
      ['section-students','Roster tools','Search by grade, edit or archive students.','students','pupil names filters'],
      ['section-requirements','Student needs','Review individual seating requirements.','review','ada height accessible accommodation preferences'],
      ['needOrder','Seating priorities','Choose which student preferences come first in this class.','list','rank needs priority order teacher side'],
      ['section-rules','Groups & rules','Keep students together or apart.','groups','separate proximity'],
      ['section-manager','Groups & zones','Drag students into groups and areas.','move','membership'],
      ['split','Split into groups','Create teams and subgroups.','shuffle','divide'],
      ['section-review','Review setup','Check roster issues, room capacity and next steps.','check','class setup overview progress duplicates'],
      ['classes','Manage classes','Create, rename or reuse a class.','copy','delete duplicate rollover archive term quarter trimester semester reuse'],
      ['connections','Roster connections','Import OneRoster, Microsoft Education or SIS data.','share','excel csv district'],
      ['nav-shuffle','Quick shuffle','Pick a name, seats or teams.','shuffle','random selector'],
      ['add','Add students','Paste names or start a new list.','plus','new class list']
    ]],
    ['Room & seating',[
      ['studio','Arrange a draft','Try alignments, desk patterns and pods before applying them.','logo','studio build pods table'],
      ['savedRooms','Saved rooms','Reuse room templates across classes.','copy','save template restore'],
      ['presets','Furniture sets','Add grouped furniture in Room designer.','design','lab pods testing presets'],
      ['clearances','Furniture clearances','Compare wall and furniture gaps in four units.','review','spacing distance'],
      ['library','Design library','Import and share encrypted item designs.','design','furniture art'],
      ['audit','Room audit','Check furniture spacing and room issues.','review','overlap access'],
      ['zones','Seating zones','Reserve areas and assign groups.','chart','locations'],
      ['twin','Room measurements','Set dimensions and check clearances.','design','digital twin ada accessibility'],
      ['advanced-review','Seating report','Check rules, conflicts and placements.','review','review insights analysis'],
      ['intelligence','Classroom Intelligence','Explore scenarios and repair conflicts.','tools','planning tools insights'],
      ['nav-design','Room designer','Move and attach furniture to tables.','design','rotate layout floor plan desk table preset wall furniture'],
      ['nav-chart','Seating chart','Place, lock or swap students directly.','chart','manual assignments seats']
    ]],
    ['Save & share',[
      ['advanced-share','Print & share','Present your chart or work together.','share','presentation collaboration drive'],
      ['printOptions','Print options','Choose details and substitute notes.','print','pdf'],
      ['safe','Safe sharing','Review fields before sharing.','eye','privacy redaction'],
      ['export','Export data','Download lists, reports and images.','list','csv png'],
      ['save','Save & backup','Save to this device, a file or Drive.','save','restore encrypted load'],
      ['snapshot','Take a snapshot','Create a restore point for this class.','copy','history recovery'],
      ['packs','Planner packs','Reuse activities and classroom resources.','book','templates'],
      ['workspace','Workspace options','Change appearance and pin shortcuts.','settings','compact contrast'],
      ['recovery','Data & recovery','Compare backups and manage local copies.','save','retention restore privacy'],
      ['settings','Settings','Manage defaults, security and storage.','settings','preferences password'],
      ['guides','Guides & shortcuts','Explore step-by-step help.','help','tutorial']
    ]]
  ];
  // Menus, Teaching tools and the help index use one action directory.
  const entries=new Map(directories.flatMap(([,tools])=>tools).map(entry=>[entry[0],entry]));
  function toolMenu(title,actions,intro=''){
    const local={
      roomSize:['Room settings','Change room size and the front of the classroom.','settings'],
      deskSet:['Add a set of desks','Choose a pattern and place it on the floor.','plus'],
      'nav-review':['Review','Check seating needs, conflicts and students still waiting.','review'],
      clearSeats:['Clear assignments','Return students to the waiting list.','close']
    };
    modal(title,'<div class="cp-menu-tools">'+intro+cards(actions.map(id=>entries.get(id)||[id,...local[id]]))+'</div>');
  }
  // These are views of the same actions. Opening a view never creates a class
  // or applies a change. The regular tools still own previews and permissions.
  const routines={
    week:['This week','Prepare lessons and groups',[
      'plans','lessons','split','section-rules','rotations','generate'
    ]],
    month:['This month','Review seating and records',[
      'snapshot','directory','section-requirements','advanced-review','periods','audit','save','recovery'
    ]],
    term:['New term','Start a quarter, trimester or semester',[
      'save','reuseClass','periods','import','section-review','section-requirements','section-manager','generate'
    ]],
    year:['New year','Start a school year',[
      'save','periods','import','section-review','section-requirements','nav-design','generate','printOptions'
    ]]
  };
  function taskSummary(){
    const cls=activeClassRecord();
    return {...dailySummary(),
      periods:toolGroup==='year'?'Choose Start new year for an independent room.':
        toolGroup==='term'?'Create a linked period to share furniture only.':
        cls?.nextRotation?'Next rotation · '+cls.nextRotation:'Review seat rotation and fairness.',
      save:['term','year'].includes(toolGroup)?'Back up the current class before moving on.':'',
      import:['term','year'].includes(toolGroup)?'Check the active class before importing.':'',
      'section-review':quantity(ClassroomState.roster('enrolled').length,'enrolled student')
    };
  }
  function toolResults(){
    const query=toolQuery.toLowerCase().trim(),words=query.split(/\s+/);
    const summary=taskSummary();
    const matches=(item,scope)=>words.every(word=>[scope,item[1],item[2],item[4]].join(' ').toLowerCase().includes(word));
    const section=(title,items)=>items.length?`<section class="cp-panel cp-directory"><h2>${title}</h2>${cards(items,summary)}</section>`:'';
    const routine=routines[toolGroup];
    let content='';
    if(routine){
      const [label,title,keys]=routine;
      const reuse=['reuseClass','Reuse a class','Set the year and term, then choose which records to carry over.','copy','quarter semester trimester archive'];
      const items=keys.map(k=>k==='reuseClass'?reuse:entries.get(k)).filter(item=>matches(item,label+' '+title));
      content=section(title,items);
    }else{
      const pinned=new Set(query||toolGroup?[]:WorkspaceOptions.pins());
      content=section('Shortcuts',[...pinned].map(k=>entries.get(k)).filter(Boolean));
      for(const [index,[name,items]] of directories.entries()){
        if(toolGroup&&toolGroup!==String(index))continue;
        content+=section(name,items.filter(item=>!pinned.has(item[0])&&matches(item,name)));
      }
    }
    return content||`<div class="cp-panel cp-fill"><h2>No matching tools</h2><p>Try a shorter word or browse every category.</p>${btn('clearTools','Reset search','search')}</div>`;
  }
  function toolsPage(){
    const filter=(key,label)=>btn('filterTools-'+key,label,'','',`aria-pressed="${toolGroup===key}" aria-controls="cpToolList"`);
    const subjects=directories.slice(1).map(([name],i)=>filter(String(i+1),name)).join('');
    const times=Object.entries(routines).map(([key,[label]])=>filter(key,label)).join('');
    return `<div class="cp-panel cp-tool-filters">
      ${find('ToolSearch','Search tools, e.g. grade or testing')}
      <div class="cp-actions" role="group" aria-label="Browse by topic">${filter('','Everything')}${subjects}</div>
      <div class="cp-actions cp-routines" role="group" aria-label="Browse by schedule">${filter('0',directories[0][0])}${times}</div>
    </div><div id="cpToolList" aria-live="polite">${toolResults()}</div>`;
  }
