  function securityWizardMessage(message = '') {
    const node = el('securityWizardMessage');
    if (node) node.textContent = message || 'Valid security options auto-save. The Save button is still available for a manual save.';
  }

  function settingsAccessOptionsHtml(current) {
    const options = [
      ['auto', 'Auto: Lock PIN → Presentation PIN → Encryption key'],
      ['lock', 'Lock/Unlock PIN only'],
      ['eye', 'Presentation Mode PIN only'],
      ['encryption', 'Encryption key only'],
      ['none', 'No prompt / unlocked Settings']
    ];
    return options.map(([value, label]) => `<option value="${value}" ${current === value ? 'selected' : ''}>${escapeHtml(label)}</option>`).join('');
  }

  function wizardPinEntryStatus(prefix, existing) {
    const pin = String(el(prefix)?.value || '');
    const confirm = String(el(`${prefix}Confirm`)?.value || '');
    const hasEntry = !!(pin || confirm);
    const valid = hasEntry && !newLocalCredentialValidationMessage(pin) && pin === confirm;
    return { hasEntry, valid, done: !!existing || valid };
  }

  function securityWizardCurrentState() {
    const cfg = pageSettings();
    const requestedAccess = String(el('securityWizardSettingsAccessMethod')?.value || cfg.settingsAccessMethod || 'auto');
    const lockState = wizardPinEntryStatus('securityWizardLockPin', getLockCredential());
    const eyeState = wizardPinEntryStatus('securityWizardEyePin', getVisibilityCredential());
    const autoMinutes = clampNumber(el('securityWizardAutoLockMinutes')?.value ?? cfg.autoLockMinutes ?? 0, 0, 240);
    const onBlur = el('securityWizardAutoLockOnBlur') ? !!el('securityWizardAutoLockOnBlur').checked : !!cfg.autoLockOnBlur;
    const onHidden = el('securityWizardAutoLockOnTabHidden') ? !!el('securityWizardAutoLockOnTabHidden').checked : !!cfg.autoLockOnTabHidden;
    const returnMinutes = clampNumber(el('securityWizardAutoLockOnReturnMinutes')?.value ?? cfg.autoLockOnReturnMinutes ?? 0, 0, 240);
    const accessLabels = {
      auto: 'Auto: Lock PIN → Presentation PIN → Encryption key',
      lock: 'Lock/Unlock PIN only',
      eye: 'Presentation Mode PIN only',
      encryption: 'Encryption key only',
      none: 'No prompt / unlocked Settings'
    };
    const activeKey = !!currentSessionEncryptionKey();
    const localStorageEncrypted = supportedStoredPayloadIsEncrypted(safeStorageGet('localStorage', STORAGE_KEY), APP_PRIMARY_SAVE_KEY);
    const snapshotRaw = safeStorageGet('localStorage', LOCAL_AUTOSAVE_SNAPSHOT_KEY);
    const snapshotStorageEncrypted = !snapshotRaw || supportedStoredPayloadIsEncrypted(snapshotRaw, APP_SNAPSHOT_INDEX_KEY, 'snapshot-index');
    const storageEncrypted = localStorageEncrypted && snapshotStorageEncrypted;
    const autoLock = autoMinutes > 0 || onBlur || onHidden || returnMinutes > 0;
    return [
      { key:'encryption', title:'Encryption password', done:activeKey, warn:!activeKey, text: activeKey ? 'Active session encryption key is present.' : 'Create or enter the encryption password before continuing.', staticOnly:true },
      { key:'settings', title:'Settings access requirement', done:requestedAccess !== 'none', warn:requestedAccess === 'none', text: requestedAccess === 'none' ? 'Settings will open without a prompt. Save only if this is intentional.' : `Settings will require: ${accessLabels[requestedAccess] || accessLabels.auto}.`, body:'settings' },
      { key:'lock', title:'Lock PIN/password', done:lockState.done, warn:!lockState.done, text: lockState.valid ? 'Ready to save a valid Lock PIN/password.' : (getLockCredential() ? 'Lock PIN/password is already set.' : `Enter matching Lock PIN/password values. Use 6 or more digits for a PIN or at least 8 characters for a password.`), body:'lock' },
      { key:'eye', title:'Presentation Mode PIN/password', done:eyeState.done, warn:!eyeState.done, text: eyeState.valid ? 'Ready to save a valid Presentation Mode PIN/password.' : (getVisibilityCredential() ? 'Presentation Mode PIN/password is already set.' : `Enter matching Presentation Mode PIN/password values. Use 6 or more digits for a PIN or at least 8 characters for a password.`), body:'eye' },
      { key:'autolock', title:'Auto-lock rules', done:autoLock, warn:!autoLock, text: autoLock ? 'At least one auto-lock trigger is configured.' : 'No auto-lock triggers are enabled yet.', body:'autolock' },
      { key:'storage', title:'Storage encryption', done:storageEncrypted, warn:!storageEncrypted, text: storageEncrypted ? 'Local browser save and snapshot index are encrypted or empty.' : 'Save once after setup to encrypt current browser storage.', staticOnly:true }
    ];
  }

  function securityWizardSummaryHtml(step, index) {
    const num = step.done ? '✓' : index;
    return `<summary class="security-wizard-check-summary"><div class="security-wizard-check-number">${escapeHtml(num)}</div><div><div class="security-wizard-check-title">${escapeHtml(step.title)}</div><div class="security-wizard-check-text">${escapeHtml(step.text)}</div></div>${step.staticOnly ? '<span class="security-wizard-expand">Status</span>' : '<span class="security-wizard-expand">Click to configure</span>'}</summary>`;
  }

  function securityWizardBodyHtml(kind, cfg) {
    if (kind === 'settings') {
      return `<div class="security-wizard-check-body"><div class="field"><label for="securityWizardSettingsAccessMethod">Require before Settings opens</label><select id="securityWizardSettingsAccessMethod">${settingsAccessOptionsHtml(cfg.settingsAccessMethod || 'auto')}</select></div><div class="setting-inline-warning">Choosing <strong>No prompt</strong> means anyone with the unlocked page can change security, save/export, Presentation Mode, and reset settings. The app will ask for confirmation before applying that.</div></div>`;
    }
    if (kind === 'lock') {
      return `<div class="security-wizard-check-body"><div class="security-card"><h4>Lock / Unlock PIN</h4><div class="field"><label for="securityWizardLockPin">New lock PIN/password</label><input id="securityWizardLockPin" type="password" autocomplete="new-password" placeholder="Leave blank to keep current PIN" /></div><div class="field"><label for="securityWizardLockPinConfirm">Confirm lock PIN/password</label><input id="securityWizardLockPinConfirm" type="password" autocomplete="new-password" /></div><div class="muted">Used for normal lock/unlock and auto-lock restore during this page session.</div></div></div>`;
    }
    if (kind === 'eye') {
      return `<div class="security-wizard-check-body"><div class="security-card"><h4>Presentation Mode Exit PIN</h4><div class="field"><label for="securityWizardEyePin">New Presentation Mode PIN/password</label><input id="securityWizardEyePin" type="password" autocomplete="new-password" placeholder="Leave blank to keep current PIN" /></div><div class="field"><label for="securityWizardEyePinConfirm">Confirm Presentation Mode PIN/password</label><input id="securityWizardEyePinConfirm" type="password" autocomplete="new-password" /></div><div class="muted">Used to exit Presentation Mode without needing the full encryption password.</div></div></div>`;
    }
    if (kind === 'autolock') {
      return `<div class="security-wizard-check-body"><div class="auto-lock-grid"><div class="auto-lock-card"><label for="securityWizardAutoLockMinutes">Auto-lock after inactive minutes</label><input id="securityWizardAutoLockMinutes" type="number" min="0" max="240" step="1" value="${escapeHtml(cfg.autoLockMinutes || 0)}" /><div class="muted">Use 0 to disable inactivity auto-lock.</div></div><label class="checkline auto-lock-card" for="securityWizardAutoLockOnBlur"><input id="securityWizardAutoLockOnBlur" type="checkbox" ${cfg.autoLockOnBlur ? 'checked' : ''} /> <span>Lock immediately when this window loses focus</span></label><label class="checkline auto-lock-card" for="securityWizardAutoLockOnTabHidden"><input id="securityWizardAutoLockOnTabHidden" type="checkbox" ${cfg.autoLockOnTabHidden ? 'checked' : ''} /> <span>Lock immediately when this tab becomes hidden/inactive</span></label><div class="auto-lock-card"><label for="securityWizardAutoLockOnReturnMinutes">Lock when returning after inactive minutes</label><input id="securityWizardAutoLockOnReturnMinutes" type="number" min="0" max="240" step="1" value="${escapeHtml(cfg.autoLockOnReturnMinutes || 0)}" /><div class="muted">Example: set 10 so returning after 10+ hidden minutes locks immediately.</div></div></div></div>`;
    }
    return '<div class="security-wizard-check-body"><div class="muted">Status only.</div></div>';
  }

  function updateSecurityWizardLiveStatus() {
    const box = el('securityWizardSteps');
    if (!box) return;
    const steps = securityWizardCurrentState();
    steps.forEach((step, idx) => {
      const row = box.querySelector(`[data-security-check="${step.key}"]`);
      if (!row) return;
      row.classList.toggle('done', !!step.done);
      row.classList.toggle('warn', !!step.warn);
      const number = row.querySelector('.security-wizard-check-number');
      const text = row.querySelector('.security-wizard-check-text');
      if (number) number.textContent = step.done ? '✓' : String(idx + 1);
      if (text) text.textContent = step.text;
    });
  }

  function renderSecuritySetupWizard(openKey = '') {
    const box = el('securityWizardSteps');
    if (!box) return;
    const cfg = pageSettings();
    const steps = securityWizardCurrentState();
    box.innerHTML = `
          <div class="security-wizard-intro"><strong>Step 2: Finish security setup.</strong> The encryption password is already active. Open one row at a time; valid changes auto-save to encrypted browser storage. The status circles update as soon as typed values are valid.</div>
          <div class="security-wizard-checklist">
            ${steps.map((step, idx) => `<details class="security-wizard-check ${step.done ? 'done' : step.warn ? 'warn' : ''} ${step.staticOnly ? 'security-wizard-static-status' : ''}" data-security-check="${escapeHtml(step.key)}" ${openKey && openKey === step.key ? 'open' : ''}>${securityWizardSummaryHtml(step, idx + 1)}${securityWizardBodyHtml(step.body, cfg)}</details>`).join('')}
          </div>`;
    securityWizardMessage();
  }

  function securityWizardOpenKey() {
    return document.querySelector('#securityWizardSteps details[open]')?.getAttribute('data-security-check') || '';
  }

  function securityWizardCanAutoApply() {
    const lockState = wizardPinEntryStatus('securityWizardLockPin', getLockCredential());
    const eyeState = wizardPinEntryStatus('securityWizardEyePin', getVisibilityCredential());
    if (lockState.hasEntry && !lockState.valid) return false;
    if (eyeState.hasEntry && !eyeState.valid) return false;
    return true;
  }

  let securityWizardAutoSaveTimer = 0;
  let securityWizardSuppressAutosave = false;
  let securityWizardConfirmingSettingsNone = false;

  function scheduleSecurityWizardAutosave() {
    if (!el('securitySetupWizardModal')?.classList.contains('show')) return;
    updateSecurityWizardLiveStatus();
    if (!securityWizardCanAutoApply()) {
      securityWizardMessage('Complete matching PIN/password fields before auto-save runs.');
      return;
    }
    window.clearTimeout(securityWizardAutoSaveTimer);
    securityWizardAutoSaveTimer = window.setTimeout(() => {
      if (securityWizardSuppressAutosave) return;
      void applySecuritySetupWizard({ silent: true, preserveOpen: true }).catch(err => securityWizardMessage(err.message || 'Could not auto-save security setup.'));
    }, 650);
  }

  async function applySecuritySetupWizard(options = {}) {
    const cfg = pageSettings();
    const opts = options || {};
    const requestedAccess = String(el('securityWizardSettingsAccessMethod')?.value || cfg.settingsAccessMethod || 'auto');
    const applyCoreSettings = async () => {
      const lockPin = String(el('securityWizardLockPin')?.value || '');
      const lockConfirm = String(el('securityWizardLockPinConfirm')?.value || '');
      const eyePin = String(el('securityWizardEyePin')?.value || '');
      const eyeConfirm = String(el('securityWizardEyePinConfirm')?.value || '');
      if (lockPin || lockConfirm) {
        const lockValidationMessage = newLocalCredentialValidationMessage(lockPin, 'Lock PIN/password');
        if (lockValidationMessage) throw new Error(lockValidationMessage);
        if (lockPin !== lockConfirm) throw new Error('Lock PIN/password entries do not match.');
        await savePageLockCredential(lockPin);
        cachePageLockSecretForSession(lockPin);
      }
      if (eyePin || eyeConfirm) {
        const eyeValidationMessage = newLocalCredentialValidationMessage(eyePin, 'Presentation Mode PIN/password');
        if (eyeValidationMessage) throw new Error(eyeValidationMessage);
        if (eyePin !== eyeConfirm) throw new Error('Presentation Mode PIN/password entries do not match.');
        await saveVisibilityCredential(eyePin);
      }
      uiState.pageSettings = mergePageSettings({
        ...pageSettings(),
        settingsAccessMethod: requestedAccess,
        autoLockMinutes: clampNumber(el('securityWizardAutoLockMinutes')?.value || 0, 0, 240),
        autoLockOnBlur: !!el('securityWizardAutoLockOnBlur')?.checked,
        autoLockOnTabHidden: !!el('securityWizardAutoLockOnTabHidden')?.checked,
        autoLockOnReturnMinutes: clampNumber(el('securityWizardAutoLockOnReturnMinutes')?.value || 0, 0, 240),
        pbkdf2Iterations: cfg.pbkdf2Iterations || DEFAULT_PAGE_SETTINGS.pbkdf2Iterations
      });
      applyPageSettings(uiState.pageSettings, { skipRender: false });
      resetAutoLockTimer();
      updateSecurityStatusPanel();
      updatePinStatus('Security Guided Help updated.');
      ['securityWizardLockPin','securityWizardLockPinConfirm','securityWizardEyePin','securityWizardEyePinConfirm'].forEach(id => { const node = el(id); if (node) node.value = ''; });
      await writeLocalBrowserSave({ reason: 'security-setup-wizard', announce: false });
      securityWizardSuppressAutosave = true;
      renderSecuritySetupWizard(opts.preserveOpen ? securityWizardOpenKey() : '');
      securityWizardSuppressAutosave = false;
      securityWizardMessage(opts.silent ? 'Security setup auto-saved to encrypted browser storage.' : 'Security setup saved to encrypted browser storage.');
      setLiveStatusMessage(opts.silent ? 'Security setup auto-saved.' : 'Security setup saved.');
    };
    if (requestedAccess === 'none' && (cfg.settingsAccessMethod || 'auto') !== 'none') {
      if (securityWizardConfirmingSettingsNone) return;
      securityWizardConfirmingSettingsNone = true;
      showInAppConfirm('Disable the Settings access prompt? Anyone with this unlocked page could open Settings and change security, Presentation Mode, save, local data, and reset options. The chart data can still be encrypted at rest, but the Settings door itself will be open while the page is unlocked.', () => {
        securityWizardConfirmingSettingsNone = false;
        void applyCoreSettings().catch(err => securityWizardMessage(err.message || 'Could not save security setup.'));
      }, { title: 'Disable Settings Protection?', confirmText: 'Disable Prompt', cancelText: 'Keep Protected', onCancel: () => { securityWizardConfirmingSettingsNone = false; const select = el('securityWizardSettingsAccessMethod'); if (select) select.value = cfg.settingsAccessMethod || 'auto'; updateSecurityWizardLiveStatus(); } });
      return;
    }
    await applyCoreSettings();
  }

  function openSecuritySetupWizard() { installWorkflowDom(); renderSecuritySetupWizard(); el('securitySetupWizardModal')?.classList.add('show'); }
  function closeSecuritySetupWizard() { window.clearTimeout(securityWizardAutoSaveTimer); el('securitySetupWizardModal')?.classList.remove('show'); ['securityWizardLockPin','securityWizardLockPinConfirm','securityWizardEyePin','securityWizardEyePinConfirm'].forEach(id => { const node = el(id); if (node) node.value = ''; }); }

  function updateLockWorkflowReadiness() {
    const node = el('lockWorkflowReadiness');
    if (!node) return;
    const cfg = pageSettings();
    const rows = [];
    rows.push({ kind: currentSessionEncryptionKey() ? 'good' : 'warn', text: currentSessionEncryptionKey() ? 'Active encryption key is present for save/snapshot work.' : 'No active encryption key is present. Saves and snapshot index writes will need the password.' });
    rows.push({ kind: getLockCredential() ? 'good' : 'warn', text: getLockCredential() ? 'Lock PIN/password is set.' : 'Lock PIN/password is not set.' });
    rows.push({ kind: uiState.pageLockSecretForSession ? 'good' : 'warn', text: uiState.pageLockSecretForSession ? 'Lock PIN/password has been entered this session, so auto-lock can wrap the session key with the PIN.' : 'Lock PIN/password has not been entered this session. Auto-lock may ask you to lock/unlock once before PIN-only restore works.' });
    rows.push({ kind: (Number(cfg.autoLockMinutes || 0) || cfg.autoLockOnBlur || cfg.autoLockOnTabHidden || Number(cfg.autoLockOnReturnMinutes || 0)) ? 'good' : 'warn', text: 'Auto-lock triggers: ' + [Number(cfg.autoLockMinutes || 0) ? `${cfg.autoLockMinutes} minute inactivity` : '', cfg.autoLockOnBlur ? 'loss of focus' : '', cfg.autoLockOnTabHidden ? 'tab hidden' : '', Number(cfg.autoLockOnReturnMinutes || 0) ? `return after ${cfg.autoLockOnReturnMinutes} minutes` : ''].filter(Boolean).join(', ') || 'none enabled' });
    node.innerHTML = rows.map(row => `<div class="health-finding ${row.kind}">${escapeHtml(row.text)}</div>`).join('');
  }

  function updateSecurityStatusPanel() {
    updateSecurityStatusPanelCore();
    updateLockWorkflowReadiness();
  }
