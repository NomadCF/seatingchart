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
  const schoolId=String(data.id||student.schoolId||oldKey).trim();
  if(state.students.some(s=>s!==student&&(s.schoolId??s.id)===schoolId)){
    setLiveStatusMessage('Another student already has that school ID.');return false;
  }
  // The classroom key never follows edits to an external student number.
  const merged={...student,...data,id:oldKey,schoolId};
  // Clearing a note must also clear its legacy category fallback.
  if(['notesPrivate','notesSubstitute','notesPublic'].some(k=>Object.hasOwn(data,k)))merged.noteCategories={};
  const next=normalizeStudent(merged);
  StudentDirectory.recordChange(student,next,'Student editor');
  delete student.notes;
  delete student.note;
  Object.assign(student,next);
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
  el('editStudentId').value = student.schoolId || student.id || '';
  if (el('editStudentNotesPrivate')) el('editStudentNotesPrivate').value = studentNoteValue(student, 'private');
  if (el('editStudentNotesSubstitute')) el('editStudentNotesSubstitute').value = studentNoteValue(student, 'substitute');
  if (el('editStudentNotesPublic')) el('editStudentNotesPublic').value = studentNoteValue(student, 'public');
  refreshEditStudentNotesSummary();
  ModernizationSuite.populateStudentRequirements(student);
  const modal = el('studentEditModal');
  modal.classList.toggle('needs-only', needsOnly);
  modal.dataset.classId = state.activeClassId;
  const places=ClassroomEngine.seats(state.freeformLayout);
  const place=places.find(o=>o.assignedStudentId===studentId);
  const teams=state.groups.filter(g=>g.studentIds.includes(studentId)).map(g=>g.name);
  const count=(activeClassRecord().rotationHistory||[]).filter(r=>r.places.some(p=>p.student===studentId)).length;
  el('studentOverview').textContent=['Current assignment · '+NeedsPlacement.seatName(state.freeformLayout,place),...teams,count+' previous rotations'].join(' · ');
  el('studentProfileBtn').onclick=()=>{closeStudentEditModal();Enrollment.open(studentId);};
  const details=el('showStudentDetails');
  details.hidden=!needsOnly;
  details.onclick=()=>{
    modal.classList.remove('needs-only');details.hidden=true;
    el('studentEditTitle').textContent='Edit '+studentDisplay(student);
    if(el('saveStudentEditBtn').textContent!=='Save & move')el('saveStudentEditBtn').textContent='Save student';
    el('editFirstName').focus();
  };
  el('studentEditTitle').textContent = (needsOnly ? 'Seating needs · ' : 'Edit ') + studentDisplay(student);
  el('saveStudentEditBtn').textContent = needsOnly ? 'Save needs' : 'Save student';
  modal.dataset.version=ClassroomState.stamp();
  const preview=el('needsPreview');
  preview.hidden=true;
  preview.textContent='';
  delete modal.dataset.recheck;
  const refreshPlacement=()=>{
    const next={...student,requirements:ModernizationSuite.readStudentRequirements(studentId)};
    const proposal=NeedsPlacement.plan([{s:student,next}],{recheck:modal.dataset.recheck==='yes'});
    preview.textContent=proposal.summary;
    preview.hidden=!proposal.summary;
    el('saveStudentEditBtn').textContent=proposal.moved?'Save & move':modal.classList.contains('needs-only')?'Save needs':'Save student';
  };
  el('recheckSeat').hidden=!seatingNeedCount(student)&&!student.temporaryAccess;
  el('recheckSeat').onclick=()=>{
    modal.dataset.recheck='yes';
    refreshPlacement();
    preview.scrollIntoView({block:'nearest'});
  };
  modal.oninput=event=>{if(event.target.id.startsWith('editRequirement'))refreshPlacement();};
  modal.classList.add('show');
  modal.querySelector('.modal-body').scrollTop = 0;
  if (needsOnly) el('editRequirementFront').focus({preventScroll:true});
}

function closeStudentEditModal() {
  el('studentEditModal').oninput=null;
  el('studentEditModal').classList.remove('show');
}

