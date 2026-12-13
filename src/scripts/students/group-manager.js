function groupManagerCarryDescription(payload = uiState.groupManagerCarryItem) {
  if (!payload) return { title: 'Ready to move', hint: 'Choose Pick Up on a student, group, zone, or group member.' };
  if (payload.type === 'student' || payload.type === 'groupMember') {
    const student = getStudent(payload.id);
    return {
      title: `Moving ${student ? studentDisplay(student) : 'student'}`,
      hint: payload.type === 'groupMember'
        ? 'Tap a group or zone to add this student there, or tap the remove area to remove them from the source group.'
        : 'Tap a group or zone to add this student.'
    };
  }
  if (payload.type === 'group') {
    const group = getGroup(payload.id);
    return { title: `Moving group ${group?.name || ''}`.trim(), hint: 'Tap a zone to attach this group to that preferred zone.' };
  }
  if (payload.type === 'zone') {
    const zone = zoneById(payload.id);
    return { title: `Moving zone ${zone?.name || ''}`.trim(), hint: 'Tap a group to attach that group to this preferred zone.' };
  }
  return { title: 'Ready to move', hint: 'Choose Pick Up on a student, group, zone, or group member.' };
}

function updateGroupManagerCarryUi() {
  const payload = uiState.groupManagerCarryItem;
  const banner = el('groupManagerCarryBanner');
  const description = groupManagerCarryDescription(payload);
  if (banner) banner.hidden = !payload;
  if (el('groupManagerCarryTitle')) el('groupManagerCarryTitle').textContent = description.title;
  if (el('groupManagerCarryHint')) el('groupManagerCarryHint').textContent = description.hint;

  document.querySelectorAll('#groupManagerModal .group-manager-carry-source, #groupManagerModal .group-manager-carry-target')
    .forEach(node => node.classList.remove('group-manager-carry-source', 'group-manager-carry-target'));
  if (!payload) return;

  const sourceSelector = payload.type === 'student'
    ? `.group-manager-student[data-student-id="${cssEscape(payload.id)}"]`
    : payload.type === 'groupMember'
      ? `.group-manager-member[data-student-id="${cssEscape(payload.id)}"][data-source-group-id="${cssEscape(payload.sourceGroupId || '')}"]`
      : payload.type === 'group'
        ? `.group-manager-group[data-group-id="${cssEscape(payload.id)}"]`
        : `.group-manager-zone[data-zone-id="${cssEscape(payload.id)}"]`;
  document.querySelectorAll(`#groupManagerModal ${sourceSelector}`).forEach(node => node.classList.add('group-manager-carry-source'));

  if (payload.type === 'student' || payload.type === 'groupMember') {
    document.querySelectorAll('#groupManagerModal .group-manager-group, #groupManagerModal .group-manager-zone')
      .forEach(node => node.classList.add('group-manager-carry-target'));
    if (payload.type === 'groupMember') el('groupManagerRemoveZone')?.classList.add('group-manager-carry-target');
  } else if (payload.type === 'group') {
    document.querySelectorAll('#groupManagerModal .group-manager-zone').forEach(node => node.classList.add('group-manager-carry-target'));
  } else if (payload.type === 'zone') {
    document.querySelectorAll('#groupManagerModal .group-manager-group').forEach(node => node.classList.add('group-manager-carry-target'));
  }
}

function clearGroupManagerCarry() {
  uiState.groupManagerCarryItem = null;
  updateGroupManagerCarryUi();
}

function setGroupManagerCarry(payload) {
  if (!payload || eyeModeBlocksGroupEditing()) return false;
  const normalized = { type: payload.type, id: String(payload.id || '') };
  if (payload.sourceGroupId) normalized.sourceGroupId = String(payload.sourceGroupId);
  const valid = normalized.type === 'student' ? !!getStudent(normalized.id)
    : normalized.type === 'groupMember' ? !!getStudent(normalized.id) && !!getGroup(normalized.sourceGroupId)
      : normalized.type === 'group' ? !!getGroup(normalized.id)
        : normalized.type === 'zone' ? !!zoneById(normalized.id)
          : false;
  if (!valid) return false;
  uiState.groupManagerCarryItem = normalized;
  updateGroupManagerCarryUi();
  return true;
}

function applyGroupManagerCarry(targetType, targetId) {
  const payload = uiState.groupManagerCarryItem;
  if (!payload) return false;
  const target = String(targetId || '');
  clearGroupManagerCarry();

  if (targetType === 'remove') {
    if (payload.type !== 'groupMember' || !payload.sourceGroupId) return false;
    removeStudentFromGroup(payload.sourceGroupId, payload.id);
    return true;
  }
  if (targetType === 'group') {
    if (payload.type === 'student' || payload.type === 'groupMember') return addStudentToGroup(target, payload.id, true);
    if (payload.type === 'zone') return attachGroupToZone(target, payload.id, true);
    return false;
  }
  if (targetType === 'zone') {
    if (payload.type === 'student' || payload.type === 'groupMember') return addStudentToZone(target, payload.id, true);
    if (payload.type === 'group') return attachGroupToZone(payload.id, target, true);
  }
  return false;
}

function writeManagerDragData(event, payload) {
  if (!event?.dataTransfer || !payload) return false;
  const text = JSON.stringify(payload);
  event.dataTransfer.setData('application/json', text);
  event.dataTransfer.setData('text/plain', text);
  event.dataTransfer.effectAllowed = payload.type === 'groupMember' ? 'move' : 'copyMove';
  return true;
}

function groupManagerPayloadFromTarget(target) {
  if (!target || target.closest?.('button, input, select, textarea, a')) return null;
  const member = target.closest?.('.group-manager-member[data-student-id][data-source-group-id]');
  if (member) {
    return {
      type: 'groupMember',
      id: member.dataset.studentId,
      sourceGroupId: member.dataset.sourceGroupId
    };
  }
  const student = target.closest?.('.group-manager-student[data-student-id]');
  if (student) return { type: 'student', id: student.dataset.studentId };
  const group = target.closest?.('.group-manager-group[data-group-id]');
  if (group) return { type: 'group', id: group.dataset.groupId };
  const zone = target.closest?.('.group-manager-zone[data-zone-id]');
  if (zone) return { type: 'zone', id: zone.dataset.zoneId };
  return null;
}

function groupManagerDropDestinationAt(clientX, clientY, payload = uiState.groupManagerCarryItem) {
  if (!payload || typeof document.elementFromPoint !== 'function') return null;
  const under = document.elementFromPoint(clientX, clientY);
  if (!under || !under.closest?.('#groupManagerModal')) return null;
  const remove = under.closest('#groupManagerRemoveZone');
  if (remove && payload.type === 'groupMember') return { type: 'remove', id: '', node: remove };
  const group = under.closest('.group-manager-group[data-group-id]');
  if (group && ['student', 'groupMember', 'zone'].includes(payload.type)) {
    return { type: 'group', id: group.dataset.groupId, node: group };
  }
  const zone = under.closest('.group-manager-zone[data-zone-id]');
  if (zone && ['student', 'groupMember', 'group'].includes(payload.type)) {
    return { type: 'zone', id: zone.dataset.zoneId, node: zone };
  }
  return null;
}

function groupManagerDragNode(target, payload) {
  if (!target || !payload) return null;
  if (payload.type === 'groupMember') return target.closest?.('.group-manager-member[data-student-id][data-source-group-id]') || null;
  if (payload.type === 'student') return target.closest?.('.group-manager-student[data-student-id]') || null;
  if (payload.type === 'group') return target.closest?.('.group-manager-group[data-group-id]') || null;
  if (payload.type === 'zone') return target.closest?.('.group-manager-zone[data-zone-id]') || null;
  return null;
}

function installGroupManagerDragDelegation() {
  const modal = el('groupManagerModal');
  if (!modal || modal.dataset.dragEventsInstalled === 'true') return;
  modal.dataset.dragEventsInstalled = 'true';

  const dropTarget = target => target?.closest?.('#groupManagerRemoveZone, .group-manager-group[data-group-id], .group-manager-zone[data-zone-id]') || null;
  const clearDropTarget = target => target?.classList?.remove('drop-target');

  modal.addEventListener('dragstart', event => {
    if (eyeModeBlocksGroupEditing()) {
      event.preventDefault();
      blockEyeModeAction('group');
      return;
    }
    const payload = groupManagerPayloadFromTarget(event.target);
    if (!payload) return;
    const node = groupManagerDragNode(event.target, payload);
    node?.classList.add('dragging');
    writeManagerDragData(event, payload);
  });

  modal.addEventListener('dragend', event => {
    event.target.closest?.('.group-manager-student, .group-manager-member, .group-manager-group, .group-manager-zone')?.classList.remove('dragging');
    modal.querySelectorAll('.drop-target').forEach(clearDropTarget);
  });

  modal.addEventListener('dragover', event => {
    const target = dropTarget(event.target);
    if (!target) return;
    event.preventDefault();
    if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
    target.classList.add('drop-target');
    if (event.dataTransfer) event.dataTransfer.dropEffect = target.id === 'groupManagerRemoveZone' ? 'move' : 'copy';
  });

  modal.addEventListener('dragleave', event => {
    const target = dropTarget(event.target);
    if (!target) return;
    const related = event.relatedTarget;
    if (related && target.contains(related)) return;
    clearDropTarget(target);
  });

  modal.addEventListener('drop', event => {
    const target = dropTarget(event.target);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    clearDropTarget(target);
    if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
    const data = readDragData(event);
    if (!data) return;

    if (target.id === 'groupManagerRemoveZone') {
      if (data.type === 'groupMember' && data.sourceGroupId && data.id) removeStudentFromGroup(data.sourceGroupId, data.id);
      return;
    }
    if (target.matches('.group-manager-group[data-group-id]')) {
      if (data.type === 'student' || data.type === 'groupMember') addStudentToGroup(target.dataset.groupId, data.id, true);
      if (data.type === 'zone') attachGroupToZone(target.dataset.groupId, data.id, true);
      return;
    }
    if (data.type === 'student' || data.type === 'groupMember') addStudentToZone(target.dataset.zoneId, data.id, true);
    if (data.type === 'group') attachGroupToZone(data.id, target.dataset.zoneId, true);
  });
}

function installGroupManagerPointerDragSupport() {
  const modal = el('groupManagerModal');
  if (!modal || modal.dataset.pointerDragInstalled === 'true') return;
  modal.dataset.pointerDragInstalled = 'true';
  let pending = null;
  let activeTarget = null;
  let suppressNextClick = false;

  const clearTarget = () => {
    activeTarget?.classList.remove('drop-target');
    activeTarget = null;
  };
  const reset = ({ clearCarry = true } = {}) => {
    clearTarget();
    modal.classList.remove('group-manager-pointer-dragging');
    pending = null;
    if (clearCarry) clearGroupManagerCarry();
  };
  const updateTarget = event => {
    clearTarget();
    const destination = groupManagerDropDestinationAt(event.clientX, event.clientY, pending?.payload);
    if (destination?.node) {
      activeTarget = destination.node;
      activeTarget.classList.add('drop-target');
    }
    return destination;
  };

  modal.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.pointerType === 'touch' || uiState.pageLocked) return;
    const payload = groupManagerPayloadFromTarget(event.target);
    if (!payload || eyeModeBlocksGroupEditing()) return;
    pending = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      payload,
      source: event.target.closest('.group-manager-member, .group-manager-student, .group-manager-group, .group-manager-zone'),
      active: false
    };
    pending.source?.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }, true);

  modal.addEventListener('pointermove', event => {
    if (!pending || event.pointerId !== pending.pointerId) return;
    if (!pending.active) {
      const distance = Math.hypot(event.clientX - pending.startX, event.clientY - pending.startY);
      if (distance < 7) return;
      pending.active = setGroupManagerCarry(pending.payload);
      if (!pending.active) return reset();
      modal.classList.add('group-manager-pointer-dragging');
      suppressNextClick = true;
    }
    event.preventDefault();
    updateTarget(event);
  }, { capture: true, passive: false });

  modal.addEventListener('pointerup', event => {
    if (!pending || event.pointerId !== pending.pointerId) return;
    const wasActive = pending.active;
    const destination = wasActive ? updateTarget(event) : null;
    pending.source?.releasePointerCapture?.(event.pointerId);
    if (wasActive) {
      event.preventDefault();
      clearTarget();
      modal.classList.remove('group-manager-pointer-dragging');
      pending = null;
      if (destination) applyGroupManagerCarry(destination.type, destination.id);
      else clearGroupManagerCarry();
      return;
    }
    pending = null;
  }, true);

  modal.addEventListener('pointercancel', event => {
    if (!pending || event.pointerId !== pending.pointerId) return;
    reset();
  }, true);

  modal.addEventListener('click', event => {
    if (!suppressNextClick) return;
    suppressNextClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}


function renderGroupManager() {
  const studentList = document.getElementById('groupManagerStudentList');
  const groupList = document.getElementById('groupManagerGroupList');
  const zoneList = document.getElementById('groupManagerZoneList');
  const studentCount = document.getElementById('groupManagerStudentCount');
  const groupCount = document.getElementById('groupManagerGroupCount');
  const zoneCount = document.getElementById('groupManagerZoneCount');
  if (!studentList || !groupList) return;

  if (studentCount) studentCount.textContent = state.students.length;
  if (groupCount) groupCount.textContent = state.groups.length;
  if (zoneCount) zoneCount.textContent = (state.zones || []).length;
  const assignedSeats = assignedSeatsByStudent();
  const zoneUsage = buildZoneUsageIndex(state.zones || []);

  studentList.innerHTML = '';
  if (!state.students.length) {
    studentList.innerHTML = '<div class="group-manager-empty">No students yet. Add students from Class Setup > Students or use Import Roster.</div>';
  } else {
    [...state.students]
      .sort((a, b) => studentDisplay(a).localeCompare(studentDisplay(b)))
      .forEach(student => {
        const card = document.createElement('div');
        card.className = 'student-card group-manager-student';
        card.draggable = true;
        card.dataset.studentId = student.id;
        card.title = 'Drag this student into a group or zone. On touch devices, choose Pick Up and then tap a destination.';
        const assigned = assignedSeats.get(String(student.id)) || null;
        card.innerHTML = `
              <div class="student-name">
                <span>${studentGroupDots(student.id)} ${escapeHtml(studentDisplay(student))}</span>
                <span class="card-actions">
                  <button class="tiny secondary" type="button" data-group-manager-pick="student" data-manager-item-id="${escapeHtml(student.id)}">Pick Up</button>
                  <button class="tiny secondary icon-button" type="button" data-edit-student-notes="${escapeHtml(student.id)}" aria-label="Open notes" title="Open categorized notes for this student.">📝</button>
                  <button class="tiny secondary student-edit-action" type="button" data-edit-student-id="${escapeHtml(student.id)}" title="Edit this student's information.">Edit</button>
                </span>
              </div>
              <div class="student-meta">${escapeHtml(studentMetaText(student))}${assigned ? ` · Seat ${assigned.row},${assigned.col}` : ''}</div>
            `;
        studentList.appendChild(card);
      });
  }

  groupList.innerHTML = '';
  if (!state.groups.length) {
    groupList.innerHTML = '<div class="group-manager-empty">No groups or rules yet. Create one from Class Setup > Groups & Rules first.</div>';
  } else {
    [...state.groups]
      .sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name))
      .forEach(group => {
        const members = (group.studentIds || []).map(getStudent).filter(Boolean).sort((a, b) => studentDisplay(a).localeCompare(studentDisplay(b)));
        const attachedZone = group.zoneId ? zoneById(group.zoneId) : null;
        const card = document.createElement('div');
        card.className = 'group-manager-group';
        card.draggable = true;
        card.dataset.groupId = group.id;
        card.style.setProperty('--manager-group-color', safeColor(group.color));
        card.title = 'Drop students here to add them to this group, or drop a zone here to attach this group to that zone.';
        const membersHtml = members.length
          ? members.map(student => `
                <div class="group-manager-member" draggable="true" data-student-id="${escapeHtml(student.id)}" data-source-group-id="${escapeHtml(group.id)}" title="Drag to the remove area to take this student out of this group. Right-click for all group options.">
                  <span>${studentGroupDots(student.id)} ${escapeHtml(studentDisplay(student))} <span class="muted">${escapeHtml(studentMetaText(student))}</span></span>
                  <span class="card-actions"><button type="button" class="tiny secondary" data-group-manager-pick="groupMember" data-manager-item-id="${escapeHtml(student.id)}" data-manager-source-group-id="${escapeHtml(group.id)}">Pick Up</button><button type="button" class="tiny secondary" data-remove-group-member="${escapeHtml(group.id)}" data-remove-student-id="${escapeHtml(student.id)}" title="Remove this student from this group only.">Remove</button></span>
                </div>
              `).join('')
          : '<div class="group-manager-empty">Drop students here to add them to this group.</div>';
        card.innerHTML = `
              <div class="group-manager-group-head">
                <div>
                  <div class="group-name"><span style="display:inline-flex;align-items:center;gap:7px;"><span class="group-swatch" style="background:${escapeHtml(safeColor(group.color))}"></span>${escapeHtml(group.name)}</span></div>
                  <div class="group-meta">${escapeHtml(typeLabel(group.type))} · Priority ${escapeHtml(String(group.priority))}${attachedZone ? ` · Zone: ${escapeHtml(attachedZone.name)}` : ''}</div>
                </div>
                <span class="card-actions"><span class="pill">${members.length} students</span><button class="tiny secondary" type="button" data-group-manager-pick="group" data-manager-item-id="${escapeHtml(group.id)}">Pick Up</button></span>
              </div>
              <div class="group-manager-members">${membersHtml}</div>
            `;
        groupList.appendChild(card);
      });
  }

  if (zoneList) {
    zoneList.innerHTML = '';
    const zones = state.zones || [];
    if (!zones.length) {
      zoneList.innerHTML = '<div class="group-manager-empty">No zones yet. Select cells in Room Layout, then save a zone from the Zones tab.</div>';
    } else {
      zones.forEach(zone => {
        const zoneId = String(zone.id);
        const students = (zone.studentIds || []).map(getStudent).filter(Boolean).sort((a,b) => studentDisplay(a).localeCompare(studentDisplay(b)));
        const groups = [...(zoneUsage.groupsByZone.get(zoneId) || [])].sort((a,b) => a.name.localeCompare(b.name));
        const cellCount = zoneUsage.cellCounts.get(zoneId) || 0;
        const card = document.createElement('div');
        card.className = 'group-manager-zone';
        card.draggable = true;
        card.dataset.zoneId = zone.id;
        card.style.setProperty('--manager-zone-color', safeColor(zone.color, '#8b5cf6'));
        card.title = 'Drop students or groups here. Drag this zone onto a group to attach that group to the zone.';
        const studentsHtml = students.length
          ? students.map(student => `<div class="zone-manager-member"><span>${studentGroupDots(student.id)} ${escapeHtml(studentDisplay(student))}</span><button class="tiny secondary" type="button" data-remove-zone-student="${escapeHtml(zone.id)}" data-remove-student-id="${escapeHtml(student.id)}">Remove</button></div>`).join('')
          : '<div class="group-manager-empty">Drop students here to mark them for this zone.</div>';
        const groupsHtml = groups.length
          ? groups.map(group => `<div class="zone-manager-group-chip"><span><span class="group-swatch" style="background:${escapeHtml(safeColor(group.color))}"></span> ${escapeHtml(group.name)}</span><button class="tiny secondary" type="button" data-detach-zone-group="${escapeHtml(zone.id)}" data-detach-group-id="${escapeHtml(group.id)}">Detach</button></div>`).join('')
          : '<div class="group-manager-empty">Drop groups here to attach them to this zone.</div>';
        card.innerHTML = `
              <div class="group-manager-zone-head">
                <div>
                  <div class="group-name"><span style="display:inline-flex;align-items:center;gap:7px;"><span class="zone-swatch" style="background:${escapeHtml(safeColor(zone.color, '#8b5cf6'))}"></span>${escapeHtml(zone.name)}</span></div>
                  <div class="group-meta">${cellCount} cell(s) · ${students.length} student(s) · ${groups.length} group(s)</div>
                </div>
                <span class="card-actions"><button class="tiny secondary" type="button" data-group-manager-pick="zone" data-manager-item-id="${escapeHtml(zone.id)}">Pick Up</button><button class="tiny secondary" type="button" data-rename-zone="${escapeHtml(zone.id)}">Edit</button><button class="tiny danger icon-button" type="button" data-delete-zone="${escapeHtml(zone.id)}" aria-label="Delete zone" title="Delete this zone">🗑</button></span>
              </div>
              <strong class="muted">Students</strong>
              <div class="group-manager-zone-members">${studentsHtml}</div>
              <strong class="muted" style="margin-top:7px;display:block;">Attached groups</strong>
              <div class="group-manager-zone-groups">${groupsHtml}</div>
            `;
        zoneList.appendChild(card);
      });
    }
  }

  updateGroupManagerCarryUi();
}

