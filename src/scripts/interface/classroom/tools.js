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
