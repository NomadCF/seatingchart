function sanitizedStudentForVisibility(student) {
  const source = normalizeStudent(student);
  const cfg = pageSettings().visibility || {};
  return {
    ...source,
    noteCategories: {private:"",substitute:"",public:""},
    grade: cfg.disableStudentEditing ? '' : source.grade,
    notesPrivate: '',
    notesSubstitute: '',
    notesPublic: cfg.disableStudentEditing ? '' : source.notesPublic
  };
}

function sanitizedCellForVisibility(cell) {
  const source = cell && typeof cell === 'object' ? { ...cell } : {};
  if (pageSettings().visibility.hideGroupDetails) {
    source.anchorGroupIds = [];
    source.zoneIds = [];
  }
  return source;
}

function sanitizedClassForVisibilityMode(classRecord) {
  const cls = normalizeClassRecord(classRecord);
  const cfg = pageSettings().visibility;
  const cells = {};
  Object.entries(cls.cells || {}).forEach(([key, cell]) => {
    cells[key] = sanitizedCellForVisibility(cell);
  });
  return {
    ...cls,
    protectedNotes:"",teamLog:[],teamReservation:null,
    students: (cls.students || []).map(sanitizedStudentForVisibility),
    groups: cfg.hideGroupDetails ? [] : (cls.groups || []).map(group => ({ ...group })),
    zones: cfg.hideGroupDetails ? [] : (cls.zones || []).map(zone => ({ ...zone })),
    cells,
    snapshots: [],
    chartMeta: normalizeChartMeta(cls.chartMeta || {})
  };
}

function sanitizeInMemoryForVisibilityMode() {
  ClassroomHome.close();
  persistActiveClass();
  const activeId = state.activeClassId;
  state.classes = (state.classes || []).map(sanitizedClassForVisibilityMode);
  state.roomTemplates = [];
  uiState.undoStack = [];
  uiState.redoStack = [];
  uiState.csvImportDraft = null;
  uiState.noteEditorContext = null;
  uiState.noteEditorDraft = null;
  uiState.restoreImportDraft = null;
  uiState.mobileCarryItem = null;
  uiState.selectedCellKeys?.clear();
  if (state.classes.some(cls => cls.id === activeId)) state.activeClassId = activeId;
  applyClassToState(state.activeClassId || state.classes[0]?.id);
  hideMobileActionDrawer?.();
  updateUndoRedoButtons();
}

async function protectVisibilityModeData(secret = '') {
  const protector = String(secret || currentSessionEncryptionKey() || '');
  if (!protector) return false;
  let plain = exportState('all');
  const encrypted = await encryptTextWithSecret(plain, protector, 'visibility-session', {
    visibilityProtected: true,
    protectedAt: new Date().toISOString()
  });
  plain = '';
  if (!safeStorageSet('sessionStorage', VISIBILITY_DATA_SESSION_KEY, encrypted)) {
    throw new Error('Presentation Mode could not store its encrypted recovery copy. Check browser storage permissions or available space; the chart was not hidden.');
  }
  sanitizeInMemoryForVisibilityMode();
  return true;
}

async function restoreVisibilityModeData(secret = '') {
  const stored = safeStorageGet('sessionStorage', VISIBILITY_DATA_SESSION_KEY);
  if (!stored) return false;
  const parsed = JSON.parse(stored);
  const candidates = [];
  [currentSessionEncryptionKey(), secret].forEach(value => {
    const text = String(value || '');
    if (text && !candidates.includes(text)) candidates.push(text);
  });
  let lastError = null;
  for (const candidate of candidates) {
    try {
      const decrypted = await decryptTextEnvelope(parsed, candidate);
      importState(decrypted);
      safeStorageRemove('sessionStorage', VISIBILITY_DATA_SESSION_KEY);
      return true;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('Could not restore Presentation Mode protected data.');
}

