function exportState(scope = 'all', options = {}) {
  persistActiveClass();
  const allClasses = deepClone(state.classes || []);
  const active = allClasses.find(cls => cls.id === state.activeClassId) || allClasses[0] || createClassRecord('Class 1');
  const classesToExport = scope === 'current' ? [active] : allClasses;
  const roomTemplates=scope==='current'?[]:deepClone(state.roomTemplates||[]);
  if(scope==='current'){
    Object.assign(active,{roomLink:'',roomRevision:0,snapshots:[],itemHolds:[],teamReservation:null});
    for(const student of [...active.students,...(active.rosterArchive||[])])student.personKey='';
  }
  const activeId = scope === 'current' ? active.id : state.activeClassId;
  const activeForExport = classesToExport.find(cls => cls.id === activeId) || classesToExport[0] || active;
  const collaborationAccess = scope==='current'?normalizeCollaborationAccess(null):collaborationAccessDocument();
  const saveIdentity = nextSaveIdentity({ classes: classesToExport, activeClassId: activeForExport.id, roomTemplates, collaborationAccess }, {
    advanceRevision: options.advanceRevision === true,
    baseIdentity: scope==='current'?{}:Object.prototype.hasOwnProperty.call(options, 'saveIdentityBase') ? options.saveIdentityBase : undefined,
    commitIdentity: scope!=='current'&&options.commitIdentity !== false
  });
  return JSON.stringify({
    format: SAVE_DOCUMENT_FORMAT,
    app: APP_NAME,
    version: APP_REVISION,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    minimumReaderSchemaVersion: MIN_SUPPORTED_DATA_SCHEMA_VERSION,
    encryptionEnvelopeVersion: ENCRYPTION_ENVELOPE_VERSION,
    exportedAt: new Date().toISOString(),
    exportScope: scope === 'current' ? 'current-class' : 'all-classes',
    saveIdentity,
    activeClassId: activeForExport.id,
    classes: classesToExport,
    roomTemplates,
    collaborationAccess,
    appSnapshots: scope==='current'?[]:appSnapshots(),
    pageSettings: scope==='current'?{}:mergePageSettings(uiState.pageSettings),
    preferences: scope==='current'?{}:{ dismissedHintKeys: Array.from(loadDismissedHintKeys()) }
  }, null, 2);
}

function importStateCore(json) {
  assertImportTextWithinLimits(json, 'save data');
  const parsed = assertSupportedSaveDocument(JSON.parse(json), 'save data');
  Audience.stop();
  uiState.saveIdentity = parsed.saveIdentity || null;
  uiState.previewSaveIdentity = null;
  state.roomTemplates = (parsed.roomTemplates || []).map(normalizeRoomTemplateRecord);
  state.collaborationAccess = normalizeCollaborationAccess(parsed.collaborationAccess);
  uiState.pageSettings = mergeImportedPageSettings(parsed.pageSettings || {});
  saveAppSnapshots((parsed.appSnapshots || []).map(normalizeAppSnapshotRecord));
  if (parsed.preferences?.dismissedHintKeys) saveDismissedHintKeys(new Set(parsed.preferences.dismissedHintKeys));
  state.classes = parsed.classes.map(normalizeClassRecord);
  state.activeClassId = parsed.activeClassId;
  applyClassToState(state.activeClassId);
  applyPageSettings(uiState.pageSettings, { skipRender: true, applyLoadDefaults: true });
  renderAll();
}

function downloadText(filename, text, mime = 'text/plain') {
  triggerBlobDownload(filename, new Blob([text], { type: mime }));
}

function loadSample() {
  state.students = [
    normalizeStudent({ id: '1001', firstName: 'Ava', lastName: 'Smith', grade: '6', notesPublic: 'Prefers to be called Ava.', notesSubstitute: 'Reliable peer helper for group transitions.' }),
    normalizeStudent({ id: '1002', firstName: 'Liam', lastName: 'Jones', grade: '6', notesSubstitute: 'Check in quietly after independent directions.', notesPrivate: 'Avoid seating beside Ava during long independent work.' }),
    normalizeStudent({ id: '1003', firstName: 'Mia', lastName: 'Patel', grade: '6', notesPublic: 'Uses glasses for board work.', notesSubstitute: 'Seat near front when possible.' }),
    normalizeStudent({ id: '1004', firstName: 'Noah', lastName: 'Brown', grade: '6', notesPrivate: 'Separate from Liam when possible.' }),
    normalizeStudent({ id: '1005', firstName: 'Sophia', lastName: 'Garcia', grade: '6', notesPublic: 'Helpful with cleanup routines.' }),
    normalizeStudent({ id: '1006', firstName: 'Ethan', lastName: 'Kim', grade: '6', notesSubstitute: 'Benefits from written directions.', notesPrivate: 'Front support group for focus.' }),
    normalizeStudent({ id: '1007', firstName: 'Isabella', lastName: 'Lee', grade: '6', notesPublic: 'Peer helper.' }),
    normalizeStudent({ id: '1008', firstName: 'Mason', lastName: 'Davis', grade: '6' }),
    normalizeStudent({ id: '1009', firstName: 'Olivia', lastName: 'Miller', grade: '6', notesSubstitute: 'Can assist a substitute with classroom routines.' }),
    normalizeStudent({ id: '1010', firstName: 'Lucas', lastName: 'Wilson', grade: '6' }),
    normalizeStudent({ id: '1011', firstName: 'Emma', lastName: 'Moore', grade: '6', notesPublic: 'Peer helper.' }),
    normalizeStudent({ id: '1012', firstName: 'James', lastName: 'Taylor', grade: '6' })
  ];
  state.rows = 5;
  state.cols = 6;
  state.cells = {};
  state.customObjects = [];
  ensureGrid();
  state.cells[keyOf(1, 3)].type = 'teacher';
  state.cells[keyOf(1, 4)].type = 'teacher';
  state.cells[keyOf(3, 1)].type = 'blocked';
  state.cells[keyOf(5, 6)].type = 'door';
  state.groups = [
    { id: 'b-front', name: 'Front Support', type: 'special', priority: 10, color: '#2f6fed', studentIds: ['1003', '1006'], anchorSeats: [keyOf(2,3), keyOf(2,4)] },
    { id: 'b-avoid', name: 'Separate If Possible', type: 'avoid', priority: 10, color: '#e11d48', studentIds: ['1001', '1002', '1004'], anchorSeats: [] },
    { id: 'b-team', name: 'Peer Helpers', type: 'together', priority: 6, color: '#16a34a', studentIds: ['1007', '1009', '1011'], anchorSeats: [] }
  ];
  state.cells[keyOf(2, 3)].anchorGroupIds = ['b-front'];
  state.cells[keyOf(2, 4)].anchorGroupIds = ['b-front'];
  renderAll();
}


 

