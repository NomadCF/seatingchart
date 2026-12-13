const LessonPlans=(()=>{
  function normalize(list){
    return (Array.isArray(list)?list:[]).filter(l=>l?.name&&Array.isArray(l.items)).slice(0,12).map(l=>({
      name:String(l.name).slice(0,60),note:String(l.note||'').slice(0,500),jobs:String(l.jobs||'').slice(0,300),
      items:l.items.filter(o=>o?.id&&[o.x,o.y,o.rotation].every(Number.isFinite)).map(o=>({
        id:String(o.id),x:o.x,y:o.y,rotation:o.rotation,type:String(o.type),student:o.student?String(o.student):null
      }))
    }));
  }
  function capture(name,note){
    if(!name.trim())throw Error('Name this setup.');
    if(state.todaySession?.active||activeClassRecord().temporarySeats)throw Error('End attendance and temporary seating before capturing regular seats.');
    const items=ClassroomEngine.fresh().objects.map(o=>({id:o.id,type:o.type,x:o.x,y:o.y,rotation:o.rotation,student:o.assignedStudentId}));
    return normalize([{name:name.trim(),note,jobs:DailyClass.normalize(activeClassRecord().daily).jobs,items}])[0];
  }
  function preview(plan){
    const E=ClassroomEngine,room=E.fresh(),cls=activeClassRecord();
    if(!['seating','setup','room'].every(k=>SharedDriveCollaborationV64.currentUserCanEdit(k))||!CrossTabCoordinator.canWrite({announce:false})||uiState.pageLocked||uiState.visibilityMode)throw Error('Editing access required.');
    if(cls.temporarySeats)throw Error('End temporary seating first.');
    const places=new Map(plan.items.map(o=>[o.id,o])),roster=new Set(seatingStudents().map(s=>s.id)),enrolled=new Set(state.students.map(s=>s.id));
    let moved=false;
    if(places.size!==room.objects.length)throw Error('Furniture changed. Capture a new setup.');
    for(const o of room.objects){
      const item=places.get(o.id);
      if(!item||item.type!==o.type||item.student&&!enrolled.has(item.student))throw Error('Furniture or enrollment changed. Review the setup.');
      const student=roster.has(item.student)?item.student:null;
      const shift=item.x!==o.x||item.y!==o.y||item.rotation!==o.rotation;
      if(E.fixed(room,o)&&(shift||o.type==='seat'&&student!==(o.assignedStudentId||null)))throw Error('A locked item would change. Check the room.');
      if(shift)moved=true;
      Object.assign(o,{x:item.x,y:item.y,rotation:item.rotation});
      if(o.type==='seat')o.assignedStudentId=student;
    }
    const assigned=new Set(E.seats(room).map(o=>o.assignedStudentId));
    if(E.seats(state.freeformLayout).some(s=>roster.has(s.assignedStudentId)&&!assigned.has(s.assignedStudentId)))throw Error('A seated student would lose their place. Review the setup.');
    if(E.alerts(room).some(a=>a.severity==='bad'))throw Error('Current requirements conflict with this setup. Review seating first.');
    if(moved&&cls.roomLink)throw Error('Use the shared room designer to change furniture across periods first.');
    ClassroomState.validateRoom(room,moved);
    return {room,moved};
  }
  function apply(plan,keepJobs=false){
    const {room,moved}=preview(plan),cls=activeClassRecord();
    ClassroomEngine.commit(room,'Apply lesson setup',moved);
    if(!keepJobs)cls.daily={...DailyClass.normalize(cls.daily),jobs:plan.jobs};
    scheduleLinkedAutoSave('lesson');
  }
  function open(){
    const cls=activeClassRecord(),list=cls.lessons||[],esc=escapeHtml,version=ClassroomState.stamp();
    ClassroomHome.panel('Lesson setups',`
      <p>Save positions, assignments and job names. Applying keeps current attendance, groups, rules and locks. Use Undo to return.</p>
      <label>Setup name<input id="lessonName" maxlength="60" placeholder="Independent reading"></label>
      <label>Instructions and equipment<textarea id="lessonNote" maxlength="500"></textarea></label>
      <button data-hub="saveLesson">Capture setup</button>
      ${list.map((l,i)=>'<article><h3>'+esc(l.name)+'</h3><p>'+esc(l.note)+'</p><p>Jobs · '+esc(l.jobs)+'</p><div class="hubBar"><button data-hub="useLesson" data-i="'+i+'">Review setup</button><button data-hub="deleteLesson" data-i="'+i+'">Remove</button></div></article>').join('')}`,(a,b)=>{
        ClassroomState.assertCurrent(version,'setup');
        if(cls!==activeClassRecord())throw Error('Reopen lesson setups.');
        const index=Number(b.dataset.i);
        if(a==='useLesson'){
          const plan=list[index],current=DailyClass.normalize(cls.daily).jobs;
          const trial=preview(plan);
          ClassroomHome.panel('Review lesson setup',`
            <h3>${esc(plan.name)}</h3><p>${esc(plan.note)}</p>
            <p>${esc(ClassroomState.impact(trial.room))}</p>
            <p>Attendance, groups and needs stay current. Use Undo to return to this arrangement.</p>
            <p>Current jobs · ${esc(current)}</p>
            ${current!==plan.jobs?'<p>Saved jobs · '+esc(plan.jobs)+'</p><label><input type="checkbox" id="applyLessonJobs"> Replace current jobs with the saved list</label>':''}
            <div class="hubBar"><button data-hub="applyLesson">Apply setup</button><button class="secondary" data-hub="back">Back</button></div>`,action=>{
              if(action==='back')return open();
              ClassroomState.assertCurrent(version,'setup');
              apply(plan,!el('applyLessonJobs')?.checked);ClassroomHome.close();
            });
          return;
        }
        if(a==='saveLesson'){
          if(list.length>=12)throw Error('Remove a setup first. Maximum 12.');
          const plan=capture(el('lessonName').value,el('lessonNote').value);
          ClassroomState.change(version,'setup','Save lesson',()=>cls.lessons=[...list,plan]);
        }else ClassroomState.change(version,'setup','Remove lesson',()=>cls.lessons=list.filter((_,i)=>i!==index));
        open();
      });
  }
  return {open,normalize,capture,preview,apply};
})();
