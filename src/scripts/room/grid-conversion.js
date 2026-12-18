function freeformSeatRuleCoordinates(obj, layout = state.freeformLayout) {
  const canvas = layout?.canvas || {};
  const side = String(canvas.frontSide || 'top').toLowerCase();
  const centerX = (Number(obj.x) || 0) + (Number(obj.width) || 0) / 2;
  const centerY = (Number(obj.y) || 0) + (Number(obj.height) || 0) / 2;
  const scale = Math.max(40, Number(canvas.gridSize) || 20, ((Number(obj.width) || DEFAULT_FREEFORM_SEAT_WIDTH) + (Number(obj.height) || DEFAULT_FREEFORM_SEAT_HEIGHT)) / 2);
  if (side === 'bottom') return { row: Math.max(1, ((Number(canvas.height) || 1800) - centerY) / scale + 1), col: Math.max(1, centerX / scale + 1) };
  if (side === 'left') return { row: Math.max(1, centerX / scale + 1), col: Math.max(1, centerY / scale + 1) };
  if (side === 'right') return { row: Math.max(1, ((Number(canvas.width) || 2800) - centerX) / scale + 1), col: Math.max(1, centerY / scale + 1) };
  return { row: Math.max(1, centerY / scale + 1), col: Math.max(1, centerX / scale + 1) };
}


function prepareGridMirrorFromFreeformSeats({ clearUnlockedAssignments = false } = {}) {
  ensureFreeformLayout();
  let seats = freeformSeatObjectsSorted();
  const layout = state.freeformLayout;
  if (!seats.length) return false;
  const seatCount = seats.length;
  const currentCols = Math.max(1, Math.min(30, Number(state.cols) || Math.ceil(Math.sqrt(seatCount)) || 1));
  let cols = currentCols;
  let rows = Math.ceil(seatCount / cols);
  if (rows > 30) {
    cols = Math.min(30, Math.max(cols, Math.ceil(seatCount / 30)));
    rows = Math.ceil(seatCount / cols);
  }
  state.cols = Math.max(1, Math.min(30, cols));
  state.rows = Math.max(1, Math.min(30, rows));
  ensureGrid();
   
   
  seats = freeformSeatObjectsSorted();
  const entries = Object.entries(state.cells).sort(compareGridCellEntries);
  entries.forEach(([, cell]) => {
    cell.type = 'empty';
    cell.assignedStudentId = null;
    cell.manual = false;
    cell.anchorGroupIds = [];
    cell.zoneIds = [];
  });
  seats.forEach((obj, index) => {
    const entry = entries[index];
    if (!entry) return;
    const [cellKey, cell] = entry;
    const ruleCoords = freeformSeatRuleCoordinates(obj, layout);
    obj.cellKey = cellKey;
    cell.type = 'seat';
    cell.row = ruleCoords.row;
    cell.col = ruleCoords.col;
    const keepAssignment = !clearUnlockedAssignments || Boolean(obj.locked || obj.manual);
    cell.assignedStudentId = keepAssignment ? (obj.assignedStudentId || null) : null;
    cell.manual = Boolean(cell.assignedStudentId && (obj.locked || obj.manual));
    cell.accessible=!!obj.accessible;cell.surface=obj.surface;
    cell.anchorGroupIds = deepClone(obj.anchorGroupIds || []);
    cell.zoneIds = deepClone(obj.zoneIds || []);
    cell.comment = String(obj.comment || '').slice(0, 1200);
  });
  return true;
}

function createFreeformObjectsFromGrid({ keepAssignments = true } = {}) {
  ensureGrid();
  return freeformObjectsFromCells(state.cells, keepAssignments);
}

// Build a comparison grid without re-normalizing live objects or changing assignments.
function freeformObjectsFromCells(cells, keepAssignments = true) {
  const objects = [];
  const cellWidth = DEFAULT_FREEFORM_GRID_CELL_WIDTH;
  const cellHeight = DEFAULT_FREEFORM_GRID_CELL_HEIGHT;
  const gap = DEFAULT_FREEFORM_GRID_GAP;
  Object.entries(cells).sort(compareGridCellEntries).forEach(([cellKey, cell], index) => {
    const type = cell.type || 'seat';
    const width = type === 'seat' ? DEFAULT_FREEFORM_SEAT_WIDTH : (type === 'table' ? 240 : 160);
    const height = type === 'seat' ? DEFAULT_FREEFORM_SEAT_HEIGHT : (type === 'wall' ? 42 : 110);
    objects.push(normalizeFreeformObject({
      id: `freeform-${cellKey}`,
      accessible: cell.accessible, surface: cell.surface,
      cellKey,
      type,
      label: type === 'seat' ? '' : objectLabel(type),
      assignedStudentId: keepAssignments && type === 'seat' ? cell.assignedStudentId || null : null,
      manual: keepAssignments && type === 'seat' ? Boolean(cell.manual) : false,
      anchorGroupIds: keepAssignments && type === 'seat' ? deepClone(cell.anchorGroupIds || []) : [],
      zoneIds: deepClone(cell.zoneIds || []),
      comment: String(cell.comment || '').slice(0, 1200),
      x: 40 + (Number(cell.col) - 1) * (cellWidth + gap),
      y: 40 + (Number(cell.row) - 1) * (cellHeight + gap),
      width,
      height,
      rotation: 0,
      locked: Boolean(cell.manual),
      zIndex: index + 1,
      color: objectTypeColor(type)
    }, index));
  });
  return objects;
}

