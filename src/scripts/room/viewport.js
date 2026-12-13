function freeformCanvasZoom(layout = state.freeformLayout) {
  return clampNumber(layout?.canvas?.zoom ?? 1, 0.1, 2.5);
}


function freeformScroller() {
  return el('seatGrid')?.closest('.grid-wrap') || null;
}

function freeformCanvasStageElement() {
  return el('seatGrid')?.closest('.freeform-canvas-stage') || null;
}

function ensureFreeformCanvasStage() {
  const grid = el('seatGrid');
  const scroller = freeformScroller();
  if (!grid || !scroller) return null;
  let stage = freeformCanvasStageElement();
  if (!stage) {
    stage = document.createElement('div');
    stage.className = 'freeform-canvas-stage';
    grid.parentNode.insertBefore(stage, grid);
    stage.appendChild(grid);
  }
  return stage;
}

function releaseFreeformCanvasStage() {
  const grid = el('seatGrid');
  const stage = freeformCanvasStageElement();
  if (!grid || !stage || !stage.parentNode) return;
  stage.parentNode.insertBefore(grid, stage);
  stage.remove();
}

function syncFreeformCanvasStage(layout = state.freeformLayout) {
  const stage = ensureFreeformCanvasStage();
  if (!stage) return;
  const zoom = freeformCanvasZoom(layout);
  stage.style.width = `${Math.max(1, Number(layout?.canvas?.width) || 2800) * zoom}px`;
  stage.style.height = `${Math.max(1, Number(layout?.canvas?.height) || 1800) * zoom}px`;
}

function captureFreeformViewportAnchor() {
  const grid = el('seatGrid');
  const scroller = freeformScroller();
  if (!grid || !scroller || state.layoutMode !== 'freeform') return null;
  const zoom = freeformCanvasZoom();
  const gridRect = grid.getBoundingClientRect();
  const scrollerRect = scroller.getBoundingClientRect();
  return {
    x: (scrollerRect.left + scroller.clientWidth / 2 - gridRect.left) / zoom,
    y: (scrollerRect.top + scroller.clientHeight / 2 - gridRect.top) / zoom
  };
}

function centerFreeformCanvasPoint(x, y, behavior = 'auto') {
  const grid = el('seatGrid');
  const scroller = freeformScroller();
  if (!grid || !scroller) return;
  const zoom = freeformCanvasZoom();
  const gridRect = grid.getBoundingClientRect();
  const scrollerRect = scroller.getBoundingClientRect();
  const targetClientX = gridRect.left + Number(x || 0) * zoom;
  const targetClientY = gridRect.top + Number(y || 0) * zoom;
  const deltaX = targetClientX - (scrollerRect.left + scroller.clientWidth / 2);
  const deltaY = targetClientY - (scrollerRect.top + scroller.clientHeight / 2);
  scroller.scrollTo({
    left: Math.max(0, scroller.scrollLeft + deltaX),
    top: Math.max(0, scroller.scrollTop + deltaY),
    behavior
  });
}

function restoreFreeformViewportAnchor(anchor, behavior = 'auto') {
  if (!anchor) return;
  requestAnimationFrame(() => centerFreeformCanvasPoint(anchor.x, anchor.y, behavior));
}

