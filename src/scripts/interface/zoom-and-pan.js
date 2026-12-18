function gridViewScale() {
  return clampNumber(pageSettings().gridViewZoom ?? 100, 35, 175) / 100;
}

function seatTextScale() {
  return clampNumber(pageSettings().seatTextScale ?? 100, 70, 200) / 100;
}

function currentSeatViewZoomPercent() {
  if (state.layoutMode === 'freeform') return Math.round(clampNumber(state.freeformLayout?.canvas?.zoom ?? 1, 0.1, 2.5) * 100);
  return Math.round(clampNumber(pageSettings().gridViewZoom ?? 100, 35, 175));
}

function syncZoomRange(zoomSlider) {
  if (zoomSlider) {
    zoomSlider.min = state.layoutMode === 'freeform' ? '10' : '35';
    zoomSlider.max = state.layoutMode === 'freeform' ? '250' : '175';
    zoomSlider.step = state.layoutMode === 'freeform' ? '1' : '5';
  }
}

function syncSeatDisplayControls() {
  const zoom = currentSeatViewZoomPercent();
  const textPercent = Math.round(clampNumber(pageSettings().seatTextScale ?? 100, 70, 200));
  const zoomSlider = el('seatViewZoomSlider');
  const zoomValue = el('seatViewZoomValue');
  const textSlider = el('seatTextSizeSlider');
  const textValue = el('seatTextSizeValue');
  syncZoomRange(zoomSlider);
  if (zoomSlider && document.activeElement !== zoomSlider) zoomSlider.value = String(zoom);
  if (zoomValue) zoomValue.textContent = `${zoom}%`;
  if (textSlider && document.activeElement !== textSlider) textSlider.value = String(textPercent);
  if (textValue) textValue.textContent = `${textPercent}%`;
  document.body.style.setProperty('--seat-text-scale', String(textPercent / 100));
}

function setSeatViewZoom(value, { announce = false } = {}) {
  const percent = state.layoutMode === 'freeform' ? clampNumber(value, 10, 250) : clampNumber(value, 35, 175);
  if (state.layoutMode === 'freeform') {
    ensureFreeformLayout();
    state.freeformLayout.canvas.zoom = percent / 100;
    persistFreeformGeometrySession('seat-view-zoom');
    persistActiveClass();
    scheduleLinkedAutoSave('seat-view-zoom');
    renderFreeformLayout();
  } else {
    uiState.pageSettings = mergePageSettings({ ...pageSettings(), gridViewZoom: percent });
    schedulePageSettingsPersistence('grid-view-zoom');
    renderGrid();
  }
  syncSeatDisplayControls();
  if (announce) setLiveStatusMessage(`Seat and room zoom set to ${Math.round(percent)}%.`);
}

function setSeatTextScale(value, { announce = false } = {}) {
  const percent = clampNumber(value, 70, 200);
  uiState.pageSettings = mergePageSettings({ ...pageSettings(), seatTextScale: percent });
  document.body.style.setProperty('--seat-text-scale', String(percent / 100));
  schedulePageSettingsPersistence('seat-text-scale');
  syncSeatDisplayControls();
  if (announce) setLiveStatusMessage(`Seat text size set to ${Math.round(percent)}%.`);
}

function syncMobileRoomPanUi() {
  const mobile = isMobileViewport();
  if (!mobile) {
    uiState.mobileRoomPanActive = false;
    uiState.roomPanPointer = null;
  }
  document.body.classList.toggle('mobile-room-pan-mode', mobile && !!uiState.mobileRoomPanActive);
  ClassroomWorkflowV53.syncPanButton(mobile ? !!uiState.mobileRoomPanActive : document.body.classList.contains('freeform-pan-mode'));
  const button = el('mobileRoomPanBtn');
  if (!button) return;
  button.hidden = !mobile;
  const active = mobile && !!uiState.mobileRoomPanActive;
  button.setAttribute('aria-pressed', active ? 'true' : 'false');
  button.textContent = active ? 'Pan: On' : 'Pan room';
  button.title = active
    ? 'Drag anywhere in the room to move the viewport. Turn Pan off to edit seats or room objects.'
    : 'Turn Pan on to drag around a room that is larger than the mobile screen.';
}

function setMobileRoomPanActive(active, { announce = false } = {}) {
  uiState.mobileRoomPanActive = Boolean(active && isMobileViewport());
  uiState.roomPanPointer = null;
  syncMobileRoomPanUi();
  if (announce) {
    setLiveStatusMessage(uiState.mobileRoomPanActive
      ? 'Room Pan is on. Drag anywhere in the room to move around without editing seats or objects.'
      : 'Room Pan is off. Normal seat and room interactions are available.');
  }
}

function prepareRoomPan() {
  const wrap=freeformScroller();
  if(!wrap || state.layoutMode!=='freeform')return;
  const canvas=state.freeformLayout.canvas;
  const zoom=freeformCanvasZoom();
  if(canvas.width*zoom>wrap.clientWidth && canvas.height*zoom>wrap.clientHeight)return;
  const anchor=captureFreeformViewportAnchor();
  canvas.zoom=clampNumber(Math.max(zoom,1.4*wrap.clientWidth/canvas.width,1.4*wrap.clientHeight/canvas.height),0.1,2.5);
  renderFreeformLayout();
  centerFreeformCanvasPoint(canvas.width*zoom<=wrap.clientWidth?canvas.width/2:anchor.x,canvas.height*zoom<=wrap.clientHeight?canvas.height/2:anchor.y);
  ModernizationSuite.updateFreeformMinimap();
}

function toggleMobileRoomPan() {
  if(!uiState.mobileRoomPanActive)prepareRoomPan();
  setMobileRoomPanActive(!uiState.mobileRoomPanActive, { announce: true });
}

function beginRoomPan(event) {
  const active=isMobileViewport()?uiState.mobileRoomPanActive:document.body.classList.contains('freeform-pan-mode');
  if (!active || event.button !== 0 || event.isPrimary === false) return;
  const scroller = event.currentTarget;
  if (!(scroller instanceof HTMLElement) || event.target.closest('.freeform-minimap')) return;
  uiState.roomPanPointer = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    scrollLeft: scroller.scrollLeft,
    scrollTop: scroller.scrollTop,
    moved: false,
    scroller
  };
  scroller.setPointerCapture?.(event.pointerId);
  event.preventDefault();
  event.stopImmediatePropagation();
}

function moveRoomPan(event) {
  const pan = uiState.roomPanPointer;
  if (!pan || event.pointerId !== pan.pointerId) return;
  const deltaX = event.clientX - pan.startX;
  const deltaY = event.clientY - pan.startY;
  if (!pan.moved && Math.hypot(deltaX, deltaY) >= 4) pan.moved = true;
  pan.scroller.scrollLeft = Math.max(0, pan.scrollLeft - deltaX);
  pan.scroller.scrollTop = Math.max(0, pan.scrollTop - deltaY);
  event.preventDefault();
  event.stopImmediatePropagation();
}

function finishRoomPan(event) {
  const pan = uiState.roomPanPointer;
  if (!pan || event.pointerId !== pan.pointerId) return;
  pan.scroller.releasePointerCapture?.(event.pointerId);
  if (pan.moved) {
    uiState.skipNextCellClick = true;
    uiState.suppressFreeformCanvasClick = true;
    setTimeout(() => {
      uiState.skipNextCellClick = false;
      uiState.suppressFreeformCanvasClick = false;
    }, 80);
  }
  uiState.roomPanPointer = null;
  event.preventDefault();
  event.stopImmediatePropagation();
}

function installRoomPanHandlers() {
  const scroller = el('seatGrid')?.closest('.grid-wrap');
  if (!scroller || scroller.dataset.roomPanInstalled === 'true') return;
  scroller.dataset.roomPanInstalled = 'true';
  scroller.addEventListener('pointerdown', beginRoomPan, true);
  scroller.addEventListener('pointermove', moveRoomPan, true);
  scroller.addEventListener('pointerup', finishRoomPan, true);
  scroller.addEventListener('pointercancel', finishRoomPan, true);
}

const normalCellFloor = () => Math.round(142 * gridViewScale());
const designCellWidth = () => clampNumber(uiState.designCellSize || 28, 20, 72);
const designCellHeight = () => Math.max(26, Math.round(designCellWidth() * 1.32));


