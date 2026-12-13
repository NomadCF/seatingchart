function renderStudents() {
  const list = el('studentList');
  const count = el('studentCount');
  count.textContent = state.students.length;
  const subCount = document.getElementById('studentSubCount');
  if (subCount) subCount.textContent = state.students.length;
  list.innerHTML = '';
  if (!state.students.length) {
    list.innerHTML = '<div class="hint">No students yet. Add a student manually or import a CSV roster.</div>';
  }
  const groupsByStudent = buildLookupMaps().groupsByStudent;
  const assignedSeats = assignedSeatsByStudent();
  const fragment = document.createDocumentFragment();
  const sorted = [...state.students].sort((a,b) => studentDisplay(a).localeCompare(studentDisplay(b)));
  sorted.forEach(student => {
    const groups = groupsByStudent.get(String(student.id)) || [];
    const assigned = assignedSeats.get(String(student.id)) || null;
    const card = document.createElement('div');
    card.className = 'student-card';
    card.draggable = !eyeModeBlocksSeatEditing();
    card.dataset.studentId = student.id;
    card.innerHTML = `
          <div class="student-name">
            <span class="student-name-main">${studentGroupDots(student.id, groups)}<span class="student-name-text">${escapeHtml(studentDisplay(student))}</span>${studentNoteFlags(student)}</span>
            <span class="card-actions">
              <button class="tiny secondary icon-button" type="button" data-edit-student-notes="${escapeHtml(student.id)}" aria-label="Open notes" title="Open categorized notes for this student.">📝</button>
              <button class="tiny secondary student-edit-action" type="button" data-edit-student-id="${escapeHtml(student.id)}" title="Edit this student's first name, last name, nickname, grade, or ID.">Edit</button>
              <button class="tiny danger icon-button" type="button" data-delete-student="${escapeHtml(student.id)}" aria-label="Delete student" title="Delete this student">🗑</button>
            </span>
          </div>
          <div class="student-meta">${escapeHtml(studentMetaText(student))}</div>
          <div class="pill-row">
            ${assigned ? `<span class="pill manual">Seat ${assigned.row},${assigned.col}${assigned.manual ? ' · locked' : ''}</span>` : ''}
            ${groups.map(b => `<span class="pill ${escapeHtml(b.type)}">${escapeHtml(b.name)}</span>`).join('')}
            ${ModernizationSuite.studentRequirementPills(student)}
          </div>
        `;
    fragment.appendChild(card);
  });
  list.appendChild(fragment);
  window.SeatGuidanceV66?.enhanceStudentCards?.(list);
  window.PlanningToolsV66?.refreshStudentFilters?.();
}

function renderGroupMemberPicker() {
  const picker = el('groupMemberPicker');
  if (!picker) return;
  const editingId = String(el('addGroupBtn')?.dataset.editingGroupId || '');
  const editingGroup = editingId ? getGroup(editingId) : null;
  const previouslyChecked = new Set(Array.from(picker.querySelectorAll('input:checked')).map(input => String(input.value)));
  const checkedIds = editingGroup ? new Set((editingGroup.studentIds || []).map(String)) : previouslyChecked;
  picker.innerHTML = '';
  if (!state.students.length) {
    picker.innerHTML = '<div class="class-setup-empty compact"><strong>No students available</strong><span>Add or import students before creating a group or seating rule.</span></div>';
    return;
  }
  const fragment = document.createDocumentFragment();
  const sorted = [...state.students].sort((a,b) => studentDisplay(a).localeCompare(studentDisplay(b)));
  sorted.forEach(student => {
    const label = document.createElement('label');
    label.className = 'checkline group-member-option';
    const checked = checkedIds.has(String(student.id)) ? ' checked' : '';
    label.innerHTML = `<input type="checkbox" value="${escapeHtml(student.id)}"${checked} /> <span><strong>${escapeHtml(studentDisplay(student))}</strong><small>${escapeHtml(studentMetaText(student) || 'Student')}</small></span>`;
    fragment.appendChild(label);
  });
  picker.appendChild(fragment);
}

function renderGroups() {
  const list = el('groupList');
  if (!list) return;
  el('groupCount').textContent = state.groups.length;
  const groupSubCount = document.getElementById('groupSubCount');
  if (groupSubCount) groupSubCount.textContent = state.groups.length;
  list.innerHTML = '';
  if (!state.groups.length) {
    list.innerHTML = '<div class="class-setup-empty"><strong>No groups or seating rules yet</strong><span>Create only the relationships or location preferences that matter for this class. You can return and add more later.</span></div>';
    return;
  }
  const fragment = document.createDocumentFragment();
  const sorted = [...state.groups].sort((a,b) => b.priority - a.priority || a.name.localeCompare(b.name));
  sorted.forEach(group => {
    const members = (group.studentIds || []).map(getStudent).filter(Boolean).sort((a,b) => studentDisplay(a).localeCompare(studentDisplay(b)));
    const anchors = group.anchorSeats || [];
    const card = document.createElement('article');
    card.className = 'group-card rule-card';
    card.draggable = document.body.dataset.workflow !== 'setup' && !eyeModeBlocksGroupEditing() && !eyeModeBlocksSeatEditing();
    card.dataset.groupId = group.id;
    card.style.setProperty('--rule-color', safeColor(group.color, '#2f6fed'));
    card.title = document.body.dataset.workflow === 'setup'
      ? 'Use Edit to change this rule. Seat anchors are assigned later when the room is visible.'
      : 'Drag this rule onto visible seats to reserve anchors for its members.';
    const attachedZone = group.zoneId ? zoneById(group.zoneId) : null;
    const memberListHtml = members.length
      ? members.map(student => `
            <span class="rule-member-chip" data-student-id="${escapeHtml(student.id)}">
              <span>${escapeHtml(studentDisplay(student))}</span>
              <button type="button" class="rule-member-remove" data-remove-group-member="${escapeHtml(group.id)}" data-remove-student-id="${escapeHtml(student.id)}" aria-label="Remove ${escapeHtml(studentDisplay(student))} from ${escapeHtml(group.name)}" title="Remove this student from this rule">×</button>
            </span>`).join('')
      : '<span class="rule-card-empty-members">No students selected yet</span>';
    const anchorText = anchors.length ? `${anchors.length} reserved seat${anchors.length === 1 ? '' : 's'}` : 'No reserved seats yet';
    card.innerHTML = `
          <div class="rule-card-header">
            <div class="rule-card-title-wrap"><span class="group-swatch" style="background:${escapeHtml(safeColor(group.color, '#2f6fed'))}"></span><div><strong class="rule-card-title">${escapeHtml(group.name)}</strong><span class="rule-card-type">${escapeHtml(typeLabel(group.type))}</span></div></div>
            <div class="rule-card-actions">
              <button class="tiny secondary" type="button" data-edit-group="${escapeHtml(group.id)}">Edit</button>
              <button class="tiny danger icon-button" type="button" data-delete-group="${escapeHtml(group.id)}" aria-label="Delete rule" title="Delete this group or rule">🗑</button>
            </div>
          </div>
          <p class="rule-card-description">${escapeHtml(ruleTypeDescription(group.type))}</p>
          <div class="rule-card-stats"><span class="pill">${escapeHtml(priorityLabel(group.priority))}</span><span class="pill">${members.length} student${members.length === 1 ? '' : 's'}</span>${attachedZone ? `<span class="pill special">Zone: ${escapeHtml(attachedZone.name)}</span>` : ''}</div>
          <div class="rule-card-section"><span class="rule-card-section-label">Students</span><div class="rule-card-members">${memberListHtml}</div></div>
          <footer class="rule-card-footer"><span>${escapeHtml(anchorText)}</span><span>${anchors.length ? 'Manage anchors in Room Design' : 'Assign anchors later in Room Design'}</span></footer>`;
    fragment.appendChild(card);
  });
  list.appendChild(fragment);
  ClassSetupWorkspaceV54?.updateSummary?.();
}


function installZoneListEventDelegation(list) {
  if (!list || list.dataset.zoneEventsInstalled === 'true') return;
  list.dataset.zoneEventsInstalled = 'true';

  const zoneCard = event => {
    const target = event.target instanceof Element ? event.target : null;
    const card = target?.closest('.zone-list-card[data-zone-id]');
    return card && list.contains(card) ? card : null;
  };

  list.addEventListener('dragstart', event => {
    const card = zoneCard(event);
    if (!card) return;
    card.classList.add('dragging');
    const payload = JSON.stringify({ type: 'zone', id: card.dataset.zoneId });
    event.dataTransfer?.setData('application/json', payload);
    event.dataTransfer?.setData('text/plain', payload);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copyMove';
  });

  list.addEventListener('dragend', event => zoneCard(event)?.classList.remove('dragging'));
  list.addEventListener('dragover', event => {
    const card = zoneCard(event);
    if (!card) return;
    event.preventDefault();
    card.classList.add('drop-target');
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  });
  list.addEventListener('dragleave', event => {
    const card = zoneCard(event);
    if (!card || (event.relatedTarget instanceof Node && card.contains(event.relatedTarget))) return;
    card.classList.remove('drop-target');
  });
  list.addEventListener('drop', event => {
    const card = zoneCard(event);
    if (!card) return;
    event.preventDefault();
    event.stopPropagation();
    card.classList.remove('drop-target');
    const data = readDragData(event);
    if (!data) return;
    if (data.type === 'student' || data.type === 'groupMember') addStudentToZone(card.dataset.zoneId, data.id, true);
    if (data.type === 'group') attachGroupToZone(data.id, card.dataset.zoneId, true);
  });
}

function buildZoneUsageIndex(zones = state.zones || []) {
  const zoneIds = new Set(zones.map(zone => String(zone.id)));
  const cellCounts = new Map([...zoneIds].map(zoneId => [zoneId, 0]));
  Object.values(state.cells || {}).forEach(cell => {
    (cell.zoneIds || []).forEach(zoneId => {
      const id = String(zoneId);
      if (cellCounts.has(id)) cellCounts.set(id, cellCounts.get(id) + 1);
    });
  });

  const explicitZonesByGroup = new Map();
  zones.forEach(zone => {
    (zone.groupIds || []).forEach(groupId => {
      const id = String(groupId);
      if (!explicitZonesByGroup.has(id)) explicitZonesByGroup.set(id, []);
      explicitZonesByGroup.get(id).push(String(zone.id));
    });
  });

  const groupsByZone = new Map([...zoneIds].map(zoneId => [zoneId, []]));
  (state.groups || []).forEach(group => {
    const attachedZoneIds = new Set(explicitZonesByGroup.get(String(group.id)) || []);
    if (group.zoneId) attachedZoneIds.add(String(group.zoneId));
    attachedZoneIds.forEach(zoneId => {
      if (groupsByZone.has(zoneId)) groupsByZone.get(zoneId).push(group);
    });
  });

  return { cellCounts, groupsByZone };
}

function renderZones() {
  const zoneCount = el('zoneCount');
  const zoneSubCount = el('zoneSubCount');
  const list = el('zoneList');
  const zones = Array.isArray(state.zones) ? state.zones : [];
  const zoneUsage = buildZoneUsageIndex(zones);
  if (zoneCount) zoneCount.textContent = zones.length;
  if (zoneSubCount) zoneSubCount.textContent = zones.length;
  if (!list) return;
  installZoneListEventDelegation(list);
  list.innerHTML = '';
  if (!zones.length) {
    list.innerHTML = '<div class="hint">No zones yet. Select cells in the room grid, then save them as a zone.</div>';
    return;
  }
  const fragment = document.createDocumentFragment();
  zones.forEach(zone => {
    const zoneId = String(zone.id);
    const cellCount = zoneUsage.cellCounts.get(zoneId) || 0;
    const students = (zone.studentIds || []).map(getStudent).filter(Boolean).sort((a,b) => studentDisplay(a).localeCompare(studentDisplay(b)));
    const groups = zoneUsage.groupsByZone.get(zoneId) || [];
    const card = document.createElement('div');
    card.className = 'zone-list-card';
    card.draggable = true;
    card.dataset.zoneId = zone.id;
    card.style.borderColor = safeColor(zone.color, '#8b5cf6');
    card.innerHTML = `
          <div class="zone-list-card-head">
            <div>
              <strong><span class="zone-swatch" style="background:${escapeHtml(safeColor(zone.color, '#8b5cf6'))}"></span> ${escapeHtml(zone.name)}</strong>
              <div class="student-meta">${cellCount} cell(s) · ${students.length} student(s) · ${groups.length} group(s)</div>
            </div>
            <span class="card-actions">
              <button class="tiny secondary" type="button" data-rename-zone="${escapeHtml(zone.id)}">Edit</button>
              <button class="tiny danger icon-button" type="button" data-delete-zone="${escapeHtml(zone.id)}" aria-label="Delete zone" title="Delete this zone">🗑</button>
            </span>
          </div>
          <div class="pill-row">${groups.map(b => `<span class="pill ${escapeHtml(b.type)}">${escapeHtml(b.name)}</span>`).join('') || '<span class="muted">No attached groups</span>'}</div>
          <div>${students.map(student => `<div class="zone-member-row"><span>${studentGroupDots(student.id)} ${escapeHtml(studentDisplay(student))}</span><button class="tiny secondary" type="button" data-remove-zone-student="${escapeHtml(zone.id)}" data-remove-student-id="${escapeHtml(student.id)}">Remove</button></div>`).join('')}</div>
        `;
    fragment.appendChild(card);
  });
  list.appendChild(fragment);
}


