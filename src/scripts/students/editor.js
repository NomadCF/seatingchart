function handleLoadSampleData() {
  const load = () => {
    loadSample();
    setLiveStatusMessage('Sample data loaded.');
  };
  if (state.students.length || state.groups.length) {
    showInAppConfirm('Load sample data? This replaces current students, groups, and layout.', load, {
      title: 'Load Sample Data?',
      confirmText: 'Load Sample',
      cancelText: 'Cancel'
    });
  } else {
    load();
  }
}

function updateStudentRecord(oldId, data) {
  if (eyeModeBlocksStudentEditing()) return blockEyeModeAction('student') && false;
  const oldKey = String(oldId || '');
  const student = getStudent(oldKey);
  if (!student) return false;
  const next = normalizeStudent(data);
  next.id = String(next.id || oldKey).trim() || oldKey;
  if (next.id !== oldKey && state.students.some(s => String(s.id) === next.id)) {
    setLiveStatusMessage('Another student already has that ID. Choose a unique ID.');
    return false;
  }
  delete student.notes;
  delete student.note;
  Object.assign(student, next);
  if (next.id !== oldKey) {
    state.groups.forEach(group => {
      group.studentIds = (group.studentIds || []).map(id => String(id) === oldKey ? next.id : String(id));
      group.studentIds = Array.from(new Set(group.studentIds));
    });
    state.zones.forEach(zone => {
      zone.studentIds = Array.from(new Set((zone.studentIds || []).map(id => String(id) === oldKey ? next.id : String(id))));
    });
    Object.values(state.cells).forEach(cell => {
      if (String(cell.assignedStudentId) === oldKey) cell.assignedStudentId = next.id;
    });
    (state.freeformLayout?.objects || []).forEach(obj => {
      if (String(obj.assignedStudentId || '') === oldKey) obj.assignedStudentId = next.id;
    });
  }
  renderAll();
  setLiveStatusMessage(`Updated ${studentDisplay(student)}.`);
  return true;
}

function openStudentEditModal(studentId, {needsOnly = false} = {}) {
  if (eyeModeBlocksStudentEditing()) return blockEyeModeAction('student');
  const student = getStudent(studentId);
  if (!student) return;
  el('editStudentOriginalId').value = student.id;
  el('editFirstName').value = student.firstName || '';
  el('editLastName').value = student.lastName || '';
  el('editNickName').value = student.nickName || '';
  el('editGrade').value = student.grade || '';
  el('editStudentId').value = student.id || '';
  if (el('editStudentNotesPrivate')) el('editStudentNotesPrivate').value = studentNoteValue(student, 'private');
  if (el('editStudentNotesSubstitute')) el('editStudentNotesSubstitute').value = studentNoteValue(student, 'substitute');
  if (el('editStudentNotesPublic')) el('editStudentNotesPublic').value = studentNoteValue(student, 'public');
  refreshEditStudentNotesSummary();
  ModernizationSuite.populateStudentRequirements(student);
  const modal = el('studentEditModal');
  modal.classList.toggle('needs-only', needsOnly);
  modal.dataset.classId = state.activeClassId;
  const places=ClassroomEngine.seats(state.freeformLayout);
  const index=places.findIndex(o=>o.assignedStudentId===studentId);
  const teams=state.groups.filter(g=>g.studentIds.includes(studentId)).map(g=>g.name);
  const count=(activeClassRecord().rotationHistory||[]).filter(r=>r.places.some(p=>p.student===studentId)).length;
  el('studentOverview').textContent=[index<0?'Waiting':'Seat '+(index+1),...teams,count+' previous rotations'].join(' · ');
  const details=el('showStudentDetails');
  details.hidden=!needsOnly;
  details.onclick=()=>{
    modal.classList.remove('needs-only');details.hidden=true;
    el('studentEditTitle').textContent='Edit '+studentDisplay(student);
    el('saveStudentEditBtn').textContent='Save student';
    el('editFirstName').focus();
  };
  el('studentEditTitle').textContent = (needsOnly ? 'Seating needs · ' : 'Edit ') + studentDisplay(student);
  el('saveStudentEditBtn').textContent = needsOnly ? 'Save needs' : 'Save student';
  modal.classList.add('show');
  modal.querySelector('.modal-body').scrollTop = 0;
  if (needsOnly) el('editRequirementFront').focus({preventScroll:true});
}

function closeStudentEditModal() {
  el('studentEditModal').classList.remove('show');
}

