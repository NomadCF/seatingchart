function printableGroupRows(options) {
  if (!options.sections?.groups) return [];
  const config = options.groupConfig || defaultPrintOptions().groupConfig;
  const zoneMap = new Map((state.zones || []).map(zone => [String(zone.id), zone]));
  const studentMap = new Map((seatingStudents() || []).map(student => [String(student.id), student]));
  return [...(state.groups || [])].sort((a, b) => Number(b.priority || 0) - Number(a.priority || 0)).map(group => {
    const details = [];
    if (config.rule) details.push(`Rule: ${GROUP_TYPE_LABELS[group.type] || group.type || 'Rule'}`);
    if (config.priority) details.push(`Priority: ${Number(group.priority || 1)}`);
    if (config.zone) details.push(`Preferred zone: ${group.zoneId ? (zoneMap.get(String(group.zoneId))?.name || group.zoneId) : 'None'}`);
    if (config.members) details.push(`Members: ${joinedList((group.studentIds || []).map(id => studentMap.get(String(id))).filter(Boolean).map(studentDisplay))}`);
    if (config.reservedSeats) details.push(`Reserved seats: ${joinedList((group.anchorSeats || []).map(cellLocationLabel))}`);
    return { title: group.name || 'Group', color: config.color ? safeColor(group.color, '#2f6fed') : '', details };
  });
}

function printableZoneRows(options) {
  if (!options.sections?.zones) return [];
  const config = options.zoneConfig || defaultPrintOptions().zoneConfig;
  const studentMap = new Map((seatingStudents() || []).map(student => [String(student.id), student]));
  const groupMap = new Map((state.groups || []).map(group => [String(group.id), group]));
  return [...(state.zones || [])].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))).map(zone => {
    const seatKeys = Object.entries(state.cells || {}).filter(([, cell]) => (cell.zoneIds || []).map(String).includes(String(zone.id))).map(([key]) => cellLocationLabel(key));
    const studentIds = new Set((zone.studentIds || []).map(String));
    const groupIds = new Set((zone.groupIds || []).map(String));
    Object.values(state.cells || {}).forEach(cell => {
      if (!(cell.zoneIds || []).map(String).includes(String(zone.id))) return;
      if (cell.assignedStudentId) studentIds.add(String(cell.assignedStudentId));
    });
    (state.groups || []).forEach(group => { if (String(group.zoneId || '') === String(zone.id)) groupIds.add(String(group.id)); });
    const details = [];
    if (config.students) details.push(`Linked students: ${joinedList([...studentIds].map(id => studentMap.get(id)).filter(Boolean).map(studentDisplay))}`);
    if (config.groups) details.push(`Linked groups: ${joinedList([...groupIds].map(id => groupMap.get(id)).filter(Boolean).map(group => group.name))}`);
    if (config.seats) details.push(`Assigned seats: ${joinedList(seatKeys)}`);
    return { title: zone.name || 'Zone', color: config.color ? safeColor(zone.color, '#8b5cf6') : '', details };
  });
}

function printableNoteRows(options) {
  const categories = ['private', 'substitute', 'public'].filter(category => options.notes?.[category]);
  if (!categories.length) return [];
  return printableNotesForCurrentMode(options).map(item => ({
    title: studentDisplay(item.student),
    color: '',
    details: item.notes.map(note => `${noteCategoryLabel(note.category)}: ${note.text}`)
  }));
}

function addPrintableCardsToPages(pages, spec, heading, rows) {
  if (!rows.length) return;
  const top = spec.margin + 48;
  const bottom = spec.height - spec.margin;
  let page = createPrintVectorPage(spec, heading, `${rows.length} item${rows.length === 1 ? '' : 's'}`);
  let y = top;
  const pushPage = () => { pages.push(page); page = createPrintVectorPage(spec, heading, `${rows.length} item${rows.length === 1 ? '' : 's'} · continued`); y = top; };
  rows.forEach(row => {
    const detailLines = [];
    (row.details || []).forEach(detail => detailLines.push(...wrapPrintText(detail, spec.width - spec.margin * 2 - 24, 8.5, 6)));
    const cardHeight = Math.max(44, 28 + detailLines.length * 12);
    if (y + cardHeight > bottom && y > top) pushPage();
    page.commands.push({ type: 'rect', x: spec.margin, y, width: spec.width - spec.margin * 2, height: cardHeight, radius: 7, fill: '#f8fafc', stroke: '#cbd5e1', lineWidth: 0.8 });
    if (row.color) page.commands.push({ type: 'rect', x: spec.margin + 8, y: y + 9, width: 10, height: 10, radius: 5, fill: row.color, stroke: '#64748b', lineWidth: 0.5 });
    page.commands.push({ type: 'text', x: spec.margin + (row.color ? 24 : 10), y: y + 17, text: row.title, size: 10, weight: 700, color: '#172033' });
    detailLines.forEach((line, index) => page.commands.push({ type: 'text', x: spec.margin + 10, y: y + 34 + index * 12, text: line, size: 8.5, weight: 500, color: '#475569' }));
    y += cardHeight + 8;
  });
  pages.push(page);
}

function buildPrintVectorPages(options = currentPrintOptions(), renderOptions = {}) {
  const normalized = { ...defaultPrintOptions(), ...options };
  normalized.details = { ...defaultPrintOptions().details, ...(options.details || {}) };
  normalized.chartDetails = { ...defaultPrintOptions().chartDetails, ...(options.chartDetails || {}) };
  normalized.notes = { ...defaultPrintOptions().notes, ...(options.notes || {}) };
  normalized.sections = { ...defaultPrintOptions().sections, ...(options.sections || {}) };
  normalized.framing = { ...defaultPrintOptions().framing, ...(options.framing || {}) };
  normalized.groupConfig = { ...defaultPrintOptions().groupConfig, ...(options.groupConfig || {}) };
  normalized.zoneConfig = { ...defaultPrintOptions().zoneConfig, ...(options.zoneConfig || {}) };
  const spec = printPaperSpec();
  const pages = state.layoutMode === 'freeform' ? buildFreeformPrintPages(normalized, spec, renderOptions) : buildGridPrintPage(normalized, spec);
  addPrintableCardsToPages(pages, spec, noteCategoryTitle(['private', 'substitute', 'public'].filter(category => normalized.notes[category])), printableNoteRows(normalized));
  addPrintableCardsToPages(pages, spec, 'Group and Rule Configuration', printableGroupRows(normalized));
  addPrintableCardsToPages(pages, spec, 'Zone Configuration', printableZoneRows(normalized));
  return pages;
}

