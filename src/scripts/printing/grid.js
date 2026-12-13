function printGridContentBounds(options = currentPrintOptions()) {
  const full = { minRow: 1, maxRow: Math.max(1, Number(state.rows) || 1), minCol: 1, maxCol: Math.max(1, Number(state.cols) || 1), cropped: false };
  if (!options.framing?.cropToContent) return full;
  const occupied = Object.values(state.cells || {}).filter(cell => {
    if (!cell) return false;
    const type = String(cell.type || 'empty');
    return type !== 'empty'
      || Boolean(cell.assignedStudentId)
      || Boolean((cell.anchorGroupIds || []).length)
      || Boolean((cell.zoneIds || []).length);
  });
  if (!occupied.length) return full;
  const rows = occupied.map(cell => clampNumber(cell.row, 1, full.maxRow));
  const cols = occupied.map(cell => clampNumber(cell.col, 1, full.maxCol));
  return {
    minRow: Math.min(...rows),
    maxRow: Math.max(...rows),
    minCol: Math.min(...cols),
    maxCol: Math.max(...cols),
    cropped: true
  };
}

function buildGridPrintPage(options, spec) {
  const bounds = printGridContentBounds(options);
  const visibleRows = bounds.maxRow - bounds.minRow + 1;
  const visibleCols = bounds.maxCol - bounds.minCol + 1;
  const title = printChartMetaLine(options) || 'Seating Chart';
  const cropText = bounds.cropped ? ` · cropped from ${state.rows} × ${state.cols}` : '';
  const subtitle = `${visibleRows} × ${visibleCols} Grid${cropText} · ${seatingStudents().length} students`;
  const page = createPrintVectorPage(spec, title, subtitle);
  const top = spec.margin + 52;
  const footer = 18;
  const contentWidth = spec.width - spec.margin * 2;
  const contentHeight = spec.height - top - spec.margin - footer;
  const sourceCellWidth = 112;
  const sourceCellHeight = 133;
  const gap = 7;
  const sourceWidth = visibleCols * sourceCellWidth + Math.max(0, visibleCols - 1) * gap;
  const sourceHeight = visibleRows * sourceCellHeight + Math.max(0, visibleRows - 1) * gap;
  const scaleLimit = bounds.cropped ? Number.POSITIVE_INFINITY : 1.35;
  const scale = Math.min(contentWidth / Math.max(1, sourceWidth), contentHeight / Math.max(1, sourceHeight), scaleLimit);
  const roomWidth = sourceWidth * scale;
  const roomHeight = sourceHeight * scale;
  const originX = spec.margin + (contentWidth - roomWidth) / 2;
  const originY = top + (contentHeight - roomHeight) / 2;
  const labelSize = Math.max(5.5, Math.min(bounds.cropped ? 12 : 9, 8 * scale));
  const nameSize = Math.max(6.5, Math.min(bounds.cropped ? 18 : 12, 10.5 * scale));
  for (let row = bounds.minRow; row <= bounds.maxRow; row += 1) {
    for (let col = bounds.minCol; col <= bounds.maxCol; col += 1) {
      const cell = state.cells[keyOf(row, col)] || { row, col, type: 'empty' };
      const type = String(cell.type || 'empty');
      const palette = printPaletteForType(type, options.mode);
      const x = originX + (col - bounds.minCol) * (sourceCellWidth + gap) * scale;
      const y = originY + (row - bounds.minRow) * (sourceCellHeight + gap) * scale;
      const width = sourceCellWidth * scale;
      const height = sourceCellHeight * scale;
      page.commands.push({ type: 'rect', x, y, width, height, radius: Math.min(12, 11 * scale), fill: palette.fill, stroke: palette.stroke, lineWidth: Math.max(0.7, Math.min(2.5, scale)) });
      const student = seatingStudents().find(s=>s.id===cell.assignedStudentId);
      if (options.mode === 'seen') {
        page.commands.push({ type: 'text', x: x + 5 * scale, y: y + 12 * scale, text: `${row},${col}`, size: labelSize, weight: 700, color: palette.text });
        page.commands.push({ type: 'text', x: x + width - 5 * scale, y: y + 12 * scale, text: objectLabel(type), size: labelSize, weight: 700, color: palette.text, align: 'right' });
        const colors = printGroupColorsForSeat(student?.id, cell.anchorGroupIds).slice(0, 5);
        if (colors.length) {
          const stripeWidth = (width - 8 * scale) / colors.length;
          colors.forEach((color, index) => page.commands.push({ type: 'rect', x: x + 4 * scale + index * stripeWidth, y: y + 3 * scale, width: stripeWidth, height: Math.max(2, Math.min(9, 4 * scale)), fill: color, stroke: 'none' }));
        }
      }
      const lines = student
        ? printStudentTextLines(student, options)
        : type === 'seat'
          ? (options.mode === 'seen' ? ['Unassigned'] : [])
          : [String(cell.label || objectLabel(type))];
      addPrintTextBlock(page, lines, { x: x + 7 * scale, y: y + 20 * scale, width: width - 14 * scale, height: height - 32 * scale }, { fontSize: nameSize, color: palette.text });
      if (options.mode === 'seen') {
        const zones = printZoneLabels(cell.zoneIds).slice(0, 2);
        zones.forEach((zone, index) => {
          const badgeWidth = Math.min(width - 8 * scale, Math.max(24 * scale, printTextWidth(zone.name, labelSize) + 12 * scale));
          const badgeX = x + 4 * scale + index * (badgeWidth + 3 * scale);
          if (badgeX + badgeWidth > x + width - 3 * scale) return;
          page.commands.push({ type: 'rect', x: badgeX, y: y + height - 13 * scale, width: badgeWidth, height: 9 * scale, radius: 5 * scale, fill: '#ffffff', stroke: safeColor(zone.color, '#8b5cf6'), lineWidth: 0.8 });
          page.commands.push({ type: 'text', x: badgeX + badgeWidth / 2, y: y + height - 6.3 * scale, text: zone.name, size: Math.max(5.2, labelSize - 1), weight: 700, color: '#334155', align: 'center' });
        });
      }
    }
  }
  page.commands.push({ type: 'text', x: spec.width - spec.margin, y: spec.height - 10, text: bounds.cropped ? 'Cropped to occupied content · fit to page' : 'Classroom Seating Planner', size: 7, color: '#94a3b8', align: 'right' });
  return [page];
}

