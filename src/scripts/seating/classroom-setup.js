  const exampleNames=names.slice(0,3).map(esc).join('\n');
  function addNames(){
    modal('Add students',`<p>Enter one student per line. Use First Last or Last, First.</p>
      <label>Student names<textarea id="cpPaste" rows="7" placeholder="${exampleNames}" autocomplete="off"></textarea></label>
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
