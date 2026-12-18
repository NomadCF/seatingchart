function createHistorySnapshot() {
  persistActiveClass();
  return JSON.stringify({
    format: SNAPSHOT_DOCUMENT_FORMAT,
    app: APP_NAME,
    version: APP_REVISION,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    minimumReaderSchemaVersion: MIN_SUPPORTED_DATA_SCHEMA_VERSION,
    encryptionEnvelopeVersion: ENCRYPTION_ENVELOPE_VERSION,
    createdAt: new Date().toISOString(),
    classes: deepClone(state.classes || []),
    activeClassId: state.activeClassId,
    roomTemplates: deepClone(state.roomTemplates || []),
    pageSettings: mergePageSettings(uiState.pageSettings),
    ui: { namesOnlyLayout: !!uiState.namesOnlyLayout, activeSideTab: uiState.activeSideTab, designMode: !!uiState.designMode, designCellSize: uiState.designCellSize }
  });
}

function restoreHistorySnapshot(snapshotText) {
  if (!snapshotText) return;
  uiState.historyPaused = true;
  try {
    const rawSnapshot = typeof snapshotText === 'string' ? JSON.parse(snapshotText) : snapshotText;
    migrateLegacyGroupTerminologyDocument(rawSnapshot);
    const parsed = assertSupportedSnapshotDocument(rawSnapshot, 'snapshot');
    state.classes = Array.isArray(parsed.classes) ? parsed.classes.map(normalizeClassRecord) : [];
    state.roomTemplates = Array.isArray(parsed.roomTemplates) ? parsed.roomTemplates.map(normalizeRoomTemplateRecord) : [];
    state.activeClassId = parsed.activeClassId || state.classes[0]?.id || null;
    if (!state.classes.length) state.classes = [createClassRecord('Class 1')];
    if (!state.activeClassId || !state.classes.some(cls => cls.id === state.activeClassId)) state.activeClassId = state.classes[0].id;
    // An undo record predates the latest successful save. Do not rewind the
    // Drive revision, change its destination or import another editor’s preferences.
    if (!googleDriveConfig().fileId) uiState.pageSettings = mergePageSettings(parsed.pageSettings || uiState.pageSettings);
    if (parsed.ui) {
      uiState.namesOnlyLayout = !!parsed.ui.namesOnlyLayout;
      uiState.activeSideTab = ['students','groups','zones'].includes(parsed.ui.activeSideTab) ? parsed.ui.activeSideTab : 'students';
      uiState.designMode = !!parsed.ui.designMode;
      uiState.designCellSize = clampNumber(parsed.ui.designCellSize || uiState.designCellSize, 20, 72);
    }
    applyClassToState(state.activeClassId, { restoreGeometrySession: false });
    renderAll();
    persistFreeformGeometrySession('history-restore');
  } finally {
    uiState.historyPaused = false;
  }
}

function pushUndoSnapshotCore(reason = 'change') {
  if (uiState.historyPaused || uiState.pageLocked) return;
  const snap = createHistorySnapshot();
  if (uiState.undoStack[uiState.undoStack.length - 1] === snap) return;
  uiState.lastUndoReason = reason;
  WorkspaceOptions.describe(snap,reason);
  uiState.undoStack.push(snap);
  if (uiState.undoStack.length > 60) uiState.undoStack.shift();
  uiState.redoStack = [];
  updateUndoRedoButtons();
}

// A whole-planner snapshot can change several periods at once. Revoked access
// must take effect before either stack is changed, including keyboard shortcuts.
function canReplayPlannerHistory(){
  if(!uiState.pageLocked&&!uiState.visibilityMode&&CrossTabCoordinator.canWrite({announce:false})&&
      ['setup','room','seating','classes'].every(area=>SharedDriveCollaborationV64.currentUserCanEdit(area)))return true;
  setLiveStatusMessage('Whole-planner undo requires editing access to classes, students, seating and rooms.');return false;
}
function undoLastChangeCore() {
  if (!uiState.undoStack.length || !canReplayPlannerHistory()) return;
  const current = createHistorySnapshot();
  const previous = uiState.undoStack.pop();
  uiState.redoStack.push(current);
  restoreHistorySnapshot(previous);
  updateUndoRedoButtons();
  setLiveStatusMessage('Undid the last change.');
}

function redoLastChangeCore() {
  if (!uiState.redoStack.length || !canReplayPlannerHistory()) return;
  const current = createHistorySnapshot();
  const next = uiState.redoStack.pop();
  uiState.undoStack.push(current);
  restoreHistorySnapshot(next);
  updateUndoRedoButtons();
  setLiveStatusMessage('Redid the last undone change.');
}

function updateUndoRedoButtons() {
  const undo = el('undoBtn');
  const redo = el('redoBtn');
  if (undo) undo.disabled = !uiState.undoStack.length;
  if (redo) redo.disabled = !uiState.redoStack.length;
}

function installHistoryCapture() {
  if (document.body.dataset.historyCaptureInstalled === 'true') return;
  document.body.dataset.historyCaptureInstalled = 'true';
  const clickSelector = [
    '#clearStudentsBtn','#addGroupBtn','#clearGroupsBtn',
    '#generateBtn','#randomizeAllBtn','#clearAssignmentsBtn','#clearAnchorsBtn','#saveClassNameBtn','#duplicateClassBtn','#deleteClassBtn',
    '#seatEditAssignStudentBtn','#seatEditClearStudentBtn','#seatEditLockBtn','#seatEditAddGroupBtn','#seatEditClearGroupsBtn','#seatEditApplyTypeBtn','#seatEditAddZoneBtn','#seatEditClearZonesBtn','#addFreeformObjectBtn',
    '#saveZoneFromSelectionBtn','#applyZoneToSelectionBtn','#clearZonesFromSelectionBtn',
    '#saveSnapshotBtn',
    '[data-delete-student]','[data-delete-group]','[data-remove-group-member]','[data-toggle-seat-lock]','[data-clear-seat]',
    '[data-toggle-student-lock]','[data-clear-student-assignment]','[data-block-seat]','[data-make-seat]','[data-clear-anchor-seat]',
    '[data-menu-cell-type]','[data-toggle-student-group]','[data-rename-zone]','[data-delete-zone]','[data-remove-zone-student]','[data-detach-zone-group]'
  ].join(',');
  document.addEventListener('click', event => {
    if (event.target.closest('#undoBtn,#redoBtn,#saveLoadMenu,#snapshotModal,#roomTemplateModal')) return;
    if (event.target.closest(clickSelector)) pushUndoSnapshot('Before change');
    else if (event.target.closest('.cell[data-cell-key]') && !event.target.closest('button')) pushUndoSnapshot('Before cell edit');
  }, true);
  document.addEventListener('drop', event => {
    if (event.target.closest('.cell[data-cell-key],.group-card,.group-manager-group,.group-manager-zone,#groupManagerRemoveZone')) pushUndoSnapshot('Before drop');
  }, true);
}

