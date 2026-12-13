const WorkflowExpansion = (() => {
  function addonDefaults() {
    return {
      noteRevealTimeoutSeconds: 30,
      noteRevealHideOnBlur: true,
      snapshotRetention: 50,
      privacyDisplayMode: 'teacher',
      csvDuplicateMode: 'update',
      csvSnapshotBeforeImport: true,
      printSecurityWarnings: true,
      exportSecurityWarnings: true,
      reencryptSnapshotsOnPasswordChange: true
    };
  }

  function normalizeAddonSettings(source = {}) {
    const defaults = addonDefaults();
    const mode = ['teacher','substitute','student','admin','privacy'].includes(source.privacyDisplayMode) ? source.privacyDisplayMode : defaults.privacyDisplayMode;
    return {
      noteRevealTimeoutSeconds: clampNumber(source.noteRevealTimeoutSeconds ?? defaults.noteRevealTimeoutSeconds, 0, 600),
      noteRevealHideOnBlur: source.noteRevealHideOnBlur ?? defaults.noteRevealHideOnBlur,
      snapshotRetention: clampNumber(source.snapshotRetention ?? defaults.snapshotRetention, 5, 200),
      privacyDisplayMode: mode,
      csvDuplicateMode: ['update','skip','create'].includes(source.csvDuplicateMode) ? source.csvDuplicateMode : defaults.csvDuplicateMode,
      csvSnapshotBeforeImport: source.csvSnapshotBeforeImport ?? defaults.csvSnapshotBeforeImport,
      printSecurityWarnings: source.printSecurityWarnings ?? defaults.printSecurityWarnings,
      exportSecurityWarnings: source.exportSecurityWarnings ?? defaults.exportSecurityWarnings,
      reencryptSnapshotsOnPasswordChange: source.reencryptSnapshotsOnPasswordChange ?? defaults.reencryptSnapshotsOnPasswordChange
    };
  }

  function mergePageSettings(value) {
    const base = mergePageSettingsCore(value);
    return { ...base, ...normalizeAddonSettings(value || {}) };
  }

  function checked(id) { return !!el(id)?.checked; }
  function valueOf(id) { return el(id)?.value; }

  function updateAddonSettingsForm() {
    const cfg = pageSettings();
    setControlValue('settingPrivacyDisplayMode', cfg.privacyDisplayMode || 'teacher');
    setControlValue('settingNoteRevealTimeoutSeconds', cfg.noteRevealTimeoutSeconds ?? 30);
    setControlChecked('settingNoteRevealHideOnBlur', cfg.noteRevealHideOnBlur);
    setControlValue('settingSnapshotRetention', cfg.snapshotRetention ?? 50);
    setControlValue('settingCsvDuplicateMode', cfg.csvDuplicateMode || 'update');
    setControlChecked('settingCsvSnapshotBeforeImport', cfg.csvSnapshotBeforeImport);
    setControlChecked('settingPrintSecurityWarnings', cfg.printSecurityWarnings);
    setControlChecked('settingExportSecurityWarnings', cfg.exportSecurityWarnings);
    setControlChecked('settingsReencryptAllSnapshots', cfg.reencryptSnapshotsOnPasswordChange);
    updateLockWorkflowReadiness();
    renderSaveHealthReport(false);
  }

  function readAddonSettingsForm() {
    const current = mergePageSettings(uiState.pageSettings);
    uiState.pageSettings = mergePageSettings({
      ...current,
      noteRevealTimeoutSeconds: valueOf('settingNoteRevealTimeoutSeconds') ?? current.noteRevealTimeoutSeconds,
      noteRevealHideOnBlur: el('settingNoteRevealHideOnBlur') ? checked('settingNoteRevealHideOnBlur') : current.noteRevealHideOnBlur,
      snapshotRetention: valueOf('settingSnapshotRetention') ?? current.snapshotRetention,
      privacyDisplayMode: valueOf('settingPrivacyDisplayMode') || current.privacyDisplayMode,
      csvDuplicateMode: valueOf('settingCsvDuplicateMode') || current.csvDuplicateMode,
      csvSnapshotBeforeImport: el('settingCsvSnapshotBeforeImport') ? checked('settingCsvSnapshotBeforeImport') : current.csvSnapshotBeforeImport,
      printSecurityWarnings: el('settingPrintSecurityWarnings') ? checked('settingPrintSecurityWarnings') : current.printSecurityWarnings,
      exportSecurityWarnings: el('settingExportSecurityWarnings') ? checked('settingExportSecurityWarnings') : current.exportSecurityWarnings,
      reencryptSnapshotsOnPasswordChange: el('settingsReencryptAllSnapshots') ? checked('settingsReencryptAllSnapshots') : current.reencryptSnapshotsOnPasswordChange
    });
  }

  function updatePageSettingsForm() {
    updatePageSettingsFormCore();
    updateAddonSettingsForm();
  }

  function readPageSettingsForm() {
    readPageSettingsFormCore();
    readAddonSettingsForm();
    trimSnapshotsToRetention();
    updateLockWorkflowReadiness();
  }

  // @include:interface/settings-panels.js

  // @include:security/setup-wizard.js

  // @include:security/private-notes.js

  // @include:storage/snapshot-timeline.js

  // @include:printing/privacy-checks.js

  // @include:storage/undo-history.js

  // @include:storage/integrity-checks.js

  // @include:security/change-key.js

  // @include:students/csv-mapping.js

  // @include:interface/settings-search.js


  function scrollSecurityWizardRow(row) {
    window.setTimeout(() => {
      try {
        row.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      } catch {
        row.scrollIntoView(false);
      }
    }, 80);
  }

  function installWorkflowEvents() {
    if (document.body.dataset.workflowExpansionV2 === 'true') return;
    document.body.dataset.workflowExpansionV2 = 'true';
    document.addEventListener('click', event => {
      const target = event.target;
      if (target.closest?.('#securitySetupWizardOpenBtn')) { event.preventDefault(); openSecuritySetupWizard(); return; }
      if (target.closest?.('#closeSecuritySetupWizardBtn')) { event.preventDefault(); closeSecuritySetupWizard(); return; }
      if (target.closest?.('#securityWizardDoneBtn')) {
        event.preventDefault();
        window.clearTimeout(securityWizardAutoSaveTimer);
        if (securityWizardCanAutoApply()) {
          applySecuritySetupWizard({ silent: true }).then(() => closeSecuritySetupWizard()).catch(err => securityWizardMessage(err.message || 'Could not auto-save before closing.'));
        } else {
          securityWizardMessage('Fix unmatched PIN/password fields before finishing.');
        }
        return;
      }
      if (target.closest?.('#securityWizardRefreshBtn')) { event.preventDefault(); renderSecuritySetupWizard(securityWizardOpenKey()); return; }
      if (target.closest?.('#securityWizardSaveBtn')) { event.preventDefault(); applySecuritySetupWizard().catch(err => securityWizardMessage(err.message || 'Could not save security setup.')); return; }
      const privacyBtn = target.closest?.('[data-apply-privacy-mode]');
      if (privacyBtn) { event.preventDefault(); applyPrivacyDisplayMode(privacyBtn.getAttribute('data-apply-privacy-mode')); return; }
      if (target.closest?.('#openSnapshotTimelineBtn')) { event.preventDefault(); openSnapshotTimeline(); return; }
      if (target.closest?.('#trimSnapshotsNowBtn')) { event.preventDefault(); trimSnapshotsToRetention(); renderSnapshotList(); setLiveStatusMessage('Snapshot retention applied.'); return; }
      const preview = target.closest?.('[data-preview-snapshot]');
      if (preview) { event.preventDefault(); previewSnapshot(preview.getAttribute('data-preview-snapshot')); return; }
      if (target.closest?.('#closeSnapshotPreviewBtn') || target.id === 'snapshotPreviewModal') { event.preventDefault(); el('snapshotPreviewModal')?.classList.remove('show'); return; }
      if (target.closest?.('#undoHistoryBtn')) { event.preventDefault(); renderUndoHistory(); el('undoHistoryModal')?.classList.add('show'); return; }
      if (target.closest?.('#closeUndoHistoryBtn') || target.id === 'undoHistoryModal') { event.preventDefault(); el('undoHistoryModal')?.classList.remove('show'); return; }
      if (target.closest?.('#undoHistoryUndoBtn')) { event.preventDefault(); undoLastChange(); return; }
      if (target.closest?.('#undoHistoryRedoBtn')) { event.preventDefault(); redoLastChange(); return; }
      if (target.closest?.('#runSaveHealthCheckBtn')) { event.preventDefault(); renderSaveHealthReport(true); return; }
      if (target.closest?.('#repairDataIntegrityBtn')) { event.preventDefault(); repairDataIntegrity(); return; }
    });
    document.addEventListener('input', event => {
      if (event.target?.id === 'settingsSearchInput') settingsSearchFilter();
      if (String(event.target?.id || '').startsWith('securityWizard')) scheduleSecurityWizardAutosave();
    });
    document.addEventListener('change', event => {
      if (String(event.target?.id || '').startsWith('securityWizard')) scheduleSecurityWizardAutosave();
      if (event.target?.id === 'settingPrivacyDisplayMode') applyPrivacyDisplayMode(event.target.value);
      if (event.target?.id === 'csvImportDuplicateMode' || event.target?.id === 'csvImportSnapshotBefore') {
        uiState.pageSettings = mergePageSettings({ ...pageSettings(), csvDuplicateMode: csvDuplicateModeForCurrentImport(), csvSnapshotBeforeImport: !!el('csvImportSnapshotBefore')?.checked });
      }
    });
    document.addEventListener('click', event => {
      const summary = event.target?.closest?.('#securityWizardSteps summary.security-wizard-check-summary');
      if (!summary) return;
      const row = summary.closest('details.security-wizard-check');
      if (!row) return;
      event.preventDefault();
      const shouldOpen = !row.open;
      row.parentElement?.querySelectorAll('details.security-wizard-check[open]').forEach(other => { if (other !== row) other.open = false; });
      row.open = shouldOpen;
      if (row.open) scrollSecurityWizardRow(row);
    });
    document.addEventListener('toggle', event => {
      const row = event.target;
      if (!(row instanceof HTMLDetailsElement) || !row.matches('#securityWizardSteps details.security-wizard-check') || !row.open) return;
      row.parentElement?.querySelectorAll('details.security-wizard-check[open]').forEach(other => { if (other !== row) other.open = false; });
      scrollSecurityWizardRow(row);
    }, true);
    window.addEventListener('blur', () => { if (pageSettings().noteRevealHideOnBlur) hideRevealedSensitiveNotes('Revealed private/substitute notes hidden because the window lost focus.'); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && pageSettings().noteRevealHideOnBlur) hideRevealedSensitiveNotes('Revealed private/substitute notes hidden because the tab became inactive.'); });
  }

  function install() {
    installWorkflowDom();
    installWorkflowEvents();
  }

  return Object.freeze({
    install,
    mergePageSettings,
    updatePageSettingsForm,
    readPageSettingsForm,
    updateSecurityStatusPanel,
    revealNoteLineInEditor,
    closeStudentNotesModal,
    saveAppSnapshots,
    renderSnapshotList,
    startPrintPreviewFromOptions,
    exportChartPdf,
    exportChartSvg,
    exportAndDownload,
    downloadSavePackage,
    downloadStudentDataJson,
    downloadGroupConfigJson,
    downloadRoomLayoutJson,
    pushUndoSnapshot,
    undoLastChange,
    redoLastChange,
    importState,
    importStateDirectFromText,
    applySettingsEncryptionKeyChange,
    renderCsvMappingWizard,
    importMappedCsvStudents,
    renderChangeLog,
    openSettingsModal,
    closeSettingsModal,
    openWelcomeSecurityModal,
    closeWelcomeSecurityModal,
    completeWelcomeSecuritySetup
  });
})();

 
let {
  mergePageSettings,
  updatePageSettingsForm,
  readPageSettingsForm,
  updateSecurityStatusPanel,
  revealNoteLineInEditor,
  closeStudentNotesModal,
  saveAppSnapshots,
  renderSnapshotList,
  startPrintPreviewFromOptions,
  exportChartPdf,
  exportChartSvg,
  exportAndDownload,
  downloadSavePackage,
  downloadStudentDataJson,
  downloadGroupConfigJson,
  downloadRoomLayoutJson,
  pushUndoSnapshot,
  undoLastChange,
  redoLastChange,
  importState,
  importStateDirectFromText,
  applySettingsEncryptionKeyChange,
  renderCsvMappingWizard,
  importMappedCsvStudents,
  renderChangeLog,
  openSettingsModal,
  closeSettingsModal,
  closeWelcomeSecurityModal
} = WorkflowExpansion;

function openWelcomeSecurityModal() {
  const result = WorkflowExpansion.openWelcomeSecurityModal();
  if (typeof StartupRecoveryV45 !== 'undefined') StartupRecoveryV45.syncWelcomeUi();
  return result;
}

async function completeWelcomeSecuritySetup() {
  if (typeof StartupRecoveryV45 !== 'undefined') return StartupRecoveryV45.handlePrimaryAction();
  return WorkflowExpansion.completeWelcomeSecuritySetup();
}







