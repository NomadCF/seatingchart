// A fresh 30-desk room gets five centered rows with a wider middle aisle.
// Older planners may already have materialized the provisional rows. Recognize
// only that exact empty grid, never rearrange furniture the teacher has placed.
function arrangeStarterRoom(layout, grid) {
  const {canvas,objects,physicalRoom}=layout;
  const cls=activeClassRecord();
  if (!layout.pendingLayout || state.rows!==5 || state.cols!==6 || objects.length!==30 ||
      canvas.width!==2800 || canvas.height!==1800 || canvas.frontSide!=='top' ||
      physicalRoom.enabled || physicalRoom.background.dataUrl ||
      layout.groups.length || layout.roomHistory.length || layout.omittedGridKeys.length ||
      cls?.roomLink || cls?.itemHolds?.length || cls?.teamReservation || cls?.roomRevision ||
      state.seatingPlans.length || state.zones.length) return false;
  const baseline=grid || freeformObjectsFromCells(state.cells);
  const pristine=objects.every((desk,i)=>{
    const original=baseline[i];
    return original?.type==='seat' && !original.assignedStudentId && !original.manual &&
      desk.type==='seat' && desk.cellKey===original.cellKey && desk.id===original.id &&
      desk.width===original.width && desk.height===original.height && desk.x===original.x && desk.y===original.y &&
      !desk.locked && !desk.manual && !desk.assignedStudentId && !desk.accessible && desk.surface==='standard' &&
      !desk.rotation && !desk.tableRef && !desk.groupId && !desk.zoneIds.length &&
      !desk.anchorGroupIds.length && !desk.comment && !desk.label && !desk.art && !desk.designId &&
      desk.color===original.color && desk.shape==='rect' && !desk.footprint?.length;
  });
  if (!pristine) return false;
  const pitch=280,aisle=200,marginX=160,marginY=100;
  canvas.width=2*marginX+5*pitch+aisle+DEFAULT_FREEFORM_SEAT_WIDTH;
  canvas.height=2*marginY+4*pitch+DEFAULT_FREEFORM_SEAT_HEIGHT;
  objects.forEach((desk,i)=>{
    const column=i%6;
    desk.x=marginX+column*pitch+(column>=3?aisle:0);
    desk.y=marginY+Math.floor(i/6)*pitch;
  });
  return true;
}

// Read pre-8 rooms once. Keep cell keys for assignments, saved plans and rule evaluation.
function upgradeLegacyRoom({ openingClass = false } = {}) {
  const newClass = state.freeformLayout?.pendingLayout && !state.freeformLayout.initialized;
  if (state.layoutMode === 'freeform' && !newClass) {
    if (openingClass && state.freeformLayout?.pendingLayout && arrangeStarterRoom(state.freeformLayout)) resetFreeformGeometryCache();
    return;
  }
  const layout = normalizeFreeformLayout(state.freeformLayout);
  const grid = createFreeformObjectsFromGrid().filter(item => item.type !== 'empty');
  if (!layout.initialized) {
    layout.pendingLayout = !!newClass;
    // Keep cell spacing stable for existing proximity rules, even on a larger canvas.
    layout.canvas.width = Math.max(layout.canvas.width, state.cols * (DEFAULT_FREEFORM_GRID_CELL_WIDTH + DEFAULT_FREEFORM_GRID_GAP) + 80);
    layout.canvas.height = Math.max(layout.canvas.height, state.rows * (DEFAULT_FREEFORM_GRID_CELL_HEIGHT + DEFAULT_FREEFORM_GRID_GAP) + 80);
    layout.canvas.roomArt = true;
    for (const item of grid) {
      if (item.type !== 'seat') item.label = StudioModel.catalog[item.type]?.[0] || item.label;
    }
    layout.objects = grid;
    arrangeStarterRoom(layout,grid);
  } else {
    // Keep existing geometry and table links. The last active grid owns its assignments,
    // including explicitly cleared seats. Never revive intentionally deleted furniture.
    const byKey = new Map(grid.map(o => [o.cellKey, o]));
    const matched = new Set();
    const assigned = new Set(grid.map(o => o.assignedStudentId).filter(Boolean));
    for (const item of layout.objects.filter(o => o.type === 'seat')) {
      const cell = byKey.get(item.cellKey);
      if (cell?.type === 'seat' && !matched.has(item.cellKey)) {
        item.assignedStudentId = cell.assignedStudentId;
        item.locked = cell.manual || (!item.manual && item.locked);
        item.manual = cell.manual;
        item.zoneIds = cell.zoneIds;
        item.anchorGroupIds = cell.anchorGroupIds;
        if (cell.comment) item.comment = cell.comment;
        matched.add(item.cellKey);
      } else {
        if (matched.has(item.cellKey)) item.cellKey = '';
        if (assigned.has(item.assignedStudentId)) {
          item.assignedStudentId = null;
          item.manual = false;
        }
      }
    }
    const known = new Set([...layout.omittedGridKeys, ...layout.objects.map(o => o.cellKey)]);
    const ids = new Set(layout.objects.map(o => o.id));
    for (const item of grid) {
      if (matched.has(item.cellKey) || (known.has(item.cellKey) && !item.assignedStudentId)) continue;
      if (ids.has(item.id)) item.id = uid('freeform-object');
      layout.objects.push(item);
    }
  }
  state.layoutMode = 'freeform';
  state.freeformLayout = normalizeFreeformLayout({...layout, initialized:true});
  resetFreeformGeometryCache();
}

function ensureFreeformLayout({ rebuildMissing = false } = {}) {
  upgradeLegacyRoom();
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
  state.freeformLayout.nextZ = Math.max(Number(state.freeformLayout.nextZ) || 1, ...state.freeformLayout.objects.map(obj => (Number(obj.zIndex) || 1) + 1));
  return state.freeformLayout;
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

function syncFreeformControlsFromState() {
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

