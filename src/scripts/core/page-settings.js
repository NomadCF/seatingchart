const DEFAULT_PAGE_SETTINGS = Object.freeze({
  defaultNamesOnly: true,
  theme: 'default',
  headerCollapsed: false,
  leftCollapsed: true,
  rightCollapsed: false,
  layoutToolsCollapsed: false,
  csvCollapsed: true,
  addStudentCollapsed: true,
  hideHints: false,
  hideObjectTypeLabels: false,
  hideUnassignedSeatTitles: false,
  gridViewZoom: 100,
  seatTextScale: 100,
  autoSaveMinutes: 1,
  preferredStorage: 'browser',
  googleDriveClientId: GOOGLE_DRIVE_CLIENT_ID,
  googleDriveFolderName: APP_CONFIG.googleDriveFolderName,
  googleDriveFolderId: '',
  googleDriveFileId: '',
  googleDriveFileName: '',
  googleDriveLastSavedAt: '',
  googleDriveFileVersion: '',
  googleDriveHeadRevisionId: '',
  googleDriveRemoteMd5: '',
  designCellSize: 28,
  freeformSnapToGrid: true,
  freeformAllowSeatPassThrough: true,
  freeformAllowSeatOverlapOnDrop: true,
  freeformMagneticGuides: true,
  freeformShowMinimap: true,
  freeformShowPrintBoundaries: false,
  freeformCleanView: false,
  freeformGridSize: 40,
  generatorSeed: '',
  generatorCandidateCount: 3,
  generatorAttempts: 180,
  showArchivedClasses: false,
  googleDriveConflictPolicy: 'ask',
  keepUnlocked: false,
  protectShare: false,
  settingsAccessMethod: 'auto',
  autoLockMinutes: 0,
  autoLockOnBlur: false,
  autoLockOnTabHidden: false,
  autoLockOnReturnMinutes: 0,
  pbkdf2Iterations: 310000,
  visibility: {
    hideClassActions: true,
    hideWizard: true,
    hideSaveLoad: true,
    hideSettings: true,
    hidePrint: true,
    hideLayoutTools: true,
    hideStudentsPanel: true,
    hideStatusPanel: true,
    hideChartActions: true,
    forceNamesOnly: true,
    hideGroupDetails: true,
    disableSeatEditing: true,
    disableRoomEditing: true,
    disableStudentEditing: true,
    disableGroupEditing: true
  }
});

function mergePageSettingsCore(value) {
  const source = value && typeof value === 'object' ? value : {};
  const visibility = source.visibility && typeof source.visibility === 'object' ? source.visibility : {};
  return {
    defaultNamesOnly: source.defaultNamesOnly ?? DEFAULT_PAGE_SETTINGS.defaultNamesOnly,
    theme: THEME_OPTIONS.includes(source.theme) ? source.theme : DEFAULT_PAGE_SETTINGS.theme,
    headerCollapsed: source.headerCollapsed ?? DEFAULT_PAGE_SETTINGS.headerCollapsed,
    leftCollapsed: source.leftCollapsed ?? DEFAULT_PAGE_SETTINGS.leftCollapsed,
    rightCollapsed: source.rightCollapsed ?? DEFAULT_PAGE_SETTINGS.rightCollapsed,
    layoutToolsCollapsed: source.layoutToolsCollapsed ?? DEFAULT_PAGE_SETTINGS.layoutToolsCollapsed,
    csvCollapsed: source.csvCollapsed ?? DEFAULT_PAGE_SETTINGS.csvCollapsed,
    addStudentCollapsed: source.addStudentCollapsed ?? DEFAULT_PAGE_SETTINGS.addStudentCollapsed,
    hideHints: source.hideHints ?? DEFAULT_PAGE_SETTINGS.hideHints,
    hideObjectTypeLabels: source.hideObjectTypeLabels ?? DEFAULT_PAGE_SETTINGS.hideObjectTypeLabels,
    hideUnassignedSeatTitles: source.hideUnassignedSeatTitles ?? DEFAULT_PAGE_SETTINGS.hideUnassignedSeatTitles,
    gridViewZoom: clampNumber(source.gridViewZoom ?? DEFAULT_PAGE_SETTINGS.gridViewZoom, 35, 175),
    seatTextScale: clampNumber(source.seatTextScale ?? DEFAULT_PAGE_SETTINGS.seatTextScale, 70, 200),
    autoSaveMinutes: clampNumber(source.autoSaveMinutes ?? (source.autoSaveLinkedFile ? 3 : DEFAULT_PAGE_SETTINGS.autoSaveMinutes), 0, 120),
    preferredStorage: ['browser','linked','googleDrive'].includes(source.preferredStorage) ? source.preferredStorage : DEFAULT_PAGE_SETTINGS.preferredStorage,
    googleDriveClientId: String(source.googleDriveClientId || GOOGLE_DRIVE_CLIENT_ID || '').trim(),
    googleDriveFolderName: String(source.googleDriveFolderName || DEFAULT_PAGE_SETTINGS.googleDriveFolderName || APP_CONFIG.googleDriveFolderName).trim().slice(0, 120) || APP_CONFIG.googleDriveFolderName,
    googleDriveFolderId: String(source.googleDriveFolderId || '').trim(),
    googleDriveFileId: String(source.googleDriveFileId || '').trim(),
    googleDriveFileName: String(source.googleDriveFileName || '').trim(),
    googleDriveLastSavedAt: String(source.googleDriveLastSavedAt || '').trim(),
    googleDriveFileVersion: String(source.googleDriveFileVersion || '').trim(),
    googleDriveHeadRevisionId: String(source.googleDriveHeadRevisionId || '').trim(),
    googleDriveRemoteMd5: String(source.googleDriveRemoteMd5 || '').trim(),
    designCellSize: clampNumber(source.designCellSize ?? DEFAULT_PAGE_SETTINGS.designCellSize, 20, 72),
    freeformSnapToGrid: source.freeformSnapToGrid ?? DEFAULT_PAGE_SETTINGS.freeformSnapToGrid,
    freeformAllowSeatPassThrough: source.freeformAllowSeatPassThrough ?? DEFAULT_PAGE_SETTINGS.freeformAllowSeatPassThrough,
    freeformAllowSeatOverlapOnDrop: source.freeformAllowSeatOverlapOnDrop ?? DEFAULT_PAGE_SETTINGS.freeformAllowSeatOverlapOnDrop,
    freeformMagneticGuides: source.freeformMagneticGuides ?? DEFAULT_PAGE_SETTINGS.freeformMagneticGuides,
    freeformShowMinimap: source.freeformShowMinimap ?? DEFAULT_PAGE_SETTINGS.freeformShowMinimap,
    freeformShowPrintBoundaries: source.freeformShowPrintBoundaries ?? DEFAULT_PAGE_SETTINGS.freeformShowPrintBoundaries,
    freeformCleanView: source.freeformCleanView ?? DEFAULT_PAGE_SETTINGS.freeformCleanView,
    freeformGridSize: clampNumber(source.freeformGridSize ?? DEFAULT_PAGE_SETTINGS.freeformGridSize, 5, 80),
    generatorSeed: String(source.generatorSeed || DEFAULT_PAGE_SETTINGS.generatorSeed).slice(0, 120),
    generatorCandidateCount: clampNumber(source.generatorCandidateCount ?? DEFAULT_PAGE_SETTINGS.generatorCandidateCount, 1, 5),
    generatorAttempts: clampNumber(source.generatorAttempts ?? DEFAULT_PAGE_SETTINGS.generatorAttempts, 20, 1200),
    showArchivedClasses: source.showArchivedClasses ?? DEFAULT_PAGE_SETTINGS.showArchivedClasses,
    googleDriveConflictPolicy: ['ask','overwrite','copy'].includes(source.googleDriveConflictPolicy) ? source.googleDriveConflictPolicy : DEFAULT_PAGE_SETTINGS.googleDriveConflictPolicy,
    keepUnlocked: source.keepUnlocked === true,
    protectShare: source.protectShare === true,
    settingsAccessMethod: ['auto','lock','eye','encryption','none'].includes(source.settingsAccessMethod) ? source.settingsAccessMethod : DEFAULT_PAGE_SETTINGS.settingsAccessMethod,
    autoLockMinutes: clampNumber(source.autoLockMinutes ?? DEFAULT_PAGE_SETTINGS.autoLockMinutes, 0, 240),
    autoLockOnBlur: source.autoLockOnBlur ?? DEFAULT_PAGE_SETTINGS.autoLockOnBlur,
    autoLockOnTabHidden: source.autoLockOnTabHidden ?? DEFAULT_PAGE_SETTINGS.autoLockOnTabHidden,
    autoLockOnReturnMinutes: clampNumber(source.autoLockOnReturnMinutes ?? DEFAULT_PAGE_SETTINGS.autoLockOnReturnMinutes, 0, 240),
    pbkdf2Iterations: clampNumber(source.pbkdf2Iterations ?? DEFAULT_PAGE_SETTINGS.pbkdf2Iterations, 150000, 2000000),
    visibility: {
      hideClassActions: true,
      hideWizard: true,
      hideSaveLoad: true,
      hideSettings: true,
      hidePrint: visibility.hidePrint ?? DEFAULT_PAGE_SETTINGS.visibility.hidePrint,
      hideLayoutTools: true,
      hideStudentsPanel: true,  
      hideStatusPanel: true,
      hideChartActions: true,
      forceNamesOnly: visibility.forceNamesOnly ?? DEFAULT_PAGE_SETTINGS.visibility.forceNamesOnly,
      hideGroupDetails: visibility.hideGroupDetails ?? visibility[LEGACY_SCHEMA_12_GROUP_FIELDS.hideDetails] ?? DEFAULT_PAGE_SETTINGS.visibility.hideGroupDetails,
      disableSeatEditing: true,
      disableRoomEditing: true,
      disableStudentEditing: true,
      disableGroupEditing: true
    }
  };
}

function pageSettings() {
  if (!uiState.pageSettings) uiState.pageSettings = mergePageSettings(null);
  return uiState.pageSettings;
}

function mergeImportedPageSettings(value) {
  const current = uiState.pageSettings ? mergePageSettings(uiState.pageSettings) : mergePageSettings(null);
  const imported = mergePageSettings(value || {});
   
   
  return {
    ...imported,
    googleDriveClientId: current.googleDriveClientId || APP_CONFIG.googleDriveClientId,
    googleDriveFolderId: current.googleDriveFolderId || '',
    googleDriveFileId: current.googleDriveFileId || '',
    googleDriveFileName: current.googleDriveFileName || '',
    googleDriveLastSavedAt: current.googleDriveLastSavedAt || '',
    googleDriveFileVersion: current.googleDriveFileVersion || '',
    googleDriveHeadRevisionId: current.googleDriveHeadRevisionId || '',
    googleDriveRemoteMd5: current.googleDriveRemoteMd5 || ''
  };
}


