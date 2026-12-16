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

// Group rules are shared by all members of this class. Display them next
// to personal needs, without copying them into an individual student record.
function studentGroupRules(studentId,cls=null){
  const local=!cls||cls.id===state.activeClassId;
  const groups=(local?state.groups:cls.groups).filter(g=>g.studentIds.includes(studentId));
  if(!groups.length)return '';
  const students=local?ClassroomState.roster('roll'):cls.students.filter(s=>!s.archived);
  const names=new Map(students.map(s=>[s.id,studentDisplay(s)]));
  const rules=groups.map(g=>{
    const peers=g.studentIds.filter(id=>id!==studentId&&names.has(id)).map(id=>names.get(id));
    const proximity=['together','avoid','spread'].includes(g.type);
    let effect=typeLabel(g.type);
    if(g.type==='special')effect='Reserved seats only. This group does not require nearby seats.';
    if(g.type==='together')effect=(g.priority>=8?'Required':'Preferred')+' · Within 4 seat widths';
    if(g.type==='avoid'||g.type==='spread')effect='Required · At least 2 seat widths apart'+(g.type==='avoid'?' and at different tables':'');
    const members=proximity&&peers.length?' · '+peers.join(', '):'';
    return '<div><strong>'+escapeHtml(g.name)+'</strong> · '+escapeHtml(effect+members)+'</div>';
  });
  return '<div class="student-group-rules">'+rules.join('')+
    '<small>Change group rules and membership in Groups &amp; rules.</small></div>';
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
  const count=(activeClassRecord().rotationHistory||[]).filter(r=>r.places.some(p=>p.student===studentId)).length;
  const summary=['Current assignment · '+NeedsPlacement.seatName(state.freeformLayout,place),count+' previous rotations'].join(' · ');
  el('studentOverview').innerHTML=escapeHtml(summary)+studentGroupRules(studentId);
  el('studentProfileBtn').onclick=()=>{closeStudentEditModal();Enrollment.open(studentId);};
  const details=el('showStudentDetails');
  details.hidden=!needsOnly;
  details.onclick=()=>{
    modal.classList.remove('needs-only');details.hidden=true;
    el('studentEditTitle').textContent='Edit '+studentDisplay(student);
    modal.reviewSeat();
    el('editFirstName').focus();
  };
  el('studentEditTitle').textContent = (needsOnly ? 'Seating needs · ' : 'Edit ') + studentDisplay(student);
  modal.dataset.version=ClassroomState.stamp();
  prepareStudentSeatReview(student,modal);
  modal.classList.add('show');
  modal.querySelector('.modal-body').scrollTop = 0;
  if (needsOnly) el('editRequirementFront').focus({preventScroll:true});
}

// Keep the exact reviewed arrangement while the edit is open. In particular,
// choosing an alternative must not silently revert to the default on Save.
function prepareStudentSeatReview(student,modal){
  const preview=el('needsPreview'),options=el('needsOptions'),save=el('saveStudentEditBtn');
  const identityFields=['editFirstName','editLastName','editNickName','editGrade','editStudentId',
    'editStudentNotesPrivate','editStudentNotesSubstitute','editStudentNotesPublic'];
  const identity=()=>identityFields.map(key=>el(key).value);
  const original=identity(),existing=!!seatingNeedCount(student);
  const read=()=>ModernizationSuite.readStudentRequirements(student.id);
  const initial=read(),stored=PeerRules.current(student);
  let key,proposal,changes,explicit=false;
  function display(){
    preview.textContent=[PeerRules.summary(changes),proposal.summary].filter(Boolean).join('\n');
    preview.hidden=!preview.textContent;
    options.hidden=!proposal.alternatives?.length;
    save.textContent=proposal.moved?'Save & move':modal.classList.contains('needs-only')?'Save needs':'Save student';
  }
  function review({saving=false,force=false}={}){
    if(saving&&getStudent(student.id)!==student)throw Error('Reopen this student after the classroom reload.');
    const requirements=read();
    // Zone controls list zones alphabetically. Preserve the stored
    // order and keys not offered by the control until that selection is edited.
    for(const field of ['preferredZoneIds','excludedZoneIds']){
      if(JSON.stringify(requirements[field])===JSON.stringify(initial[field]))
        requirements[field]=[...(stored[field]||[])];
    }
    const next={...student,requirements};
    // A plain re-save checks the seat again. A change to only the student's
    // name, ID, grade or notes must not move the class.
    const recheck=existing&&(explicit||!identity().some((value,i)=>value!==original[i]));
    const nextKey=stableJsonStringify([requirements,recheck]);
    if(force||key!==nextKey){
      changes=PeerRules.expand([{s:student,next,editsPeers:true}]);
      proposal=NeedsPlacement.plan(changes,{recheck});
      key=nextKey;
      display();
      if(saving&&!preview.hidden)return null;
    }else if(!saving)display();
    return {changes,proposal};
  }
  modal.reviewSeat=review;
  const retry=el('recheckSeat');
  retry.hidden=!existing;
  retry.onclick=()=>{
    explicit=true;
    review({force:true});
    preview.scrollIntoView({block:'nearest'});
  };
  options.onclick=()=>{
    try{
      ClassroomState.assertCurrent(modal.dataset.version,'setup');
      const current=proposal;
      NeedsPlacement.choose(current,selected=>{
        if(modal.reviewSeat!==review||proposal!==current)throw Error('Review the student again.');
        ClassroomState.assertCurrent(modal.dataset.version,'setup');
        explicit=true;
        proposal=selected;
        display();
        preview.scrollIntoView({block:'nearest'});
      });
    }catch(error){
      preview.hidden=false;preview.textContent=error.message;
    }
  };
  modal.oninput=event=>{
    if(event.target.id.startsWith('editRequirement')||event.target.hasAttribute('data-peer-rule'))explicit=true;
    review();
  };
  review();
}

function closeStudentEditModal() {
  const modal=el('studentEditModal');
  modal.oninput=modal.reviewSeat=null;
  const peers=el('editRequirementPeers');
  peers.oninput=peers.readPeers=null;
  peers.replaceChildren();
  for(const id of ['needsOptions','recheckSeat','showStudentDetails','studentProfileBtn'])el(id).onclick=null;
  modal.classList.remove('show');
}
