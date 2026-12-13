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
