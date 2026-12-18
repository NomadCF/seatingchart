function captureFreeformObjectStateSnapshot() {
  const objects = Array.isArray(state.freeformLayout?.objects) ? state.freeformLayout.objects : [];
  const snapshot = { byId: new Map(), byCellKey: new Map() };
  objects.forEach(obj => {
    if (!obj || typeof obj !== 'object') return;
    const item = {
      id: String(obj.id || ''),
      cellKey: obj.cellKey ? String(obj.cellKey) : '',
      type: String(obj.type || 'seat'),
      label: String(obj.label || ''),
      color: obj.color || objectTypeColor(obj.type || 'seat'),
      x: Number(obj.x) || 0,
      y: Number(obj.y) || 0,
      width: Math.max(obj.type === 'seat' ? MIN_FREEFORM_SEAT_WIDTH : 28, Number(obj.width) || (obj.type === 'seat' ? DEFAULT_FREEFORM_SEAT_WIDTH : 160)),
      height: Math.max(obj.type === 'seat' ? MIN_FREEFORM_SEAT_HEIGHT : 24, Number(obj.height) || (obj.type === 'seat' ? DEFAULT_FREEFORM_SEAT_HEIGHT : 96)),
      rotation: Number(obj.rotation) || 0,
      locked: Boolean(obj.locked),
      zIndex: Number(obj.zIndex) || 1,
      manual: Boolean(obj.manual),
      assignedStudentId: obj.assignedStudentId ? String(obj.assignedStudentId) : null,
      anchorGroupIds: deepClone(obj.anchorGroupIds || []),
      zoneIds: deepClone(obj.zoneIds || []),
      groupId: String(obj.groupId || ''),tableRef:obj.tableRef||'',capacity:obj.capacity||0,
      surface:obj.surface,accessible:!!obj.accessible,shape:obj.shape
    };
    if (item.id) snapshot.byId.set(item.id, item);
    if (item.cellKey) snapshot.byCellKey.set(item.cellKey, item);
  });
  return snapshot;
}

function restoreFreeformObjectStateSnapshot(snapshot, { includeAssignments = false } = {}) {
  if (!snapshot || !Array.isArray(state.freeformLayout?.objects)) return false;
  let restored = false;
  state.freeformLayout.objects.forEach(obj => {
    if (!obj || typeof obj !== 'object') return;
    const item = snapshot.byId?.get(String(obj.id || '')) || (obj.cellKey ? snapshot.byCellKey?.get(String(obj.cellKey)) : null);
    if (!item) return;
    obj.x = item.x;
    obj.y = item.y;
    obj.width = item.width;
    obj.height = item.height;
    obj.rotation = item.rotation;
    obj.type = item.type;
    obj.label = item.label;
    obj.color = safeColor(item.color, objectTypeColor(item.type));
    obj.locked = item.locked;
    obj.zIndex = item.zIndex;
    obj.manual = item.manual;
    obj.groupId = String(item.groupId || '');
    Object.assign(obj,{tableRef:item.tableRef,capacity:item.capacity,shape:item.shape,surface:item.surface,accessible:item.accessible});
    if (includeAssignments) {
      obj.assignedStudentId = item.assignedStudentId;
      obj.anchorGroupIds = deepClone(item.anchorGroupIds || []);
      obj.zoneIds = deepClone(item.zoneIds || []);
    }
    restored = true;
  });
  return restored;
}

function commitFreeformLayoutChange(reason = 'freeform-edit', { render = true, syncToGrid = false, fullRender = false } = {}) {
  rememberFreeformGeometry(state.freeformLayout?.objects || []);
  const editedSnapshot = captureFreeformObjectStateSnapshot();
  ensureFreeformLayout();
  restoreFreeformGeometryFromCache();
   
   
   
   
   
  restoreFreeformObjectStateSnapshot(editedSnapshot, { includeAssignments: true });
  if (syncToGrid) syncFreeformAssignmentsToGridByPosition();
  restoreFreeformObjectStateSnapshot(editedSnapshot, { includeAssignments: true });
  restoreFreeformGeometryFromCache();
  rememberFreeformGeometry(state.freeformLayout?.objects || []);
  persistActiveClass();
  restoreFreeformObjectStateSnapshot(editedSnapshot, { includeAssignments: true });
  restoreFreeformGeometryFromCache();
  rememberFreeformGeometry(state.freeformLayout?.objects || []);
  persistFreeformGeometrySession(reason);
  scheduleLinkedAutoSave(reason);
  updateSaveHealthPanel();
  if (render) {
    if (fullRender) {
      renderAll();
      restoreFreeformObjectStateSnapshot(editedSnapshot, { includeAssignments: true });
    } else {
      renderFreeformLayout();
      renderStatus();
      window.Classroom?.refresh();
      updateCellSelectionVisuals();
      applyTooltips();
    }
  }
}

