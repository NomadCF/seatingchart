function beginFreeformPointerDrag(event, id) {
  if (event.button !== 0 || eyeModeBlocksRoomEditing()) return;
  if (isMobileViewport() && (uiState.mobileRoomPanActive || document.body.dataset.workflow !== 'room')) return;
  restoreFreeformGeometryFromCache();
  const obj = (state.freeformLayout?.objects || []).find(item => item.id === id);
  if (!obj) return;
  const rotateControl = event.target.closest('[data-freeform-rotate]');
  if (rotateControl?.dataset.freeformRotate === id) {
    beginFreeformPointerRotation(event, id, Number(rotateControl.dataset.freeformRotateDirection) < 0 ? -1 : 1);
    return;
  }
  if (event.target.closest('button')) return;
  const resize = event.target.dataset.freeformResize === id;
  const alreadySelected = uiState.freeformSelectedObjectIds?.has(id);
  const groupedIds = obj.groupId
    ? (state.freeformLayout?.objects || []).filter(item => String(item.groupId || '') === String(obj.groupId)).map(item => String(item.id))
    : [];
  const selectionCoversGroup = groupedIds.length > 0 && groupedIds.every(groupedId => uiState.freeformSelectedObjectIds?.has(groupedId));
  if (!alreadySelected || event.shiftKey || event.altKey || (obj.groupId && !selectionCoversGroup)) {
    selectFreeformObject(id, event.shiftKey, event.altKey);
  }
  const connected=freeformMotionTargets(id);
  if(!connected.length)return;
  const dragObjects=resize?[obj]:connected;
  if(!resize)uiState.freeformSelectedObjectIds=new Set(connected.map(o=>o.id));
  if (!dragObjects.length) return;
  const originals = new Map(dragObjects.map(item => [item.id, { x:item.x, y:item.y, width:item.width, height:item.height, zIndex:item.zIndex }]));
  uiState.freeformDrag = {
    id,
    ids: new Set(dragObjects.map(item => item.id)),
    resize,
    activated: false,
    pointerId: event.pointerId,
    handle: event.target.closest('.freeform-object[data-object-id]') || event.currentTarget,
    startX: event.clientX,
    startY: event.clientY,
    originals,
    lastDropValid: new Map(dragObjects.map(item => [item.id, { ...originals.get(item.id) }])),
    blocked: false,
    dropInvalid: false,
    temporarySnapOverride: false,
    beforeRuleFindings: evaluateCurrentRuleViolations({ includeUnseated: false }),
    undoStackLengthBefore: uiState.undoStack.length,
    undoHistoryLengthBefore: (uiState.undoHistoryLabels || []).length
  };
  const move = ev => updateFreeformPointerDrag(ev);
  const finish = () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', finish);
    document.removeEventListener('pointercancel', finish);
    finishFreeformPointerDrag();
  };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', finish, { once: true });
  document.addEventListener('pointercancel', finish, { once: true });
}

function updateFreeformPointerDrag(event) {
  const drag = uiState.freeformDrag;
  if (!drag || (drag.pointerId !== undefined && event.pointerId !== undefined && drag.pointerId !== event.pointerId)) return;
  const objects = state.freeformLayout?.objects || [];
  const primary = objects.find(item => item.id === drag.id);
  if (!primary) return;
  if (!drag.activated) {
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return;
    drag.activated = true;
    pushUndoSnapshot('Before freeform pointer edit');
    drag.handle?.setPointerCapture?.(drag.pointerId);
    objects.filter(item => drag.ids.has(item.id)).forEach(item => { item.zIndex = state.freeformLayout.nextZ++; });
  }
  event.preventDefault();
  const zoom = freeformCanvasZoom();
  let dx = (event.clientX - drag.startX) / zoom;
  let dy = (event.clientY - drag.startY) / zoom;
  const layout = state.freeformLayout?.canvas || {};
  const temporarySnapOverride = Boolean(event.altKey);
  drag.temporarySnapOverride = temporarySnapOverride;
  const useGridSnap = layout.snap !== false && !temporarySnapOverride;
  if (!drag.resize && event.shiftKey) {
    if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
    else dx = 0;
  }
  const snapValue = value => useGridSnap ? freeformSnap(value) : Number(value);
  const snapStatus = el('freeformSnapTarget');
  if (snapStatus) {
    snapStatus.classList.add('active');
    snapStatus.textContent = temporarySnapOverride ? 'Snap temporarily off (Alt/Option)' : event.shiftKey && !drag.resize ? 'Axis locked · grid snap' : (useGridSnap ? 'Snap: grid + guides' : 'Snap: guides only');
  }
  let candidates = new Map();
  if (drag.resize) {
    const original = drag.originals.get(primary.id);
    candidates.set(primary.id, {
      width: Math.max(primary.type === 'seat' ? MIN_FREEFORM_SEAT_WIDTH : 28, snapValue(original.width + dx)),
      height: Math.max(primary.type === 'seat' ? MIN_FREEFORM_SEAT_HEIGHT : 24, snapValue(original.height + dy))
    });
  } else {
    const originalPrimary = drag.originals.get(primary.id);
    if (!originalPrimary) return;
    const canvasWidth = Number(layout.width) || 2800;
    const canvasHeight = Number(layout.height) || 1800;
    const originalSelection = Array.from(drag.ids).map(objectId => {
      const item = objects.find(candidate => candidate.id === objectId);
      const original = drag.originals.get(objectId);
      return item && original ? { item, original } : null;
    }).filter(Boolean);
    const minOriginalX = Math.min(...originalSelection.map(entry => entry.original.x));
    const minOriginalY = Math.min(...originalSelection.map(entry => entry.original.y));
    const maxOriginalRight = Math.max(...originalSelection.map(entry => entry.original.x + (Number(entry.item.width) || DEFAULT_FREEFORM_SEAT_WIDTH)));
    const maxOriginalBottom = Math.max(...originalSelection.map(entry => entry.original.y + (Number(entry.item.height) || DEFAULT_FREEFORM_SEAT_HEIGHT)));
    const desiredPrimaryX = !useGridSnap ? originalPrimary.x + dx : freeformSnap(originalPrimary.x + dx);
    const desiredPrimaryY = !useGridSnap ? originalPrimary.y + dy : freeformSnap(originalPrimary.y + dy);
    let deltaX = desiredPrimaryX - originalPrimary.x;
    let deltaY = desiredPrimaryY - originalPrimary.y;
    deltaX = clampNumber(deltaX, -minOriginalX, canvasWidth - maxOriginalRight);
    deltaY = clampNumber(deltaY, -minOriginalY, canvasHeight - maxOriginalBottom);
    originalSelection.forEach(({ item, original }) => {
      candidates.set(item.id, { x: original.x + deltaX, y: original.y + deltaY });
    });
    drag.magneticAlignedX = false;
    drag.magneticAlignedY = false;
    candidates = ModernizationSuite?.applyMagneticAlignment?.(drag, candidates) || candidates;
    const candidateEntries = Array.from(candidates.entries()).map(([objectId, candidate]) => {
      const item = objects.find(value => value.id === objectId);
      return item ? { objectId, item, candidate } : null;
    }).filter(Boolean);
    if (candidateEntries.length) {
      const minX = Math.min(...candidateEntries.map(entry => Number(entry.candidate.x) || 0));
      const minY = Math.min(...candidateEntries.map(entry => Number(entry.candidate.y) || 0));
      const maxRight = Math.max(...candidateEntries.map(entry => (Number(entry.candidate.x) || 0) + (Number(entry.item.width) || DEFAULT_FREEFORM_SEAT_WIDTH)));
      const maxBottom = Math.max(...candidateEntries.map(entry => (Number(entry.candidate.y) || 0) + (Number(entry.item.height) || DEFAULT_FREEFORM_SEAT_HEIGHT)));
      const boundaryShiftX = minX < 0 ? -minX : maxRight > canvasWidth ? canvasWidth - maxRight : 0;
      const boundaryShiftY = minY < 0 ? -minY : maxBottom > canvasHeight ? canvasHeight - maxBottom : 0;
      if (boundaryShiftX || boundaryShiftY) {
        const bounded = new Map();
        candidates.forEach((candidate, objectId) => bounded.set(objectId, {
          ...candidate,
          x: candidate.x == null ? candidate.x : candidate.x + boundaryShiftX,
          y: candidate.y == null ? candidate.y : candidate.y + boundaryShiftY
        }));
        candidates = bounded;
      }
    }
  }
  if(!drag.resize){
    const proposed=objects.filter(o=>drag.ids.has(o.id)).map(o=>({...o,...candidates.get(o.id)}));
    if(!StudioModel.constrain(proposed,layout))return;
    candidates=new Map(proposed.map(o=>[o.id,{x:o.x,y:o.y}]));
  }
  const externalObjects = objects.filter(item => !drag.ids.has(item.id)&&!ClassroomEngine.soft(item));
  let blockingOverlap = null;
  for (const [objectId, candidate] of candidates) {
    const item = objects.find(value => value.id === objectId);
    blockingOverlap = !ClassroomEngine.soft(item)&&findFreeformOverlap(item, candidate, externalObjects, { phase:'drag', excludeIds:drag.ids });
    if (blockingOverlap) break;
  }
  if (blockingOverlap) {
    drag.blocked = true;
    if (!drag.lastOverlapMessageAt || Date.now() - drag.lastOverlapMessageAt > 1000) {
      drag.lastOverlapMessageAt = Date.now();
      setLiveStatusMessage(`Freeform movement is blocked by ${freeformObjectLabel(blockingOverlap, buildLookupMaps())}.`);
    }
    return;
  }
  for (const [objectId, candidate] of candidates) {
    const item = objects.find(value => value.id === objectId);
    if (item) Object.assign(item, candidate);
  }
  let dropInvalid = false;
  for (const objectId of drag.ids) {
    const item = objects.find(value => value.id === objectId);
    if (!ClassroomEngine.soft(item)&&findFreeformOverlap(item, null, externalObjects, { phase:'drop', excludeIds:drag.ids })) { dropInvalid = true; break; }
  }
  drag.dropInvalid = dropInvalid;
  if (!dropInvalid) {
    drag.lastDropValid = new Map(Array.from(drag.ids).map(objectId => {
      const item = objects.find(value => value.id === objectId);
      return [objectId, { x:item.x, y:item.y, width:item.width, height:item.height }];
    }));
  }
  drag.blocked = false;
  Array.from(drag.ids).forEach(objectId => {
    const item = objects.find(value => value.id === objectId);
    const node = document.querySelector(`.freeform-object[data-object-id="${cssEscape(objectId)}"]`);
    if (!item || !node) return;
    node.style.left = `${item.x}px`;
    node.style.top = `${item.y}px`;
    node.style.width = `${item.width}px`;
    node.style.height = `${item.height}px`;
    node.style.transform = `rotate(${Number(item.rotation) || 0}deg)`;
    node.classList.toggle('drop-invalid', dropInvalid);
  });
  rememberFreeformGeometry(objects.filter(item => drag.ids.has(item.id)));
  persistFreeformGeometrySession('freeform-drag-live');
  ModernizationSuite?.updateFreeformMinimap?.();
}

function restoreFreeformGeometryEntries(entries) {
  entries?.forEach((value, objectId) => {
    const item = (state.freeformLayout?.objects || []).find(candidate => candidate.id === objectId);
    if (item) Object.assign(item, value);
  });
}

function restoreFreeformDragOriginals(drag) {
  if (!drag) return;
  restoreFreeformGeometryEntries(drag.originals);
  uiState.undoStack.length = Math.min(uiState.undoStack.length, Number(drag.undoStackLengthBefore) || 0);
  if (Array.isArray(uiState.undoHistoryLabels)) uiState.undoHistoryLabels.length = Math.min(uiState.undoHistoryLabels.length, Number(drag.undoHistoryLengthBefore) || 0);
  updateUndoRedoButtons();
  rememberFreeformGeometry(state.freeformLayout?.objects || []);
  persistFreeformGeometrySession('freeform-drag-cancelled');
}

function commitFinishedFreeformDrag(drag, statusMessage = '') {
  rememberFreeformGeometry(state.freeformLayout?.objects || []);
  persistFreeformGeometrySession('freeform-drag-finish');
  commitFreeformLayoutChange(drag?.resize ? 'freeform-resize' : 'freeform-move', { render: true, syncToGrid: false });
  if (statusMessage) setLiveStatusMessage(statusMessage);
}

function finishFreeformPointerDrag() {
  const drag = uiState.freeformDrag;
  if (drag && !drag.activated) {
    uiState.freeformDrag = null;
    return;
  }
  if (drag) {
    if (drag.dropInvalid) {
      restoreFreeformGeometryEntries(drag.lastDropValid);
      setLiveStatusMessage('Seats may pass through one another, but this drop would leave an overlap. The selection returned to its last valid position. Enable “Allow seats to remain overlapping” to keep stacked seats.');
    } else if (!drag.resize) {
      drag.ids.forEach(objectId => {
        const item = (state.freeformLayout?.objects || []).find(candidate => candidate.id === objectId);
        if (!item) return;
        item.x = Math.round((Number(item.x) || 0) * 1000) / 1000;
        item.y = Math.round((Number(item.y) || 0) * 1000) / 1000;
      });
    }
  }
  ModernizationSuite?.clearAlignmentGuides?.();
  const snapStatus = el('freeformSnapTarget');
  if (snapStatus) { snapStatus.classList.remove('active'); snapStatus.textContent = state.freeformLayout?.canvas?.snap === false ? 'Snap: guides only' : 'Snap: grid'; }
  document.querySelectorAll('.freeform-object.drop-invalid').forEach(node => node.classList.remove('drop-invalid'));
  uiState.freeformDrag = null;
  if (!drag) return;

  const afterRuleFindings = evaluateCurrentRuleViolations({ includeUnseated: false });
  const createdFindings = newRuleFindings(drag.beforeRuleFindings, afterRuleFindings);
  const warning = buildRuleFindingsWarning(createdFindings, drag.resize ? 'Resizing this Freeform selection' : 'Moving this Freeform selection');
  if (!warning) {
    commitFinishedFreeformDrag(drag);
    return;
  }

  showInAppConfirm(`${warning}

Choose Keep Move to override the warning, or Move Back to restore the previous position.`, () => {
    commitFinishedFreeformDrag(drag, 'Freeform move kept after a seating-rule warning.');
  }, {
    title: 'Freeform Seating Rule Warning',
    confirmText: 'Keep Move',
    cancelText: 'Move Back',
    onCancel: () => {
      restoreFreeformDragOriginals(drag);
      renderFreeformLayout();
      setLiveStatusMessage('The Freeform selection was moved back because of the seating-rule warning.');
    }
  });
}

