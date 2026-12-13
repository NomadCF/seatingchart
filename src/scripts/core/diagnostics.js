  async function renderDeploymentDiagnostics() {
    const diagnostics = await BrowserDataStore.diagnostics();
    const secure = window.isSecureContext; const protocol=location.protocol; const embedded=appIsEmbeddedFrame(); const linked=linkedSaveApiSupported(); const driveConfigured=googleDriveConfigured();
    const pickerStatus = googlePickerConfigurationStatus();
    const pwaStatus = window.__plannerPwaStatus || {};
    const pwaSupported = 'serviceWorker' in navigator;
    const pwaValue = !pwaSupported
      ? 'Unsupported by this browser'
      : protocol !== 'https:'
        ? 'Requires HTTPS hosted package'
        : pwaStatus.error
          ? `Registration failed: ${pwaStatus.error}`
          : pwaStatus.registered
            ? (pwaStatus.controlling ? 'Registered, offline cache ready, and controlling this page' : 'Registered; control activates after navigation/reload')
            : 'Registration pending';
    const rows=[
      ['Page origin',`${protocol}//${location.host||'(local file)'}`,protocol==='https:'||protocol==='file:'?'good':'warn'],
      ['Secure context',secure?'Available':'Unavailable',secure?'good':'bad'],
      ['IndexedDB',diagnostics.indexedDb?`Available (${diagnostics.databaseName})`:'Unavailable',diagnostics.indexedDb?'good':'bad'],
      ['Browser storage',diagnostics.quota?`${Math.round(diagnostics.usage/1048576)} MB used of ${Math.round(diagnostics.quota/1048576)} MB`:'Estimate unavailable',diagnostics.quota?'good':'warn'],
      ['Persistent storage',diagnostics.persisted===true?'Granted':diagnostics.persisted===false?'Not granted':'Unsupported',diagnostics.persisted===true?'good':'warn'],
      ['Linked file API',linked?'Supported':'Unavailable in this browser/origin',linked?'good':'warn'],
      ['Google Drive OAuth',driveConfigured?(secure&&!embedded?'Configured and origin may authorize':'Configured, but current environment may block OAuth'):'Client ID not configured',driveConfigured&&secure&&!embedded?'good':'warn'],
      ['Google Drive Picker',pickerStatus.ready?'Configured for shared-file selection':`Missing ${pickerStatus.missing.join(', ')}`,pickerStatus.ready?'good':'warn'],
      ['Embedded frame',embedded?'Yes; file pickers/OAuth may be restricted':'No','good'],
      ['PWA/service worker',pwaValue,pwaStatus.registered&&pwaStatus.controlling?'good':'warn'],
      ['Data schema',String(DATA_SCHEMA_VERSION),'good'],['Encryption envelope',String(ENCRYPTION_ENVELOPE_VERSION),'good']
    ];
    if (el('deploymentDiagnosticsGrid')) el('deploymentDiagnosticsGrid').innerHTML = rows.map(([name,value,status])=>`<div class="workflow-card"><div class="diagnostic-row"><strong>${escapeHtml(name)}</strong><span class="diagnostic-status ${status}">${escapeHtml(value)}</span></div></div>`).join('');
  }

  async function requestPersistentStorage() {
    try { const granted=await navigator.storage?.persist?.(); setLiveStatusMessage(granted?'Persistent browser storage was granted.':'The browser did not grant persistent storage. Keep external backups.'); await renderDeploymentDiagnostics(); }
    catch (err) { setLiveStatusMessage(`Persistent storage request failed: ${err.message}`); }
  }
