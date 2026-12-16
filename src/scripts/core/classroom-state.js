const ClassroomState=(()=>{
  function roster(scope='present'){
    const session=state.todaySession||{},active=todaySessionActive();
    const guests=new Set(session.guestStudentIds),absent=new Set(session.absentStudentIds);
    return state.students.filter(s=>!s.archived&&
      (!(s.todayGuest||guests.has(s.id))||(scope!=='enrolled'&&active&&guests.has(s.id)))&&
      (scope!=='present'||!active||!absent.has(s.id)));
  }
  function independent(cls,name){
    const copy=normalizeClassRecord({...deepClone(cls),id:uid('class'),name,roomLink:'',roomRevision:0,
      teamLog:[],teamReservation:null,itemHolds:[],bell:null,daily:null,rotationDays:0,
      rotationHistory:[],temporarySeats:null,nextRotation:'',snapshots:[],archived:false});
    const guests=new Set(copy.todaySession.guestStudentIds);
    copy.students=copy.students.filter(s=>!s.todayGuest&&!guests.has(s.id));
    for(const s of [...copy.students,...copy.rosterArchive])s.personKey='';
    const ids=new Set(copy.students.map(s=>s.id)),master=copy.todaySession.masterAssignments;
    const seats=new Map((Array.isArray(master?.__freeform)?master.__freeform:[]).map(o=>[o.id,o]));
    function reset(o,saved){
      if(saved){o.assignedStudentId=saved.assignedStudentId;o.manual=!!saved.manual;}
      if(!ids.has(o.assignedStudentId)){o.assignedStudentId=null;o.manual=false;}
    }
    for(const [key,o] of Object.entries(copy.cells))reset(o,master?.[key]);
    for(const o of copy.freeformLayout.objects)if(o.type==='seat')reset(o,seats.get(o.id));
    for(const group of [...copy.groups,...copy.zones])group.studentIds=(group.studentIds||[]).filter(id=>ids.has(id));
    copy.todaySession=normalizeTodaySession(null);
    return copy;
  }
  function stamp(room=state.freeformLayout){
    const cls=activeClassRecord();
    // The first background render populates these two empty stores. Reading a
    // classroom before or after that render must yield the same review stamp.
    if(room&&(!room.stationRotations||!room.testingMode))room={...room,
      stationRotations:room.stationRotations??window.StationRotationsV702.normalizeStore(room),
      testingMode:room.testingMode??window.TestingModeV703.normalizeStore(room)};

    return hashString(stableJsonStringify([classroomDay(),state.activeClassId,cls?.roomRevision,cls?.needPriority,cls?.fillOrder,cls?.itemHolds,
      cls?.teamReservation,cls?.rotationHistory,cls?.lessons,cls?.daily,cls?.temporarySeats,state.seatingPlans,state.ruleOverrides,state.customObjects,state.students,state.todaySession,state.groups,state.zones,room]));
  }
  function assertCurrent(version,permission){
    if(uiState.pageLocked||uiState.visibilityMode||!CrossTabCoordinator.canWrite({announce:false})||
       !SharedDriveCollaborationV64.currentUserCanEdit(permission))throw Error('Return to an editable classroom.');
    if(version!==stamp())throw Error('Classroom changed. Reopen this tool before applying changes.');
  }
  function change(version,permission,label,apply){
    assertCurrent(version,permission);
    const previous=createHistorySnapshot(),undo=[...uiState.undoStack],redo=[...uiState.redoStack];
    pushUndoSnapshot(label);
    try{
      apply();
      const ids=new Set(state.students.map(s=>s.id));
      if(ids.size!==state.students.length)throw Error('Duplicate student. Check enrollment.');
      renderAll();scheduleLinkedAutoSave(label);
    }catch(error){
      uiState.undoStack=undo;uiState.redoStack=redo;restoreHistorySnapshot(previous);throw error;
    }
  }
  function refresh(){
    if(uiState.generatedFor&&uiState.seatingCandidates?.length&&uiState.generatedFor!==seatingInputSignature())
      uiState.generatedFor='expired';
    document.dispatchEvent(new CustomEvent('classroom-updated',{detail:{classId:state.activeClassId}}));
  }
  // Compare before mutating either the physical room or a period's assignments.
  function compare(before,after){
    const E=ClassroomEngine,index=new Map(after.objects.map(o=>[o.id,o]));
    const previous=new Map(E.seats(before).filter(o=>o.assignedStudentId).map(o=>[o.assignedStudentId,o.id]));
    const next=new Map(E.seats(after).filter(o=>o.assignedStudentId).map(o=>[o.assignedStudentId,o.id]));
    const moved=[...previous].filter(([id,seat])=>next.has(id)&&next.get(id)!==seat).length;
    const waiting=[...previous.keys()].filter(id=>!next.has(id)).length;
    const placed=[...next.keys()].filter(id=>!previous.has(id)).length;
    let locks=0,unlocked=0,geometry=0;
    for(const o of before.objects){
      const dest=index.get(o.id);index.delete(o.id);
      const shifted=!dest||['x','y','width','height','rotation','tableRef','type','doorHinge'].some(key=>o[key]!==dest[key])||
        stableJsonStringify(o.footprint||[])!==stableJsonStringify(dest.footprint||[]);
      if(shifted)geometry++;
      if(E.fixed(before,o)){
        if(!dest||shifted||(o.assignedStudentId||null)!==(dest.assignedStudentId||null))locks++;
        else if(!E.fixed(after,dest))unlocked++;
      }
    }
    return {moved,waiting,placed,geometry:geometry+index.size,locks,unlocked};
  }
  function impact(layout){
    const d=compare(state.freeformLayout,layout),active=activeClassRecord();
    const visible=[d.moved+' moved',d.placed+' newly seated',d.waiting+' seats vacated'];
    if(d.geometry){
      visible.push(d.geometry+' furniture changes');
      const linked=active?.roomLink&&state.classes.filter(c=>!c.archived&&c.id!==active.id&&c.roomLink===active.roomLink).length;
      if(linked)visible.push(linked+' linked periods affected');
    }
    if(d.locks||d.unlocked)visible.push((d.locks+d.unlocked)+' locks affected');
    return visible.join(' · ');
  }
  function newConflict(before,after,context){
    const evaluate=room=>evaluateCurrentRuleViolations({...context,seats:ClassroomEngine.rules(room),includeUnseated:false});
    const prior=new Set(evaluate(before).filter(f=>f.severity==='bad').map(f=>f.id));
    return evaluate(after).find(f=>f.severity==='bad'&&!prior.has(f.id));
  }
  function validateRoom(layout,geometry=true,{additions=[],allowUnlock=false,returning=false}={}){
    const E=ClassroomEngine,live=state.freeformLayout,can=key=>SharedDriveCollaborationV64.currentUserCanEdit(key);
    if(uiState.visibilityMode||uiState.pageLocked||!CrossTabCoordinator.canWrite({announce:false})||
        !can(geometry?'room':'seating')||additions.length&&!can('setup'))throw Error('Editing access required.');
    if(geometry){ClassroomTeam.assertFree();ClassPeriods.validate(layout);}
    else ClassroomTeam.checkItems(layout);
    const delta=compare(live,layout);
    if(delta.geometry&&!geometry)throw Error('Open Room designer to change furniture.');
    if((delta.moved||delta.waiting||delta.placed)&&!can('seating'))throw Error('Seating permission required.');
    if(delta.locks||delta.unlocked&&!allowUnlock)throw Error('A locked item would change. Unlock it first.');
    const seats=E.seats(layout),ids=seats.map(o=>o.assignedStudentId).filter(Boolean);
    if(new Set(ids).size!==ids.length)throw Error('Duplicate seating. Check the proposed arrangement.');
    const available=returning?roster('enrolled'):roster();
    const rosterIds=new Set([...available,...additions].map(s=>s.id));
    const current=new Map(E.seats(live).map(o=>[o.id,o.assignedStudentId]));
    if(seats.some(o=>o.assignedStudentId&&!rosterIds.has(o.assignedStudentId)&&current.get(o.id)!==o.assignedStudentId))
      throw Error('Check attendance and enrollment before assigning this student.');
    if(ids.length){
      const issue=newConflict(live,layout,{students:[...available,...additions]});
      if(issue)throw Error('Current requirements prevent this change. '+issue.message);
    }
    return delta;
  }
  return {roster,independent,stamp,assertCurrent,change,refresh,compare,impact,newConflict,validateRoom};
})();
