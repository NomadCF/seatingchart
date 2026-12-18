function createClassRecord(name = 'Class 1') {
  return normalizeClassRecord({
    id: uid('class'),
    name,
    students: [],
    groups: [],
    rows: 5,
    cols: 6,
    cells: {},
    layoutMode: 'freeform',
    freeformLayout: {pendingLayout:true},
    customObjects: [],
    zones: [],
    snapshots: [],
    chartMeta: {},
    todaySession: normalizeTodaySession(null),
    seatingPlans: [],
    importProfiles: [],
    rosterSourceGroups: [],
    rosterImportHistory: [],
    requirementPresets: [],
    ruleOverrides: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });
}

function normalizeClassRecord(record, index = 0) {
  const fallbackName = `Class ${index + 1}`;
  const cls = record && typeof record === 'object' ? record : {};
  return {
    id: cls.id || uid('class'),
    name: String(cls.name || cls.className || fallbackName).trim().slice(0, 80) || fallbackName,
    students: Array.isArray(cls.students) ? PeerRules.normalize(cls.students.map(normalizeStudent)) : [],
    groups: (Array.isArray(cls.groups) ? cls.groups : Array.isArray(cls[LEGACY_SCHEMA_12_GROUP_FIELDS.collection]) ? cls[LEGACY_SCHEMA_12_GROUP_FIELDS.collection] : []).map(normalizeGroupRecord),
    rows: Math.max(1, Math.min(30, Number(cls.rows) || 5)),
    cols: Math.max(1, Math.min(30, Number(cls.cols) || 6)),
    cells: normalizeCellsRecord(cls.cells),
    layoutMode: ['grid','freeform'].includes(cls.layoutMode) ? cls.layoutMode : 'grid',
    freeformLayout: normalizeFreeformLayout(cls.freeformLayout),
    customObjects: Array.isArray(cls.customObjects) ? cls.customObjects.map(normalizeCustomObject).filter(Boolean) : [],
    zones: Array.isArray(cls.zones) ? cls.zones.map(normalizeZoneRecord) : [],
    snapshots: Array.isArray(cls.snapshots) ? cls.snapshots.map(normalizeSnapshotRecord) : [],
    chartMeta: normalizeChartMeta(cls.chartMeta),
    rosterArchive: Array.isArray(cls.rosterArchive) ? cls.rosterArchive.map(normalizeStudent) : [],
    todaySession: normalizeTodaySession(cls.todaySession),
    seatingPlans: Array.isArray(cls.seatingPlans) ? cls.seatingPlans.map(normalizeSeatingPlan) : [],
    importProfiles: Array.isArray(cls.importProfiles) ? cls.importProfiles.map(normalizeImportProfile) : [],
    rosterSourceGroups: Array.isArray(cls.rosterSourceGroups) ? cls.rosterSourceGroups.slice(0, 500).map(item => ({
      id: String(item?.id || uid('source-group')).slice(0, 240),
      sourceSystem: String(item?.sourceSystem || '').slice(0, 80),
      sourceCourseId: String(item?.sourceCourseId || '').slice(0, 160),
      externalId: String(item?.externalId || '').slice(0, 240),
      title: String(item?.title || 'Imported group').trim().slice(0, 120),
      studentIds: Array.from(new Set((Array.isArray(item?.studentIds) ? item.studentIds : []).map(String))),
      syncedAt: String(item?.syncedAt || '')
    })) : [],
    rosterImportHistory: Array.isArray(cls.rosterImportHistory) ? cls.rosterImportHistory.slice(0, 30).map(item => ({
      id: String(item?.id || uid('roster-import')).slice(0, 240),
      importedAt: String(item?.importedAt || ''),
      sourceSystem: String(item?.sourceSystem || '').slice(0, 80),
      sourceLabel: String(item?.sourceLabel || '').slice(0, 120),
      sourceCourseId: String(item?.sourceCourseId || '').slice(0, 160),
      added: Math.max(0, Number(item?.added) || 0),
      updated: Math.max(0, Number(item?.updated) || 0),
      unchanged: Math.max(0, Number(item?.unchanged) || 0),
      reviewSkipped: Math.max(0, Number(item?.reviewSkipped) || 0),
      duplicates: Math.max(0, Number(item?.duplicates) || 0),
      archived: Math.max(0, Number(item?.archived) || 0),
      groupsSynced: Math.max(0, Number(item?.groupsSynced) || 0),
      groupsPromoted: Math.max(0, Number(item?.groupsPromoted) || 0)
    })) : [],
    requirementPresets: Array.isArray(cls.requirementPresets) ? cls.requirementPresets.map(normalizeRequirementPreset) : [],
    needPriority: NeedPriority.normalize(cls.needPriority),
    fillOrder: FillOrder.normalize(cls.fillOrder),
    ruleOverrides: Array.isArray(cls.ruleOverrides) ? cls.ruleOverrides.map(normalizeRuleOverride).filter(item => item.id) : [],
    retiredKeys:Array.from(new Set((Array.isArray(cls.retiredKeys)?cls.retiredKeys:[]).map(String))),
    lessons:LessonPlans.normalize(cls.lessons),
    daily:DailyClass.normalize(cls.daily),
    bell:BellSchedule.normalize(cls.bell),
    roomRevision:Math.max(0,Number(cls.roomRevision)||0),
    roomLink:String(cls.roomLink||'').slice(0,120),
    nextRotation:/^\d{4}-\d{2}-\d{2}$/.test(cls.nextRotation)?cls.nextRotation:'',
    rotationDays: Number.isInteger(cls.rotationDays)&&cls.rotationDays>0&&cls.rotationDays<=365?cls.rotationDays:0,
    rotationHistory:Array.isArray(cls.rotationHistory)?cls.rotationHistory.filter(r=>Array.isArray(r?.places)).slice(-12):[],
    temporarySeats:Array.isArray(cls.temporarySeats?.places)?deepClone(cls.temporarySeats):null,
    protectedNotes: typeof cls.protectedNotes==='string'?cls.protectedNotes:'',
    teamLog: Array.isArray(cls.teamLog)?cls.teamLog.filter(e=>e&&typeof e.text==='string'&&typeof e.author==='string').slice(-300):[],
    itemHolds:(Array.isArray(cls.itemHolds)?cls.itemHolds:[]).filter(h=>h&&typeof h.id==='string'&&h.until>Date.now()&&h.until<=Date.now()+600000),
    teamReservation: cls.teamReservation?.until>Date.now()?cls.teamReservation:null,
    guidedPractice: Boolean(cls.guidedPractice),
    guidedLessonId: String(cls.guidedLessonId || '').slice(0, 80),
    guidedCreatedAt: String(cls.guidedCreatedAt || '').slice(0, 40),
    archived: Boolean(cls.archived),
    academicYear: String(cls.academicYear || '').slice(0, 20),
    term: String(cls.term || '').slice(0, 40),
    createdAt: cls.createdAt || new Date().toISOString(),
    updatedAt: cls.updatedAt || new Date().toISOString()
  };
}

function activeClassRecord() {
  return (state.classes || []).find(cls => cls.id === state.activeClassId) || null;
}

function activeClassName() {
  return activeClassRecord()?.name || 'Class';
}

function snapshotCurrentClassData() {
  return {
    students: deepClone(state.students || []),
    groups: deepClone(state.groups || []),
    rows: Number(state.rows) || 5,
    cols: Number(state.cols) || 6,
    cells: deepClone(state.cells || {}),
    layoutMode: state.layoutMode === 'freeform' ? 'freeform' : 'grid',
    freeformLayout: normalizeFreeformLayout(state.freeformLayout),
    customObjects: deepClone(state.customObjects || []),
    zones: deepClone(state.zones || []),
    snapshots: deepClone(activeClassRecord()?.snapshots || []),
    chartMeta: deepClone(state.chartMeta || {}),
    rosterArchive: deepClone(state.rosterArchive || []),
    todaySession: normalizeTodaySession(state.todaySession),
    seatingPlans: deepClone(state.seatingPlans || []),
    importProfiles: deepClone(state.importProfiles || []),
    requirementPresets: deepClone(state.requirementPresets || []),
    ruleOverrides: deepClone(state.ruleOverrides || []),
    updatedAt: new Date().toISOString()
  };
}

function persistActiveClass() {
  if (!Array.isArray(state.classes)) state.classes = [];
  let cls = activeClassRecord();
  if (!cls) {
    cls = normalizeClassRecord({ id: state.activeClassId || uid('class'), name: 'Class 1' });
    state.activeClassId = cls.id;
    state.classes.push(cls);
  }
  Object.assign(cls, snapshotCurrentClassData());
}

function applyClassToState(classId, { restoreGeometrySession = true } = {}) {
  if(classId!==state.activeClassId)Audience.stop();
  const cls = (state.classes || []).find(item => item.id === classId) || state.classes?.[0];
  if (!cls) return;
  state.activeClassId = cls.id;
  state.students = deepClone(cls.students || []);
  state.groups = deepClone(cls.groups || []);
  state.rows = Number(cls.rows) || 5;
  state.cols = Number(cls.cols) || 6;
  state.cells = deepClone(cls.cells || {});
  state.layoutMode = cls.layoutMode === 'freeform' ? 'freeform' : 'grid';
  state.freeformLayout = normalizeFreeformLayout(cls.freeformLayout);
  state.customObjects = deepClone(cls.customObjects || []);
  state.zones = deepClone(cls.zones || []);
  state.chartMeta = normalizeChartMeta(cls.chartMeta);
  state.rosterArchive = deepClone(cls.rosterArchive || []);
  state.todaySession = normalizeTodaySession(cls.todaySession);
  state.seatingPlans = deepClone(cls.seatingPlans || []);
  state.importProfiles = deepClone(cls.importProfiles || []);
  state.requirementPresets = deepClone(cls.requirementPresets || []);
  state.ruleOverrides = deepClone(cls.ruleOverrides || []);
  if (restoreGeometrySession) restoreFreeformGeometrySessionForCurrentClass();
  resetFreeformGeometryCache();
  ensureGrid();
  upgradeLegacyRoom({ openingClass: true });
  ClassroomTeam.track(true);
  if (uiState?.selectedCellKeys) {
    uiState.selectedCellKeys.clear();
    uiState.isSelectingCells = false;
    uiState.selectionAnchorKey = null;
  }
}

function ensureClassSystem() {
  state.classes = Array.isArray(state.classes) ? state.classes.map(normalizeClassRecord) : [];
  if (!state.classes.length) {
    const first = normalizeClassRecord({
      id: uid('class'),
      name: 'Class 1',
      students: state.students,
      groups: state.groups,
      rows: state.rows,
      cols: state.cols,
      cells: state.cells,
      layoutMode: state.layoutMode,
      freeformLayout: state.freeformLayout,
      customObjects: state.customObjects,
      zones: state.zones,
      chartMeta: state.chartMeta,
      todaySession: state.todaySession,
      seatingPlans: state.seatingPlans,
      importProfiles: state.importProfiles,
      requirementPresets: state.requirementPresets,
      ruleOverrides: state.ruleOverrides
    });
    state.classes.push(first);
    state.activeClassId = first.id;
  }
  if (!state.activeClassId || !state.classes.some(cls => cls.id === state.activeClassId)) {
    state.activeClassId = state.classes[0].id;
  }
  applyClassToState(state.activeClassId);
}

function renderClassManager() {
  const select = el('classSelect');
  if (!select) return;
  const current = state.activeClassId;
  const active = (state.classes || []).filter(cls => !cls.archived);
  const archived = (state.classes || []).filter(cls => cls.archived);
  const options = cls => {
    const studentCount = Array.isArray(cls.students) ? cls.students.length : 0;
    const term = [cls.academicYear, cls.term].filter(Boolean).join(' · ');
    return `<option value="${escapeHtml(cls.id)}">${escapeHtml(cls.name)} (${studentCount})${term ? ` · ${escapeHtml(term)}` : ''}</option>`;
  };
  const groups = [];
  if (active.length) groups.push(`<optgroup label="Active Classes">${active.map(options).join('')}</optgroup>`);
  if (pageSettings().showArchivedClasses && archived.length) groups.push(`<optgroup label="Archived Classes">${archived.map(options).join('')}</optgroup>`);
  if (!groups.length && archived.length) groups.push(`<optgroup label="Archived Classes">${archived.map(options).join('')}</optgroup>`);
  select.innerHTML = groups.join('');
  if (current && Array.from(select.options).some(option => option.value === current)) select.value = current;
  else if (select.options[0]) {
    select.value = select.options[0].value;
    if (select.value !== current) applyClassToState(select.value);
  }
}

// Capture the same defaults that the first background render would install.
// Otherwise opening a team copy or switching periods looks like an edit.
function ensureClassroomStores() {
  window.ActivityLayoutsV701?.ensureStore({reconcileActive:false});
  window.StationRotationsV702?.ensureStore();
  window.TestingModeV703?.ensureStore();
}

function switchClass(classId) {
  if (!classId || classId === state.activeClassId) return;
  const cleanDrive = uiState.sharedDriveBaseDocument && uiState.sharedDriveBaseFileId &&
    uiState.sharedDriveBaseFileId === googleDriveConfig().fileId && SharedDriveCollaborationV64.matchesLocalBase();
  persistActiveClass();
  applyClassToState(classId,{restoreGeometrySession:false});
  setTimeout(ClassPeriods.check,1000);
  // Opening another period creates its initial layouts locally. Only advance
  // the normalized baseline if the teacher had no uncommitted edits.
  if (cleanDrive) SharedDriveCollaborationV64.captureBaseDocument(uiState.sharedDriveBaseDocument, uiState.sharedDriveBaseFileId);
  else ensureClassroomStores();
  ClassroomHome.visit(classId);
  renderAll();
}

function newClass() {
  openClassNameModal('new');
}

function renameActiveClass() {
  openClassNameModal('rename');
}

function openTextInputModal({ title, label, value, confirmText, onConfirm }) {
  uiState.textInputCallback = typeof onConfirm === 'function' ? onConfirm : null;
  el('classNameMode').value = 'custom-input';
  el('classNameModalTitle').textContent = title || 'Enter Value';
  const labelEl = document.querySelector('label[for="classNameInput"]');
  if (labelEl) labelEl.textContent = label || 'Value';
  el('classNameInput').value = value || '';
  el('saveClassNameBtn').textContent = confirmText || 'Save';
  el('classNameModal').classList.add('show');
  setTimeout(() => el('classNameInput').select(), 50);
}

function openClassNameModal(mode) {
  const isRename = mode === 'rename';
  const cls = activeClassRecord();
  uiState.textInputCallback = null;
  const labelEl = document.querySelector('label[for="classNameInput"]');
  if (labelEl) labelEl.textContent = 'Class Name';
  el('classNameMode').value = isRename ? 'rename' : 'new';
  el('classNameModalTitle').textContent = isRename ? 'Rename Class' : 'New Class';
  el('classNameInput').value = isRename && cls ? cls.name : `Class ${(state.classes || []).length + 1}`;
  el('saveClassNameBtn').textContent = isRename ? 'Rename Class' : 'Create Class';
  el('classNameModal').classList.add('show');
  setTimeout(() => el('classNameInput').select(), 50);
}

function closeClassNameModal() {
  el('classNameModal').classList.remove('show');
}

function saveClassNameFromModal() {
  const mode = el('classNameMode').value;
  const name = String(el('classNameInput').value || '').trim().slice(0, 80) || `Class ${(state.classes || []).length + 1}`;
  if (mode === 'custom-input') {
    const callback = uiState.textInputCallback;
    uiState.textInputCallback = null;
    closeClassNameModal();
    if (callback) callback(name);
    return;
  }
  if (mode === 'rename') {
    const cls = activeClassRecord();
    if (cls) cls.name = name;
  } else {
    persistActiveClass();
    const cls = createClassRecord(name);
    state.classes.push(cls);
    applyClassToState(cls.id);
  }
  closeClassNameModal();
  renderAll();
}

function duplicateActiveClass(mode) {
  persistActiveClass();
  const cls = activeClassRecord();
  if (!cls) return;
  const version=ClassroomState.stamp();
  ClassroomState.assertCurrent(version,'classes');
  if(cls.temporarySeats&&!['regular','temporary','empty'].includes(mode)){
    return ClassroomHome.panel('Duplicate classroom',`
      <p>Choose seating for an independent copy. The original stays unchanged. The copy keeps enrolled students and their notes, without attendance or guest students.</p>
      <div class="hubBar"><button data-hub="regular">Regular seating</button>
      <button data-hub="temporary">Temporary seating through ${escapeHtml(cls.temporarySeats.end)}</button>
      <button data-hub="empty">Room without assignments</button></div>`,action=>{
        ClassroomState.assertCurrent(version,'classes');
        duplicateActiveClass(action);
        ClassroomHome.close();
      });
  }
  const copy=ClassroomState.independent(cls,cls.name+' Copy');
  if(cls.temporarySeats){
    if(mode==='temporary'){
      if(cls.temporarySeats.end<classroomDay())throw Error('Temporary seating expired. Choose regular or unassigned seats.');
      copy.temporarySeats=deepClone(cls.temporarySeats);
      const enrolled=new Set(copy.students.map(s=>s.id));
      for(const p of copy.temporarySeats.places)if(!enrolled.has(p.student)){p.student=null;p.manual=false;}
    }else{
      const saved=mode==='regular'?new Map(ClassroomEngine.seats(ClassPeriods.regularRoom()).map(s=>[s.id,s])):new Map();
      for(const cell of Object.values(copy.cells)){cell.assignedStudentId=null;cell.manual=false;}
      const enrolled=new Set(copy.students.map(s=>s.id));
      for(const seat of ClassroomEngine.seats(copy.freeformLayout)){
        const old=saved.get(seat.id),student=old?.assignedStudentId;
        const assignment={assignedStudentId:enrolled.has(student)?student:null,manual:!!old?.manual};
        Object.assign(seat,assignment);
        if(copy.cells[seat.cellKey])Object.assign(copy.cells[seat.cellKey],assignment);
      }
    }
  }
  pushUndoSnapshot('Duplicate classroom');
  copy.createdAt = new Date().toISOString();
  copy.updatedAt = new Date().toISOString();
  state.classes.push(copy);
  applyClassToState(copy.id);
  renderAll();
}

function deleteActiveClass() {
  if ((state.classes || []).length <= 1) {
    setLiveStatusMessage('You must keep at least one class.');
    return;
  }
  const cls = activeClassRecord();
  if (!cls) return;
  showInAppConfirm(`Delete "${cls.name}" and everything inside it? Students, groups, seats, locks, anchors, and placements. An encrypted snapshot will be retained.`, async () => {
    try{await Recycle.before('class');}catch(err){setLiveStatusMessage(err.message);return;}
    pushUndoSnapshot('Delete class');
    const currentIndex = state.classes.findIndex(item => item.id === cls.id);
    state.classes = state.classes.filter(item => item.id !== cls.id);
    const next = state.classes[Math.max(0, currentIndex - 1)] || state.classes[0];
    applyClassToState(next.id);
    renderAll();
    scheduleLinkedAutoSave();setLiveStatusMessage('Class deleted.');
  }, {
    title: 'Delete Class?',
    confirmText: 'Delete Class',
    cancelText: 'Cancel'
  });
}

