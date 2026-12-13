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
    const blocked=warnings.find(w=>w.severity==='bad');
    if(blocked){room=E.fresh();render();throw Error(blocked.message);}
    if(warnings.length&&!window.confirm(warnings.map(w=>w.message).join('\n')+'\nPlace anyway?')){
      room=E.fresh();return render();
    }
    chosen='';saveEdit(other?'Change seats':'Assign student',false);
  }
