function classroomDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}

function normalizeTodaySession(value) {
  const source = value && typeof value === 'object' ? value : {};
  return {
    active: Boolean(source.active),
    date: String(source.date || classroomDay()).slice(0, 10),
    absentStudentIds: Array.isArray(source.absentStudentIds) ? Array.from(new Set(source.absentStudentIds.map(String))) : [],
    guestStudentIds: Array.isArray(source.guestStudentIds) ? Array.from(new Set(source.guestStudentIds.map(String))) : [],
    note: String(source.note || '').slice(0, 1000),
    masterAssignments: source.masterAssignments && typeof source.masterAssignments === 'object' ? deepClone(source.masterAssignments) : null,
    startedAt: source.startedAt || '',
    updatedAt: source.updatedAt || ''
  };
}

function normalizePlanSchedule(value) {
  const source = value && typeof value === 'object' ? value : {};
  const days = Array.isArray(source.daysOfWeek) ? source.daysOfWeek.map(Number).filter(day => Number.isInteger(day) && day >= 0 && day <= 6) : [];
  return {
    enabled: Boolean(source.enabled),
    daysOfWeek: Array.from(new Set(days)),
    startDate: String(source.startDate || '').slice(0, 10),
    endDate: String(source.endDate || '').slice(0, 10),
    period: String(source.period || '').trim().slice(0, 60),
    autoSuggest: source.autoSuggest !== false,
    lastAppliedAt: String(source.lastAppliedAt || '').slice(0, 40)
  };
}

function normalizeRequirementPreset(value, index = 0) {
  const source = value && typeof value === 'object' ? value : {};
  const sample = normalizeStudent({ id: `preset-${index}`, requirements: source.requirements || {} });
  return {
    id: source.id ? String(source.id) : uid('requirement-preset'),
    name: String(source.name || `Requirement Preset ${index + 1}`).trim().slice(0, 80) || `Requirement Preset ${index + 1}`,
    requirements: sample.requirements,
    createdAt: source.createdAt || new Date().toISOString(),
    updatedAt: source.updatedAt || new Date().toISOString()
  };
}

function normalizeRuleOverride(value) {
  const source = value && typeof value === 'object' ? value : {};
  return {
    id: String(source.id || '').slice(0, 240),
    reason: String(source.reason || '').trim().slice(0, 500),
    createdAt: source.createdAt || new Date().toISOString()
  };
}

function normalizeSeatingPlan(value, index = 0) {
  const source = value && typeof value === 'object' ? value : {};
  return {
    id: source.id ? String(source.id) : uid('seating-plan'),
    name: String(source.name || `Plan ${index + 1}`).trim().slice(0, 80) || `Plan ${index + 1}`,
    reason: String(source.reason || '').trim().slice(0, 160),
    notes: String(source.notes || source.comment || '').trim().slice(0, 1200),
    comment: String(source.comment || source.notes || '').trim().slice(0, 1200),
    status: ['current','previous','archived'].includes(source.status) ? source.status : 'previous',
    createdAt: source.createdAt || new Date().toISOString(),
    schedule: normalizePlanSchedule(source.schedule),
    layoutMode: source.layoutMode === 'freeform' ? 'freeform' : 'grid',
    rows: Math.max(1, Math.min(30, Number(source.rows) || 5)),
    cols: Math.max(1, Math.min(30, Number(source.cols) || 6)),
    cells: normalizeCellsRecord(source.cells),
    freeformLayout: normalizeFreeformLayout(source.freeformLayout)
  };
}

function normalizeImportProfile(value, index = 0) {
  const source = value && typeof value === 'object' ? value : {};
  const mapping = source.mapping && typeof source.mapping === 'object' ? source.mapping : {};
  return {
    id: source.id ? String(source.id) : uid('import-profile'),
    name: String(source.name || `Import Profile ${index + 1}`).trim().slice(0, 80) || `Import Profile ${index + 1}`,
    mapping: Object.fromEntries(Object.entries(mapping).map(([key,val]) => [String(key), String(val)])),
    createdAt: source.createdAt || new Date().toISOString(),
    updatedAt: source.updatedAt || new Date().toISOString()
  };
}

function todaySessionActive() {
  const session=state.todaySession;
  return Boolean(session?.active&&(!session.date||session.date===classroomDay()));
}

function seatingStudents() {
  const excluded = todaySessionActive() ? state.todaySession?.absentStudentIds : state.todaySession?.guestStudentIds;
  const absent = new Set((excluded || []).map(String));
  return (state.students || []).filter(student => !student.archived && (!student.todayGuest||todaySessionActive()) && !absent.has(String(student.id)));
}

