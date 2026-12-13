  function settingsTabHtml(id, title, desc) {
    return `<button id="settingsPage${id[0].toUpperCase()+id.slice(1)}Btn" class="settings-page-tab" type="button" role="tab" aria-selected="false" aria-controls="settingsPage${id[0].toUpperCase()+id.slice(1)}" data-settings-nav="${id}"><span class="settings-page-title">${escapeHtml(title)}</span><span class="settings-page-desc">${escapeHtml(desc)}</span></button>`;
  }

  function panelHeader(title, text) {
    return `<div class="settings-page-header"><strong>${escapeHtml(title)}</strong>${escapeHtml(text)}</div>`;
  }

  function installSettingsExpansionDom() {
    const nav = el('settingsPageNav');
    const content = document.querySelector('.settings-page-content');
    if (!nav || !content || el('settingsSearchInput')) return;
    nav.insertAdjacentHTML('beforebegin', `<div class="settings-search-shell"><div class="settings-search-field"><label for="settingsSearchInput">Search Settings</label><input id="settingsSearchInput" type="search" autocomplete="off" placeholder="Search encryption, lock, notes, snapshots, import, print, repair..." /></div><div class="settings-mobile-page-picker"><label for="settingsMobilePageSelect">Settings page</label><select id="settingsMobilePageSelect" aria-label="Choose a Settings page"></select></div><div id="settingsSearchSummary" class="muted">Type to filter Settings sections.</div></div>`);
    const aboutTab = el('settingsPageAboutBtn');
    const tabs = [
      ['privacy','Privacy Views','Teacher, substitute, student, admin, and initials-only display modes.'],
      ['snapshots','Snapshots','Timeline, preview, retention, and restore workflow.'],
      ['import','Import','CSV mapping, duplicate behavior, and import safety options.'],
      ['maintenance','Maintenance','Sample data, diagnostics, save health, cleanup, and reset.']
    ];
    tabs.forEach(([id,title,desc]) => { if (!document.querySelector(`[data-settings-nav="${id}"]`)) aboutTab?.insertAdjacentHTML('beforebegin', settingsTabHtml(id,title,desc)); });
    refreshSettingsMobilePageSelect();
    el('settingsMobilePageSelect')?.addEventListener('change', event => setSettingsPage(event.target.value));
    const aboutPanel = el('settingsPageAbout');
    const panels = `
          <div id="settingsPagePrivacy" class="settings-page" role="tabpanel" data-settings-panel="privacy" aria-label="Privacy Views settings">
            ${panelHeader('Privacy display modes','Choose the basic names and detail level used by Presentation Mode and print-facing behavior. Presentation Mode itself is always a locked Review workspace; these profiles do not weaken its editing restrictions.')}
            <section class="section settings-section"><h3>Display Profile</h3>
              <div class="field"><label for="settingPrivacyDisplayMode">Privacy display mode</label><select id="settingPrivacyDisplayMode"><option value="teacher">Teacher Full View</option><option value="substitute">Substitute View</option><option value="student">Student Display View</option><option value="admin">Admin Review View</option><option value="privacy">Privacy Mode / Initials Only</option></select></div>
              <div class="privacy-mode-buttons"><button type="button" class="secondary" data-apply-privacy-mode="teacher">Teacher Full View<br><span class="muted">Everything visible while unlocked.</span></button><button type="button" class="secondary" data-apply-privacy-mode="substitute">Substitute View<br><span class="muted">Sub/public notes only, editing blocked.</span></button><button type="button" class="secondary" data-apply-privacy-mode="student">Student Display<br><span class="muted">Names/nicknames only, no notes.</span></button><button type="button" class="secondary" data-apply-privacy-mode="admin">Admin Review<br><span class="muted">Details visible, private notes still reveal-only.</span></button><button type="button" class="secondary" data-apply-privacy-mode="privacy">Initials Only<br><span class="muted">Hide details and force names-only display.</span></button></div>
              <div class="hint">Applying a privacy view changes the allowed names, group details, print availability, and room-header details inside Presentation Mode. The mode remains locked and still requires its PIN/encryption workflow to enter or exit.</div>
            </section>
            <section class="section settings-section"><h3>Private/Substitute Note Reveal Timeout</h3><div class="field"><label for="settingNoteRevealTimeoutSeconds">Hide revealed non-public notes after seconds</label><input id="settingNoteRevealTimeoutSeconds" type="number" min="0" max="600" step="5" /></div><label class="checkline"><input id="settingNoteRevealHideOnBlur" type="checkbox" /> <span>Hide revealed notes when the browser loses focus or the tab becomes hidden</span></label><div class="hint">Use 0 to keep revealed notes visible until the note editor closes. Public notes are not affected.</div></section>
            <section class="section settings-section"><h3>Print / Export Warnings</h3><label class="checkline"><input id="settingPrintSecurityWarnings" type="checkbox" /> <span>Warn before print/PDF/SVG when private notes, substitute notes, IDs, grade, or group/zone details are included</span></label><label class="checkline"><input id="settingExportSecurityWarnings" type="checkbox" /> <span>Warn before encrypted exports that include student records, notes, snapshots, or room metadata</span></label></section>
          </div>
          <div id="settingsPageSnapshots" class="settings-page" role="tabpanel" data-settings-panel="snapshots" aria-label="Snapshot settings">
            ${panelHeader('Snapshot timeline','Snapshots are encrypted with the active session password. Restores save a return point first so users can roll forward again.')}
            <section class="section settings-section"><h3>Snapshot Timeline</h3><div class="field"><label for="settingSnapshotRetention">Keep most recent snapshots</label><input id="settingSnapshotRetention" type="number" min="5" max="200" step="5" /></div><div class="button-row"><button id="openSnapshotTimelineBtn" type="button">Open Snapshot Timeline</button><button id="trimSnapshotsNowBtn" class="secondary" type="button">Apply Retention Now</button></div><div class="hint">Retention trims the encrypted local snapshot index and payload list. Downloaded backups are not changed.</div></section>
          </div>
          <div id="settingsPageImport" class="settings-page" role="tabpanel" data-settings-panel="import" aria-label="Import settings">
            ${panelHeader('Import workflow','CSV imports now include duplicate behavior, preview, optional before-import snapshot, and mapping guidance.')}
            <section class="section settings-section"><h3>CSV Import Defaults</h3><div class="field"><label for="settingCsvDuplicateMode">When imported students match existing ID or name</label><select id="settingCsvDuplicateMode"><option value="update">Update existing matching student</option><option value="skip">Skip matching students</option><option value="create">Create a new student anyway</option></select></div><label class="checkline"><input id="settingCsvSnapshotBeforeImport" type="checkbox" /> <span>Create a snapshot before CSV import</span></label><div class="hint">The import wizard still shows a preview before applying changes. This setting controls what happens to duplicates after the user confirms import.</div></section>
          </div>
          <div id="settingsPageMaintenance" class="settings-page" role="tabpanel" data-settings-panel="maintenance" aria-label="Maintenance settings">
            ${panelHeader('Maintenance and data integrity','Load a safe sample workspace, check browser storage, repair data, and keep destructive actions fenced off.')}
            <section class="section settings-section"><h3>Save Health Check</h3><div class="button-row"><button id="runSaveHealthCheckBtn" type="button">Check Save Health</button><button id="repairDataIntegrityBtn" class="secondary" type="button">Repair Safe Issues</button></div><div id="saveHealthReport" class="save-health-report"><div class="health-finding warn">Run a check to review encryption, snapshots, IDs, seat assignments, groups, zones, and settings.</div></div></section>
            <section id="settingsMaintenanceTools" class="section settings-section"><h3>Sample Workspace &amp; Diagnostics</h3><div class="hint">Sample data is for learning and demonstrations. Loading it replaces the current class after confirmation. Diagnostics review browser storage, deployment support, and save capabilities without changing classroom data.</div><div id="maintenanceToolSlot" class="button-row"></div></section>
            <section id="settingsDangerZone" class="section settings-section danger-zone"><h3>Danger Zone</h3><div class="hint">These actions erase or reset local browser data. They do not decrypt or recover old backups, and they do not change files already downloaded elsewhere.</div><div id="dangerZoneButtonSlot" class="button-row"></div></section>
          </div>`;
    aboutPanel?.insertAdjacentHTML('beforebegin', panels);
    ['privacy','snapshots','import','maintenance'].forEach(id => { if (!SETTINGS_PAGE_IDS.includes(id)) SETTINGS_PAGE_IDS.splice(Math.max(0, SETTINGS_PAGE_IDS.indexOf('about')), 0, id); });
    const clearBtn = el('clearLocalDataBtn');
    const factoryBtn = el('factoryResetEverythingBtn');
    const diagnosticsBtn = el('deploymentDiagnosticsBtn');
    const sampleBtn = el('settingsSampleBtn');
    const sampleSection = sampleBtn?.closest('.settings-section');
    const maintenanceTools = el('maintenanceToolSlot');
    if (maintenanceTools) {
      if (sampleBtn) maintenanceTools.appendChild(sampleBtn);
      if (diagnosticsBtn) maintenanceTools.appendChild(diagnosticsBtn);
    }
    if (sampleSection && !sampleSection.querySelector('button')) sampleSection.remove();
    const slot = el('dangerZoneButtonSlot');
    if (slot) { if (clearBtn) slot.appendChild(clearBtn); if (factoryBtn) slot.appendChild(factoryBtn); }
    const statusPanel = el('securityStatusPanel');
    if (statusPanel && !el('securitySetupWizardOpenBtn')) {
      statusPanel.closest('section')?.insertAdjacentHTML('beforebegin', `<section class="section settings-section"><h3>Security Guided Help</h3><div class="hint">Walk through encryption, Settings access, Lock PIN, Presentation PIN, auto-lock, and security status in one guided sequence.</div><div class="button-row"><button id="securitySetupWizardOpenBtn" type="button">Open Security Guided Help</button></div></section>`);
      statusPanel.closest('section')?.insertAdjacentHTML('afterend', `<section class="section settings-section"><h3>Lock Workflow Readiness</h3><div id="lockWorkflowReadiness" class="save-health-report"></div></section>`);
    }
    const saveEncryptionCard = el('settingsApplyEncryptionKeyBtn')?.closest('.security-card') || el('settingsEncryptionKey')?.closest('.security-card');
    if (saveEncryptionCard && !el('settingsReencryptAllSnapshots')) {
      saveEncryptionCard.insertAdjacentHTML('beforeend', `<label class="checkline"><input id="settingsReencryptAllSnapshots" type="checkbox" checked /> <span>Re-encrypt local snapshots with the new password when possible</span></label><div class="setting-inline-warning">Changing the encryption password updates the current browser save and future saves. Older downloaded files still need their original password. Local snapshots can be re-encrypted only when they decrypt with the current active password.</div>`);
    }
  }

  function installStandaloneModals() {
    if (!el('securitySetupWizardModal')) {
      document.body.insertAdjacentHTML('beforeend', `<div id="securitySetupWizardModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="securitySetupWizardTitle"><div class="modal workflow-modal security-setup-modal"><div class="panel-header"><h2 id="securitySetupWizardTitle">Security Guided Help</h2><button id="closeSecuritySetupWizardBtn" class="tiny secondary" type="button">Close</button></div><div class="modal-body security-wizard-layout"><div id="securityWizardSteps" class="workflow-stepper"></div><div class="security-wizard-actions"><div id="securityWizardMessage" class="muted" aria-live="polite">Valid security options auto-save. The Save button is still available for a manual save.</div><div class="button-row"><button id="securityWizardRefreshBtn" class="secondary" type="button">Refresh Status</button><button id="securityWizardSaveBtn" type="button">Save Security Setup</button><button id="securityWizardDoneBtn" class="secondary" type="button">Done</button></div></div></div></div></div>`);
    }
    if (!el('snapshotPreviewModal')) {
      document.body.insertAdjacentHTML('beforeend', `<div id="snapshotPreviewModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="snapshotPreviewTitle"><div class="modal workflow-modal"><div class="panel-header"><h2 id="snapshotPreviewTitle">Snapshot Preview</h2><button id="closeSnapshotPreviewBtn" class="tiny secondary" type="button">Close</button></div><div id="snapshotPreviewBody" class="modal-body"></div></div></div>`);
    }
    if (!el('undoHistoryModal')) {
      document.body.insertAdjacentHTML('beforeend', `<div id="undoHistoryModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="undoHistoryTitle"><div class="modal workflow-modal"><div class="panel-header"><h2 id="undoHistoryTitle">Undo / Redo History</h2><button id="closeUndoHistoryBtn" class="tiny secondary" type="button">Close</button></div><div class="modal-body"><div class="hint">This panel shows recent edit checkpoints captured during this browser session. It is not a replacement for encrypted snapshots.</div><div id="undoHistoryList" class="history-list"></div><div class="button-row" style="margin-top:10px;"><button id="undoHistoryUndoBtn" class="secondary" type="button">Undo Last</button><button id="undoHistoryRedoBtn" class="secondary" type="button">Redo Last</button></div></div></div></div>`);
    }
  }

  function installWelcomeAndHeaderExtras() {
    const redo = el('redoBtn');
    if (redo && !el('undoHistoryBtn')) redo.insertAdjacentHTML('afterend', `<button id="undoHistoryBtn" class="secondary icon-button" type="button" aria-label="Undo history" title="Open Undo / Redo history">↕</button>`);
  }

  function installCsvWizardExtras() {
    const body = el('csvMappingFields')?.closest('.modal-body');
    if (!body || el('csvWizardStage')) return;
    const hint = body.querySelector('.hint');
    hint?.insertAdjacentHTML('afterend', `<div id="csvWizardStage" class="csv-wizard-stage">Step 1 of 4: Map columns, preview rows, choose duplicate handling, then import.</div><div class="settings-grid two-col"><div class="field"><label for="csvImportDuplicateMode">Duplicate handling for this import</label><select id="csvImportDuplicateMode"><option value="update">Update matching existing students</option><option value="skip">Skip matching students</option><option value="create">Create a new student anyway</option></select></div><label class="checkline" style="align-self:end;"><input id="csvImportSnapshotBefore" type="checkbox" /> <span>Snapshot before import</span></label></div>`);
  }

  function installWorkflowDom() {
    installSettingsExpansionDom();
    installStandaloneModals();
    installWelcomeAndHeaderExtras();
    installCsvWizardExtras();
  }
