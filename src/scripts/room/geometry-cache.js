function freeformGeometryRecord(obj) {
  if (!obj || typeof obj !== 'object') return null;
  return {
    id: String(obj.id || ''),
    cellKey: obj.cellKey ? String(obj.cellKey) : '',
    type: String(obj.type || 'seat'),
    label: String(obj.label || ''),
    color: obj.color || objectTypeColor(obj.type || 'seat'),
    x: Number.isFinite(Number(obj.x)) ? Number(obj.x) : 0,
    y: Number.isFinite(Number(obj.y)) ? Number(obj.y) : 0,
    width: Number.isFinite(Number(obj.width)) ? Math.max(obj.type === 'seat' ? MIN_FREEFORM_SEAT_WIDTH : 28, Number(obj.width)) : (obj.type === 'seat' ? DEFAULT_FREEFORM_SEAT_WIDTH : 160),
    height: Number.isFinite(Number(obj.height)) ? Math.max(obj.type === 'seat' ? MIN_FREEFORM_SEAT_HEIGHT : 24, Number(obj.height)) : (obj.type === 'seat' ? DEFAULT_FREEFORM_SEAT_HEIGHT : 96),
    rotation: Number.isFinite(Number(obj.rotation)) ? Number(obj.rotation) : 0,
    locked: Boolean(obj.locked),
    zIndex: Number.isFinite(Number(obj.zIndex)) ? Number(obj.zIndex) : 1
  };
}

function ensureFreeformGeometryCache() {
  if (!(uiState.freeformGeometryCache instanceof Map)) uiState.freeformGeometryCache = new Map();
  return uiState.freeformGeometryCache;
}

function rememberFreeformGeometry(objects = state.freeformLayout?.objects || [], { replace = false } = {}) {
  const cache = ensureFreeformGeometryCache();
  if (replace) cache.clear();
  if (!Array.isArray(objects)) return cache;
  objects.forEach(obj => {
    const record = freeformGeometryRecord(obj);
    if (!record || !record.id) return;
    cache.set(`id:${record.id}`, record);
    if (record.cellKey) cache.set(`cell:${record.cellKey}`, record);
  });
  uiState.freeformGeometryCacheReady = cache.size > 0;
  return cache;
}

function forgetFreeformGeometry(ids = []) {
  const cache = ensureFreeformGeometryCache();
  const idSet = new Set(Array.from(ids || []).map(String));
  if (!idSet.size) return;
  for (const key of Array.from(cache.keys())) {
    const record = cache.get(key);
    if (record && idSet.has(String(record.id || ''))) cache.delete(key);
  }
  uiState.freeformGeometryCacheReady = cache.size > 0;
}

function restoreFreeformGeometryFromCache({ seedIfEmpty = false } = {}) {
  if (!Array.isArray(state.freeformLayout?.objects)) return false;
  const cache = ensureFreeformGeometryCache();
  if (!cache.size && seedIfEmpty) {
    rememberFreeformGeometry(state.freeformLayout.objects, { replace: true });
    return false;
  }
  let restored = false;
  state.freeformLayout.objects.forEach(obj => {
    if (!obj || typeof obj !== 'object') return;
    const record = cache.get(`id:${String(obj.id || '')}`) || (obj.cellKey ? cache.get(`cell:${String(obj.cellKey)}`) : null);
    if (!record) return;
    obj.x = record.x;
    obj.y = record.y;
    obj.width = record.width;
    obj.height = record.height;
    obj.rotation = record.rotation;
    obj.type = record.type;
    obj.label = record.label;
    obj.color = safeColor(record.color, objectTypeColor(record.type));
    obj.locked = Boolean(record.locked);
    obj.zIndex = record.zIndex;
    restored = true;
  });
  return restored;
}

function resetFreeformGeometryCache() {
  const cache = ensureFreeformGeometryCache();
  cache.clear();
  uiState.freeformGeometryCacheReady = false;
  rememberFreeformGeometry(state.freeformLayout?.objects || [], { replace: true });
}

function freeformGeometrySessionClassKey() {
  return String(state.activeClassId || activeClassRecord()?.id || 'default-class');
}

function persistFreeformGeometrySession(reason = 'freeform-geometry') {
  if (!Array.isArray(state.freeformLayout?.objects) || !state.freeformLayout.objects.length) {
    clearFreeformGeometrySession();
    return true;
  }
  const records = state.freeformLayout.objects.map(freeformGeometryRecord).filter(Boolean);
  const payload = {
    revision: APP_REVISION,
    reason,
    savedAt: new Date().toISOString(),
    classId: freeformGeometrySessionClassKey(),
    layoutMode: state.layoutMode === 'freeform' ? 'freeform' : 'grid',
    canvas: deepClone(state.freeformLayout.canvas || {}),
    objects: records
  };
  return safeStorageSet('sessionStorage', FREEFORM_GEOMETRY_SESSION_KEY, JSON.stringify(payload));
}

function clearFreeformGeometrySession() {
  safeStorageRemove('sessionStorage', FREEFORM_GEOMETRY_SESSION_KEY);
}

function restoreFreeformGeometrySessionForCurrentClass() {
  if (!Array.isArray(state.freeformLayout?.objects) || !state.freeformLayout.objects.length) return false;
  let payload = null;
  try { payload = JSON.parse(safeStorageGet('sessionStorage', FREEFORM_GEOMETRY_SESSION_KEY) || 'null'); }
  catch (err) { payload = null; }
  if (!payload || !Array.isArray(payload.objects)) return false;
  const classKey = freeformGeometrySessionClassKey();
  if (payload.classId && String(payload.classId) !== classKey) return false;
  const byId = new Map();
  const byCell = new Map();
  payload.objects.forEach(record => {
    if (!record || typeof record !== 'object') return;
    if (record.id) byId.set(`id:${String(record.id)}`, record);
    if (record.cellKey) byCell.set(`cell:${String(record.cellKey)}`, record);
  });
  let restored = false;
  state.freeformLayout.objects.forEach(obj => {
    if (!obj || typeof obj !== 'object') return;
    const record = byId.get(`id:${String(obj.id || '')}`) || (obj.cellKey ? byCell.get(`cell:${String(obj.cellKey)}`) : null);
    if (!record) return;
    obj.x = clampNumber(record.x, 0, 12000);
    obj.y = clampNumber(record.y, 0, 12000);
    obj.width = clampNumber(record.width, obj.type === 'seat' ? MIN_FREEFORM_SEAT_WIDTH : 28, 2000);
    obj.height = clampNumber(record.height, obj.type === 'seat' ? MIN_FREEFORM_SEAT_HEIGHT : 24, 2000);
    obj.rotation = clampNumber(record.rotation, -360, 360);
    obj.type = record.type || obj.type || 'seat';
    obj.label = String(record.label || obj.label || '').slice(0, 80);
    obj.color = safeColor(record.color, objectTypeColor(obj.type));
    obj.locked = Boolean(record.locked);
    obj.zIndex = clampNumber(record.zIndex, 1, 100000);
    restored = true;
  });
  if (payload.canvas && typeof payload.canvas === 'object') {
    state.freeformLayout.canvas = {
      ...state.freeformLayout.canvas,
      width: clampNumber(payload.canvas.width ?? state.freeformLayout.canvas.width, 400, 12000),
      height: clampNumber(payload.canvas.height ?? state.freeformLayout.canvas.height, 300, 12000),
      gridSize: clampNumber(payload.canvas.gridSize ?? state.freeformLayout.canvas.gridSize, 5, 80),
      snap: payload.canvas.snap ?? state.freeformLayout.canvas.snap,
      frontSide: ['top','right','bottom','left'].includes(String(payload.canvas.frontSide || '').toLowerCase()) ? String(payload.canvas.frontSide).toLowerCase() : state.freeformLayout.canvas.frontSide,
      zoom: clampNumber(payload.canvas.zoom ?? state.freeformLayout.canvas.zoom ?? 1, 0.1, 2.5)
    };
  }
  if (restored) rememberFreeformGeometry(state.freeformLayout.objects || [], { replace: true });
  return restored;
}

