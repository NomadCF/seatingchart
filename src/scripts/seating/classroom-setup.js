  const exampleNames=names.slice(0,3).map(esc).join('\n');
  function fillControl(id,label='Fill order'){
    const order=FillOrder.current();
    return `<label class="cp-fill-order">${label}<select id="cp${id}" data-version="${ClassroomState.stamp()}"
      title="Student needs, restrictions and locked seats take priority over fill order.">
      ${FillOrder.options.map(([key,name])=>option(key,name,order)).join('')}</select></label>`;
  }
  function seatOptions(){
    toolMenu('Seat options',['today','plans','generate','section-requirements','needOrder','nav-review','clearSeats'],
      `${fillControl('MenuFillOrder','Fill order for this class')}
      <p>Choose the order for future placements. Student needs, restrictions and locks take priority.</p>
      <small>Fill from the front or back one row at a time. Every other seat skips alternate desks in each row and uses them if needed.</small>`);
    const select=$('MenuFillOrder');
    select.onchange=()=>run(()=>saveFillOrder(select));
  }
  function saveFillOrder(select){
    const order=FillOrder.normalize(select.value);
    try{
      guard();
      ClassroomState.change(select.dataset.version,'seating','Change seat fill order',()=>activeClassRecord().fillOrder=order);
    }finally{
      select.value=FillOrder.current();
    }
    render();
    if(select===$('MenuFillOrder'))select.dataset.version=ClassroomState.stamp();
    else $('FillOrder')?.focus({preventScroll:true});
    notify(FillOrder.label()+' saved for this class. Current seats are unchanged. Needs and locks come first.');
  }
  function addNames(){
    modal('Add students',`<p>Enter one student per line. Use First Last or Last, First.</p>
      <label>Student names<textarea id="cpPaste" rows="7" placeholder="${exampleNames}" autocomplete="off"></textarea></label>
      ${field('Grade','Grade for this list (optional)','','maxlength="30"')}
      ${fillControl('AddFillOrder','Fill order for Add & seat only')}
      <small>Add & seat shuffles all unlocked seats. Student needs and restrictions come first.</small>
      <div class="cp-actions">${btn('import','Import file','share')}${btn('append','Add only')}${btn('append-assign','Add & seat','shuffle','primary')}</div>`);
  }
  function parseStudent(name,grade){
    const parts=name.split(/\s+/),comma=name.indexOf(',');
    return normalizeStudent(comma>=0?{firstName:name.slice(comma+1),lastName:name.slice(0,comma),grade}:
      {firstName:parts.shift(),lastName:parts.join(' '),grade});
  }
  function populate(auto){
    guard();
    const select=$('AddFillOrder');
    ClassroomState.assertCurrent(select.dataset.version,'setup');
    const next=listNames('Paste').map(n=>parseStudent(n,$('Grade').value)).filter(s=>s.firstName||s.lastName);
    if(!next.length)throw Error('Enter at least one name.');
    const l=start?E.template('rows',Math.max(6,Math.min(next.length,240))):room;
    E.commit(l,'Add students',start,next);
    start=false;
    dismiss();renderAll();go('chart');
    if(auto)shuffleSeats(select.value);
  }
  function shuffleSeats(order=FillOrder.current()){
    guard();
    ClassroomState.assertCurrent($('FillOrder').dataset.version,'seating');
    if(!seatList().length)throw Error('Add desks or tables in Room designer first.');
    const waiting=E.arrange(room,null,null,order);
    E.commit(room,'Shuffle seats');
    const checks=E.alerts(room).length,{gaps,overflow}=FillOrder.exceptions(room,order);
    const message=[waiting?waiting+' waiting for a suitable place.':'Seats shuffled.'];
    if(gaps)message.push(gaps+' earlier '+(gaps===1?'seat left open':'seats left open')+' to respect needs, restrictions or locks.');
    if(overflow)message.push('Used '+overflow+' skipped '+(overflow===1?'seat':'seats')+' for student needs, locks or limited space.');
    if(checks)message.push('Review '+checks+' seating alerts.');
    chosen='';render();
    notify(message.join(' '));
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
