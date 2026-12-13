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
  if (target.locked) {
    blockLockedSeatEditAction();
    notifyPlacementCompletion(completion, false, 'locked');
    return false;
  }
  if (warnOnRules) {
    const affectedIds = affectedFreeformStudentIdsForAssignment(student.id, target);
    const snapshot = snapshotAssignments();
    const beforeMessages = freeformCollisionMessagesForStudents(affectedIds);
    applyFreeformStudentAssignmentDirect(student, target);
    const afterMessages = freeformCollisionMessagesForStudents(affectedIds);
    restoreAssignments(snapshot);
    const warning = buildCollisionWarning(beforeMessages, afterMessages, `Assigning ${studentDisplay(student)} to this freeform seat`);
    if (warning) {
      showInAppConfirm(`${warning}

Choose Override Placement to keep this assignment anyway, or Move Back to leave the student where they started.`, () => assignStudentToFreeformObject(student.id, objectId, render, false, completion), {
        title: 'Freeform Seating Rule Warning',
        confirmText: 'Override Placement',
        cancelText: 'Move Back',
        onCancel: () => {
          restoreAssignments(snapshot);
          rememberFreeformGeometry(state.freeformLayout?.objects || []);
          renderFreeformLayout();
          setLiveStatusMessage('Freeform placement was moved back because of the seating-rule warning.');
          notifyPlacementCompletion(completion, false, 'cancelled');
        }
      });
      renderFreeformLayout();
      notifyPlacementCompletion(completion, false, 'pending-confirmation');
      return false;
    }
  }
  applyFreeformStudentAssignmentDirect(student, target);
  rememberFreeformGeometry(state.freeformLayout.objects || []);
  commitFreeformLayoutChange('freeform-assign-student', { render, syncToGrid: false });
  const conflicts = freeformCollisionMessagesForStudents([student.id]);
  if (conflicts.length) setLiveStatusMessage(conflicts[0].replace(/^(bad|warn):/, ''));
  else setLiveStatusMessage(`${studentDisplay(student)} assigned to the selected freeform seat.`);
  notifyPlacementCompletion(completion, true, 'placed');
  return true;
}

