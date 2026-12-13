function selectedFreeformObject() {
  const id = Array.from(uiState.freeformSelectedObjectIds || [])[0];
  return (state.freeformLayout?.objects || []).find(obj => obj.id === id) || null;
}

function selectFreeformObject(id, additive = false, forceSingle = false) {
  if (!uiState.freeformSelectedObjectIds) uiState.freeformSelectedObjectIds = new Set();
  if (!additive) uiState.freeformSelectedObjectIds.clear();
  if (id) {
    const object = (state.freeformLayout?.objects || []).find(item => String(item.id) === String(id));
    if(object)for(const o of StudioModel.expand(state.freeformLayout,[object],{tablesOnly:forceSingle,infer:true})){
      uiState.freeformSelectedObjectIds.add(o.id);
    }
  }
  updateFreeformSelectionVisuals();
}

function updateFreeformSelectionVisuals() {
  document.querySelectorAll('.freeform-object').forEach(node => {
    node.classList.toggle('selected', uiState.freeformSelectedObjectIds?.has(node.dataset.objectId));
  });
  ModernizationSuite?.onFreeformSelectionChanged?.();
  syncFreeformToolbarState();
  ClassroomWorkflowV53.renderInspector();
}

function freeformSeatFallbackCell(obj) {
  if (!obj || obj.type !== 'seat' || !obj.cellKey) return null;
  const cell = state.cells?.[String(obj.cellKey)];
  return cell && cell.type === 'seat' ? cell : null;
}

function repairFreeformMissingAssignmentDetailsFromGrid() {
  if (!state.freeformLayout || !Array.isArray(state.freeformLayout.objects)) return;
  const assignedElsewhere = new Set(state.freeformLayout.objects
    .filter(obj => obj.type === 'seat' && obj.assignedStudentId)
    .map(obj => String(obj.assignedStudentId)));
  state.freeformLayout.objects.forEach(obj => {
    if (!obj || obj.type !== 'seat') return;
    const cell = freeformSeatFallbackCell(obj);
    if (!cell) return;
    if (!obj.assignedStudentId && cell.assignedStudentId && !assignedElsewhere.has(String(cell.assignedStudentId))) {
      obj.assignedStudentId = String(cell.assignedStudentId);
      obj.manual = Boolean(cell.manual);
      obj.locked = Boolean(cell.manual);
      assignedElsewhere.add(String(cell.assignedStudentId));
    }
    if ((!obj.anchorGroupIds || !obj.anchorGroupIds.length) && Array.isArray(cell.anchorGroupIds) && cell.anchorGroupIds.length) {
      obj.anchorGroupIds = deepClone(cell.anchorGroupIds);
    }
    if ((!obj.zoneIds || !obj.zoneIds.length) && Array.isArray(cell.zoneIds) && cell.zoneIds.length) {
      obj.zoneIds = deepClone(cell.zoneIds);
    }
  });
}

function gridSeatEntryForStudent(studentId) {
  const id = String(studentId || '');
  if (!id) return null;
  return Object.entries(state.cells || {}).find(([, cell]) => cell && cell.type === 'seat' && String(cell.assignedStudentId || '') === id) || null;
}

function ensureFreeformSeatGridLink(obj) {
  if (!obj || obj.type !== 'seat') return '';
  ensureGrid({ cleanup: false });
  if (obj.cellKey && state.cells[obj.cellKey] && state.cells[obj.cellKey].type === 'seat') return obj.cellKey;
  // New desks must never borrow a cell already linked to a different desk.
  const occupied = new Set((state.freeformLayout?.objects || [])
    .filter(other => other.id !== obj.id && other.cellKey).map(other => other.cellKey));
  const available = gridSeatEntriesSorted().filter(([key]) => !occupied.has(key));
  const mapped = available.find(([, cell]) => obj.assignedStudentId && cell.assignedStudentId === obj.assignedStudentId)
    || available.find(([, cell]) => !cell.assignedStudentId);
  if (mapped) {
    obj.cellKey = mapped[0];
    return obj.cellKey;
  }
  return '';
}

function activeSeatEditFreeformObject() {
  const id = uiState.activeSeatEditFreeformObjectId || '';
  return id ? (state.freeformLayout?.objects || []).find(obj => obj.id === id && obj.type === 'seat') || null : null;
}

function mirrorGridSeatToFreeformObject(obj) {
  if (!obj || obj.type !== 'seat') return false;
  const cell = freeformSeatFallbackCell(obj);
  if (!cell) return false;
  obj.assignedStudentId = cell.assignedStudentId || null;
  obj.manual = Boolean(cell.manual);
  obj.locked = Boolean(cell.manual);
  obj.anchorGroupIds = deepClone(cell.anchorGroupIds || []);
  obj.zoneIds = deepClone(cell.zoneIds || []);
  obj.comment = String(cell.comment || '').slice(0, 1200);
  return true;
}

function mirrorLinkedFreeformSeatsFromGrid(cellKey = '') {
  if (!state.freeformLayout || !Array.isArray(state.freeformLayout.objects)) return;
  state.freeformLayout.objects.forEach(obj => {
    if (!obj || obj.type !== 'seat') return;
    if (cellKey && String(obj.cellKey || '') !== String(cellKey)) return;
    mirrorGridSeatToFreeformObject(obj);
  });
}

function mirrorFreeformSeatToGrid(obj, { clearStudentDuplicates = true, preserveObjectLock = true } = {}) {
  if (!obj) return false;
  ensureGrid({ cleanup: false });
  if (obj.type !== 'seat') {
    if (obj.cellKey && state.cells[obj.cellKey]) applyCellTypeWithoutRender(obj.cellKey, obj.type || 'empty');
    return true;
  }
  const cellKey = ensureFreeformSeatGridLink(obj);
  const cell = cellKey ? state.cells[cellKey] : null;
  if (!cell) return false;
  if (clearStudentDuplicates && obj.assignedStudentId) {
    Object.entries(state.cells).forEach(([key, other]) => {
      if (key !== cellKey && other && other.assignedStudentId === obj.assignedStudentId) {
        other.assignedStudentId = null;
        other.manual = false;
      }
    });
  }
  cell.type = 'seat';
  cell.assignedStudentId = obj.assignedStudentId || null;
  cell.manual = Boolean(obj.assignedStudentId && (obj.locked || obj.manual));
  obj.manual = Boolean(cell.manual);
  if (!preserveObjectLock) obj.locked = Boolean(cell.manual);
  cell.anchorGroupIds = deepClone(obj.anchorGroupIds || []);
  cell.zoneIds = deepClone(obj.zoneIds || []);
  cell.comment = String(obj.comment || '').slice(0, 1200);
  return true;
}

function mirrorActiveSeatEditFreeformFromGrid() {
  const obj = activeSeatEditFreeformObject();
  if (!obj) return false;
  mirrorGridSeatToFreeformObject(obj);
  return true;
}

function setFreeformObjectLocked(obj, locked) {
  if (!obj) return false;
  obj.locked = Boolean(locked);
  if (obj.type === 'seat') {
    obj.manual = Boolean(obj.assignedStudentId && obj.locked);
    mirrorFreeformSeatToGrid(obj, { preserveObjectLock: true });
  }
  return true;
}

function activeSeatEditIsBatch() {
  return (uiState.activeSeatEditBatchCellKeys || []).length > 1;
}

function activeSeatEditTargets() {
  const freeformById = new Map((state.freeformLayout?.objects || []).map(obj => [String(obj.id), obj]));
  const freeformIds = new Set((uiState.activeSeatEditBatchFreeformObjectIds || []).map(String));
  const keys = activeSeatEditIsBatch()
    ? (uiState.activeSeatEditBatchCellKeys || [])
    : [uiState.activeSeatEditCellKey].filter(Boolean);
  return keys.map(key => {
    const cell = state.cells?.[key] || null;
    const object = [...freeformIds].map(id => freeformById.get(id)).find(obj => String(obj?.cellKey || '') === String(key))
      || (String(activeSeatEditFreeformObject()?.cellKey || '') === String(key) ? activeSeatEditFreeformObject() : null);
    return { key, cell, object, locked: object ? Boolean(object.locked) : Boolean(cell?.manual) };
  }).filter(item => item.cell?.type === 'seat');
}

function editableSeatEditTargets() {
  return activeSeatEditTargets().filter(item => !item.locked);
}

function activeSeatEditLocked() {
  const targets = activeSeatEditTargets();
  return targets.length > 0 && targets.every(item => item.locked);
}

function blockLockedSeatEditAction() {
  setLiveStatusMessage(activeSeatEditIsBatch()
    ? 'Every selected seat is locked. Unlock seats before changing their groups or zones.'
    : 'Unlock this seat before changing its student, groups, zones, type, or assignment.');
  return true;
}

function setSeatEditLockedControls(isLocked) {
  const batch = activeSeatEditIsBatch();
  const ids = ['seatEditStudentSelect','seatEditAssignStudentBtn','seatEditClearStudentBtn','seatEditGroupSelect','seatEditAddGroupBtn','seatEditClearGroupsBtn','seatEditZoneSelect','seatEditAddZoneBtn','seatEditClearZonesBtn','seatEditTypeSelect','seatEditApplyTypeBtn'];
  ids.forEach(id => {
    const node = el(id);
    if (!node) return;
    const batchAllowed = batch && ['seatEditGroupSelect','seatEditAddGroupBtn','seatEditClearGroupsBtn','seatEditZoneSelect','seatEditAddZoneBtn','seatEditClearZonesBtn'].includes(id);
    const disabled = batchAllowed ? editableSeatEditTargets().length === 0 : Boolean(isLocked);
    node.disabled = disabled;
    node.setAttribute('aria-disabled', disabled ? 'true' : 'false');
    if (disabled) node.title = batchAllowed ? 'Every selected seat is locked.' : 'Unlock this seat before editing this value.';
    else if (!['seatEditZoneSelect','seatEditAddZoneBtn','seatEditClearZonesBtn'].includes(id)) node.removeAttribute('title');
  });
  const modal = el('seatEditModal');
  modal?.classList.toggle('seat-edit-locked', Boolean(isLocked));
  modal?.querySelector('.seat-edit-modal')?.classList.toggle('batch-edit', batch);
  const notice = el('seatEditLockNotice');
  if (notice) notice.hidden = batch || !isLocked;
}

