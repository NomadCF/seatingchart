function freeformMotionTargets(id) {
  const layout=state.freeformLayout,objects=layout?.objects||[];
  const active=uiState.freeformSelectedObjectIds||new Set();
  const selected=objects.filter(o=>active.has(id)?active.has(o.id):o.id===id);
  const items=StudioModel.expand(layout,selected,{tablesOnly:true,infer:true});
  if(StudioModel.locked(layout,items)){
    setLiveStatusMessage('Unlock the selection before moving or rotating it.');
    return [];
  }
  return items;
}

function freeformRotationTargets(id) {
  restoreFreeformGeometryFromCache();
  return freeformMotionTargets(id);
}

function freeformRotationPreview(originals,delta) {
  const next=StudioModel.projected(originals,delta,state.freeformLayout.canvas);
  if(!next)return null;
  const outside=state.freeformLayout.objects.filter(o=>!next.has(o.id)&&!ClassroomEngine.soft(o));
  if(originals.some(o=>!ClassroomEngine.soft(o)&&findFreeformOverlap(o,next.get(o.id),outside,{phase:'drop'})))return null;
  return next;
}

function freeformPointerAngle(event, center) {
  return Math.atan2(event.clientY - center.y, event.clientX - center.x) * 180 / Math.PI;
}

function shortestRotationDelta(from, to) {
  return ((to - from + 540) % 360) - 180;
}

function normalizedRotation(value) {
  const rotation = Number(value) || 0;
  const normalized = ((rotation % 360) + 360) % 360;
  return Math.round(normalized * 10) / 10;
}

function suppressNextFreeformRotateClick(objectId) {
  const suppression = { id: objectId, until: Date.now() + 700 };
  uiState.suppressFreeformRotateClick = suppression;
  setTimeout(() => {
    if (uiState.suppressFreeformRotateClick === suppression) uiState.suppressFreeformRotateClick = null;
  }, 0);
}

function beginFreeformPointerRotation(event, id, direction = 1) {
  if (event.button !== 0 || eyeModeBlocksRoomEditing()) return;
  const targets = freeformRotationTargets(id);
  if (!targets.length) {
    setLiveStatusMessage('Unlock the Freeform object before rotating it.');
    return;
  }
  const objectNode = event.target.closest('.freeform-object[data-object-id]');
  const handle = event.target.closest('[data-freeform-rotate]');
  if (!objectNode || !handle) return;
  uiState.freeformSelectedObjectIds=new Set(targets.map(o=>o.id));
  updateFreeformSelectionVisuals();
  const rect = objectNode.getBoundingClientRect();
  const primary=targets.find(o=>o.id===id);
  const pivot=StudioModel.pivot(targets),origin=StudioModel.center(primary),zoom=freeformCanvasZoom();
  const center={x:rect.left+rect.width/2+(pivot.x-origin.x)*zoom,y:rect.top+rect.height/2+(pivot.y-origin.y)*zoom};
  const startAngle = freeformPointerAngle(event, center);
  const originals = targets.map(o=>({...o}));
  const targetIds = new Set(targets.map(item => item.id));
  uiState.freeformRotation = {
    id,
    direction: direction < 0 ? -1 : 1,
    pointerId: event.pointerId,
    handle,
    center,
    startX: event.clientX,
    startY: event.clientY,
    lastPointerAngle: startAngle,
    accumulatedDelta: 0,
    originals,
    targetIds,
    active: false,
    changed: false,
    undoCaptured: false,
    blocked: false
  };
  event.preventDefault();
  event.stopPropagation();
  handle.setPointerCapture?.(event.pointerId);
  const move = moveEvent => updateFreeformPointerRotation(moveEvent);
  const finish = finishEvent => finishFreeformPointerRotation(finishEvent);
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', finish, { once: true });
  document.addEventListener('pointercancel', finish, { once: true });
  uiState.freeformRotation.cleanup = () => {
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerup', finish);
    document.removeEventListener('pointercancel', finish);
  };
}

function updateFreeformPointerRotation(event) {
  const rotation = uiState.freeformRotation;
  if (!rotation || event.pointerId !== rotation.pointerId) return;
  const distance = Math.hypot(event.clientX - rotation.startX, event.clientY - rotation.startY);
  const currentAngle = freeformPointerAngle(event, rotation.center);
  const delta = shortestRotationDelta(rotation.lastPointerAngle, currentAngle);
  rotation.lastPointerAngle = currentAngle;
  rotation.accumulatedDelta += delta;
  if (!rotation.active && distance < 4 && Math.abs(rotation.accumulatedDelta) < 2) return;
  rotation.active = true;
  event.preventDefault();
  const objects = state.freeformLayout?.objects || [];
  const targets = objects.filter(item => rotation.targetIds.has(item.id));
  const requestedDelta=event.shiftKey?Math.round(rotation.accumulatedDelta/15)*15:Math.round(rotation.accumulatedDelta*10)/10;
  const candidates=freeformRotationPreview(rotation.originals,requestedDelta);
  if(!candidates){
    rotation.blocked = true;
    if (!rotation.lastOverlapMessageAt || Date.now() - rotation.lastOverlapMessageAt > 900) {
      rotation.lastOverlapMessageAt = Date.now();
      setLiveStatusMessage('Free rotation is blocked because the new angle would overlap another room object.');
    }
    return;
  }
  if (!rotation.undoCaptured) {
    pushUndoSnapshot('Before freeform rotation');
    rotation.undoCaptured = true;
  }
  rotation.blocked = false;
  rotation.changed = true;
  targets.forEach(item => {
    Object.assign(item,candidates.get(item.id));
    const node = document.querySelector(`.freeform-object[data-object-id="${cssEscape(item.id)}"]`);
    if (node) {
      node.classList.add('freeform-rotating');
      node.style.left=item.x+'px';node.style.top=item.y+'px';
      node.style.transform = `rotate(${item.rotation}deg)`;
    }
  });
  ModernizationSuite?.updateFreeformMinimap?.();
}

function finishFreeformPointerRotation(event) {
  const rotation = uiState.freeformRotation;
  if (!rotation || event.pointerId !== rotation.pointerId) return;
  rotation.cleanup?.();
  rotation.handle?.releasePointerCapture?.(event.pointerId);
  document.querySelectorAll('.freeform-object.freeform-rotating').forEach(node => node.classList.remove('freeform-rotating'));
  uiState.freeformRotation = null;
  if(event.type==='pointercancel'&&rotation.changed){
    for(const o of rotation.originals){
      const item=state.freeformLayout.objects.find(it=>it.id===o.id);
      if(item)Object.assign(item,{x:o.x,y:o.y,rotation:o.rotation});
    }
    renderFreeformLayout();return;
  }
  if (!rotation.active) {
    if (event.type === 'pointercancel') return;
    event.preventDefault();
    suppressNextFreeformRotateClick(rotation.id);
    rotateFreeformObject(rotation.id, rotation.direction * 15);
    return;
  }
  event.preventDefault();
  suppressNextFreeformRotateClick(rotation.id);
  if (!rotation.changed) {
    setLiveStatusMessage(rotation.blocked
      ? 'The object stayed at its previous angle because the requested rotation would overlap another room object.'
      : 'Free rotation ended without changing the object angle.');
    renderFreeformLayout();
    return;
  }
  const targets = (state.freeformLayout?.objects || []).filter(item => rotation.targetIds.has(item.id));
  rememberFreeformGeometry(targets);
  persistFreeformGeometrySession('freeform-rotate-finish');
  commitFreeformLayoutChange('freeform-rotate-object', { render: true, syncToGrid: false });
  const primary = targets.find(item => item.id === rotation.id) || targets[0];
  setLiveStatusMessage(`${targets.length === 1 ? 'Object' : `${targets.length} objects`} rotated to ${Math.round(Number(primary?.rotation) || 0)}°.`);
}

