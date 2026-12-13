function applyCellTypeWithoutRender(cellKey, type) {
  const cell = state.cells[cellKey];
  if (!cell) return false;
  cell.type = type;
  if (type !== 'seat') {
    cell.assignedStudentId = null;
    cell.manual = false;
    (cell.anchorGroupIds || []).forEach(groupId => {
      const group = getGroup(groupId);
      if (group) group.anchorSeats = (group.anchorSeats || []).filter(key => key !== cellKey);
    });
    cell.anchorGroupIds = [];
  } else {
    cell.anchorGroupIds = cell.anchorGroupIds || [];
  }
  return true;
}

function setCellType(cellKey, type) {
  setCellsType([cellKey], type);
}

function setCellsType(cellKeys, type) {
  if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
  const keys = Array.from(new Set((cellKeys || []).filter(key => state.cells[key])));
  if (!keys.length) return;
  let changed = 0;
  keys.forEach(key => {
    if (applyCellTypeWithoutRender(key, type)) changed += 1;
  });
  keys.forEach(key => mirrorLinkedFreeformSeatsFromGrid(key));
  renderAll();
  if (changed > 1) setLiveStatusMessage(`Marked ${changed} cells as ${objectLabel(type)}.`);
}

function selectedCellKeysArray() {
  cleanupSelectedCellKeys();
  return Array.from(uiState.selectedCellKeys);
}

function cleanupSelectedCellKeys() {
  if (!uiState?.selectedCellKeys) return;
  Array.from(uiState.selectedCellKeys).forEach(key => {
    if (!state.cells[key]) uiState.selectedCellKeys.delete(key);
  });
  if (uiState.selectionAnchorKey && !state.cells[uiState.selectionAnchorKey]) uiState.selectionAnchorKey = null;
}

function isContextCellSelectionBatch(cellKey) {
  cleanupSelectedCellKeys();
  return uiState.selectedCellKeys.size > 1 && uiState.selectedCellKeys.has(cellKey);
}

function contextCellKeys(cellKey) {
  return isContextCellSelectionBatch(cellKey) ? selectedCellKeysArray() : [cellKey].filter(Boolean);
}

function cellCoordsFromKey(cellKey) {
  const [row, col] = String(cellKey || '').split('-').map(Number);
  if (!Number.isFinite(row) || !Number.isFinite(col)) return null;
  return { row, col };
}

function cellRangeKeys(fromKey, toKey) {
  const from = cellCoordsFromKey(fromKey);
  const to = cellCoordsFromKey(toKey);
  if (!from || !to) return [];
  const rowStart = Math.min(from.row, to.row);
  const rowEnd = Math.max(from.row, to.row);
  const colStart = Math.min(from.col, to.col);
  const colEnd = Math.max(from.col, to.col);
  const keys = [];
  for (let row = rowStart; row <= rowEnd; row++) {
    for (let col = colStart; col <= colEnd; col++) {
      const key = keyOf(row, col);
      if (state.cells[key]) keys.push(key);
    }
  }
  return keys;
}

function addCellRangeToSelection(fromKey, toKey) {
  cellRangeKeys(fromKey, toKey).forEach(key => uiState.selectedCellKeys.add(key));
  updateCellSelectionVisuals();
}

function updateCellSelectionVisuals() {
  cleanupSelectedCellKeys();
  const grid = el('seatGrid');
  if (grid) {
    grid.querySelectorAll('.cell[data-cell-key]').forEach(cellEl => {
      cellEl.classList.toggle('multi-selected', uiState.selectedCellKeys.has(cellEl.dataset.cellKey));
    });
  }
  const count = uiState.selectedCellKeys.size;
  const countEl = el('selectedCellCount');
  if (countEl) countEl.textContent = `${count} selected`;
  const modeBtn = el('selectCellsBtn');
  if (modeBtn) {
    modeBtn.classList.toggle('active', uiState.selectionMode);
    modeBtn.setAttribute('aria-pressed', uiState.selectionMode ? 'true' : 'false');
    modeBtn.textContent = uiState.selectionMode ? 'Selecting' : 'Select Cells';
  }
  document.body.classList.toggle('cell-selection-mode', uiState.selectionMode || uiState.isSelectingCells);
}

function clearCellSelection() {
  uiState.selectedCellKeys.clear();
  uiState.isSelectingCells = false;
  uiState.selectionAnchorKey = null;
  updateCellSelectionVisuals();
  hideCellContextMenu();
}

function toggleCellSelectionMode() {
  uiState.selectionMode = !uiState.selectionMode;
  updateCellSelectionVisuals();
  setLiveStatusMessage(uiState.selectionMode ? 'Cell selection mode on. Drag or click cells to select them; Shift adds a range. Right-click one selected cell to apply an object to all selected cells.' : 'Cell selection mode off. Normal cell clicks apply the Click Tool.');
}

function addCellToSelection(cellKey, shouldUpdate = true) {
  if (!state.cells[cellKey]) return;
  uiState.selectedCellKeys.add(cellKey);
  if (shouldUpdate) updateCellSelectionVisuals();
}

function toggleCellSelection(cellKey) {
  if (!state.cells[cellKey]) return;
  if (uiState.selectedCellKeys.has(cellKey)) uiState.selectedCellKeys.delete(cellKey);
  else uiState.selectedCellKeys.add(cellKey);
  uiState.selectionAnchorKey = cellKey;
  updateCellSelectionVisuals();
}

function beginCellSelection(event, cellKey) {
  if (!state.cells[cellKey]) return false;
  event.preventDefault();
  event.stopPropagation();
  uiState.isSelectingCells = true;
  uiState.skipNextCellClick = true;
  const additive = event.shiftKey || event.ctrlKey || event.metaKey;
  if (!additive) uiState.selectedCellKeys.clear();
  if (event.shiftKey && uiState.selectionAnchorKey && state.cells[uiState.selectionAnchorKey]) {
    addCellRangeToSelection(uiState.selectionAnchorKey, cellKey);
  } else {
    addCellToSelection(cellKey);
    uiState.selectionAnchorKey = cellKey;
  }
  return true;
}

function endCellSelection() {
  if (!uiState.isSelectingCells) return;
  uiState.isSelectingCells = false;
  updateCellSelectionVisuals();
}

function selectCellFromPointer(event) {
  if (!uiState.isSelectingCells) return;
  const elementUnderPointer = document.elementFromPoint(event.clientX, event.clientY);
  const cellEl = elementUnderPointer?.closest?.('.cell[data-cell-key]');
  if (!cellEl) return;
  const cellKey = cellEl.dataset.cellKey;
  if (event.shiftKey && uiState.selectionAnchorKey && state.cells[uiState.selectionAnchorKey]) {
    addCellRangeToSelection(uiState.selectionAnchorKey, cellKey);
  } else {
    addCellToSelection(cellKey);
  }
}

