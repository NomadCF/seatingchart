function installMobileTouchSupport() {
  const grid = el('seatGrid');
  if (!grid || grid.dataset.mobileTouchInstalled === 'true') return;
  grid.dataset.mobileTouchInstalled = 'true';
  let touchSelecting = false;

  const keyFromTouch = touch => {
    if (!touch) return '';
    const target = document.elementFromPoint(touch.clientX, touch.clientY);
    const cell = target && target.closest ? target.closest('.cell') : null;
    return cell ? cell.dataset.cellKey || '' : '';
  };

  grid.addEventListener('touchstart', event => {
    if (!uiState.selectionMode) return;
    if (event.target.closest && (event.target.closest('button') || event.target.closest('[data-seat-student-id]'))) return;
    const key = keyFromTouch(event.touches[0]);
    if (!key || !state.cells[key]) return;
    event.preventDefault();
    touchSelecting = true;
    uiState.isSelectingCells = true;
    uiState.selectionAnchorKey = uiState.selectionAnchorKey || key;
    uiState.skipNextCellClick = true;
    addCellToSelection(key);
  }, { passive: false });

  grid.addEventListener('touchmove', event => {
    if (!touchSelecting) return;
    const key = keyFromTouch(event.touches[0]);
    if (!key || !state.cells[key]) return;
    event.preventDefault();
    addCellToSelection(key);
  }, { passive: false });

  window.addEventListener('touchend', () => {
    if (!touchSelecting) return;
    touchSelecting = false;
    uiState.isSelectingCells = false;
    setTimeout(() => { uiState.skipNextCellClick = false; }, 0);
  }, { passive: true });
}







