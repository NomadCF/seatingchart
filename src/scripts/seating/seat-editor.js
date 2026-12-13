function cellTypeOptionsHtml(selected = 'seat') {
  const builtIns = [
    ['seat','Seat'], ['empty','Empty'], ['blocked','Blocked'], ['teacher','Teacher Desk'], ['table','Table'], ['door','Door'],
    ['wall','Wall'], ['walkway','Walkway'], ['window','Window'], ['projector','Projector'], ['board','Board'], ['carpet','Carpet'], ['ada','ADA Space']
  ];
  const built = builtIns.map(([value, label]) => `<option value="${escapeHtml(value)}" ${value === selected ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('');
  const custom = (state.customObjects || []).map(item => `<option value="${escapeHtml(item.type)}" ${item.type === selected ? 'selected' : ''}>${escapeHtml(item.label)}</option>`).join('');
  return built + custom;
}

function seatEditBatchContext(cellKey, options = {}) {
  const primaryObjectId = String(options.freeformObjectId || '');
  if (primaryObjectId && uiState.freeformSelectedObjectIds?.size > 1 && uiState.freeformSelectedObjectIds.has(primaryObjectId)) {
    const objects = (state.freeformLayout?.objects || []).filter(obj => obj.type === 'seat' && uiState.freeformSelectedObjectIds.has(String(obj.id)));
    const entries = objects.map(obj => {
      const key = ensureFreeformSeatGridLink(obj);
      if (key) mirrorFreeformSeatToGrid(obj, { clearStudentDuplicates: false, preserveObjectLock: true });
      return { id: String(obj.id), key };
    }).filter(item => item.key && state.cells[item.key]?.type === 'seat');
    if (entries.length > 1) return { keys: [...new Set(entries.map(item => item.key))], objectIds: [...new Set(entries.map(item => item.id))] };
  }
  if (!primaryObjectId && isContextCellSelectionBatch(cellKey)) {
    const keys = selectedCellKeysArray().filter(key => state.cells[key]?.type === 'seat');
    if (keys.length > 1) return { keys, objectIds: [] };
  }
  return { keys: [cellKey], objectIds: primaryObjectId ? [primaryObjectId] : [] };
}

function seatEditZoneOptionsHtml() {
  return ['<option value="">Choose a zone</option>'].concat(
    [...(state.zones || [])].sort((a,b) => String(a.name || '').localeCompare(String(b.name || '')))
      .map(zone => `<option value="${escapeHtml(zone.id)}">${escapeHtml(zone.name || 'Unnamed zone')}</option>`)
  ).join('');
}

function openSeatEditModal(cellKey, options = {}) {
  if (eyeModeBlocksSeatEditing() || eyeModeBlocksRoomEditing()) return blockEyeModeAction(eyeModeBlocksSeatEditing() ? 'seat' : 'room');
  const cell = state.cells[cellKey];
  if (!cell || cell.type !== 'seat') return false;
  const batch = seatEditBatchContext(cellKey, options);
  uiState.activeSeatEditCellKey = cellKey;
  uiState.activeSeatEditFreeformObjectId = options.freeformObjectId || null;
  uiState.activeSeatEditBatchCellKeys = batch.keys;
  uiState.activeSeatEditBatchFreeformObjectIds = batch.objectIds;
  const freeformObj = activeSeatEditFreeformObject();
  if (freeformObj) mirrorFreeformSeatToGrid(freeformObj, { clearStudentDuplicates: false, preserveObjectLock: true });
  const targets = activeSeatEditTargets();
  const batchMode = targets.length > 1;
  const lockedCount = targets.filter(item => item.locked).length;
  const editableCount = targets.length - lockedCount;
  const seatLocked = targets.length > 0 && lockedCount === targets.length;
  const student = getStudent(cell.assignedStudentId);
  const anchors = (cell.anchorGroupIds || []).map(getGroup).filter(Boolean);
  const zones = (cell.zoneIds || []).map(zoneById).filter(Boolean);
  el('seatEditTitle').textContent = batchMode ? `Edit ${targets.length} Selected Seats` : `Edit Cell ${cell.row},${cell.col}`;
  el('seatEditSummary').textContent = batchMode
    ? `${targets.length} selected seats · ${editableCount} editable${lockedCount ? ` · ${lockedCount} locked and skipped by batch changes` : ''}`
    : `Current: ${objectLabel(cell.type)}${student ? ` · ${studentDisplay(student)}` : ''}${anchors.length ? ` · Reserved for ${anchors.map(b => b.name).join(', ')}` : ''}${zones.length ? ` · Zones: ${zones.map(zone => zone.name).join(', ')}` : ''}${seatLocked ? ' · Locked (read-only until unlocked)' : ' · Unlocked'}`;
  const batchNotice = el('seatEditBatchNotice');
  if (batchNotice) {
    batchNotice.hidden = !batchMode;
    batchNotice.textContent = batchMode
      ? `Group and zone changes apply to all ${editableCount} unlocked selected seats. Student assignment and cell type remain individual-seat actions.${lockedCount ? ` ${lockedCount} locked seat${lockedCount === 1 ? ' is' : 's are'} left unchanged.` : ''}`
      : '';
  }
  const studentOptions = ['<option value="">No student selected</option>'].concat(
    [...state.students].sort((a,b) => studentDisplay(a).localeCompare(studentDisplay(b))).map(s => `<option value="${escapeHtml(s.id)}" ${String(s.id) === String(cell.assignedStudentId) ? 'selected' : ''}>${escapeHtml(studentDisplay(s))} - ${escapeHtml(studentMetaText(s))}</option>`)
  ).join('');
  el('seatEditStudentSelect').innerHTML = studentOptions;
  const groupOptions = ['<option value="">Choose a group</option>'].concat(
    [...state.groups].sort((a,b) => a.name.localeCompare(b.name)).map(b => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)} - ${escapeHtml(typeLabel(b.type))}</option>`)
  ).join('');
  el('seatEditGroupSelect').innerHTML = groupOptions;
  el('seatEditZoneSelect').innerHTML = seatEditZoneOptionsHtml();
  el('seatEditTypeSelect').innerHTML = cellTypeOptionsHtml(cell.type);
  el('seatEditLockBtn').textContent = seatLocked ? 'Unlock Seat' : 'Lock Seat';
  el('seatEditLockBtn').disabled = batchMode || cell.type !== 'seat' || (!cell.assignedStudentId && !freeformObj);
  setSeatEditLockedControls(seatLocked);
  if (freeformObj && !batchMode) {
    el('seatEditTitle').textContent = `Edit Freeform Seat${cell.row && cell.col ? ` · Grid ${cell.row},${cell.col}` : ''}`;
    el('seatEditSummary').textContent += freeformObj.locked ? ' · Freeform locked: unlock before changing assignment, groups, zones, or type' : ' · Freeform unlocked';
  }
  el('seatEditModal').classList.add('show');
  requestAnimationFrame(() => (batchMode ? el('seatEditGroupSelect') : (seatLocked ? el('seatEditLockBtn') : el('seatEditStudentSelect')))?.focus());
  return true;
}

function closeSeatEditModal() {
  el('seatEditModal').classList.remove('show');
  el('seatEditModal')?.querySelector('.seat-edit-modal')?.classList.remove('batch-edit');
  uiState.activeSeatEditCellKey = null;
  uiState.activeSeatEditFreeformObjectId = null;
  uiState.activeSeatEditBatchCellKeys = [];
  uiState.activeSeatEditBatchFreeformObjectIds = [];
}

function refreshSeatEditModal() {
  const key = uiState.activeSeatEditCellKey;
  const freeformObjectId = uiState.activeSeatEditFreeformObjectId;
  if (key && el('seatEditModal').classList.contains('show')) openSeatEditModal(key, { freeformObjectId });
}


