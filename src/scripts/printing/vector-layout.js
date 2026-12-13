const PRINT_TYPE_PALETTE = Object.freeze({
  empty: Object.freeze({ fill: '#fbfcff', stroke: '#c9d3e3', text: '#475569' }),
  seat: Object.freeze({ fill: '#dbeafe', stroke: '#9db7ef', text: '#14213d' }),
  blocked: Object.freeze({ fill: '#313846', stroke: '#222a36', text: '#ffffff' }),
  teacher: Object.freeze({ fill: '#fff3d6', stroke: '#ffd074', text: '#58491f' }),
  table: Object.freeze({ fill: '#e8f7ec', stroke: '#9ce0b2', text: '#166534' }),
  door: Object.freeze({ fill: '#fce8ee', stroke: '#f6a3bb', text: '#9f1239' }),
  wall: Object.freeze({ fill: '#d9dee8', stroke: '#9aa7b8', text: '#344054' }),
  walkway: Object.freeze({ fill: '#ffffff', stroke: '#aab7c8', text: '#475467' }),
  window: Object.freeze({ fill: '#e0f2fe', stroke: '#7dd3fc', text: '#075985' }),
  projector: Object.freeze({ fill: '#eef2ff', stroke: '#a5b4fc', text: '#3730a3' }),
  board: Object.freeze({ fill: '#dcfce7', stroke: '#86efac', text: '#166534' }),
  carpet: Object.freeze({ fill: '#f5e8d3', stroke: '#d6a45f', text: '#7c4a03' }),
  ada: Object.freeze({ fill: '#ecfeff', stroke: '#67e8f9', text: '#155e75' }),
  custom: Object.freeze({ fill: '#eef2f7', stroke: '#b9c4d3', text: '#334155' })
});

function printPaperSpec() {
  const canvas = state.freeformLayout?.canvas || {};
  const key = state.layoutMode === 'freeform' && PRINT_PAPER_SPECS[canvas.printPageSize] ? canvas.printPageSize : 'letter';
  let [width, height] = PRINT_PAPER_SPECS[key] || PRINT_PAPER_SPECS.letter;
  const orientation = state.layoutMode === 'freeform' ? canvas.printOrientation : 'landscape';
  if (orientation === 'landscape') [width, height] = [height, width];
  const marginInches = state.layoutMode === 'freeform' ? clampNumber(canvas.printMargin ?? 0.35, 0, 1.5) : 0.35;
  return { width, height, margin: Math.max(12, marginInches * 72), key, orientation };
}

function printPaletteForType(type, mode = 'seen', explicitColor = '') {
  const normalized = String(type || 'empty').toLowerCase();
  const base = PRINT_TYPE_PALETTE[normalized] || PRINT_TYPE_PALETTE.custom;
  if (mode === 'clean' || mode === 'substitute') {
    return normalized === 'seat'
      ? { fill: '#ffffff', stroke: '#94a3b8', text: '#111827' }
      : { fill: normalized === 'empty' ? '#ffffff' : '#f3f4f6', stroke: '#94a3b8', text: '#111827' };
  }
  return { ...base, fill: explicitColor ? safeColor(explicitColor, base.fill) : base.fill };
}

function printStudentTextLines(student, options = currentPrintOptions()) {
  if (!student) return [];
  const details = options.details || {};
  const nameParts = [];
  if (details.nickName && String(student.nickName || '').trim()) nameParts.push(String(student.nickName).trim());
  const formal = [];
  if (details.firstName && String(student.firstName || '').trim()) formal.push(String(student.firstName).trim());
  if (details.lastName && String(student.lastName || '').trim()) formal.push(String(student.lastName).trim());
  if (formal.length) nameParts.push(formal.join(' '));
  const lines = [nameParts.join(nameParts.length > 1 ? ' / ' : '') || studentDisplay(student)];
  const meta = [];
  if (details.grade && String(student.grade || '').trim()) meta.push(`Grade ${student.grade}`);
  if (details.id && String(student.id || '').trim()) meta.push(`ID ${student.id}`);
  if (meta.length) lines.push(meta.join(' · '));
  return lines;
}

function printTextWidth(text, fontSize = 10, bold = false) {
  return String(text || '').length * fontSize * (bold ? 0.59 : 0.53);
}

function wrapPrintText(text, maxWidth, fontSize = 10, maxLines = 4) {
  const value = String(text || '').trim();
  if (!value) return [];
  const words = value.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || printTextWidth(candidate, fontSize) <= maxWidth) current = candidate;
    else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    let last = lines.at(-1);
    while (last.length > 1 && printTextWidth(`${last}…`, fontSize) > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

function createPrintVectorPage(spec, title, subtitle = '') {
  const page = { width: spec.width, height: spec.height, commands: [], title };
  page.commands.push({ type: 'rect', x: 0, y: 0, width: spec.width, height: spec.height, fill: '#ffffff', stroke: 'none' });
  if (title) page.commands.push({ type: 'text', x: spec.margin, y: spec.margin + 18, text: title, size: 18, weight: 700, color: '#172033' });
  if (subtitle) page.commands.push({ type: 'text', x: spec.margin, y: spec.margin + 36, text: subtitle, size: 8.5, weight: 500, color: '#607089' });
  return page;
}

function printGroupColorsForSeat(studentId, anchorGroupIds = []) {
  const ids = new Set((anchorGroupIds || []).map(String));
  (state.groups || []).forEach(group => {
    if ((group.studentIds || []).map(String).includes(String(studentId || ''))) ids.add(String(group.id));
  });
  return [...ids].map(id => (state.groups || []).find(group => String(group.id) === id)).filter(Boolean).map(group => safeColor(group.color, '#2f6fed'));
}

function printZoneLabels(zoneIds = []) {
  const ids = new Set((zoneIds || []).map(String));
  return [...ids].map(id => (state.zones || []).find(zone => String(zone.id) === id)).filter(Boolean);
}

function addPrintTextBlock(page, lines, bounds, options = {}) {
  const fontSize = Number(options.fontSize || 10);
  const lineHeight = Number(options.lineHeight || fontSize * 1.25);
  const allLines = [];
  (lines || []).forEach((line, index) => {
    const wrapped = wrapPrintText(line, bounds.width, index === 0 ? fontSize : Math.max(7, fontSize - 1), index === 0 ? 3 : 2);
    allLines.push(...wrapped.map(text => ({ text, primary: index === 0 })));
  });
  const height = allLines.length * lineHeight;
  const startY = bounds.y + Math.max(lineHeight, (bounds.height - height) / 2 + lineHeight * 0.82);
  allLines.forEach((line, index) => page.commands.push({
    type: 'text',
    x: bounds.x + bounds.width / 2,
    y: startY + index * lineHeight,
    text: line.text,
    size: line.primary ? fontSize : Math.max(7, fontSize - 1.2),
    weight: line.primary ? 700 : 600,
    color: options.color || '#172033',
    align: 'center',
    rotation: options.rotation || 0,
    rotationCenterX: options.rotationCenterX,
    rotationCenterY: options.rotationCenterY
  }));
}

