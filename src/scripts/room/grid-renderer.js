function renderGrid() {
  upgradeLegacyRoom();
  return renderFreeformLayout();
}

function normalizeCellHeight(minHeight) {
  const grid = el('seatGrid');
  if (!grid) return;
  const cells = Array.from(grid.querySelectorAll('.cell'));
  if (!cells.length) return;
  const floor = uiState.designMode ? Math.max(designCellHeight(), Number(minHeight) || designCellHeight()) : Math.max(normalCellFloor(), Number(minHeight) || normalCellFloor());

   
  grid.style.gridAutoRows = 'auto';
  grid.style.setProperty('--cell-height', `${floor}px`);
  cells.forEach(cell => {
    cell.style.minHeight = `${floor}px`;
    cell.style.height = 'auto';
  });

   
  void grid.offsetHeight;
  const tallest = cells.reduce((max, cell) => {
    const rectHeight = cell.getBoundingClientRect().height;
    const scrollHeight = cell.scrollHeight;
    return Math.max(max, rectHeight, scrollHeight);
  }, floor);
  const finalHeight = Math.ceil(Math.max(floor, tallest)) + 4;
  grid.style.setProperty('--cell-height', `${finalHeight}px`);
  grid.style.gridAutoRows = 'var(--cell-height)';
  cells.forEach(cell => {
    cell.style.minHeight = `${finalHeight}px`;
    cell.style.height = `${finalHeight}px`;
  });
}

function objectLabel(type) {
  if (BUILT_IN_OBJECT_LABELS[type]) return BUILT_IN_OBJECT_LABELS[type];
  const custom = customObjectForType(type);
  if (custom) return custom.label;
  if (isCustomCellType(type)) return String(type).replace(/^custom-/, '').replace(/-/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase());
  return type;
}

