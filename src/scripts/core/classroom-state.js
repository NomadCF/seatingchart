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
    return hashString(stableJsonStringify([classroomDay(),state.activeClassId,cls?.roomRevision,cls?.itemHolds,
      cls?.teamReservation,cls?.lessons,state.customObjects,state.students,state.todaySession,state.groups,state.zones,room]));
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
  // Shared preflight for the older activity, testing and named plan editors.
  function validateRoom(layout,geometry=true){
    if(uiState.visibilityMode||uiState.pageLocked||!CrossTabCoordinator.canWrite({announce:false})||
        !SharedDriveCollaborationV64.currentUserCanEdit(geometry?'room':'seating'))throw Error('Editing access required.');
    if(geometry){ClassroomTeam.assertFree();ClassPeriods.validate(layout);}
    else ClassroomTeam.checkItems(layout);
    const ids=ClassroomEngine.seats(layout).map(o=>o.assignedStudentId).filter(Boolean);
    if(new Set(ids).size!==ids.length)throw Error('Duplicate seating. Check the proposed arrangement.');
  }
  return {roster,independent,stamp,assertCurrent,change,refresh,validateRoom};
})();
