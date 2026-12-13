function freeformCollisionMessagesForStudents(studentIds) {
  return collisionMessagesForStudents(studentIds);
}

function collisionMessagesForStudents(studentIds) {
  const watched = new Set((studentIds || []).map(String).filter(Boolean));
  return evaluateCurrentRuleViolations({ includeUnseated: false })
    .filter(item => item.studentIds?.some(id => watched.has(String(id))))
    .map(item => `${item.severity === 'bad' ? 'bad' : 'warn'}:${item.message}`);
}

function buildCollisionWarning(beforeMessages, afterMessages, actionText) {
  const beforeSet = new Set(beforeMessages);
  const newMessages = afterMessages.filter(message => !beforeSet.has(message));
  if (!newMessages.length) return '';
  const readable = newMessages.slice(0, 5).map(message => message.replace(/^(bad|warn):/, ''));
  return `${actionText} creates a new seating-rule or student-need conflict. Continue?\n\nNew possible issue(s):\n- ${readable.join('\n- ')}`;
}

function applyMoveOrSwap(studentId, targetCellKey, manual = true) {
  const target = state.cells[targetCellKey];
  if (!getStudent(studentId) || !target || target.type !== 'seat') return false;
  const source = assignedSeatForStudent(studentId);
  const targetStudentId = target.assignedStudentId || null;
  if (targetStudentId === studentId) {
    target.manual = Boolean(manual || target.manual);
    return true;
  }
  const incomingWasLocked = Boolean(source?.manual);
  const targetWasLocked = Boolean(target.manual);
  if (source) {
    source.assignedStudentId = targetStudentId;
    source.manual = targetStudentId ? targetWasLocked : false;
    target.assignedStudentId = studentId;
    target.manual = incomingWasLocked;
  } else {
    target.assignedStudentId = studentId;
    target.manual = Boolean(manual || target.manual);
  }
  return true;
}


function assignStudentToCell(studentId, cellKey, manual = true, warnOnRules = true, completion = null) {
  if (eyeModeBlocksSeatEditing()) {
    blockEyeModeAction('seat');
    notifyPlacementCompletion(completion, false, 'blocked');
    return false;
  }
  const target = state.cells[cellKey];
  const student = getStudent(studentId);
  if (!student || !target || target.type !== 'seat') {
    notifyPlacementCompletion(completion, false, 'invalid-target');
    return false;
  }
  const source = assignedSeatForStudent(studentId);
  const targetStudent = getStudent(target.assignedStudentId);
  const actionText = targetStudent && source
    ? `Moving ${studentDisplay(student)} to seat ${target.row},${target.col} will swap with ${studentDisplay(targetStudent)}`
    : targetStudent
          ? `Moving ${studentDisplay(student)} to occupied seat ${target.row},${target.col} will replace ${studentDisplay(targetStudent)}`
          : `Moving ${studentDisplay(student)} to seat ${target.row},${target.col}`;

  if (warnOnRules) {
    const affectedIds = affectedStudentIdsForMove(studentId, cellKey);
    const snapshot = snapshotAssignments();
    const beforeMessages = collisionMessagesForStudents(affectedIds);
    applyMoveOrSwap(studentId, cellKey, manual);
    const afterMessages = collisionMessagesForStudents(affectedIds);
    restoreAssignments(snapshot);
    const warning = buildCollisionWarning(beforeMessages, afterMessages, actionText);
    if (warning) {
      showInAppConfirm(warning, () => {
        applyMoveOrSwap(studentId, cellKey, manual);
        mirrorLinkedFreeformSeatsFromGrid();
        renderAll();
        setLiveStatusMessage('Move completed after a seating-rule warning.');
        notifyPlacementCompletion(completion, true, 'confirmed');
      }, {
        title: 'Seating Rule Warning',
        confirmText: 'Continue Move',
        cancelText: 'Cancel',
        onCancel: () => notifyPlacementCompletion(completion, false, 'cancelled')
      });
      renderAll();
      notifyPlacementCompletion(completion, false, 'pending-confirmation');
      return false;
    }
  }

  applyMoveOrSwap(studentId, cellKey, manual);
  mirrorLinkedFreeformSeatsFromGrid();
  renderAll();
  notifyPlacementCompletion(completion, true, 'placed');
  return true;
}

