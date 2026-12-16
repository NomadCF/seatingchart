  function waitingMatches(){
    const match=rosterMatcher(query),g=state.groups.find(g=>g.id===groupFilter);
    const taken=new Set(seatList().map(s=>s.assignedStudentId));
    return seatingStudents().filter(s=>match(s)&&(!g||g.studentIds.includes(s.id))&&!taken.has(s.id));
  }
  function fillDialog(){
    const list=waitingMatches();
    if(!list.length)throw Error('No waiting students match your filters.');
    const tables=room.objects.filter(o=>o.type==='table'&&E.chairs(room,o).length);
    const held=FillOrder.heldIds();
    const spaces=l=>l.filter(s=>!s.assignedStudentId&&!E.fixed(room,s)&&!held.has(s.id)).length;
    modal('Seat waiting students',`<p>Only these ${list.length} matching students will be seated. Everyone else keeps their place.</p>
      <small>${list.slice(0,12).map(s=>esc(studentDisplay(s))).join(', ')}${list.length>12?' and '+(list.length-12)+' more':''}</small>
      <label>Where should they sit?<select id="cpDestination">
      ${option('','Anywhere · '+spaces(seatList())+' open')}
      ${tables.map(t=>option('t'+t.id,E.title(t)+' · '+spaces(E.chairs(room,t))+' open')).join('')}
      ${room.zones.map(z=>option('z'+z.id,z.name+' · '+spaces(seatList().filter(s=>s.zoneIds.includes(z.id)))+' open')).join('')}
      </select></label>
      ${fillControl('WaitingFillOrder','Fill order for this placement only')}
      <small>Needs, restrictions and locks come first. Students without a suitable place will stay on the waiting list.</small>
      ${btn('fillNow','Seat students','shuffle','primary')}`);
  }
  function fillNow(){
    guard();
    const select=$('WaitingFillOrder');
    ClassroomState.assertCurrent(select.dataset.version,'seating');
    const dest=$('Destination').value,ids=new Set(waitingMatches().map(s=>s.id));
    const target=new Set(seatList().filter(s=>!dest||'t'+s.tableRef===dest||s.zoneIds.some(z=>'z'+z===dest)).map(s=>s.id));
    const waiting=E.arrange(room,{ids,target},null,select.value);
    if(waiting===ids.size)throw Error('No suitable open places here. Choose another area or check the requirements.');
    chosen='';saveEdit('Seat waiting students',false);dismiss();
    notify((ids.size-waiting)+' placed · '+waiting+' still waiting.');
  }
