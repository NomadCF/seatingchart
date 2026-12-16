function enrollRecord(raw) {
  const student=normalizeStudent(raw);
  const cls=activeClassRecord();
  if(cls?.retiredKeys?.includes(student.id)||state.students.some(s=>s.id===student.id)||
    state.rosterArchive?.some(s=>s.id===student.id)||cls?.protectedNotes) student.id=uid('student');
  state.students.push(student);
  return student;
}

function addStudent(student) {
  if (eyeModeBlocksStudentEditing()) return blockEyeModeAction('student');
  const normalized = normalizeStudent(student);
  if (!normalized.firstName && !normalized.lastName && !normalized.id) return;
  const existing = state.students.find(s => (s.schoolId??s.id) === normalized.schoolId);
  if (existing) {
    delete existing.notes;
    delete existing.note;
    Object.assign(existing, normalized, {id:existing.id});
    return existing;
  }
  return enrollRecord(normalized);
}


function readDragData(event) {
  if (!event || !event.dataTransfer) return null;
  const types = ['application/json', 'text/plain'];
  for (const type of types) {
    const raw = event.dataTransfer.getData(type);
    if (!raw) continue;
    try { return JSON.parse(raw); } catch {   }
  }
  return null;
}

function addStudentToGroup(groupId, studentId, shouldRender = true) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group') && false;
  const group = getGroup(groupId);
  const student = getStudent(studentId);
  if (!group || !student) return false;
  const targetId = String(student.id);
  group.studentIds = Array.from(new Set((group.studentIds || []).map(String)));
  if (group.studentIds.includes(targetId)) {
    if (shouldRender) setLiveStatusMessage(`${studentDisplay(student)} is already in group "${group.name}".`);
    return false;
  }
  group.studentIds.push(targetId);
  if (shouldRender) {
    renderAll();
    setLiveStatusMessage(`Added ${studentDisplay(student)} to group "${group.name}".`);
  }
  return true;
}

function toggleStudentGroupMembership(studentId, groupId) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
  const group = getGroup(groupId);
  const student = getStudent(studentId);
  if (!group || !student) return;
  const targetId = String(student.id);
  group.studentIds = Array.from(new Set((group.studentIds || []).map(String)));
  if (group.studentIds.includes(targetId)) {
    removeStudentFromGroup(group.id, targetId);
  } else {
    addStudentToGroup(group.id, targetId, true);
  }
}

function removeStudentFromGroup(groupId, studentId) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
  const group = getGroup(groupId);
  if (!group) return;
  const targetId = String(studentId || '');
  const before = (group.studentIds || []).length;
  group.studentIds = (group.studentIds || []).map(String).filter(id => id !== targetId);

  if (group.studentIds.length === before) {
    renderAll();
    setLiveStatusMessage('That student was not found in this group.');
    return;
  }

  const student = getStudent(targetId);
  renderAll();
  setLiveStatusMessage(`Removed ${student ? studentDisplay(student) : targetId} from group "${group.name}".`);
}

function deleteStudent(studentId) {
  if (eyeModeBlocksStudentEditing()) return blockEyeModeAction('student');
  unlinkEnrollment(studentId);
  state.students=state.students.filter(s=>s.id!==studentId);
  renderAll();
}

function unlinkEnrollment(studentId){
  const cls=activeClassRecord();
  if(cls) (cls.retiredKeys??=[]).push(String(studentId));

  state.groups.forEach(b => b.studentIds = (b.studentIds || []).map(String).filter(id => id !== String(studentId)));
  state.zones.forEach(zone => zone.studentIds = (zone.studentIds || []).map(String).filter(id => id !== String(studentId)));
  for(const student of state.students){
    const req=student.requirements;
    if(req?.preferredStudentIds)req.preferredStudentIds=req.preferredStudentIds.filter(id=>id!==studentId);
    if(req?.minDistanceStudentIds)req.minDistanceStudentIds=req.minDistanceStudentIds.filter(id=>id!==studentId);
  }
  for(const k of ['absentStudentIds','guestStudentIds'])if(state.todaySession?.[k])state.todaySession[k]=state.todaySession[k].filter(id=>id!==studentId);
  for(const plan of [cls?.temporarySeats,...(cls?.rotationHistory||[])])
    for(const p of plan?.places||[])if(p.student===studentId){p.student=null;p.manual=false;}
  removeStudentFromCells(studentId);
  const master=state.todaySession?.masterAssignments;
  if(master)for(const record of [...Object.values(master),...(Array.isArray(master.__freeform)?master.__freeform:[])]){
    if(record?.assignedStudentId===studentId){record.assignedStudentId=null;record.manual=false;}
  }
}

// A supplied school number takes precedence. A name alone must identify one person.
function compareEnrollment(records,source){
  const byId=new Map(),byName=new Map(),seen=new Set(),matched=[],added=[],duplicates=[];
  const name=s=>[s.firstName,s.lastName].map(x=>String(x||'').trim().toLowerCase()).join('|');
  for(const s of state.students){
    const key=String(s.schoolId??s.id);
    byId.set(key,byId.has(key)?null:s);byName.set(name(s),byName.has(name(s))?null:s);
  }
  const used=new Set();
  for(const incoming of records){
    const hasNumber=incoming.hasNumber!==false;
    const key=hasNumber?String(incoming.schoolId??incoming.id):name(incoming);
    const existing=(hasNumber?byId:byName).get(key);
    const unique=(hasNumber?'id:':'name:')+key;
    if(seen.has(unique)||existing===null||existing&&used.has(existing)){duplicates.push(incoming);continue;}
    seen.add(unique);
    if(!existing){added.push(incoming);continue;}
    used.add(existing);
    const changed=['firstName','lastName','nickName','grade'].some(k=>String(existing[k]||'')!==String(incoming[k]||''));
    matched.push({existing,incoming,changed});
  }
  return {source,matched,added,duplicates,missing:state.students.filter(s=>!used.has(s))};
}

function addGroup({ name, type, priority, studentIds, color, zoneId }) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
  const cleanName = String(name || '').trim() || `Group ${state.groups.length + 1}`;
  state.groups.push({
    id: uid('group'),
    name: cleanName,
    type: type || 'together',
    priority: Number(priority) || 6,
    color: safeColor(color, defaultGroupColor(state.groups.length)),
    studentIds: Array.from(new Set((studentIds || []).map(String))),
    anchorSeats: [],
    zoneId: zoneId ? String(zoneId) : ''
  });
  renderAll();
}

function resetGroupEditor() {
  const addButton = el('addGroupBtn');
  if (addButton) {
    delete addButton.dataset.editingGroupId;
    addButton.textContent = 'Create Rule';
  }
  const cancelButton = el('cancelGroupEditBtn');
  if (cancelButton) cancelButton.hidden = true;
  if (el('groupName')) el('groupName').value = '';
  if (el('groupType')) el('groupType').value = 'together';
  if (el('groupPriority')) el('groupPriority').value = '6';
  if (el('groupZoneSelect')) el('groupZoneSelect').value = '';
  if (el('groupColor')) el('groupColor').value = defaultGroupColor(state.groups.length);
  el('groupMemberPicker')?.querySelectorAll('input').forEach(input => { input.checked = false; });
  ClassSetupWorkspaceV54?.updateSummary?.();
}

function beginEditGroup(groupId) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
  const group = getGroup(groupId);
  if (!group) return;
  ClassSetupWorkspaceV54?.setSection?.('rules');
  if (el('groupName')) el('groupName').value = group.name || '';
  if (el('groupType')) el('groupType').value = group.type || 'together';
  if (el('groupPriority')) el('groupPriority').value = String(Number(group.priority) || 6);
  if (el('groupZoneSelect')) el('groupZoneSelect').value = String(group.zoneId || '');
  if (el('groupColor')) el('groupColor').value = safeColor(group.color, '#2f6fed');
  const addButton = el('addGroupBtn');
  if (addButton) {
    addButton.dataset.editingGroupId = String(group.id);
    addButton.textContent = 'Save Changes';
  }
  const cancelButton = el('cancelGroupEditBtn');
  if (cancelButton) cancelButton.hidden = false;
  renderGroupMemberPicker();
  const selected = new Set((group.studentIds || []).map(String));
  el('groupMemberPicker')?.querySelectorAll('input').forEach(input => { input.checked = selected.has(String(input.value)); });
  document.querySelector('.class-setup-rule-form-card')?.classList.add('editing-rule');
  el('groupName')?.focus();
  document.querySelector('.class-setup-rule-form-card')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  ClassSetupWorkspaceV54?.updateSummary?.();
  setLiveStatusMessage(`Editing group or rule "${group.name}".`);
}

function saveGroupEditor() {
  const addButton = el('addGroupBtn');
  const editingId = String(addButton?.dataset.editingGroupId || '');
  const studentIds = Array.from(el('groupMemberPicker')?.querySelectorAll('input:checked') || []).map(input => input.value);
  const values = {
    name: String(el('groupName')?.value || '').trim(),
    type: el('groupType')?.value || 'together',
    priority: Number(el('groupPriority')?.value) || 6,
    color: el('groupColor')?.value || '#2f6fed',
    zoneId: el('groupZoneSelect')?.value || '',
    studentIds
  };
  if (!editingId) {
    addGroup(values);
    resetGroupEditor();
    setLiveStatusMessage(`Created group or seating rule "${values.name || state.groups[state.groups.length - 1]?.name || 'New rule'}".`);
    return;
  }
  const group = getGroup(editingId);
  if (!group) {
    resetGroupEditor();
    return;
  }
  const oldZoneId = String(group.zoneId || '');
  group.name = values.name || group.name || `Rule ${state.groups.length}`;
  group.type = values.type;
  group.priority = values.priority;
  group.color = safeColor(values.color, group.color || '#2f6fed');
  group.studentIds = Array.from(new Set(values.studentIds.map(String)));
  group.zoneId = String(values.zoneId || '');
  if (oldZoneId !== group.zoneId) {
    state.zones.forEach(zone => { zone.groupIds = (zone.groupIds || []).map(String).filter(id => id !== String(group.id)); });
    const newZone = group.zoneId ? zoneById(group.zoneId) : null;
    if (newZone) newZone.groupIds = Array.from(new Set([...(newZone.groupIds || []).map(String), String(group.id)]));
  }
  renderAll();
  document.querySelector('.class-setup-rule-form-card')?.classList.remove('editing-rule');
  resetGroupEditor();
  setLiveStatusMessage(`Saved changes to group or rule "${group.name}".`);
}

function deleteGroup(groupId) {
  if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
  state.groups = state.groups.filter(b => b.id !== groupId);
  Object.values(state.cells).forEach(cell => {
    cell.anchorGroupIds = (cell.anchorGroupIds || []).filter(id => id !== groupId);
  });
  (state.freeformLayout?.objects || []).forEach(obj => {
    obj.anchorGroupIds = (obj.anchorGroupIds || []).filter(id => String(id) !== String(groupId));
  });
  state.zones.forEach(zone => {
    zone.groupIds = (zone.groupIds || []).map(String).filter(id => id !== String(groupId));
  });
  renderAll();
}

