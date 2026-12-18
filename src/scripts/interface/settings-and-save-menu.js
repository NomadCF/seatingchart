function openSettingsModalCore() {
  updateAboutInfo();
  updatePageSettingsForm();
  const accessStatus = el('settingsAccessStatus');
  if (accessStatus) accessStatus.textContent = settingsAccessRequirementText();
  const enabled = el('settingsEncryptionEnabled');
  const keyInput = el('settingsEncryptionKey');
  if (enabled) enabled.checked = !!uiState.encryptionEnabled;
  if (keyInput) {
    keyInput.value = '';
    keyInput.placeholder = currentSessionEncryptionKey() ? 'Replace current password' : 'Enter session password';
  }
  renderCustomObjectManager();
  renderZoneControls();
  loadChartDetailsIntoSettings();
  renderAllFeatureLists();
  updateSaveHealthPanel();
  el('settingsModal').classList.add('show');
  setSettingsPage(uiState.activeSettingsPage || 'chart');
}

function closeSettingsModalCore() {
  const keyInput = el('settingsEncryptionKey');
  if (keyInput) keyInput.value = '';
  ['settingsLockPin','settingsLockPinConfirm','settingsVisibilityPin','settingsVisibilityPinConfirm','settingsEncryptionKey'].forEach(id => { const input = el(id); if (input) input.value = ''; });
  updatePasswordStrengthDisplay('settingsEncryptionKey', 'settingsPasswordStrength');
  el('settingsModal').classList.remove('show');
}

const SETTINGS_PAGE_IDS = ['chart','appearance','help','eye','saving','security','room','about'];

function setSettingsPage(page = 'chart') {
  const selected = SETTINGS_PAGE_IDS.includes(page) ? page : 'chart';
  uiState.activeSettingsPage = selected;
  document.querySelectorAll('[data-settings-nav]').forEach(button => {
    const active = button.dataset.settingsNav === selected;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('[data-settings-panel]').forEach(panel => {
    panel.classList.toggle('active', panel.dataset.settingsPanel === selected);
  });
  const mobilePageSelect = el('settingsMobilePageSelect');
  if (mobilePageSelect && Array.from(mobilePageSelect.options).some(option => option.value === selected)) {
    mobilePageSelect.value = selected;
  }
  if (selected === 'about') initializePayPalDonationButtons();
}



function showSaveLoadMenu(x, y) {
  const menu = el('saveLoadMenu');
  if (!menu) return;
  updateGoogleDriveControls();
  positionContextMenu(menu, x, y);
}

function hideSaveLoadMenu() {
  const menu = el('saveLoadMenu');
  if (menu) menu.classList.remove('show');
}

async function handleSaveMenuAction(action, insideSaveOptions = false) {
  if (!action) return false;
  hideSaveLoadMenu();
  window.GuidedLearning?.closeLesson?.();
  if (action === 'open-save-options') { openSaveSetupModal(); return true; }
  if (action === 'save-primary' && pageSettings().preferredStorage === 'googleDrive' && !googleDriveStorageConnected()) {
    setLiveStatusMessage('Connect Google Drive to resume Drive saves.');
    openSaveSetupModal();
    return false;
  }
  if (action === 'save-primary') await writeLinkedSaveFile({ reason: 'manual', announce: true });
  if (action === 'choose-linked-file') await chooseLinkedSaveFile();
  if (action === 'load-linked') await loadFromLinkedSaveFile();
  if (action === 'google-drive-connect') await connectGoogleDriveFromUi();
  if (action === 'google-drive-save') await writeGoogleDriveSaveFile({ reason: 'manual', announce: true });
  if (action === 'google-drive-load') await loadFromGoogleDriveFile();
  if (action === 'google-drive-disconnect') forgetGoogleDriveLink();
  if (action === 'drive-share-manager') SharedDriveCollaborationV64.openManager();
  if (action === 'safe-share') ModernizationSuite.openSafeShare();
  if (action === 'download-package') await downloadSavePackage();
  if (action === 'download-students') await downloadStudentDataJson();
  if (action === 'download-groups') await downloadGroupConfigJson();
  if (action === 'download-rooms') await downloadRoomLayoutJson();
  if (action === 'export-all') await exportAndDownload('all');
  if (action === 'export-current') await exportAndDownload('current');
  if (action === 'import-json') el('importJson')?.click();
  if (insideSaveOptions && !['load-linked','google-drive-connect','google-drive-save','google-drive-load','google-drive-disconnect'].includes(action)) closeSaveSetupModal(true);
  return true;
}



  function refreshSettingsMobilePageSelect() {
    const select = el('settingsMobilePageSelect');
    if (!select) return;
    const current = uiState.activeSettingsPage || select.value || 'chart';
    const options = Array.from(document.querySelectorAll('[data-settings-nav]:not(.settings-search-hidden)')).map(button => {
      const title = button.querySelector('.settings-page-title')?.textContent?.trim() || button.textContent.trim();
      return { value: button.dataset.settingsNav, title };
    });
    select.disabled = !options.length;
    select.innerHTML = options.map(option => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.title)}</option>`).join('');
    select.value = options.some(option => option.value === current) ? current : (options[0]?.value || 'chart');
  }
