function ensureFreeformLayout({ rebuildMissing = false } = {}) {
  state.freeformLayout = normalizeFreeformLayout(state.freeformLayout);
  const objects = state.freeformLayout.objects || [];
  if (!objects.length && !state.freeformLayout.initialized) {
    state.freeformLayout.objects = createFreeformObjectsFromGrid({ keepAssignments: true });
    state.freeformLayout.initialized = true;
  } else if (rebuildMissing) {
     
     
     
     
    // Keep intentionally removed desks out of saved layouts, unless Grid now needs
    // the desk for a student. An existing fixture cannot stand in for an occupied seat.
    const existingKeys = new Set(objects.map(obj => obj.cellKey).filter(Boolean));
    const seatKeys = new Set(objects.filter(obj => obj.type === 'seat').map(obj => obj.cellKey));
    const ids = new Set(objects.map(obj => obj.id));
    const omitted = new Set(state.freeformLayout.omittedGridKeys);
    for (const obj of createFreeformObjectsFromGrid({ keepAssignments: true })) {
      if (obj.type === 'empty') continue;
      if (obj.assignedStudentId ? seatKeys.has(obj.cellKey) : existingKeys.has(obj.cellKey) || omitted.has(obj.cellKey)) continue;
      if (ids.has(obj.id)) obj.id = uid('freeform-object');
      objects.push(obj);
    }
  }
  restoreFreeformGeometryFromCache({ seedIfEmpty: true });
  state.freeformLayout.nextZ = Math.max(Number(state.freeformLayout.nextZ) || 1, ...state.freeformLayout.objects.map(obj => Number(obj.zIndex) || 1)) + 1;
  return state.freeformLayout;
}

function rebuildFreeformFromGrid({ keepAssignments = true } = {}) {
  state.freeformLayout = normalizeFreeformLayout(state.freeformLayout);
  state.freeformLayout.objects = createFreeformObjectsFromGrid({ keepAssignments });
  state.freeformLayout.omittedGridKeys = [];
  state.freeformLayout.initialized = true;
  state.freeformLayout.nextZ = state.freeformLayout.objects.length + 1;
  resetFreeformGeometryCache();
  persistFreeformGeometrySession('freeform-rebuild-from-grid');
}

function syncGridAssignmentsToFreeformByPosition() {
  ensureFreeformLayout({ rebuildMissing: true });
   
   
   
  const seats = freeformSeatObjectsSorted();
  const used = new Set();
  seats.forEach(obj => {
    const cell = freeformSeatFallbackCell(obj);
    if (!cell || used.has(cell)) return;
    used.add(cell);
    obj.assignedStudentId = cell.assignedStudentId || null;
    obj.manual = Boolean(cell.manual);
    obj.locked = Boolean(cell.manual || (!obj.assignedStudentId && obj.locked));
    obj.anchorGroupIds = deepClone(cell.anchorGroupIds || []);
    obj.zoneIds = deepClone(cell.zoneIds || []);
  });
  restoreFreeformGeometryFromCache();
}

function syncFreeformAssignmentsToGridByPosition() {
  if (!state.freeformLayout) return;
  ensureGrid();
  const seats = freeformSeatObjectsSorted();
  const gridSeatEntries = gridSeatEntriesSorted();
  // Keep the link to each original desk even after a rotation changes visual order.
  const remaining = new Map(gridSeatEntries);
  const pending = [];
  gridSeatEntries.forEach(([, cell]) => { cell.assignedStudentId = null; cell.manual = false; });
  for (const seat of seats) {
    if (!remaining.delete(seat.cellKey)) pending.push(seat);
  }
  const keys = remaining.keys();
  pending.sort((a,b) => Number(!!b.assignedStudentId)-Number(!!a.assignedStudentId));
  for (const seat of pending) seat.cellKey = keys.next().value || '';
  seats.forEach(obj => {
    const cell = freeformSeatFallbackCell(obj);
    if (!cell) return;
    cell.assignedStudentId = obj.assignedStudentId || null;
    cell.manual = Boolean(obj.manual || obj.locked);
    cell.accessible=!!obj.accessible;cell.surface=obj.surface;
    cell.anchorGroupIds = deepClone(obj.anchorGroupIds || []);
    cell.zoneIds = deepClone(obj.zoneIds || []);
  });
}

function switchLayoutMode(mode) {
  const nextMode = mode === 'freeform' ? 'freeform' : 'grid';
  if (nextMode === state.layoutMode) {
    ProductExperience?.syncMobileRoomActions?.();
    return;
  }
  if (eyeModeBlocksRoomEditing()) return blockEyeModeAction('room');
  if (uiState.gridResizeModeActive) cancelGridResizeMode({ announce: false });
  if (state.layoutMode === 'freeform' && freeformSeatObjectsSorted().length > gridSeatEntriesSorted().length) {
    if (freeformSeatObjectsSorted().length > 900 || !confirm('The room has more desks than the grid. Resize the grid to fit all desks? This replaces the grid pattern. Your Freeform room stays intact.')) {
      if (el('layoutModeSelect')) el('layoutModeSelect').value='freeform';
      return;
    }
    pushUndoSnapshot('Before fitting grid to room');
    prepareGridMirrorFromFreeformSeats();
  }
  if (nextMode === 'freeform') {
    state.layoutMode = 'freeform';
    ensureFreeformLayout({ rebuildMissing: true });
    syncGridAssignmentsToFreeformByPosition();
  } else {
    syncFreeformAssignmentsToGridByPosition();
    state.layoutMode = 'grid';
  }
  clearCellSelection();
  renderAll();
  ProductExperience?.syncMobileRoomActions?.();
  setLiveStatusMessage(nextMode === 'freeform' ? 'Switched to Freeform Room Layout.' : 'Switched to Standard Grid and kept linked seat assignments.');
}

function syncFreeformControlsFromState() {
  const mode = el('layoutModeSelect');
  if (mode && document.activeElement !== mode) mode.value = state.layoutMode === 'freeform' ? 'freeform' : 'grid';
  const layout = normalizeFreeformLayout(state.freeformLayout);
  const w = el('freeformCanvasWidthInput');
  const h = el('freeformCanvasHeightInput');
  const gridSize = el('freeformGridSizeInput');
  const frontSide = el('freeformFrontSideSelect');
  const snap = el('freeformSnapToggle');
  const passThrough = el('freeformSeatPassThroughToggle');
  const overlapOnDrop = el('freeformSeatOverlapToggle');
  const guides = el('freeformMagneticGuidesToggle');
  const zoomSlider = el('seatViewZoomSlider');
  const zoomValue = el('seatViewZoomValue');
  if (w && document.activeElement !== w) w.value = layout.canvas.width;
  if (h && document.activeElement !== h) h.value = layout.canvas.height;
  if (gridSize && document.activeElement !== gridSize) gridSize.value = layout.canvas.gridSize;
  if (frontSide && document.activeElement !== frontSide) frontSide.value = layout.canvas.frontSide || 'top';
  syncZoomRange(zoomSlider);
  if (zoomSlider && document.activeElement !== zoomSlider) zoomSlider.value = Math.round((Number(layout.canvas.zoom) || 1) * 100);
  if (zoomValue) zoomValue.textContent = `${Math.round((Number(layout.canvas.zoom) || 1) * 100)}%`;
  if (snap) snap.checked = layout.canvas.snap !== false;
  if (passThrough) passThrough.checked = Boolean(layout.canvas.allowSeatPassThrough);
  if (overlapOnDrop) overlapOnDrop.checked = Boolean(layout.canvas.allowSeatOverlapOnDrop);
  if (guides) guides.checked = layout.canvas.magneticGuides !== false;
  document.body.classList.toggle('freeform-layout-mode', state.layoutMode === 'freeform');
}

function freeformSnap(value) {
   
   
  const layout = state.freeformLayout && state.freeformLayout.canvas ? state.freeformLayout : normalizeFreeformLayout(state.freeformLayout);
  const size = Math.max(5, Number(layout.canvas?.gridSize) || 40);
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return layout.canvas?.snap === false ? numeric : Math.round(numeric / size) * size;
}

