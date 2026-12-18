function syncGoogleDriveInputsToSettings(source = 'settings') {
  if (DriveWorkspaces.isShared()) return googleDriveConfig();
  const folderInput = el(source === 'saveOptions' ? 'saveOptionGoogleDriveFolderName' : 'settingGoogleDriveFolderName');
  const clientInput = source === 'settings' ? el('settingGoogleDriveClientId') : null;
  const folderName = String(folderInput?.value || pageSettings().googleDriveFolderName || APP_CONFIG.googleDriveFolderName).trim() || APP_CONFIG.googleDriveFolderName;
  const clientId = String(clientInput?.value || pageSettings().googleDriveClientId || GOOGLE_DRIVE_CLIENT_ID || '').trim();
  updateGoogleDriveSettings({ googleDriveClientId: clientId, googleDriveFolderName: folderName });
  return googleDriveConfig();
}

function updateGoogleDriveStatus(message = '') {
  const cfg = googleDriveConfig();
  const connected = googleDriveStorageConnected();
  const fileText = cfg.fileName ? ` File: ${cfg.fileName}.` : '';
  const base = message || uiState.googleDriveStatus || (connected ? `Connected to Google Drive.${fileText}` : 'Google Drive is not connected.');
  uiState.googleDriveStatus = base;
  ['googleDriveSettingsStatus','googleDriveSaveOptionsStatus','saveHealthGoogleDriveStatus'].forEach(id => {
    const node = el(id);
    if (node) node.textContent = base;
  });
  updateGoogleDriveControls();
}

function loadGoogleIdentityServicesScript() {
  return loadExternalScriptOnce({
    src: 'https://accounts.google.com/gsi/client',
    markerAttribute: 'data-google-identity-services',
    ready: () => Boolean(window.google?.accounts?.oauth2),
    errorMessage: 'Could not load Google Identity Services. Check internet access and content-blocking settings.'
  });
}

function hasUsableGoogleDriveToken() {
  return !!uiState.googleDriveAccessToken && Date.now() < Number(uiState.googleDriveTokenExpiresAt || 0) - 60000;
}

function clearGoogleDriveTokenSession() {
  safeStorageRemove('sessionStorage', GOOGLE_DRIVE_TOKEN_SESSION_KEY);
}

function cacheGoogleDriveTokenForSession() {
  const cfg = googleDriveConfig();
  if (!hasUsableGoogleDriveToken() || !cfg.clientId) {
    clearGoogleDriveTokenSession();
    return false;
  }
  return safeStorageSet('sessionStorage', GOOGLE_DRIVE_TOKEN_SESSION_KEY, JSON.stringify({
    accessToken: uiState.googleDriveAccessToken,
    expiresAt: Number(uiState.googleDriveTokenExpiresAt || 0),
    clientId: cfg.clientId,
    scope: GOOGLE_DRIVE_SCOPE
  }));
}

function restoreGoogleDriveTokenFromSession() {
  let cached = null;
  try { cached = JSON.parse(safeStorageGet('sessionStorage', GOOGLE_DRIVE_TOKEN_SESSION_KEY) || 'null'); }
  catch { clearGoogleDriveTokenSession(); return false; }
  const cfg = googleDriveConfig();
  const valid = cached
    && typeof cached.accessToken === 'string'
    && cached.accessToken
    && Number(cached.expiresAt || 0) > Date.now() + 60000
    && cached.clientId === cfg.clientId
    && cached.scope === GOOGLE_DRIVE_SCOPE;
  if (!valid) {
    clearGoogleDriveTokenSession();
    return false;
  }
  uiState.googleDriveAccessToken = cached.accessToken;
  uiState.googleDriveTokenExpiresAt = Number(cached.expiresAt);
  updateGoogleDriveStatus('Google Drive access restored for this browser tab.');
  return true;
}

async function ensureGoogleDriveToken(interactive = true, forceConsent = false) {
  if (!forceConsent && (hasUsableGoogleDriveToken() || restoreGoogleDriveTokenFromSession())) return uiState.googleDriveAccessToken;
  const cfg = googleDriveConfig();
  if (!cfg.clientId) throw new Error('Google Drive is not configured for this build. Contact the app publisher.');
  if (!interactive) throw new Error('Google Drive needs a fresh sign-in token. Use Connect Google Drive.');
  await loadGoogleIdentityServicesScript();
  return new Promise((resolve, reject) => {
    try {
      uiState.googleDriveTokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: cfg.clientId,
        scope: GOOGLE_DRIVE_SCOPE,
        prompt: '',
        error_callback: () => reject(new Error('Google sign-in was closed or blocked. Connect Google Drive to retry.')),
        callback: response => {
          if (!response || response.error) {
            reject(new Error(response?.error_description || response?.error || 'Google authorization was canceled or failed.'));
            return;
          }
          safeStorageRemove('sessionStorage', GOOGLE_DRIVE_USER_SESSION_KEY);
          uiState.googleDriveUser = null;
          uiState.googleDriveAccessToken = response.access_token || '';
          uiState.googleDriveTokenExpiresAt = Date.now() + (Number(response.expires_in || 3600) * 1000);
          cacheGoogleDriveTokenForSession();
          updateGoogleDriveStatus('Connected to Google Drive. Encrypted saves can be uploaded or loaded.');
          resolve(uiState.googleDriveAccessToken);
        }
      });
      uiState.googleDriveTokenClient.requestAccessToken({ prompt: forceConsent ? 'consent' : '' });
    } catch (err) {
      reject(err);
    }
  });
}

function clearRejectedDriveSession() {
  uiState.googleDriveAccessToken = '';
  uiState.googleDriveTokenExpiresAt = 0;
  clearGoogleDriveTokenSession();
  updateGoogleDriveStatus('Google Drive needs a fresh sign-in.');
}

async function googleDriveFetch(url, options = {}, interactive = true) {
  let token = await ensureGoogleDriveToken(interactive);
  const { timeoutMs = NETWORK_TIMEOUT_MS, ...requestOptions } = options;
  const send = async () => fetchWithTimeout(url, {
    ...requestOptions,
    headers: {
      ...(requestOptions.headers || {}),
      Authorization: `Bearer ${token}`
    }
  }, timeoutMs);
  let response = await send();
  if (response.status === 401) {
    clearRejectedDriveSession();
    if (!interactive) throw Object.assign(Error('Connect Google Drive again.'),{driveStatus:401});
    token = await ensureGoogleDriveToken(true);
    if(!['GET','HEAD'].includes((options.method||'GET').toUpperCase()))throw Error('Drive sign-in changed. Review the account and retry the save.');
    response = await send();
  }
  if (response.status===401) clearRejectedDriveSession();
  if (!response.ok) {
    let detail = '';
    try { detail = (await response.json())?.error?.message || ''; } catch {   }
    const error=new Error(detail || `Google Drive request failed (${response.status}).`);
    error.driveStatus=response.status;
    throw error;
  }
  return response;
}

