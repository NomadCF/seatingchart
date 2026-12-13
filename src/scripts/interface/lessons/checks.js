  function countGridSeats() {
    return Object.values(state.cells || {}).filter(cell => cell?.type === 'seat').length;
  }

  function countGridObjects() {
    return Object.values(state.cells || {}).filter(cell => cell && !['seat', 'empty'].includes(cell.type)).length;
  }

  function freeformObjects() {
    return Array.isArray(state.freeformLayout?.objects) ? state.freeformLayout.objects : [];
  }

  function freeformSeats() {
    return freeformObjects().filter(object => object.type === 'seat');
  }

  function countAssignments() {
    if (state.layoutMode === 'freeform') {
      return freeformSeats().filter(object => object.assignedStudentId).length;
    }
    return Object.values(state.cells || {}).filter(cell => cell?.type === 'seat' && cell.assignedStudentId).length;
  }

  function countLockedAssignments() {
    if (state.layoutMode === 'freeform') {
      return freeformSeats().filter(object => object.assignedStudentId && (object.locked || object.manual)).length;
    }
    return Object.values(state.cells || {}).filter(cell => cell?.type === 'seat' && cell.assignedStudentId && cell.manual).length;
  }

  function assignmentSignature() {
    if (state.layoutMode === 'freeform') {
      return freeformSeats()
        .map(object => `${object.id}:${object.assignedStudentId || ''}:${object.locked ? 1 : 0}`)
        .sort()
        .join('|');
    }
    return Object.entries(state.cells || {})
      .filter(([, cell]) => cell?.type === 'seat')
      .map(([key, cell]) => `${key}:${cell.assignedStudentId || ''}:${cell.manual ? 1 : 0}`)
      .sort()
      .join('|');
  }

  function freeformGeometrySignature() {
    return freeformObjects()
      .map(object => [object.id, object.x, object.y, object.width, object.height, object.rotation, object.groupId, object.locked ? 1 : 0].join(':'))
      .sort()
      .join('|');
  }

  function countZonedSeats() {
    if (state.layoutMode === 'freeform') {
      return freeformSeats().filter(object => Array.isArray(object.zoneIds) && object.zoneIds.length).length;
    }
    return Object.values(state.cells || {}).filter(cell => Array.isArray(cell?.zoneIds) && cell.zoneIds.length).length;
  }

  function snapshotMetrics() {
    return {
      studentCount: state.students?.length || 0,
      groupCount: state.groups?.length || 0,
      zoneCount: state.zones?.length || 0,
      gridSeatCount: countGridSeats(),
      gridObjectCount: countGridObjects(),
      rowCount: Number(state.rows) || 0,
      colCount: Number(state.cols) || 0,
      selectedCellCount: uiState.selectedCellKeys?.size || 0,
      freeformObjectCount: freeformObjects().length,
      freeformSeatCount: freeformSeats().length,
      freeformGroupCount: state.freeformLayout?.groups?.length || 0,
      freeformGeometry: freeformGeometrySignature(),
      selectedFreeformCount: uiState.freeformSelectedObjectIds?.size || 0,
      assignedCount: countAssignments(),
      lockedAssignmentCount: countLockedAssignments(),
      assignmentSignature: assignmentSignature(),
      roomTemplateCount: state.roomTemplates?.length || 0,
      seatingPlanCount: state.seatingPlans?.length || 0,
      snapshotCount: typeof appSnapshots === 'function' ? appSnapshots().length : 0,
      zonedSeatCount: countZonedSeats(),
      todayActive: Boolean(state.todaySession?.active),
      todayGuestCount: state.todaySession?.guestStudentIds?.length || 0,
      undoDepth: uiState.undoStack?.length || 0,
      layoutMode: state.layoutMode,
      candidateCount: document.querySelectorAll('#seatingCandidateGrid [data-candidate-index], #seatingCandidateGrid .candidate-card').length,
      candidateText: el('seatingCandidateGrid')?.textContent || ''
    };
  }

  function signalSeen(...selectorsOrIds) {
    return selectorsOrIds.some(value => learningState.signals.has(value));
  }

  function geometryChanged(kind) {
    const before = learningState.baseline;
    if (!before) return false;
    if (kind === 'move') {
      return signalSeen('freeform-moved') || freeformGeometrySignature() !== before.freeformGeometry;
    }
    if (kind === 'resize') {
      return signalSeen('freeform-resized', 'applyFreeformInspectorBtn');
    }
    if (kind === 'rotate') {
      return signalSeen('rotateFreeformObjectBtn', 'freeform-rotated');
    }
    return false;
  }

  const CHECKS = Object.freeze({
    always: () => true,
    gridMode: () => state.layoutMode === 'grid',
    freeformMode: () => state.layoutMode === 'freeform',
    studentAdded: () => (state.students?.length || 0) > (learningState.baseline?.studentCount || 0),
    studentEditorOpened: () => el('studentEditModal')?.classList.contains('show') || signalSeen('student-editor-opened', 'saveStudentEditBtn'),
    gridSizeChanged: () => Number(state.rows) !== learningState.baseline?.rowCount || Number(state.cols) !== learningState.baseline?.colCount || signalSeen('buildGridBtn'),
    cellsSelected: () => (uiState.selectedCellKeys?.size || 0) >= 2,
    gridObjectAdded: () => countGridObjects() > (learningState.baseline?.gridObjectCount || 0),
    gridSeatsAdded: () => countGridSeats() > (learningState.baseline?.gridSeatCount || 0) || signalSeen('makeAllSeatsBtn'),
    templateSaved: () => (state.roomTemplates?.length || 0) > (learningState.baseline?.roomTemplateCount || 0),
    freeformSeatAdded: () => freeformSeats().length > (learningState.baseline?.freeformSeatCount || 0),
    freeformObjectAdded: () => freeformObjects().length > (learningState.baseline?.freeformObjectCount || 0) && freeformObjects().some(object => object.type !== 'seat'),
    freeformMoved: () => geometryChanged('move'),
    freeformResized: () => geometryChanged('resize'),
    freeformRotated: () => geometryChanged('rotate'),
    freeformDuplicated: () => freeformObjects().length > (learningState.baseline?.freeformObjectCount || 0) || signalSeen('duplicateFreeformObjectBtn'),
    freeformMultiSelected: () => (uiState.freeformSelectedObjectIds?.size || 0) >= 2,
    freeformArranged: () => signalSeen('freeform-arranged'),
    freeformGrouped: () => {
      const groups = new Map();
      freeformObjects().forEach(object => {
        if (!object.groupId) return;
        groups.set(object.groupId, (groups.get(object.groupId) || 0) + 1);
      });
      return [...groups.values()].some(count => count >= 2);
    },
    freeformGroupMoved: () => geometryChanged('move') && CHECKS.freeformGrouped(),
    freeformUngrouped: () => signalSeen('ungroupFreeformBtn', 'ungroupFreeformSelectionInlineBtn') || (state.freeformLayout?.groups?.length || 0) < (learningState.baseline?.freeformGroupCount || 0),
    freeformLocked: () => freeformObjects().some(object => object.locked) || signalSeen('lockFreeformObjectBtn', 'lockFreeformGroupBtn'),
    assignmentAdded: () => countAssignments() > (learningState.baseline?.assignedCount || 0),
    assignmentChanged: () => assignmentSignature() !== learningState.baseline?.assignmentSignature,
    assignmentLocked: () => countLockedAssignments() > (learningState.baseline?.lockedAssignmentCount || 0),
    undoUsed: () => signalSeen('undoBtn'),
    randomizationUsed: () => signalSeen('randomizeAllBtn') && assignmentSignature() !== learningState.baseline?.assignmentSignature,
    analysisUsed: () => signalSeen('analyzeBtn') || document.body.dataset.workflow === 'review',
    candidateGenerated: () => el('seatingCandidateModal')?.classList.contains('show') && document.querySelectorAll('#seatingCandidateGrid [data-candidate-index], #seatingCandidateGrid .candidate-card').length > 0,
    candidateInspected: () => signalSeen('candidate-card', 'candidate-detail'),
    moreCandidatesGenerated: () => signalSeen('generateMoreCandidatesBtn') && (el('seatingCandidateGrid')?.textContent || '') !== learningState.baseline?.candidateText,
    candidateApplied: () => signalSeen('acceptSeatingCandidateBtn') && assignmentSignature() !== learningState.baseline?.assignmentSignature,
    seatingPlanSaved: () => (state.seatingPlans?.length || 0) > (learningState.baseline?.seatingPlanCount || 0),
    groupAdded: () => (state.groups?.length || 0) > (learningState.baseline?.groupCount || 0),
    zoneAdded: () => (state.zones?.length || 0) > (learningState.baseline?.zoneCount || 0),
    zoneApplied: () => countZonedSeats() > (learningState.baseline?.zonedSeatCount || 0),
    todayEnabled: () => Boolean(state.todaySession?.active),
    todayGuestAdded: () => (state.todaySession?.guestStudentIds?.length || 0) > (learningState.baseline?.todayGuestCount || 0),
    todaySaved: () => signalSeen('saveTodayModeBtn'),
    snapshotCreated: () => (typeof appSnapshots === 'function' ? appSnapshots().length : 0) > (learningState.baseline?.snapshotCount || 0),
    saveOptionsOpened: () => el('saveSetupModal')?.classList.contains('show'),
    printOptionsOpened: () => el('printOptionsModal')?.classList.contains('show'),
    printPreviewOpened: () => document.body.classList.contains('print-preview-active') || signalSeen('openPrintPreviewBtn'),
    safeShareOpened: () => el('safeShareModal')?.classList.contains('show') || signalSeen('downloadReadOnlyClassroomBtn'),
    sharedDriveManagerOpened: () => el('sharedDriveModal')?.classList.contains('show'),
    securityWizardOpened: () => el('securitySetupWizardModal')?.classList.contains('show'),
    settingsGoogleOpened: () => el('settingsModal')?.classList.contains('show') && uiState.activeSettingsPage === 'google',
    driveActionUsed: () => signalSeen('googleHubDriveConnectBtn', 'settingsGoogleDriveManageBtn', 'settingsGoogleDriveConnectBtn'),
    classroomActionUsed: () => signalSeen('googleHubClassroomConnectBtn', 'classSetupGoogleClassroomConnectBtn'),
    rosterImportViewed: () => el('classSetupImportPanel')?.classList.contains('active'),
    mappedCsvOpened: () => signalSeen('importMappedCsvBtn', 'csvFile') || el('csvMapModal')?.classList.contains('show'),
    reviewOpened: () => el('classSetupReviewPanel')?.classList.contains('active') || document.body.dataset.workflow === 'review'
  });
