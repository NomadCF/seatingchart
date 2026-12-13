function installFreeformEventDelegation(grid) {
  if (!grid || grid.dataset.freeformEventsInstalled === 'true') return;
  grid.dataset.freeformEventsInstalled = 'true';

  grid.addEventListener('pointerdown', event => {
    const node = delegatedFreeformObject(event);
    const obj = freeformObjectFromNode(node);
    if (!obj || (isMobileViewport() && uiState.mobileCarryItem)) return;
    beginFreeformPointerDrag(event, obj.id);
  });

  grid.addEventListener('click', event => {
    const node = delegatedFreeformObject(event);
    const obj = freeformObjectFromNode(node);
    if (!obj || !(event.target instanceof Element)) return;
    const rotateControl = event.target.closest('[data-freeform-rotate]');
    if (rotateControl) {
      event.preventDefault();
      event.stopPropagation();
      const suppression = uiState.suppressFreeformRotateClick;
      uiState.suppressFreeformRotateClick = null;
      if (suppression && suppression.id === obj.id && suppression.until >= Date.now()) return;
      rotateFreeformObject(obj.id, Number(rotateControl.dataset.freeformRotateDirection) < 0 ? -15 : 15);
      return;
    }
    if (isMobileViewport() && uiState.mobileCarryItem && obj.type === 'seat') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
      applyMobileCarryToFreeformObject(obj.id);
      return;
    }
    if (event.target.closest('[data-freeform-clear-seat], [data-freeform-lock], [data-freeform-delete]')) return;
    event.stopPropagation();
    const selectedIds = uiState.freeformSelectedObjectIds || new Set();
    if (!event.shiftKey && !event.altKey && selectedIds.size > 1 && selectedIds.has(String(obj.id))) {
      updateFreeformSelectionVisuals();
      return;
    }
    selectFreeformObject(obj.id, event.shiftKey, event.altKey);
  });

  grid.addEventListener('contextmenu', event => {
    const node = delegatedFreeformObject(event);
    const obj = freeformObjectFromNode(node);
    if (!obj) return;
    event.preventDefault();
    event.stopPropagation();
    selectFreeformObject(obj.id, event.shiftKey, event.altKey);
    if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
    showFreeformObjectContextMenu(obj.id, event.clientX, event.clientY);
  });

  grid.addEventListener('dblclick', event => {
    const node = delegatedFreeformObject(event);
    const obj = freeformObjectFromNode(node);
    if (obj?.type !== 'seat' || seatGestureTargetIsAction(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    openFreeformSeatSettings(obj.id);
  });

  grid.addEventListener('dragover', event => {
    const node = delegatedFreeformObject(event);
    const obj = freeformObjectFromNode(node);
    if (obj?.type !== 'seat' || obj.locked || eyeModeBlocksSeatEditing()) return;
    event.preventDefault();
    event.stopPropagation();
    node.classList.add('drop-target');
  });

  grid.addEventListener('dragleave', event => {
    const node = delegatedFreeformObject(event);
    if (!node || (event.relatedTarget instanceof Node && node.contains(event.relatedTarget))) return;
    node.classList.remove('drop-target');
  });

  grid.addEventListener('drop', event => {
    const node = delegatedFreeformObject(event);
    const obj = freeformObjectFromNode(node);
    if (!obj) return;
    event.preventDefault();
    event.stopPropagation();
    node.classList.remove('drop-target');
    if (obj.type !== 'seat') return;
    if (obj.locked) return blockLockedSeatEditAction();
    if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
    let data;
    try { data = JSON.parse(event.dataTransfer.getData('application/json')); } catch { return; }
    if (data.type === 'student') assignStudentToFreeformObject(data.id, obj.id, true);
  });
}

function installGridEventDelegation() {
  const grid = el('seatGrid');
  if (!grid || grid.dataset.delegatedEventsInstalled === 'true') return;
  grid.dataset.delegatedEventsInstalled = 'true';
  installDelegatedSeatSettingsGesture(grid);
  installFreeformEventDelegation(grid);

  const pendingSeatToolClicks = new Map();
  const cancelPendingSeatToolClick = cellKey => {
    const timer = pendingSeatToolClicks.get(cellKey);
    if (timer) clearTimeout(timer);
    pendingSeatToolClicks.delete(cellKey);
  };
  const scheduleSeatToolClick = (cellKey, type) => {
    cancelPendingSeatToolClick(cellKey);
    const timer = setTimeout(() => {
      pendingSeatToolClicks.delete(cellKey);
      const cell = state.cells[cellKey];
      if (!cell || state.layoutMode !== 'grid' || cell.type !== 'seat') return;
      if (eyeModeBlocksRoomEditing()) return;
      setCellType(cellKey, type);
    }, 560);
    pendingSeatToolClicks.set(cellKey, timer);
  };

  grid.addEventListener('contextmenu', event => {
    const studentTarget = delegatedGridStudent(event);
    if (studentTarget) {
      event.preventDefault();
      event.stopPropagation();
      if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
      showStudentGroupContextMenu(studentTarget.dataset.seatStudentId, event.clientX, event.clientY);
      return;
    }
    const cell = delegatedGridCell(event);
    if (!cell) return;
    event.preventDefault();
    if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
    showCellContextMenu(cell.dataset.cellKey, event.clientX, event.clientY);
  });

  grid.addEventListener('dblclick', event => {
    const cell = delegatedGridCell(event);
    const target = event.target instanceof Element ? event.target : null;
    if (!cell || seatGestureTargetIsAction(target)) return;
    const button = target?.closest('button');
    if (button && !button.classList.contains('keyboard-seat-focus')) return;
    cancelPendingSeatToolClick(cell.dataset.cellKey);
    event.preventDefault();
    event.stopPropagation();
    if (eyeModeBlocksSeatEditing() || eyeModeBlocksRoomEditing()) return blockEyeModeAction(eyeModeBlocksSeatEditing() ? 'seat' : 'room');
    openSeatEditModal(cell.dataset.cellKey);
  });

  grid.addEventListener('dragstart', event => {
    const studentTarget = delegatedGridStudent(event);
    if (!studentTarget) return;
    if (eyeModeBlocksSeatEditing()) {
      event.preventDefault();
      blockEyeModeAction('seat');
      return;
    }
    event.stopPropagation();
    event.dataTransfer?.setData('application/json', JSON.stringify({
      type: 'student',
      id: studentTarget.dataset.seatStudentId,
      sourceCellKey: delegatedGridCell(event)?.dataset.cellKey || ''
    }));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  });

  grid.addEventListener('mousedown', event => {
    const cell = delegatedGridCell(event);
    if (!cell || event.button !== 0 || !(event.target instanceof Element)) return;
    if (event.target.closest('button, [data-seat-student-id]') || eyeModeBlocksRoomEditing()) return;
    if (uiState.selectionMode || event.shiftKey) beginCellSelection(event, cell.dataset.cellKey);
  });

  grid.addEventListener('mouseover', event => {
    const cell = delegatedGridCell(event);
    if (!cell || (event.relatedTarget instanceof Node && cell.contains(event.relatedTarget))) return;
    if (uiState.designMode) showDesignModeTooltip(cell, event);
    if (!uiState.isSelectingCells || event.buttons !== 1) return;
    const cellKey = cell.dataset.cellKey;
    if (event.shiftKey && uiState.selectionAnchorKey && state.cells[uiState.selectionAnchorKey]) addCellRangeToSelection(uiState.selectionAnchorKey, cellKey);
    else addCellToSelection(cellKey);
  });

  grid.addEventListener('mousemove', event => {
    if (uiState.designMode && delegatedGridCell(event)) moveDesignModeTooltip(event);
  });

  grid.addEventListener('mouseout', event => {
    const cell = delegatedGridCell(event);
    if (!cell || (event.relatedTarget instanceof Node && cell.contains(event.relatedTarget))) return;
    if (uiState.designMode) hideDesignModeTooltip();
  });

  grid.addEventListener('click', event => {
    const cell = delegatedGridCell(event);
    if (!cell || !(event.target instanceof Element)) return;
    const cellKey = cell.dataset.cellKey;
    if (uiState.mobileCarryItem && isMobileViewport()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
      applyMobileCarryToCell(cellKey);
      return;
    }
    if (event.target.closest('button, [data-seat-student-id]')) return;
    if (uiState.skipNextCellClick) {
      uiState.skipNextCellClick = false;
      return;
    }
    if (uiState.selectionMode) {
      if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
      toggleCellSelection(cellKey);
      return;
    }
    if (event.shiftKey) {
      if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
      if (uiState.selectionAnchorKey && state.cells[uiState.selectionAnchorKey]) addCellRangeToSelection(uiState.selectionAnchorKey, cellKey);
      else addCellToSelection(cellKey);
      uiState.selectionAnchorKey = cellKey;
      return;
    }
    if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
    const selectedType = el('layoutTool')?.value || 'seat';
    const currentCell = state.cells[cellKey];
    if (!currentCell || currentCell.type === selectedType) return;
    if (currentCell.type === 'seat') {
      if (event.detail > 1) {
        cancelPendingSeatToolClick(cellKey);
        return;
      }
      if (event.detail === 0) {
        setCellType(cellKey, selectedType);
        return;
      }
      scheduleSeatToolClick(cellKey, selectedType);
      return;
    }
    setCellType(cellKey, selectedType);
  });

  grid.addEventListener('dragover', event => {
    const cell = delegatedGridCell(event);
    if (!cell || state.cells[cell.dataset.cellKey]?.type !== 'seat' || eyeModeBlocksSeatEditing()) return;
    event.preventDefault();
    cell.classList.add('drop-target');
  });

  grid.addEventListener('dragleave', event => {
    const cell = delegatedGridCell(event);
    if (!cell || (event.relatedTarget instanceof Node && cell.contains(event.relatedTarget))) return;
    cell.classList.remove('drop-target');
  });

  grid.addEventListener('drop', event => {
    const cell = delegatedGridCell(event);
    if (!cell) return;
    event.preventDefault();
    cell.classList.remove('drop-target');
    const cellKey = cell.dataset.cellKey;
    if (state.cells[cellKey]?.type !== 'seat') return;
    if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
    let data;
    try { data = JSON.parse(event.dataTransfer?.getData('application/json') || ''); } catch { return; }
    if (data.type === 'student') assignStudentToCell(data.id, cellKey, true, true);
    if (data.type === 'group') {
      if (eyeModeBlocksGroupEditing()) return blockEyeModeAction('group');
      const keys = isContextCellSelectionBatch(cellKey) ? selectedCellKeysArray() : [cellKey];
      keys.forEach(key => addGroupAnchorWithoutRender(data.id, key));
      renderAll();
      if (keys.length > 1) setLiveStatusMessage(`Reserved ${keys.length} selected seats for that group.`);
    }
  });
}

