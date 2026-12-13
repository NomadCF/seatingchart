function typeLabel(type) {
  return GROUP_TYPE_LABELS[type] || GROUP_TYPE_LABELS.together;
}

function ruleTypeDescription(type) {
  return GROUP_TYPE_DESCRIPTIONS[type] || GROUP_TYPE_DESCRIPTIONS.together;
}

function priorityLabel(priority) {
  const value = Number(priority) || 6;
  if (value >= 10) return 'Must try';
  if (value >= 8) return 'Very high importance';
  if (value >= 6) return 'Important';
  if (value >= 4) return 'Preferred';
  return 'Nice to have';
}

function studentGroups(studentId) {
  const targetId = String(studentId || '');
  return state.groups.filter(group => (group.studentIds || []).map(String).includes(targetId));
}

function studentGroupDots(studentId, groups = studentGroups(studentId)) {
  if (!groups.length) {
    return '<span class="student-group-dots" title="No groups assigned"><span class="student-group-dot empty"></span></span>';
  }
  const title = groups.map(group => `${group.name} (${typeLabel(group.type)}, priority ${group.priority})`).join(' | ');
  return `<span class="student-group-dots" title="${escapeHtml(title)}">${groups.map(group => `<span class="student-group-dot" role="img" style="background:${escapeHtml(safeColor(group.color, '#2f6fed'))}" aria-label="${escapeHtml(group.name)}"></span>`).join('')}</span>`;
}

function calculateCellHeight(lookups = buildLookupMaps()) {
  let needed = normalCellFloor();
  Object.values(state.cells).forEach(cell => {
    if (!cell) return;
    const student = lookups.students.get(String(cell.assignedStudentId || ''));
    const studentGroupCount = student ? (lookups.groupsByStudent.get(String(student.id)) || []).length : 0;
    const anchorCount = (cell.anchorGroupIds || []).length;
    const groupRows = Math.ceil(Math.max(studentGroupCount, anchorCount) / 2);
    const nameLength = student ? studentDisplay(student).length : objectLabel(cell.type).length;
    const nameRows = Math.max(1, Math.ceil(nameLength / 15));
    let actionCount = cell.type === 'seat' ? 1 : 0;  
    if (student) actionCount += 2;  
    if (anchorCount) actionCount += 1;  
    if (cell.type === 'blocked') actionCount += 1;  
    const actionRows = Math.ceil(actionCount / 2);
    const labelRows = 1 + (cell.manual ? 1 : 0) + Math.ceil(anchorCount / 3);
    const groupPadding = Math.max(0, groupRows) * 8;
    const estimate = 82 + (labelRows * 12) + (nameRows * 17) + (actionRows * 29) + groupPadding;
    needed = Math.max(needed, estimate * gridViewScale());
  });
  return Math.max(normalCellFloor(), Math.ceil(needed));
}

function delegatedGridCell(event) {
  const target = event.target instanceof Element ? event.target : null;
  const cell = target?.closest('.cell[data-cell-key]');
  const grid = el('seatGrid');
  return cell && grid?.contains(cell) ? cell : null;
}

function delegatedGridStudent(event) {
  const target = event.target instanceof Element ? event.target : null;
  const student = target?.closest('[data-seat-student-id]');
  const grid = el('seatGrid');
  return student && grid?.contains(student) ? student : null;
}

function seatGestureTargetIsAction(target) {
  return Boolean(target?.closest?.([
    '[data-toggle-seat-lock]',
    '[data-clear-seat]',
    '[data-clear-anchor-seat]',
    '[data-block-seat]',
    '[data-make-seat]',
    '[data-placement-why]',
    '[data-freeform-clear-seat]',
    '[data-freeform-lock]',
    '[data-freeform-delete]',
    '[data-freeform-rotate]',
    '[data-freeform-resize]',
    'input',
    'select',
    'textarea'
  ].join(',')));
}

function delegatedFreeformObject(event) {
  const target = event.target instanceof Element ? event.target : null;
  const node = target?.closest('.freeform-object[data-object-id]');
  const grid = el('seatGrid');
  return node && grid?.contains(node) ? node : null;
}

function freeformObjectFromNode(node) {
  const objectId = String(node?.dataset?.objectId || '');
  return objectId ? (state.freeformLayout?.objects || []).find(item => String(item.id) === objectId) || null : null;
}

function openFreeformSeatSettings(objectId) {
  if (eyeModeBlocksSeatEditing() || eyeModeBlocksRoomEditing()) {
    blockEyeModeAction(eyeModeBlocksSeatEditing() ? 'seat' : 'room');
    return false;
  }
  const obj = (state.freeformLayout?.objects || []).find(item => String(item.id) === String(objectId) && item.type === 'seat');
  if (!obj) return false;
  const cellKey = ensureFreeformSeatGridLink(obj);
  if (!cellKey || !state.cells[cellKey]) return false;
  mirrorFreeformSeatToGrid(obj, { clearStudentDuplicates: false });
  return openSeatEditModal(cellKey, { freeformObjectId: obj.id });
}

function seatSettingsGestureContext(event) {
  if (state.layoutMode === 'freeform') {
    const node = delegatedFreeformObject(event);
    const obj = freeformObjectFromNode(node);
    return obj?.type === 'seat' ? { key: `freeform:${obj.id}`, kind: 'freeform', id: obj.id } : null;
  }
  const node = delegatedGridCell(event);
  const cellKey = String(node?.dataset?.cellKey || '');
  const cell = cellKey ? state.cells[cellKey] : null;
  return cell?.type === 'seat' && !uiState.designMode ? { key: `grid:${cellKey}`, kind: 'grid', id: cellKey } : null;
}

function openSeatSettingsGesture(context) {
  if (!context) return false;
  if (context.kind === 'freeform') return openFreeformSeatSettings(context.id);
  if (eyeModeBlocksSeatEditing() || eyeModeBlocksRoomEditing()) {
    blockEyeModeAction(eyeModeBlocksSeatEditing() ? 'seat' : 'room');
    return false;
  }
  return openSeatEditModal(context.id);
}

function installDelegatedSeatSettingsGesture(grid) {
  if (!grid || grid.dataset.seatSettingsGestureInstalled === 'true') return;
  grid.dataset.seatSettingsGestureInstalled = 'true';
  let pointer = null;
  let lastTap = null;
  let suppression = null;

  const clearPointer = () => {
    if (pointer?.timer) clearTimeout(pointer.timer);
    pointer = null;
  };
  const resetLastTap = () => { lastTap = null; };
  const open = (context, reason) => {
    if (!openSeatSettingsGesture(context)) return false;
    suppression = { key: context.key, until: Date.now() + 650 };
    setLiveStatusMessage(reason === 'long-press'
      ? 'Seat settings opened. Press and hold is the touch equivalent of double-click.'
      : 'Seat settings opened from a double-tap.');
    return true;
  };

  grid.addEventListener('pointerdown', event => {
    const context = seatSettingsGestureContext(event);
    if (!context || !['touch', 'pen'].includes(event.pointerType) || event.isPrimary === false || event.button !== 0) return;
    if (uiState.mobileRoomPanActive || seatGestureTargetIsAction(event.target)) return;
    clearPointer();
    pointer = {
      id: event.pointerId,
      context,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      longPress: false,
      timer: setTimeout(() => {
        if (!pointer || pointer.id !== event.pointerId || pointer.moved) return;
        pointer.longPress = open(pointer.context, 'long-press');
      }, 550)
    };
  }, true);

  grid.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) <= 10) return;
    pointer.moved = true;
    if (pointer.timer) clearTimeout(pointer.timer);
    pointer.timer = null;
  }, true);

  grid.addEventListener('pointerup', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const completed = pointer;
    clearPointer();
    if (completed.moved) {
      resetLastTap();
      return;
    }
    if (completed.longPress) {
      event.preventDefault();
      event.stopImmediatePropagation();
      resetLastTap();
      return;
    }
    const now = Date.now();
    if (lastTap?.key === completed.context.key && now - lastTap.at <= 360) {
      resetLastTap();
      if (open(completed.context, 'double-tap')) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      return;
    }
    lastTap = { key: completed.context.key, at: now };
  }, true);

  grid.addEventListener('pointercancel', clearPointer, true);
  ['click', 'contextmenu'].forEach(type => grid.addEventListener(type, event => {
    if (!suppression || Date.now() > suppression.until) return;
    if (seatSettingsGestureContext(event)?.key !== suppression.key) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true));
}

