function ensureGrid(options = {}) {
  state.customObjects = Array.isArray(state.customObjects)
    ? state.customObjects.map(normalizeCustomObject).filter(Boolean)
    : [];
  const next = {};
  for (let r = 1; r <= state.rows; r++) {
    for (let c = 1; c <= state.cols; c++) {
      const key = keyOf(r, c);
      next[key] = state.cells[key] || {
        row: r,
        col: c,
        type: 'seat',
        assignedStudentId: null,
        manual: false,
        anchorGroupIds: [],
        zoneIds: [],
        comment: ''
      };
      next[key].row = r;
      next[key].col = c;
      next[key].type = next[key].type || 'seat';
      next[key].anchorGroupIds = next[key].anchorGroupIds || [];
      next[key].zoneIds = Array.isArray(next[key].zoneIds) ? next[key].zoneIds : [];
      next[key].manual = Boolean(next[key].manual);
      next[key].comment = String(next[key].comment || '').slice(0, 1200);
    }
  }
  state.cells = next;
  if (options.cleanup !== false) cleanupInvalidAssignmentsAndAnchors();
}



function objectTypeColor(type) {
  return OBJECT_TYPE_COLORS[type] || '#eef2f7';
}

function normalizeFreeformObject(object, index = 0) {
  const source = object && typeof object === 'object' ? object : {};
  const type = source.type || 'seat';
  const isSeat = type === 'seat';
  return {
    ...(/^custom-[a-z0-9-]{1,35}$/.test(source.designId)?{designId:source.designId}:{}),
    ...(source.heightCm||source.chairPlan?.length||source.footprint?.length||source.attachmentPoints?.length?ItemDesigner.furnitureData(source):{}),
    ...(source.art?{art:ItemDesigner.art(source.art)}:{}),
    id: source.id || uid('freeform-object'),
    cellKey: source.cellKey ? String(source.cellKey) : '',
    tableRef: type!=='table' && source.tableRef ? String(source.tableRef) : '',
    ...(type==='door'&&source.doorHinge==='right'?{doorHinge:'right'}:{}),
    accessible: source.accessible === true,
    surface: source.surface === 'high' ? 'high' : 'standard',
    shape: source.shape === 'round' ? 'round' : 'rect',
    capacity: type==='table' ? Math.trunc(clampNumber(source.capacity || 0,0,16)) : 0,
    type,
    label: String(source.label || '').slice(0, 80),
    assignedStudentId: source.assignedStudentId ? String(source.assignedStudentId) : null,
    manual: Boolean(source.manual),
    anchorGroupIds: Array.isArray(source.anchorGroupIds) ? Array.from(new Set(source.anchorGroupIds.map(String))) : [],
    zoneIds: Array.isArray(source.zoneIds) ? Array.from(new Set(source.zoneIds.map(String))) : [],
    x: clampNumber(source.x ?? (40 + index * 18), 0, 10000),
    y: clampNumber(source.y ?? (40 + index * 18), 0, 10000),
    width: clampNumber(source.width ?? (isSeat ? DEFAULT_FREEFORM_SEAT_WIDTH : 160), isSeat ? MIN_FREEFORM_SEAT_WIDTH : 28, 2000),
    height: clampNumber(source.height ?? (isSeat ? DEFAULT_FREEFORM_SEAT_HEIGHT : 96), isSeat ? MIN_FREEFORM_SEAT_HEIGHT : 24, 2000),
    rotation: clampNumber(source.rotation ?? 0, -360, 360),
    locked: Boolean(source.locked),
    zIndex: clampNumber(source.zIndex ?? (index + 1), 1, 100000),
    color: safeColor(source.color, objectTypeColor(type)),
    groupId: source.groupId ? String(source.groupId) : '',
    comment: String(source.comment || '').trim().slice(0, 1200)
  };
}

function normalizePhysicalRoomRecord(value) {
  const source = value && typeof value === 'object' ? value : {};
  const background = source.background && typeof source.background === 'object' ? source.background : {};
  const unit = source.unit === 'm' ? 'm' : 'ft';
  const dataUrl = /^data:image\//i.test(String(background.dataUrl || '')) && String(background.dataUrl || '').length <= 8000000
    ? String(background.dataUrl)
    : '';
  return {
    enabled: Boolean(source.enabled),
    unit,
    width: clampNumber(source.width ?? (unit === 'm' ? 9 : 30), unit === 'm' ? 2 : 6, unit === 'm' ? 100 : 330),
    height: clampNumber(source.height ?? (unit === 'm' ? 7.3 : 24), unit === 'm' ? 2 : 6, unit === 'm' ? 100 : 330),
    gridStep: clampNumber(source.gridStep ?? (unit === 'm' ? .5 : 1), unit === 'm' ? .1 : .25, unit === 'm' ? 10 : 20),
    showGrid: source.showGrid !== false,
    showRulers: source.showRulers !== false,
    showObjectMeasurements: source.showObjectMeasurements !== false,
    background: {
      dataUrl,
      name: String(background.name || '').slice(0, 120),
      visible: background.visible !== false,
      opacity: clampNumber(background.opacity ?? .42, .05, 1),
      scalePct: clampNumber(background.scalePct ?? 100, 20, 300),
      offsetXPct: clampNumber(background.offsetXPct ?? 0, -100, 100),
      offsetYPct: clampNumber(background.offsetYPct ?? 0, -100, 100),
      rotation: clampNumber(background.rotation ?? 0, -180, 180),
      print: Boolean(background.print),
      locked: background.locked !== false
    }
  };
}

function normalizeFreeformLayout(layout) {
  const sourceIsObject = Boolean(layout && typeof layout === 'object');
  const source = sourceIsObject ? layout : {};
  const canvas = source.canvas && typeof source.canvas === 'object' ? source.canvas : {};
  const hasObjectCollection = Array.isArray(source.objects);
  const objects = hasObjectCollection ? source.objects.map(normalizeFreeformObject) : [];
  return {
    pendingLayout: source.pendingLayout === true,
    initialized: source.initialized === true || objects.length > 0,
    omittedGridKeys: Array.isArray(source.omittedGridKeys) ? source.omittedGridKeys.slice(0,900).map(String) : [],
    physicalRoom: normalizePhysicalRoomRecord(source.physicalRoom),
    activityLayouts: source.activityLayouts && typeof source.activityLayouts === 'object' ? deepClone(source.activityLayouts) : null,
    stationRotations: source.stationRotations && typeof source.stationRotations === 'object' ? deepClone(source.stationRotations) : null,
    testingMode: source.testingMode && typeof source.testingMode === 'object' ? deepClone(source.testingMode) : null,
    canvas: {
      width: clampNumber(canvas.width ?? 2800, 400, 12000),
      height: clampNumber(canvas.height ?? 1800, 300, 12000),
      gridSize: clampNumber(canvas.gridSize ?? DEFAULT_PAGE_SETTINGS.freeformGridSize, 5, 80),
      snap: canvas.snap ?? DEFAULT_PAGE_SETTINGS.freeformSnapToGrid,
      allowSeatPassThrough: canvas.allowSeatPassThrough ?? DEFAULT_PAGE_SETTINGS.freeformAllowSeatPassThrough,
      allowSeatOverlapOnDrop: canvas.allowSeatOverlapOnDrop ?? DEFAULT_PAGE_SETTINGS.freeformAllowSeatOverlapOnDrop,
      magneticGuides: canvas.magneticGuides ?? DEFAULT_PAGE_SETTINGS.freeformMagneticGuides,
      showMinimap: canvas.showMinimap ?? DEFAULT_PAGE_SETTINGS.freeformShowMinimap,
      showPrintBoundaries: canvas.showPrintBoundaries ?? DEFAULT_PAGE_SETTINGS.freeformShowPrintBoundaries,
      printPageSize: ['letter','legal','a4'].includes(String(canvas.printPageSize || '').toLowerCase()) ? String(canvas.printPageSize).toLowerCase() : 'letter',
      printOrientation: ['portrait','landscape'].includes(String(canvas.printOrientation || '').toLowerCase()) ? String(canvas.printOrientation).toLowerCase() : 'landscape',
      printMargin: clampNumber(canvas.printMargin ?? 0.35, 0, 1.5),
      printScaleMode: ['actual','fit','tile'].includes(String(canvas.printScaleMode || '').toLowerCase()) ? String(canvas.printScaleMode).toLowerCase() : 'tile',
      printCropMarks: Boolean(canvas.printCropMarks),
      frontSide: ['top','right','bottom','left'].includes(String(canvas.frontSide || '').toLowerCase()) ? String(canvas.frontSide).toLowerCase() : 'top',
      roomArt: canvas.roomArt === true,
      zoom: clampNumber(canvas.zoom ?? 1, 0.1, 2.5)
    },
    objects,
    groups: Array.isArray(source.groups) ? source.groups.map((group, index) => ({
          id: group?.id ? String(group.id) : uid('freeform-group'),
          name: String(group?.name || `Group ${index + 1}`).trim().slice(0, 60) || `Group ${index + 1}`,
          color: safeColor(group?.color, defaultGroupColor(index + 5)),
          locked: Boolean(group?.locked)
        })) : [],
    roomHistory: Array.isArray(source.roomHistory) ? source.roomHistory.slice(0, 24).map((entry, index) => ({
          id: entry?.id ? String(entry.id) : uid('room-version'),
          name: String(entry?.name || `Room Version ${index + 1}`).trim().slice(0, 80) || `Room Version ${index + 1}`,
          createdAt: entry?.createdAt || new Date().toISOString(),
          initialized: entry?.initialized === true || (Array.isArray(entry?.objects) && entry.objects.length > 0),
          canvas: entry?.canvas && typeof entry.canvas === 'object' ? deepClone(entry.canvas) : {},
          groups: Array.isArray(entry?.groups) ? deepClone(entry.groups) : [],
          objects: Array.isArray(entry?.objects) ? deepClone(entry.objects) : []
        })) : [],
    nextZ: Math.max(Number(source.nextZ) || 1, objects.reduce((max, obj) => Math.max(max, Number(obj.zIndex) || 1), 1) + 1)
  };
}

function compareGridCellEntries(a, b) {
  return (Number(a[1].row) - Number(b[1].row)) || (Number(a[1].col) - Number(b[1].col));
}

function gridSeatEntriesSorted() {
  ensureGrid();
  return Object.entries(state.cells)
    .filter(([, cell]) => cell.type === 'seat')
    .sort(compareGridCellEntries);
}

function freeformObjectsSorted(objects = state.freeformLayout?.objects || []) {
  return [...objects].sort((a, b) => (Number(a.y) - Number(b.y)) || (Number(a.x) - Number(b.x)) || String(a.id).localeCompare(String(b.id)));
}

function freeformSeatObjectsSorted() {
  ensureFreeformLayout();
  return freeformObjectsSorted((state.freeformLayout.objects || []).filter(obj => obj.type === 'seat'));
}
function freeformRoomFrontSide() {
  const side = String(state.freeformLayout?.canvas?.frontSide || 'top').toLowerCase();
  return ['top','right','bottom','left'].includes(side) ? side : 'top';
}

