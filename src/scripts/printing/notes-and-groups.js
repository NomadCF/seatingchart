function studentPrintSeatHtml(student) {
  const options = currentPrintOptions();
  const details = options.details || {};
  const nameParts = [];
  if (details.nickName && student.nickName) nameParts.push(String(student.nickName).trim());
  const formalParts = [];
  if (details.firstName && student.firstName) formalParts.push(String(student.firstName).trim());
  if (details.lastName && student.lastName) formalParts.push(String(student.lastName).trim());
  if (formalParts.length) nameParts.push(formalParts.join(' '));
  const primary = nameParts.join(nameParts.length > 1 ? ' / ' : '') || studentDisplay(student);
  const meta = [];
  if (details.grade && student.grade) meta.push(`Grade: ${student.grade}`);
  if (details.id && student.id) meta.push(`ID: ${student.id}`);
  return `<span class="print-seat-name"><span class="print-seat-primary">${escapeHtml(primary)}</span>${meta.length ? `<span class="print-seat-detail">${escapeHtml(meta.join(' · '))}</span>` : ''}</span>`;
}

function seatStudentHtml(student) {
  if (!student) return gridViewScale() < 0.75
    ? '<span class="seat-empty" aria-label="Drop student here">Open</span>'
    : '<span class="seat-empty">Drop student here</span>';
  if (document.body.classList.contains('print-preview-active')) return studentPrintSeatHtml(student);
  return escapeHtml(studentDisplay(student));
}

function printableNotesForCurrentMode(options = currentPrintOptions()) {
  const categories = ['private', 'substitute', 'public'].filter(category => !!options.notes?.[category]);
  if (!categories.length) return [];
  return [...seatingStudents()]
    .sort((a,b) => studentDisplay(a).localeCompare(studentDisplay(b)))
    .map(student => {
      const notes = categories
        .map(category => ({ category, text: studentNoteValue(student, category) }))
        .filter(item => item.text);
      return { student, notes };
    })
    .filter(item => item.notes.length);
}

function cellLocationLabel(cellKey) {
  const coords = cellCoordsFromKey(cellKey);
  return coords ? `R${coords.row}C${coords.col}` : String(cellKey || '');
}

function joinedList(items, emptyText = 'None') {
  const cleaned = (items || []).map(item => String(item || '').trim()).filter(Boolean);
  return cleaned.length ? cleaned.join(', ') : emptyText;
}

function renderPrintNotesSection(categories, items) {
  if (!items.length) return '';
  return `<section class="print-panel-section print-student-notes-section"><h3>${escapeHtml(noteCategoryTitle(categories))}<span class="print-section-count">${items.length}</span></h3><ul>${items.map(item => {
        const lines = item.notes.map(note => `<div class="print-note-line print-note-${escapeHtml(note.category)}"><span class="print-note-bullet">•</span><span class="print-note-label">${escapeHtml(noteCategoryLabel(note.category))}:</span><span class="print-note-text">${escapeHtml(note.text)}</span></div>`).join('');
        return `<li><div class="print-note-student">${escapeHtml(studentDisplay(item.student))}</div><div class="print-note-lines">${lines}</div></li>`;
      }).join('')}</ul></section>`;
}

function renderPrintConfigRows(rowItems, emptyText) {
  if (!rowItems.length) return `<div class="print-config-detail-empty">${escapeHtml(emptyText)}</div>`;
  return rowItems.map(([label, value]) => `<span class="print-config-label">${escapeHtml(label)}</span><span class="print-config-value">${escapeHtml(value)}</span>`).join('');
}

function renderPrintGroupConfigSection() {
  const options = currentPrintOptions();
  const config = options.groupConfig || defaultPrintOptions().groupConfig;
  const groups = [...(state.groups || [])].sort((a,b) => Number(b.priority || 0) - Number(a.priority || 0) || String(a.name || '').localeCompare(String(b.name || '')));
  const zoneById = new Map((state.zones || []).map(zone => [String(zone.id), zone]));
  const studentById = new Map((seatingStudents() || []).map(student => [String(student.id), student]));
  if (!groups.length) {
    return '<section class="print-panel-section print-group-config-section"><h3>Group Configuration<span class="print-section-count">0</span></h3><div class="print-empty-section">No groups are defined for this class.</div></section>';
  }
  const cards = groups.map(group => {
    const members = (group.studentIds || []).map(id => studentById.get(String(id))).filter(Boolean).map(studentDisplay);
    const zone = group.zoneId ? zoneById.get(String(group.zoneId)) : null;
    const anchors = [...new Set([...(group.anchorSeats || [])])].map(cellLocationLabel);
    const rowItems = [];
    if (config.rule) rowItems.push(['Rule', typeLabel(group.type)]);
    if (config.priority) rowItems.push(['Priority', group.priority || 'None']);
    if (config.zone) rowItems.push(['Zone', zone ? zone.name : 'None']);
    if (config.members) rowItems.push(['Members', joinedList(members)]);
    if (config.reservedSeats) rowItems.push(['Reserved', joinedList(anchors, 'None')]);
    if (config.color) rowItems.push(['Color', safeColor(group.color, '#2f6fed')]);
    const rows = renderPrintConfigRows(rowItems, 'No group detail fields selected.');
    const swatch = config.color ? `<span class="print-config-swatch" style="background:${escapeHtml(safeColor(group.color, '#2f6fed'))}"></span>` : '';
    return `<li class="print-config-card"><div class="print-config-head"><div class="print-config-title">${escapeHtml(group.name || 'Group')}</div>${swatch}</div><div class="print-config-grid">${rows}</div></li>`;
  }).join('');
  return `<section class="print-panel-section print-group-config-section"><h3>Group Configuration<span class="print-section-count">${groups.length}</span></h3><ul class="print-config-list">${cards}</ul></section>`;
}

function renderPrintZoneConfigSection() {
  const options = currentPrintOptions();
  const config = options.zoneConfig || defaultPrintOptions().zoneConfig;
  const zones = [...(state.zones || [])].sort((a,b) => String(a.name || '').localeCompare(String(b.name || '')));
  const studentById = new Map((seatingStudents() || []).map(student => [String(student.id), student]));
  const groupById = new Map((state.groups || []).map(group => [String(group.id), group]));
  const seatsByZoneId = new Map();
  Object.entries(state.cells || {}).forEach(([cellKey, cell]) => {
    (cell.zoneIds || []).forEach(zoneId => {
      const id = String(zoneId);
      if (!seatsByZoneId.has(id)) seatsByZoneId.set(id, []);
      seatsByZoneId.get(id).push(cellLocationLabel(cellKey));
    });
  });
  if (!zones.length) {
    return '<section class="print-panel-section print-zone-config-section"><h3>Zone Configuration<span class="print-section-count">0</span></h3><div class="print-empty-section">No zones are defined for this class.</div></section>';
  }
  const cards = zones.map(zone => {
    const linkedStudentNames = (zone.studentIds || []).map(id => studentById.get(String(id))).filter(Boolean).map(studentDisplay);
    const explicitGroupIds = (zone.groupIds || []).map(String);
    const impliedGroupIds = (state.groups || []).filter(group => String(group.zoneId || '') === String(zone.id)).map(group => String(group.id));
    const groupNames = [...new Set([...explicitGroupIds, ...impliedGroupIds])].map(id => groupById.get(id)?.name || id).filter(Boolean);
    const seats = [...new Set(seatsByZoneId.get(String(zone.id)) || [])];
    const rowItems = [];
    if (config.color) rowItems.push(['Color', safeColor(zone.color, '#8b5cf6')]);
    if (config.students) rowItems.push(['Students', joinedList(linkedStudentNames)]);
    if (config.groups) rowItems.push(['Groups', joinedList(groupNames)]);
    if (config.seats) rowItems.push(['Seats', joinedList(seats, 'No seats assigned')]);
    const rows = renderPrintConfigRows(rowItems, 'No zone detail fields selected.');
    const swatch = config.color ? `<span class="print-config-swatch" style="background:${escapeHtml(safeColor(zone.color, '#8b5cf6'))}"></span>` : '';
    return `<li class="print-config-card"><div class="print-config-head"><div class="print-config-title">${escapeHtml(zone.name || 'Zone')}</div>${swatch}</div><div class="print-config-grid">${rows}</div></li>`;
  }).join('');
  return `<section class="print-panel-section print-zone-config-section"><h3>Zone Configuration<span class="print-section-count">${zones.length}</span></h3><ul class="print-config-list">${cards}</ul></section>`;
}

function renderPrintNotesPanel() {
  const panel = el('printNotesPanel');
  if (!panel) return;
  const options = currentPrintOptions();
  const categories = ['private', 'substitute', 'public'].filter(category => !!options.notes?.[category]);
  const items = printableNotesForCurrentMode();
  const sections = [];
  const notesHtml = renderPrintNotesSection(categories, items);
  if (notesHtml) sections.push(notesHtml);
  if (options.sections?.groups) sections.push(renderPrintGroupConfigSection());
  if (options.sections?.zones) sections.push(renderPrintZoneConfigSection());
  document.body.classList.toggle('print-has-notes', sections.length > 0);
  panel.innerHTML = sections.join('');
}


function printChartMetaLine(options = currentPrintOptions()) {
  const detail = options.chartDetails || defaultPrintOptions().chartDetails;
  const meta = normalizeChartMeta(state.chartMeta);
  const pieces = [];
  if (detail.title && meta.title) pieces.push(meta.title);
  if (detail.className) pieces.push(activeClassName());
  if (detail.date && meta.date) pieces.push(meta.date);
  if (detail.period && meta.period) pieces.push(meta.period);
  if (detail.room && meta.room) pieces.push(meta.room);
  if (detail.teacher && meta.teacher) pieces.push(meta.teacher);
  return pieces.filter(Boolean).join(' | ');
}


