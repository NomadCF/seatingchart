function updateFreeformCanvasSettings() {
  ensureFreeformLayout();
  const viewportAnchor = captureFreeformViewportAnchor();
  const layout = state.freeformLayout;
  layout.canvas.width = clampNumber(el('freeformCanvasWidthInput')?.value ?? layout.canvas.width, 400, 12000);
  layout.canvas.height = clampNumber(el('freeformCanvasHeightInput')?.value ?? layout.canvas.height, 300, 12000);
  layout.canvas.gridSize = clampNumber(el('freeformGridSizeInput')?.value ?? layout.canvas.gridSize, 5, 80);
  const frontSide = String(el('freeformFrontSideSelect')?.value || layout.canvas.frontSide || 'top').toLowerCase();
  layout.canvas.frontSide = ['top','right','bottom','left'].includes(frontSide) ? frontSide : 'top';
  layout.canvas.zoom = clampNumber((Number(el('seatViewZoomSlider')?.value || Math.round((layout.canvas.zoom || 1) * 100)) / 100), 0.1, 2.5);
  layout.canvas.snap = Boolean(el('freeformSnapToggle')?.checked);
  layout.canvas.allowSeatPassThrough = Boolean(el('freeformSeatPassThroughToggle')?.checked);
  layout.canvas.allowSeatOverlapOnDrop = Boolean(el('freeformSeatOverlapToggle')?.checked);
  layout.canvas.magneticGuides = el('freeformMagneticGuidesToggle') ? Boolean(el('freeformMagneticGuidesToggle').checked) : layout.canvas.magneticGuides !== false;
  const zoomValue = el('seatViewZoomValue');
  if (zoomValue) zoomValue.textContent = `${Math.round(layout.canvas.zoom * 100)}%`;
  uiState.pageSettings.freeformGridSize = layout.canvas.gridSize;
  uiState.pageSettings.freeformSnapToGrid = layout.canvas.snap;
  uiState.pageSettings.freeformAllowSeatPassThrough = layout.canvas.allowSeatPassThrough;
  uiState.pageSettings.freeformAllowSeatOverlapOnDrop = layout.canvas.allowSeatOverlapOnDrop;
  uiState.pageSettings.freeformMagneticGuides = layout.canvas.magneticGuides;
  schedulePageSettingsPersistence('freeform-settings');
  persistFreeformGeometrySession('freeform-canvas-settings');
  persistActiveClass();
  scheduleLinkedAutoSave('freeform-canvas-settings');
  renderAll();
  restoreFreeformViewportAnchor(viewportAnchor);
}

