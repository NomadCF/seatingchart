function applyFreeformStudentAssignmentDirect(student, target) {
  const targetId = String(typeof target === 'string' ? target : target?.id || '');
  ensureFreeformLayout();
  const activeTarget = (state.freeformLayout.objects || []).find(obj => String(obj.id) === targetId && obj.type === 'seat');
  if (!student || !activeTarget) return false;
  (state.freeformLayout.objects || []).forEach(obj => {
    if (obj.type === 'seat' && obj.assignedStudentId === student.id && obj.id !== activeTarget.id) {
      obj.assignedStudentId = null;
      obj.manual = false;
      obj.locked = false;
      mirrorFreeformSeatToGrid(obj, { clearStudentDuplicates: false });
    }
  });
  activeTarget.assignedStudentId = student.id;
  activeTarget.manual = true;
  activeTarget.locked = true;
  mirrorFreeformSeatToGrid(activeTarget);
  return true;
}

function affectedFreeformStudentIdsForAssignment(studentId, target) {
  const ids = new Set([String(studentId || '')]);
  if (target?.assignedStudentId) ids.add(String(target.assignedStudentId));
  (state.freeformLayout?.objects || []).forEach(obj => {
    if (obj.type === 'seat' && String(obj.assignedStudentId || '') === String(studentId || '')) ids.add(String(obj.assignedStudentId));
  });
  return Array.from(ids).filter(Boolean);
}

function assignStudentToFreeformObject(studentId, objectId, render = true, warnOnRules = true, completion = null) {
  const student = getStudent(studentId);
  const target = (state.freeformLayout?.objects || []).find(obj => obj.id === objectId && obj.type === 'seat');
  if (!student || !target) {
    notifyPlacementCompletion(completion, false, 'invalid-target');
    return false;
  }
  const E=ClassroomEngine,room=E.fresh(),seats=E.seats(room);
  const previous=seats.find(s=>s.assignedStudentId===student.id);
  const next=seats.find(s=>s.id===objectId);
  const reject=error=>{
    notifyPlacementCompletion(completion,false,'invalid-target');
    setLiveStatusMessage(error.message);
    return false;
  };
  if(!next||E.fixed(room,next)||previous&&E.fixed(room,previous)){
    blockLockedSeatEditAction();
    notifyPlacementCompletion(completion,false,'locked');
    return false;
  }
  if(next.assignedStudentId&&next.assignedStudentId!==student.id)
    return reject(Error('This seat is occupied. Use the seating chart to preview a swap.'));
  if(previous)previous.assignedStudentId=null;
  Object.assign(next,{assignedStudentId:student.id,manual:true,locked:true});
  const version=ClassroomState.stamp();
  const save=()=>{
    try{
      ClassroomState.assertCurrent(version,'seating');
      E.commit(room,'Place student');
      scheduleLinkedAutoSave('freeform-assign-student');
    }catch(error){return reject(error);}
    setLiveStatusMessage(studentDisplay(student)+' assigned to the selected seat.');
    notifyPlacementCompletion(completion,true,'placed');
    return true;
  };
  if(warnOnRules){
    try{ClassroomState.validateRoom(room,false);}catch(error){return reject(error);}
    const warnings=newRuleFindings(E.alerts(state.freeformLayout),E.alerts(room)).filter(f=>f.severity!=='bad');
    if(warnings.length){
      showInAppConfirm(warnings.map(f=>f.message).join(' ')+' Place and lock this student here? Use Undo to restore the previous seat.',save,{
        title:'Review seating preferences',confirmText:'Place student',cancelText:'Cancel',
        onCancel:()=>notifyPlacementCompletion(completion,false,'cancelled')
      });
      notifyPlacementCompletion(completion,false,'pending-confirmation');
      return false;
    }
  }
  return save();
}
