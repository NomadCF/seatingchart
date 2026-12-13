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
}
