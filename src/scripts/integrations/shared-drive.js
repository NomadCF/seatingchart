const SharedDriveCollaborationV64 = (() => {
  const VIEWER_KIND = 'shared-viewer';
  const VIEWER_FORMAT = 'classroom-seating-planner-encrypted-viewer-v1';
  let installed = false;
  let permissionRows = [];

  const node = el;
  const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function displayDriveLink(meta = {}) {
    const field = node('sharedDriveLink');
    const id = googleDriveConfig().fileId;
    const link = id && meta.id === id ? trustedGoogleDriveWebLink(meta.webViewLink) : '';
    field.value = link;
    field.dataset.file = link ? id : '';
    node('driveLinkRow').hidden = !link;
    node('driveLinkResult').textContent = '';
  }

  async function copyDriveLink() {
    const field = node('sharedDriveLink');
    const result = node('driveLinkResult');
    const link = trustedGoogleDriveWebLink(field.value);
    if (!link || field.dataset.file !== googleDriveConfig().fileId || uiState.pageLocked ||
        uiState.visibilityMode || !currentUserCanEdit('share')) {
      result.textContent = 'Check sharing access and refresh the file before copying.';
      return;
    }
    await copyLinkDuringClick(field,result,link);
  }

  // Keep the clipboard call in the click handler. Browsers require a user gesture.
  async function copyLinkDuringClick(field,result,link){
    field.select();
    try {
      await navigator.clipboard.writeText(link);
      if(field.value===link) result.textContent='Drive link copied. Only people with access can open the file.';
    } catch {
      if(field.value!==link)return;
      field.hidden=false;
      field.focus();
      field.select();
      result.textContent='Automatic copy was blocked. Use Copy on the selected link or press Ctrl+C (⌘C on Mac).';
    }
  }

  function defaultPolicyForRole(driveRole = 'writer', identity = {}) {
    const role = driveRole === 'reader' ? 'reader' : 'writer';
    const preset = role === 'reader' ? 'reviewer' : 'full';
    return normalizeCollaborationPolicy({
      permissionId: identity.permissionId || '',
      email: identity.emailAddress || identity.email || '',
      displayName: identity.displayName || '',
      driveRole: role,
      preset,
      capabilities: collaborationPresetCapabilities(preset, role)
    });
  }

  function collaborationPolicy(permissionId, driveRole = 'writer', identity = {}) {
    state.collaborationAccess = normalizeCollaborationAccess(state.collaborationAccess);
    const stored = state.collaborationAccess.policies[String(permissionId || '')];
    return stored
      ? normalizeCollaborationPolicy(stored, { permissionId, driveRole, email: identity.emailAddress || '', displayName: identity.displayName || '' })
      : defaultPolicyForRole(driveRole, { ...identity, permissionId });
  }

  function presetOptionsMarkup(selected = 'full') {
    const options = [
      ['full', 'Full editor'],
      ['coteacher','Co-teacher'],
      ['aide','Classroom aide'],
      ['substitute','Substitute · review and attendance'],
      ['seating', 'Seating assistant'],
      ['room', 'Room designer'],
      ['roster', 'Roster and rules editor'],
      ['reviewer', 'Reviewer and printer'],
      ['custom', 'Custom permissions']
    ];
    return options.map(([value, label]) => `<option value="${value}"${selected === value ? ' selected' : ''}>${label}</option>`).join('');
  }

  function collaborationModeOptions(selected = 'none', driveRole = 'writer', area = '') {
    const modes = [['none', 'Hidden'], ['view', 'View only'], ['edit', 'Can edit']];
    return modes.map(([value, label]) => {
      const disabled = value === 'edit' && driveRole === 'reader';
      const suffix = area === 'save' && value === 'view' ? 'See status only' : label;
      return `<option value="${value}"${selected === value ? ' selected' : ''}${disabled ? ' disabled' : ''}>${suffix}</option>`;
    }).join('');
  }

  function capabilityGridMarkup(policy, scope) {
    const normalized = normalizeCollaborationPolicy(policy);
    return COLLABORATION_AREAS.map(area => `<label class="shared-drive-capability-row"><span>${escapeHtml(COLLABORATION_AREA_LABELS[area])}</span><select data-collaboration-capability="${area}" data-collaboration-scope="${escapeHtml(scope)}" aria-label="${escapeHtml(COLLABORATION_AREA_LABELS[area])}">${collaborationModeOptions(normalized.capabilities[area], normalized.driveRole, area)}</select></label>`).join('');
  }

  function policyFromCapabilityContainer(container, fallback = {}) {
    const driveRole = fallback.driveRole === 'reader' ? 'reader' : 'writer';
    const capabilities = {};
    COLLABORATION_AREAS.forEach(area => {
      let mode = normalizeCollaborationMode(container?.querySelector(`[data-collaboration-capability="${area}"]`)?.value, fallback.capabilities?.[area] || 'none');
      if (driveRole === 'reader' && mode === 'edit') mode = 'view';
      capabilities[area] = mode;
    });
    return normalizeCollaborationPolicy({ ...fallback, driveRole, capabilities, preset: collaborationPresetForCapabilities(capabilities, driveRole) });
  }

  function applyPresetToCapabilityContainer(container, preset, driveRole = 'writer') {
    const capabilities = collaborationPresetCapabilities(preset === 'custom' ? 'full' : preset, driveRole);
    COLLABORATION_AREAS.forEach(area => {
      const select = container?.querySelector(`[data-collaboration-capability="${area}"]`);
      if (!select) return;
      select.innerHTML = collaborationModeOptions(capabilities[area], driveRole, area);
      select.value = capabilities[area];
    });
  }

  function addFileSwitch(banner){
    const button=document.createElement('button');
    button.className='tiny secondary';
    button.type='button';
    button.textContent='Switch file';
    button.onclick=()=>openGoogleDriveFileChooser({switcher:true});
    banner.append(' ',button);
  }

  function currentInterfaceMode(area) {
    const policy = uiState.sharedDriveInterfacePolicy;
    if (!policy) return uiState.googleDriveAccessRole === 'reader' ? 'view' : 'edit';
    return normalizeCollaborationMode(inheritedCapability(policy.capabilities,area),'none');
  }

  function currentUserCanEdit(area) {
    return uiState.googleDriveAccessRole !== 'reader' && currentInterfaceMode(area) === 'edit';
  }

  function cacheCurrentDriveUser(user) {
    const cfg = googleDriveConfig();
    if (!user?.permissionId || !cfg.clientId) return false;
    uiState.googleDriveUser = { permissionId: String(user.permissionId), emailAddress: String(user.emailAddress || ''), displayName: String(user.displayName || '') };
    return safeStorageSet('sessionStorage', GOOGLE_DRIVE_USER_SESSION_KEY, JSON.stringify({ ...uiState.googleDriveUser, clientId: cfg.clientId }));
  }

  function restoreCurrentDriveUser() {
    let cached = null;
    try { cached = JSON.parse(safeStorageGet('sessionStorage', GOOGLE_DRIVE_USER_SESSION_KEY) || 'null'); } catch { return null; }
    if (!cached?.permissionId || cached.clientId !== googleDriveConfig().clientId) return null;
    uiState.googleDriveUser = { permissionId: String(cached.permissionId), emailAddress: String(cached.emailAddress || ''), displayName: String(cached.displayName || '') };
    return uiState.googleDriveUser;
  }

  async function fetchCurrentDriveUser(interactive = true) {
    const response = await googleDriveFetch('https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,permissionId)', { method: 'GET' }, interactive);
    const about = await response.json();
    const user = about?.user || null;
    if (!user?.permissionId) throw new Error('Google Drive did not return the current account permission ID.');
    cacheCurrentDriveUser(user);
    return uiState.googleDriveUser;
  }

  function accessSummary(policy) {
    if (!policy) return 'Full editor';
    const presetLabels = { full: 'Full editor', seating: 'Seating assistant', room: 'Room designer', roster: 'Roster and rules editor', reviewer: 'Reviewer and printer', custom: 'Custom permissions' };
    return presetLabels[policy.preset] || 'Custom permissions';
  }

  function applyInterfacePolicy(policy = null, permissionId = '') {
    const normalized = policy ? normalizeCollaborationPolicy(policy) : null;
    uiState.sharedDriveInterfacePolicy = normalized;
    uiState.sharedDriveInterfacePermissionId = String(permissionId || normalized?.permissionId || '');
    COLLABORATION_AREAS.forEach(area => {
      document.body.dataset[`collab${area[0].toUpperCase()}${area.slice(1)}`] = normalized ? normalized.capabilities[area] : (uiState.googleDriveAccessRole === 'reader' ? (area === 'save' ? 'none' : 'view') : 'edit');
    });
    syncInterfaceAccessUi();
  }

  function syncInterfaceAccessUi() {
    const policy = uiState.sharedDriveInterfacePolicy;
    document.querySelectorAll('.v4-workflow-step[data-workflow]').forEach(button => {
      const mode = currentInterfaceMode(button.dataset.workflow);
      button.hidden = mode === 'none';
      button.disabled = mode === 'none';
      button.setAttribute('aria-disabled', mode === 'none' ? 'true' : 'false');
      button.title = mode === 'view' ? `${COLLABORATION_AREA_LABELS[button.dataset.workflow] || 'This workflow'} — view only` : '';
    });
    const settingsMode = currentInterfaceMode('settings');
    ['settingsBtn', 'googleHubSettingsBtn'].forEach(id => { const control = node(id); if (control) control.hidden = settingsMode === 'none'; });
    const reviewMode = currentInterfaceMode('review');
    ['printBtn', 'v4ContextPrimary'].forEach(id => { const control = node(id); if (control && id === 'printBtn') control.hidden = reviewMode === 'none'; });
    const shareMode = currentInterfaceMode('share');
    ['openSharedDriveManagerBtn', 'googleHubDriveShareBtn'].forEach(id => { const control = node(id); if (control) control.hidden = shareMode === 'none'; });
    document.querySelectorAll('[data-save-menu-action="safe-share"],[data-save-menu-action="export-all"],[data-save-menu-action="export-current"],[data-save-menu-action="download-students"],[data-save-menu-action="download-groups"],[data-save-menu-action="download-rooms"],[data-save-menu-action="download-package"],[data-save-menu-action="drive-share-manager"]').forEach(control => {
      control.hidden = shareMode === 'none';
    });
    const classMode = currentInterfaceMode('classes');
    const roomButton = node('classSetupTopContinueBtn');
    if (roomButton) roomButton.hidden = currentInterfaceMode('room') === 'none';
    const classTools = node('classSetupClassToolsBtn');
    if (classTools) classTools.hidden = !currentUserCanEdit('classes');
    // The review preview can stay open across an access change without a roster edit.
    if (node('classSetupReviewPanel')?.classList.contains('active')) ClassSetupWorkspaceV54.updateSummary();
    const classManager = document.querySelector('.class-manager');
    if (classManager) classManager.hidden = classMode === 'none';
    ['newClassBtn', 'renameClassBtn', 'duplicateClassBtn', 'classToolsBtn', 'deleteClassBtn'].forEach(id => {
      const control = node(id);
      if (control) control.disabled = classMode !== 'edit';
    });
    const saveMode = currentInterfaceMode('save');
    document.querySelectorAll('[data-save-menu-action="save-primary"],[data-save-menu-action="google-drive-save"],[data-save-menu-action="choose-linked-file"]').forEach(control => {
      control.hidden = saveMode === 'none';
      DriveControls.setDisabled(control,saveMode !== 'edit');
    });
    document.querySelectorAll('[data-drive-write-action]').forEach(control => {
      const needsShare = control.closest('#sharedDriveModal');
      const restricted = uiState.googleDriveAccessRole === 'reader' || (needsShare ? shareMode !== 'edit' : saveMode !== 'edit');
      DriveControls.setDisabled(control,restricted);
      if (restricted) control.title = uiState.googleDriveAccessRole === 'reader' ? 'Google Drive granted view-only access to this file.' : 'This collaborator interface profile does not allow this action.';
    });
    let banner = node('collaborationAccessBanner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'collaborationAccessBanner';
      banner.className = 'collaboration-access-banner';
      banner.setAttribute('role', 'status');
      document.body.appendChild(banner);
    }
    const restricted = policy && policy.preset !== 'full';
    banner.hidden = !restricted || uiState.googleDriveAccessRole === 'reader';
    if (restricted) banner.textContent = `${accessSummary(policy)} access: some planner areas are hidden or view only.`;
    if(!banner.hidden)addFileSwitch(banner);
    const activeWorkflow = String(document.body.dataset.workflow || 'setup');
    if (currentInterfaceMode(activeWorkflow) === 'none' && typeof ProductExperience !== 'undefined') {
      const fallback = ['review', 'seating', 'room', 'setup', 'share'].find(area => currentInterfaceMode(area) !== 'none');
      if (fallback) ProductExperience.setWorkflow(fallback);
    }
  }

  async function refreshCurrentUserAccess(interactive = true) {
    let user = uiState.googleDriveUser || restoreCurrentDriveUser();
    if (!user && (interactive || hasUsableGoogleDriveToken())) {
      try { user = await fetchCurrentDriveUser(interactive); } catch (error) {
        if (interactive) throw error;
      }
    }
    if (!user?.permissionId) {
      state.collaborationAccess = normalizeCollaborationAccess(state.collaborationAccess);
      const hasRestrictedProfiles = Object.keys(state.collaborationAccess.policies).length > 0;
      const fallbackPolicy = hasRestrictedProfiles
        ? normalizeCollaborationPolicy({ driveRole: uiState.googleDriveAccessRole === 'reader' ? 'reader' : 'writer', preset: 'reviewer', capabilities: collaborationPresetCapabilities('reviewer', uiState.googleDriveAccessRole === 'reader' ? 'reader' : 'writer') })
        : null;
      applyInterfacePolicy(fallbackPolicy, '');
      if (hasRestrictedProfiles) setLiveStatusMessage('The signed-in Drive account could not be matched to its interface profile. Conservative review-only access is active until permissions are refreshed.');
      return fallbackPolicy;
    }
    const policy = collaborationPolicy(user.permissionId, uiState.googleDriveAccessRole, user);
    applyInterfacePolicy(policy, user.permissionId);
    return policy;
  }

  async function persistCollaborationAccess(reason = 'collaboration-access', recoveryPayload = '') {
    state.collaborationAccess = normalizeCollaborationAccess(state.collaborationAccess);
    state.collaborationAccess.updatedAt = new Date().toISOString();
    const saved = await writeGoogleDriveSaveFile({ reason, announce: false, profileSave:true, recoveryPayload });
    if (!saved) throw new Error('The profile could not be saved. Check that this tab has editing access and no save or merge is in progress.');
    return saved;
  }

  function setStoredPolicy(policy) {
    const normalized = normalizeCollaborationPolicy(policy);
    if (!normalized.permissionId) throw new Error('A Google Drive permission ID is required for interface access.');
    state.collaborationAccess = normalizeCollaborationAccess(state.collaborationAccess);
    normalized.updatedAt = new Date().toISOString();
    state.collaborationAccess.policies[normalized.permissionId] = normalized;
    state.collaborationAccess.updatedAt = normalized.updatedAt;
    return normalized;
  }

  function deleteStoredPolicy(permissionId) {
    state.collaborationAccess = normalizeCollaborationAccess(state.collaborationAccess);
    delete state.collaborationAccess.policies[String(permissionId || '')];
    state.collaborationAccess.updatedAt = new Date().toISOString();
  }

  function applyDriveCapabilities(capabilities = null) {
    uiState.googleDriveCapabilities = capabilities && typeof capabilities === 'object' ? { ...capabilities } : null;
    uiState.googleDriveAccessRole = capabilities?.canEdit === false ? 'reader' : capabilities?.canEdit === true ? 'writer' : 'unknown';
    document.body.dataset.driveAccessRole = uiState.googleDriveAccessRole;
    const badge = node('sharedDriveRoleBadge');
    if (badge) badge.textContent = uiState.googleDriveAccessRole === 'reader' ? 'View only' : uiState.googleDriveAccessRole === 'writer' ? 'Can edit' : 'Role unknown';
    document.querySelectorAll('[data-drive-write-action]').forEach(button => {
      const restricted = uiState.googleDriveAccessRole === 'reader';
      DriveControls.setDisabled(button,restricted);
      button.title = restricted ? 'Google Drive granted view-only access to this file.' : '';
    });
    let banner = node('driveReadOnlyBanner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'driveReadOnlyBanner';
      banner.className = 'drive-read-only-banner';
      banner.setAttribute('role', 'status');
      banner.textContent = 'View only in Google Drive. Editing and saving are disabled.';
      addFileSwitch(banner);
      document.body.appendChild(banner);
    }
    banner.hidden = uiState.googleDriveAccessRole !== 'reader';
    syncInterfaceAccessUi();
  }

  function assertCanWriteCurrentDriveFile() {
    if (googleDriveConfig().fileId && uiState.googleDriveAccessRole === 'reader') {
      throw new Error('This Google Drive file is shared with view-only permission. Ask the owner for Editor access or save a separate copy.');
    }
    if (googleDriveConfig().fileId && !currentUserCanEdit('save')) {
      throw new Error('Your collaborator interface profile does not allow saving changes to the master Drive file. Ask the owner to update your interface access.');
    }
  }

  // Compare the actual file projection. Changing a local preference or personal
  // recovery item while viewing a classroom cannot make that classroom dirty.
  function workspaceDocument() {
    return JSON.parse(exportState('all', { workspace:true, commitIdentity:false }));
  }

  function captureBaseDocument(documentValue, fileId = '') {
    try {
      const parsed = typeof documentValue === 'string' ? JSON.parse(documentValue) : cloneJsonValue(documentValue);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Drive base document must be an object.');
      uiState.sharedDriveBaseDocument = parsed;
      uiState.sharedDriveBaseFileId = String(fileId || googleDriveConfig().fileId || '');
      ensureClassroomStores();
      uiState.driveLocalBase = workspaceDocument();
      return true;
    } catch (_) {
      uiState.sharedDriveBaseDocument = null;
      uiState.sharedDriveBaseFileId = '';
      return false;
    }
  }

  function matchesLocalBase() {
    return !!uiState.driveLocalBase && collaborationDocumentsEqual(uiState.driveLocalBase, workspaceDocument());
  }

  function captureBaseFromCurrent(fileId = '') {
    try {
      return captureBaseDocument(workspaceDocument(), fileId);
    } catch (_) {
      uiState.sharedDriveBaseDocument = null;
      uiState.sharedDriveBaseFileId = '';
      return false;
    }
  }

  async function driveMetadata(fileId, verifyList = false) {
    const url = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId);
    const fields = 'id,type,role,emailAddress,displayName,domain,deleted,pendingOwner,expirationTime,permissionDetails(inherited)';
    const get = async path => (await googleDriveFetch(url + path, {method:'GET',cache:'no-store'})).json();
    const meta = await get(`?supportsAllDrives=true&fields=id,name,driveId,ownedByMe,modifiedTime,webViewLink,version,md5Checksum,headRevisionId,capabilities(canEdit,canShare,canCopy),permissions(${fields})`);
    if (meta.id && meta.id !== fileId) throw Error('Reopen sharing for the active file.');
    // Shared drives omit permissions on files.get. Read every page before checking duplicates.
    if (verifyList || meta.driveId || !Array.isArray(meta.permissions) || meta.permissions.some(p=>p.type==='user'&&!p.deleted&&!p.emailAddress)) {
      const params = new URLSearchParams({supportsAllDrives:'true',pageSize:'100',fields:`nextPageToken,permissions(${fields})`});
      const rows = [];
      const tokens = new Set();
      do {
        const page = await get('/permissions?' + params);
        if (!Array.isArray(page.permissions) || tokens.has(page.nextPageToken)) throw Error('Cannot verify permissions. Refresh access or check Google Drive.');
        rows.push(...page.permissions);
        if (!page.nextPageToken) break;
        tokens.add(page.nextPageToken);
        params.set('pageToken',page.nextPageToken);
      } while (true);
      meta.permissions = rows;
    }
    return meta;
  }

  function resetOwnership(){
    node('ownershipPanel').hidden=true;
    node('ownershipPanel').open=false;
    node('ownershipDrive').removeAttribute('href');
  }
  function mayHandOff(meta,fileId){
    return !!fileId&&fileId===googleDriveConfig().fileId&&meta.id===fileId&&
      !uiState.pageLocked&&!uiState.visibilityMode&&meta.ownedByMe===true&&!meta.driveId&&
      meta.capabilities?.canShare===true&&meta.capabilities?.canEdit===true&&
      currentUserCanEdit('invitations')&&currentUserCanEdit('share')&&!!trustedGoogleDriveWebLink(meta.webViewLink);
  }
  async function listPermissions(verifyList = false) {
    resetOwnership();
    const fileId = googleDriveConfig().fileId;
    if (!fileId) throw new Error('Save or load a Google Drive file before managing sharing.');
    const meta = await driveMetadata(fileId, verifyList);
    if(fileId!==googleDriveConfig().fileId||uiState.pageLocked||uiState.visibilityMode)throw Error('Reopen sharing for this file.');
    applyDriveCapabilities(meta.capabilities || null);
    permissionRows = Array.isArray(meta.permissions) ? meta.permissions : [];
    await refreshCurrentUserAccess(true);
    if(fileId!==googleDriveConfig().fileId || uiState.pageLocked || uiState.visibilityMode)throw Error('Reopen sharing for this file.');
    if(mayHandOff(meta,fileId)){
      const link=node('ownershipDrive');
      link.href=trustedGoogleDriveWebLink(meta.webViewLink);
      link.onclick=event=>{
        if(!event.isTrusted||!mayHandOff(meta,fileId)||uiState.googleDriveCapabilities?.canShare!==true){
          event.preventDefault();resetOwnership();
        }
      };
      node('ownershipName').textContent=meta.name;
      node('ownershipPanel').hidden=false;
    }
    displayDriveLink(meta);
    renderPermissions(meta);
    return meta;
  }

  function renderAddPermissionControls() {
    const role = node('sharedDriveRole')?.value === 'reader' ? 'reader' : 'writer';
    const presetSelect = node('sharedDriveInterfacePreset');
    let preset = presetSelect?.value || (role === 'reader' ? 'reviewer' : 'full');
    if (role === 'reader' && preset === 'full') { preset = 'reviewer'; if (presetSelect) presetSelect.value = preset; }
    const policy = normalizeCollaborationPolicy({ driveRole: role, preset, capabilities: collaborationPresetCapabilities(preset === 'custom' ? 'full' : preset, role) });
    const grid = node('sharedDriveCapabilityGrid');
    if (grid) grid.innerHTML = capabilityGridMarkup(policy, 'new');
    if (presetSelect && preset === 'custom') presetSelect.value = 'custom';
  }

  function renderPermissions(meta = {}) {
    const status = node('sharedDriveStatus');
    const list = node('sharedDrivePermissionList');
    if (status) status.textContent = `${meta.name || googleDriveConfig().fileName || 'Current Drive file'} · ${meta.capabilities?.canShare === false ? 'Sharing changes are not permitted for this account.' : 'Sharing and interface access can be managed here.'}`;
    if (!list) return;
    list.innerHTML = permissionRows.length ? permissionRows.map(permission => {
      const identity = permission.emailAddress || permission.displayName || permission.domain || permission.type || 'Unknown collaborator';
      const own = permission.role === 'owner';
      const inherited = permission.permissionDetails?.some(detail=>detail.inherited);
      const managed = inherited || ['organizer','fileOrganizer'].includes(permission.role);
      const driveRole = permission.role === 'reader' ? 'reader' : 'writer';
      const policy = own ? defaultPolicyForRole('writer', { ...permission, permissionId: permission.id }) : collaborationPolicy(permission.id, driveRole, permission);
      const current = String(uiState.googleDriveUser?.permissionId || '') === String(permission.id || '');
      const scope = `permission-${permission.id}`;
      return `<div class="shared-drive-permission-row" data-permission-row="${escapeHtml(permission.id)}"><div class="shared-drive-permission-identity"><strong>${escapeHtml(identity)}${permission.expirationTime?' · Expires '+escapeHtml(new Date(permission.expirationTime).toLocaleString()):''}${current ? ' <span class="pill">Current account</span>' : ''}</strong><span>${escapeHtml(permission.type || 'user')} · ${escapeHtml(permission.role || 'unknown')} · ${escapeHtml(accessSummary(policy))}</span></div>${own ? '<div class="button-row"><span class="pill">Owner · Full editor</span></div>' : managed ? '<span>Manage in Google Drive</span>' : `<div class="shared-drive-permission-controls"><div class="button-row"><select data-share-role="${escapeHtml(permission.id)}" aria-label="Drive access role for ${escapeHtml(identity)}"><option value="reader"${driveRole === 'reader' ? ' selected' : ''}>Drive Viewer</option><option value="writer"${driveRole === 'writer' ? ' selected' : ''}>Drive Editor</option></select><select data-collaboration-preset="${escapeHtml(permission.id)}" aria-label="Interface access preset for ${escapeHtml(identity)}">${presetOptionsMarkup(policy.preset)}</select><button type="button" class="tiny danger" data-remove-permission="${escapeHtml(permission.id)}">Remove</button></div><details class="shared-drive-capability-details"><summary>Customize hidden, view-only, and editable areas</summary><div class="shared-drive-capability-grid" data-collaboration-grid="${escapeHtml(scope)}">${capabilityGridMarkup(policy, scope)}</div><div class="button-row"><button type="button" class="tiny secondary" data-save-interface-policy="${escapeHtml(permission.id)}">Save interface access</button></div></details></div>`}</div>`;
    }).join('') : '<div class="hint">No collaborator permissions were returned. The owner permission may be hidden by account policy.</div>';
  }

  // Both invite paths verify the exact file and permissions, and revoke a
  // partially completed invitation when the requested scope cannot be met.
  async function grantAccess({fileId,email,role,notify,message='',expiration={},canInvite}){
    const meta=await driveMetadata(fileId);
    if (!canInvite(meta) || meta.capabilities?.canShare===false || meta.capabilities?.canEdit===false)
      throw Error('Cannot invite people to this file. Check sharing and editing access in Drive.');
    if(!Array.isArray(meta.permissions) || meta.permissions.some(p=>p.type==='user'&&!p.deleted&&!p.emailAddress))
      throw Error('Cannot verify existing permissions. Manage this invitation in Google Drive.');
    if(meta.permissions.some(p=>!p.deleted && p.emailAddress?.toLowerCase()===email.toLowerCase()))
      throw Error('This account already has access. Manage its existing permission in Drive.');
    const params = new URLSearchParams({ supportsAllDrives:'true',fields: 'id,type,role,emailAddress,displayName,expirationTime', sendNotificationEmail: notify ? 'true' : 'false' });
    if (message && notify) params.set('emailMessage', message.slice(0, 1000));
    const response = await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?${params.toString()}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'user', role, emailAddress: email, ...expiration })
    });
    const created = await response.json();
    if(!created.id || meta.permissions.some(p=>p.id===created.id))
      throw Error('Cannot verify a new permission. Check access immediately in Drive.');
    async function revokeInvitation(){
      try {
        await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions/${encodeURIComponent(created.id)}?supportsAllDrives=true`, {method:'DELETE'});
      } catch {
        throw Error('The invitation may still be active. Check access immediately in Google Drive.');
      }
    }
    if(expiration.expirationTime && Date.parse(created.expirationTime)!==Date.parse(expiration.expirationTime)) {
      await revokeInvitation();
      throw Error('Google did not confirm the requested expiration. The invitation was revoked.');
    }
    if (created.role!==role) {
      await revokeInvitation();
      throw Error('Google did not confirm the requested role. The invitation was revoked.');
    }
    if (!canInvite(meta)) {await revokeInvitation();throw Error('The classroom or access changed. Invitation revoked.');}
    return {meta,created,revokeInvitation};
  }

  function validRecipient(input){
    const email=input.value.trim();
    if(!/^\S+@\S+\.\S+$/.test(email)) throw Error('Enter a valid Google account email.');
    return email;
  }

  // An independent copy never becomes the save target simply by inviting a
  // colleague. Bind this short-lived invitation to the uploaded revision.
  let copyInvite;
  function resetCopyInvite(){
    copyInvite=null;
    node('driveCopyInvite').hidden=true;
    node('driveCopyInvite').inert=false;
    node('driveCopyEmail').value=node('driveCopyLink').value='';
    node('driveCopyLink').hidden=true;
    node('driveCopyRole').value='reader';
    node('driveCopyNotify').checked=true;
    node('driveCopyInviteResult').textContent='';
  }
  function offerCopyInvite(saved,sourceId,owner){
    if(!owner || !saved?.id || saved.id===sourceId || !ClassPrivacy.mayCopy())return;
    copyInvite={id:saved.id,md5:saved.md5Checksum,sourceId,owner};
    const area=node('driveCopyInvite');
    area.hidden=false;
    const link=trustedGoogleDriveWebLink(saved.webViewLink);
    node('driveCopyLink').value=link;
    node('copyTeamDriveLinkBtn').hidden=!link;
    node('inviteDriveCopy').hidden=!currentUserCanEdit('invitations');
    area.scrollIntoView({block:'nearest'});
  }
  function copyIsCurrent(copy){
    return !!copy && copy===copyInvite && copy.owner===uiState.googleDriveUser?.permissionId &&
      copy.sourceId===googleDriveConfig().fileId && hasUsableGoogleDriveToken() &&
      node('drivePollingModal').classList.contains('show') && ClassPrivacy.mayCopy();
  }
  function copyTeamLink(){
    const link=node('driveCopyLink');
    if(!copyIsCurrent(copyInvite)||!trustedGoogleDriveWebLink(link.value))return;
    void copyLinkDuringClick(link,node('driveCopyInviteResult'),link.value);
  }
  function openCreatedCopy(){
    const copy=copyInvite;
    if(!copyIsCurrent(copy))return;
    node('closeDrivePollingBtn').click();
    return openGoogleDriveFileChooser({fileId:copy.id,shared:true});
  }
  async function inviteCopy(){
    const copy=copyInvite;
    const area=node('driveCopyInvite');
    if(!copy || area.inert)return;
    const status=node('driveCopyInviteResult');
    area.inert=true;
    status.textContent='Checking the classroom copy…';
    try{
      const email=validRecipient(node('driveCopyEmail'));
      const role=node('driveCopyRole').value==='writer'?'writer':'reader';
      const notify=node('driveCopyNotify').checked;
      const canInvite=meta=>copyIsCurrent(copy)&&currentUserCanEdit('invitations')&&currentUserCanEdit('save')&&
        meta.id===copy.id && meta.ownedByMe===true && meta.capabilities?.canEdit===true && meta.capabilities?.canShare===true &&
        !!copy.md5 && meta.md5Checksum===copy.md5 && node('driveCopyEmail').value.trim()===email &&
        node('driveCopyRole').value===role && node('driveCopyNotify').checked===notify;
      if(!copyIsCurrent(copy))throw Error('Open the copy and check your account before inviting people.');
      const {created}=await grantAccess({fileId:copy.id,email,role,notify,canInvite});
      if(!copyIsCurrent(copy))return;
      node('driveCopyEmail').value='';
      let confirmed;
      try{
        const refreshed=await driveMetadata(copy.id,true);
        confirmed=refreshed.permissions.some(p=>p.id===created.id&&p.role===role&&!p.deleted);
      }catch{confirmed=false;}
      if(copyIsCurrent(copy)) status.textContent=confirmed
        ? email+' added as '+(role==='writer'?'Editor':'Viewer')+'. Send the copy password separately.'
        : 'Drive accepted the invitation. Open the copy to verify access before retrying.';
    }catch(error){
      if(copy===copyInvite)status.textContent=error.message;
    }finally{
      if(copy===copyInvite)area.inert=false;
    }
  }

  let inviting = false;
  function inviteMessage(message, error = false) {
    const result = node('driveInviteResult');
    result.textContent = message;
    result.dataset.error = String(error);
    if (error) node('sharedDriveStatus').textContent = message;
    if (message && node('sharedDriveModal').classList.contains('show')) result.scrollIntoView({block:'nearest'});
  }

  async function submitInvitation() {
    if (inviting) return;
    inviting = true;
    const form = node('driveInviteForm');
    form.inert = true;
    form.setAttribute('aria-busy','true');
    inviteMessage('Checking Drive access…');
    try { await addPermission(); }
    catch (error) { inviteMessage(error.message, true); }
    finally { inviting = false; form.inert = false; form.removeAttribute('aria-busy'); }
  }

  async function addPermission() {
    if(!currentUserCanEdit('invitations'))throw Error('Permission management unavailable for this role.');
    let fileId = googleDriveConfig().fileId;
    const email = validRecipient(node('sharedDriveEmail'));
    const role = node('sharedDriveRole')?.value === 'writer' ? 'writer' : 'reader';
    const form=node('driveInviteForm');
    const bound=form.dataset.file;
    if (bound!==undefined && bound!==fileId) throw Error('The active file changed. Reopen sharing.');
    const expiration=ClassPrivacy.expiry(node('inviteExpiry').value);
    const notify = node('sharedDriveNotify').checked;
    const message = node('sharedDriveMessage').value.trim();
    const preset = node('sharedDriveInterfacePreset').value;
    const requested = policyFromCapabilityContainer(node('sharedDriveCapabilityGrid'), {email,driveRole:role,preset});
    const session=form.dataset.session;
    const token=uiState.googleDriveAccessToken;
    const validSession=()=>!uiState.pageLocked && !uiState.visibilityMode && !uiState.driveOpening &&
      token===uiState.googleDriveAccessToken && hasUsableGoogleDriveToken() &&
      (!session || (session===form.dataset.session && node('sharedDriveModal').classList.contains('show'))) &&
      currentUserCanEdit('share') && currentUserCanEdit('invitations') && currentUserCanEdit('save');
    const firstShare=!fileId;
    const canInvite=meta=>{
      const active=googleDriveConfig();
      if (!validSession() || fileId!==active.fileId) return false;
      if (!meta) return true;
      if (active.remoteMd5 && meta.md5Checksum!==active.remoteMd5) return false;
      return !firstShare || (meta.id===fileId && meta.capabilities?.canShare===true &&
        meta.capabilities?.canEdit===true && !!active.remoteMd5);
    };
    if (!canInvite() || uiState.googleDriveBusy) throw Error('Check your sharing and save access, then retry when Drive is ready.');
    if (!fileId) {
      // The button and scope warning explicitly authorize this one first save.
      const beforeFirstShare=()=>!!session && canInvite() && form.dataset.scope===scopeKey() &&
        email===node('sharedDriveEmail').value.trim() && role===node('sharedDriveRole').value;
      if (!beforeFirstShare()) throw Error('The classrooms changed. Reopen sharing to review them.');
      inviteMessage('Saving your encrypted workspace before inviting…');
      const saved=await writeGoogleDriveSaveFile({reason:'first-share',announce:false,beforeFirstShare});
      fileId=googleDriveConfig().fileId;
      if (!saved || !fileId) throw Error('The Drive save was not confirmed. No invitation was sent. Check your save status and try again.');
      if (!validSession() || fileId!==uiState.sharedDriveBaseFileId || form.dataset.scope!==scopeKey() ||
          !matchesLocalBase()) throw Error('The workspace changed. No invitation was sent. Reopen sharing and check your file.');
      bindShareScope(fileId);
      inviteMessage('Inviting to the new workspace…');
    }
    const {meta,created,revokeInvitation}=await grantAccess({fileId,email,role,notify,message,expiration,canInvite});
    // A new account without a stored override already inherits this exact
    // profile at load time. Only skip the write for a known, unchanged file.
    const previous = state.collaborationAccess?.policies?.[created.id];
    const standard = defaultPolicyForRole(role);
    const inherited = !previous && meta.md5Checksum && meta.md5Checksum === googleDriveConfig().remoteMd5 &&
      equal(requested.capabilities, standard.capabilities);
    if (!inherited) {
      try {
        // Do not stage an unconfirmed grant in browser recovery.
        const beforeInvite = await prepareExportPayload('all');
        if (!canInvite()) throw Error('The active classroom or access changed.');
        setStoredPolicy({...requested, permissionId:created.id, displayName:created.displayName || ''});
        await persistCollaborationAccess('add-collaborator-interface-access',beforeInvite.payload);
      } catch (error) {
        if (fileId===googleDriveConfig().fileId && !uiState.pageLocked) {
          if (previous) setStoredPolicy(previous);
          else deleteStoredPolicy(created.id);
        }
        await revokeInvitation();
        throw Error(`Invitation revoked. ${error.message}`);
      }
    }
    node('inviteExpiry').value = node('sharedDriveEmail').value = node('sharedDriveMessage').value = '';
    if (!canInvite()) {inviteMessage('Access changed. Verify this invitation in Drive.',true);return;}
    try {
      const updated = await listPermissions(true);
      if (!updated.permissions.some(p=>p.id===created.id && !p.deleted && p.role===role))
        throw Error('The new role is not visible yet.');
    } catch (error) {
      inviteMessage('Drive accepted the invitation, but the list could not be verified. Refresh access before retrying. ' + error.message, true);
      return;
    }
    if (!canInvite()) return;
    if (fileId===uiState.sharedDriveBaseFileId && !DrivePollingV66.isLive(fileId) &&
        DriveWorkspaces.liveDefault({id:fileId,shared:true}))
      DrivePollingV66.join({id:fileId,keepGroup:true},true);
    const result = `${email} added as a Drive ${role==='writer'?'Editor':'Viewer'}. ${notify?'Email notification requested.':'No email sent. Share the link separately.'} Send the password separately.`;
    inviteMessage(result);
    if(!node('driveLinkRow').hidden) node('driveLinkRow').scrollIntoView({block:'nearest'});
    setLiveStatusMessage(result);
  }

  async function updatePermission(permissionId, role, row = null) {
    if(!currentUserCanEdit('invitations'))throw Error('Permission management unavailable for this role.');
    const fileId = googleDriveConfig().fileId;
    const previousPermission = permissionRows.find(item => String(item.id) === String(permissionId));
    const previousRole = previousPermission?.role === 'reader' ? 'reader' : 'writer';
    const previousPolicy = collaborationPolicy(permissionId, previousRole, previousPermission || {});
    const nextRole = role === 'writer' ? 'writer' : 'reader';
    await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions/${encodeURIComponent(permissionId)}?fields=id,role`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: nextRole })
    });
    const nextPolicy = policyFromCapabilityContainer(row?.querySelector('[data-collaboration-grid]'), { ...previousPolicy, driveRole: nextRole });
    setStoredPolicy(nextPolicy);
    try {
      await persistCollaborationAccess('update-collaborator-drive-role');
    } catch (error) {
      setStoredPolicy(previousPolicy);
      try {
        await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions/${encodeURIComponent(permissionId)}?fields=id,role`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: previousRole })
        });
      } catch {   }
      throw error;
    }
    await listPermissions();
  }

  async function saveInterfacePolicy(permissionId, row) {
    if(!currentUserCanEdit('invitations'))throw Error('Permission management unavailable for this role.');
    const permission = permissionRows.find(item => String(item.id) === String(permissionId));
    if (!permission) throw new Error('The selected Google Drive permission is no longer available.');
    const driveRole = permission.role === 'reader' ? 'reader' : 'writer';
    const previous = collaborationPolicy(permissionId, driveRole, permission);
    const next = policyFromCapabilityContainer(row?.querySelector('[data-collaboration-grid]'), previous);
    setStoredPolicy(next);
    try { await persistCollaborationAccess('update-collaborator-interface-access'); }
    catch (error) { setStoredPolicy(previous); throw error; }
    await listPermissions();
    setLiveStatusMessage(`${permission.emailAddress || permission.displayName || 'Collaborator'} now has ${accessSummary(next)} interface access.`);
  }

  async function removePermission(permissionId) {
    if(!currentUserCanEdit('invitations'))throw Error('Permission management unavailable for this role.');
    const fileId = googleDriveConfig().fileId;
    await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions/${encodeURIComponent(permissionId)}`, { method: 'DELETE' });
    deleteStoredPolicy(permissionId);
    try { await persistCollaborationAccess('remove-collaborator-interface-access'); }
    catch (error) { setLiveStatusMessage(`Drive access was removed, but the unused interface profile could not be cleaned up yet: ${error.message}`); }
    await listPermissions();
  }

  function viewerClassData(preset = 'substitute') {
    const cls=ModernizationSuite.sanitizedShareDocument(preset).class;
    cls.students=cls.students.map(s=>({id:s.id,firstName:s.firstName,lastName:s.lastName,nickname:s.nickName,
      notesSubstitute:preset==='substitute'?s.notesSubstitute:''}));
    return {format:VIEWER_FORMAT,app:APP_NAME,version:APP_REVISION,createdAt:new Date().toISOString(),preset,class:cls};
  }

  async function encryptedViewerPayload(password, preset) {
    const plain = JSON.stringify(viewerClassData(preset));
    return encryptTextWithSecret(plain, password, 'shared-viewer', { payloadKind: VIEWER_KIND, viewerFormat: VIEWER_FORMAT, readOnly: true, preset });
  }

  async function uploadViewerFile() {
    const password = String(node('sharedViewerPassword')?.value || '');
    const confirm = String(node('sharedViewerPasswordConfirm')?.value || '');
    const preset = String(node('sharedViewerPreset')?.value || 'substitute');
    const secret = DistrictIntegrationsV57.confirmedViewerPassword(password, confirm);
    const folderId = await ensureGoogleDriveAppFolder();
    const payload = await encryptedViewerPayload(secret, preset);
    const classPart = String(['room','anonymous'].includes(preset)?'room':activeClassName() || 'class').replace(/[^a-z0-9._ -]+/gi, '-').replace(/\s+/g, '-').slice(0, 50);
    const metadata = { name: `${classPart}-encrypted-viewer.json`, mimeType: 'application/json', parents: folderId ? [folderId] : undefined, appProperties: { app: GOOGLE_DRIVE_APP_PROPERTY, kind: VIEWER_KIND, encrypted: 'true', viewerFormat: VIEWER_FORMAT, appVersion: APP_REVISION } };
    if (!metadata.parents) delete metadata.parents;
    const { boundary, body } = googleDriveMultipartBody(metadata, payload, 'application/json');
    const response = await googleDriveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,capabilities(canEdit,canShare)', { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
    const created = await response.json();
    node('sharedViewerResult').textContent = `Created ${created.name || 'encrypted viewer file'}. Share it with Drive Viewer permission and send the password separately.`;
    setLiveStatusMessage('Separate encrypted viewer file created in Google Drive.');
    return created;
  }

  async function downloadEncryptedViewerHtml() {
    const password = String(node('sharedViewerPassword')?.value || '');
    const confirm = String(node('sharedViewerPasswordConfirm')?.value || '');
    const preset = String(node('sharedViewerPreset')?.value || 'substitute');
    const secret = DistrictIntegrationsV57.confirmedViewerPassword(password, confirm);
    const html = await DistrictIntegrationsV57.buildEncryptedReadOnlyHtml(secret, preset);
    downloadText(`${String(activeClassName() || 'class').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-encrypted-viewer.html`, html, 'text/html');
    setLiveStatusMessage('Encrypted view-only HTML downloaded. Send its password separately.');
  }

  async function tryOpenEncryptedViewerPayload(text, file = {}) {
    let parsed;
    try { parsed = JSON.parse(text); } catch (_) { return false; }
    if (parsed?.payloadKind !== VIEWER_KIND && parsed?.viewerFormat !== VIEWER_FORMAT) return false;
    const password = await requestEncryptionKey('This is an encrypted view-only classroom file. Enter its viewer password.');
    if (!password) throw new Error('Encrypted viewer load canceled.');
    const plain = await decryptTextEnvelope(parsed, password);
    const viewer = JSON.parse(plain);
    if (viewer?.format !== VIEWER_FORMAT || !viewer.class) throw new Error('The encrypted viewer file is not valid.');
    if(uiState.pageLocked||uiState.autoLockInProgress||uiState.loggingOut||uiState.visibilityMode)throw Error('Unlock the planner to open this file.');
    uiState.sharedViewerDocument = viewer;
    showViewerModal(viewer, file.name || 'Shared classroom view');
    return true;
  }

  function showViewerModal(viewer, sourceName) {
    const cls = viewer.class || {};
    const students = new Map((cls.students || []).map(student => [String(student.id), student]));
    const name = student => [student.nickname || student.firstName, student.lastName].filter(Boolean).join(' ');
    const assigned = id => students.get(String(id || ''));
    let room = '';
    if (cls.layoutMode === 'freeform') {
      const canvas = cls.freeformLayout?.canvas || { width: 1200, height: 760 };
      room = `<div class="shared-viewer-canvas" style="width:${Number(canvas.width) || 1200}px;height:${Number(canvas.height) || 760}px">${(cls.freeformLayout?.objects || []).map(object => `<div class="shared-viewer-object" style="left:${Number(object.x)||0}px;top:${Number(object.y)||0}px;width:${Number(object.width)||120}px;height:${Number(object.height)||80}px;transform:rotate(${Number(object.rotation)||0}deg)">${escapeHtml(assigned(object.assignedStudentId) ? name(assigned(object.assignedStudentId)) : object.label || object.type || 'Object')}</div>`).join('')}</div>`;
    } else {
      const cells = [];
      for (let row = 1; row <= Number(cls.rows || 1); row += 1) for (let col = 1; col <= Number(cls.cols || 1); col += 1) {
        const cell = cls.cells?.[`${row}-${col}`] || {};
        cells.push(`<div class="shared-viewer-cell ${escapeHtml(cell.type || 'empty')}">${escapeHtml(assigned(cell.assignedStudentId) ? name(assigned(cell.assignedStudentId)) : cell.label || cell.type || '')}</div>`);
      }
      room = `<div class="shared-viewer-grid" style="grid-template-columns:repeat(${Number(cls.cols)||1},minmax(90px,1fr))">${cells.join('')}</div>`;
    }
    const notes = (cls.students || []).filter(student => student.notesSubstitute).map(student => `<li><strong>${escapeHtml(name(student))}</strong><span>${escapeHtml(student.notesSubstitute)}</span></li>`).join('');
    node('sharedViewerModalTitle').textContent = `${cls.name || sourceName} · View only`;
    node('sharedViewerModalBody').innerHTML = `<div class="hint">This encrypted file is open in view-only mode. It cannot modify the planner or overwrite the Drive file.</div>${room}${notes ? `<section class="section"><h3>Substitute notes</h3><ul>${notes}</ul></section>` : ''}`;
    node('sharedViewerModal').classList.add('show');
    DialogManager.synchronize();
  }

  function driveMergeTimestamp(values, mode = 'latest') {
    const candidates = values
      .filter(value => value !== undefined && value !== null && String(value).trim())
      .map(value => ({ value: String(value), time: Date.parse(String(value)) }))
      .filter(item => Number.isFinite(item.time));
    if (!candidates.length) return values.find(value => value !== undefined && value !== null) ?? '';
    candidates.sort((a, b) => a.time - b.time);
    return (mode === 'earliest' ? candidates[0] : candidates[candidates.length - 1]).value;
  }

  function mergedDriveSaveIdentity(base = {}, local = {}, remote = {}, mergedDocument = null) {
    const identities = [base, local, remote].filter(value => value && typeof value === 'object' && !Array.isArray(value));
    const revisionNumber = Math.max(0, ...identities.map(value => Number(value.revisionNumber || 0)).filter(Number.isFinite));
    const mergedIdentity = {
      saveId: String(local?.saveId || remote?.saveId || base?.saveId || uid('save')),
      revisionNumber,
      parentRevision: Math.max(0, ...identities.map(value => Number(value.parentRevision || 0)).filter(Number.isFinite)),
      deviceId: String(local?.deviceId || remote?.deviceId || base?.deviceId || appDeviceId()),
      createdAt: driveMergeTimestamp(identities.map(value => value.createdAt), 'earliest') || new Date().toISOString(),
      modifiedAt: driveMergeTimestamp(identities.map(value => value.modifiedAt), 'latest') || new Date().toISOString(),
      contentHash: String(local?.contentHash || remote?.contentHash || base?.contentHash || '')
    };
    if (mergedDocument) {
      mergedIdentity.contentHash = hashString(stableJsonStringify({
        classes: mergedDocument.classes || [],
        activeClassId: mergedDocument.activeClassId || '',
        roomTemplates: mergedDocument.roomTemplates || [],
        collaborationAccess: mergedDocument.collaborationAccess || normalizeCollaborationAccess(null)
      }));
    }
    return mergedIdentity;
  }

  function resolveDriveMergeMetadata(path, base, local, remote) {
    if (path === '$.activeClassId') return { handled:true, value:local };
    if (path === '$.backupManifest') return { handled: true, value: undefined };
    if (path === '$.saveIdentity') return { handled: true, value: mergedDriveSaveIdentity(base, local, remote) };
    if (path === '$.exportedAt') return { handled: true, value: driveMergeTimestamp([base, local, remote], 'latest') };
    if (['$.pageSettings','$.preferences','$.roomTemplates','$.appSnapshots'].includes(path) && DriveWorkspaces.isShared()) {
      return { handled:true, value:cloneJsonValue(remote) };
    }
    if (path === '$.pageSettings' || path === '$.preferences') {
      return { handled: true, value: cloneJsonValue(local ?? remote ?? base) };
    }
    if (/\.updatedAt$/.test(path) || /\.modifiedAt$/.test(path)) {
      return { handled: true, value: driveMergeTimestamp([base, local, remote], 'latest') };
    }
    if (/\.createdAt$/.test(path) && !path.startsWith('$.appSnapshots')) {
      return { handled: true, value: driveMergeTimestamp([base, local, remote], 'earliest') };
    }
    return { handled: false, value: undefined };
  }

  function collaborationComparableDocument(documentValue) {
    const copy = cloneJsonValue(documentValue || {});
    if (!copy || typeof copy !== 'object' || Array.isArray(copy)) return copy;
    delete copy.exportedAt;
    delete copy.activeClassId;
    delete copy.saveIdentity;
    delete copy.backupManifest;
    delete copy.pageSettings;
    delete copy.preferences;
    if (DriveWorkspaces.isShared()) {
      delete copy.roomTemplates;
      delete copy.appSnapshots;
    }
    const stripGeneratedFields = value => {
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value)) {
        value.forEach(stripGeneratedFields);
        return;
      }
      delete value.updatedAt;
      Object.values(value).forEach(stripGeneratedFields);
    };
    stripGeneratedFields(copy);
    return copy;
  }

  function collaborationDocumentsEqual(left, right) {
    return stableJsonStringify(collaborationComparableDocument(left)) === stableJsonStringify(collaborationComparableDocument(right));
  }

  function finalizeMergedDriveDocument(documentValue, context = {}) {
    const merged = cloneJsonValue(documentValue || {});
    if (merged.classes?.length && !merged.classes.some(cls => cls.id === merged.activeClassId)) merged.activeClassId = merged.classes[0].id;
    delete merged.backupManifest;
    merged.exportedAt = driveMergeTimestamp([
      context.base?.exportedAt,
      context.local?.exportedAt,
      context.remote?.exportedAt,
      merged.exportedAt
    ], 'latest') || new Date().toISOString();
    merged.saveIdentity = mergedDriveSaveIdentity(
      context.base?.saveIdentity,
      context.local?.saveIdentity,
      context.remote?.saveIdentity,
      merged
    );
    return merged;
  }

  function mergeThreeWay(base, local, remote, path = '$', conflicts = [], choices = []) {
    const conflict = () => {
      const choice = choices[conflicts.length] === 'remote' ? 'remote' : 'local';
      conflicts.push({path, base:cloneJsonValue(base), local:cloneJsonValue(local), remote:cloneJsonValue(remote), choice});
      return cloneJsonValue(choice === 'remote' ? remote : local);
    };
    if (equal(local, remote)) return cloneJsonValue(local);
    const metadataResolution = resolveDriveMergeMetadata(path, base, local, remote);
    if (metadataResolution.handled) return cloneJsonValue(metadataResolution.value);
    if (equal(local, base)) return cloneJsonValue(remote);
    if (equal(remote, base)) return cloneJsonValue(local);
    if (Array.isArray(base) || Array.isArray(local) || Array.isArray(remote)) {
      const arrays = [base, local, remote].every(Array.isArray);
      const keyed = arrays && [base, local, remote].every(list => list.every(item => item && typeof item === 'object' && !Array.isArray(item) && item.id !== undefined));
      if (keyed) {
        const b = new Map(base.map(item => [String(item.id), item]));
        const l = new Map(local.map(item => [String(item.id), item]));
        const r = new Map(remote.map(item => [String(item.id), item]));
        const result = [];
        for (const id of new Set([...b.keys(), ...l.keys(), ...r.keys()])) {
          const merged = mergeThreeWay(b.get(id), l.get(id), r.get(id), `${path}[id=${id}]`, conflicts, choices);
          if (merged !== undefined) result.push(merged);
        }
        return result;
      }
      return conflict();
    }
    const objects = [base, local, remote].every(value => value && typeof value === 'object' && !Array.isArray(value));
    if (objects) {
      const result = {};
      for (const key of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])) {
        const merged = mergeThreeWay(base[key], local[key], remote[key], `${path}.${key}`, conflicts, choices);
        if (merged !== undefined) result[key] = merged;
      }
      return result;
    }
    return conflict();
  }

  async function readRemoteRevision(fileId) {
    const key = DriveWorkspaces.fileKey();
    const current = () => !uiState.pageLocked && !uiState.loggingOut && !uiState.driveOpening &&
      googleDriveConfig().fileId === fileId && key && DriveWorkspaces.fileKey() === key;
    if (!current()) throw Error('Reopen the classroom before checking changes.');
    const response = await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&alt=media`, { cache: 'no-store' }, false);
    const text = await readResponseTextWithinLimits(response, 'remote Google Drive save', IMPORT_LIMITS.saveBytes);
    let parsed = JSON.parse(text);
    const envelope = assertSupportedEncryptedEnvelope(parsed, 'remote Google Drive save');
    parsed = JSON.parse(await decryptTextEnvelope(envelope, key));
    validateImportDocument(parsed, 'remote Google Drive save');
    assertEnvelopePayloadCompatibility(envelope, parsed, 'remote Google Drive save');
    await verifyBackupManifest(parsed, 'remote Google Drive save');
    migrateLegacyGroupTerminologyDocument(parsed);
    assertSupportedSaveDocument(parsed, 'remote Google Drive save');
    if (!current()) throw Error('The open file changed. Check again.');
    return {remote:DriveWorkspaces.isTeam() ? ClassPrivacy.teamOnly(parsed) : parsed, encrypted:text};
  }

  async function inspectRemoteDriveChange(fileId = '') {
    const targetFileId = String(fileId || googleDriveConfig().fileId || '');
    if (!targetFileId) return { metadataOnly: false, remote: null, reference: null };
    const { remote, encrypted } = await readRemoteRevision(targetFileId);
    const base = uiState.sharedDriveBaseFileId === targetFileId && uiState.sharedDriveBaseDocument
      ? cloneJsonValue(uiState.sharedDriveBaseDocument)
      : null;
    const reference = base || workspaceDocument();
    return { metadataOnly: collaborationDocumentsEqual(reference, remote), remote, reference, encrypted };
  }

  // A legacy full planner may change its owner's settings without changing a
  // class. Keep that remote revision for the next upload, never in the UI.
  // Do not recapture driveLocalBase here, which could erase outstanding edits.
  function acceptMetadataOnly(inspection,fileId) {
    if (DriveWorkspaces.isShared() && inspection.metadataOnly && inspection.remote &&
        uiState.sharedDriveBaseFileId === fileId && googleDriveConfig().fileId === fileId &&
        !uiState.pageLocked && !uiState.driveOpening) {
      uiState.sharedDriveBaseDocument = cloneJsonValue(inspection.remote);
    }
  }

  // Individually valid edits can disagree in combination (e.g. one move per editor).
  // Validate all affected periods before any merge is imported or saved.
  function checkCombinedSeating(candidate,{local,remote}){
    const E=ClassroomEngine;
    for(const raw of candidate.classes){
      const cls=normalizeClassRecord(raw);
      const people=new Map(cls.students.map(s=>[s.id,s]));
      const room=cls.freeformLayout;
      const previous=[local,remote].map(d=>d.classes.find(c=>c.id===cls.id)).filter(Boolean);
      const seats=E.seats(room),occupied=seats.filter(s=>s.assignedStudentId);
      const ids=new Set(occupied.map(s=>s.assignedStudentId));
      if(people.size!==cls.students.length||occupied.length!==ids.size||occupied.some(s=>!people.has(s.assignedStudentId)))
        throw Error('Conflicting seats or enrollment in '+cls.name+'. Review student placement before merging.');
      for(const before of previous){
        if(!before.freeformLayout?.objects)continue;
        if(ClassroomState.compare(before.freeformLayout,room).locks)
          throw Error('The merge would move a locked item in '+cls.name+'. Review both seating charts.');
        ClassroomTeam.checkItems(room,before);
      }
      if(!ids.size)continue;
      const invalid=record=>{
        const {students,groups,zones,ruleOverrides}=record;
        const seats=E.rules({...record.freeformLayout,zones});
        const issues=evaluateCurrentRuleViolations({students,groups,zones,ruleOverrides,seats,includeUnseated:false});
        return new Set(issues.filter(issue=>issue.severity==='bad').map(issue=>issue.id));
      };
      const failures=invalid(cls);
      if(failures.size){
        const existing=previous.map(c=>invalid(normalizeClassRecord(c)));
        if([...failures].some(issue=>!existing.length||existing.some(before=>!before.has(issue))))
          throw Error('The merge would violate a current seat requirement in '+cls.name+'. Review seating and student needs.');
      }
    }
  }

  function fieldReview(conflict,index,context){
    const esc=escapeHtml;
    const path=conflict.path;
    const cls=context.local.classes.find(c=>path.startsWith('$.classes[id='+c.id+']'));
    const pupil=cls?.students.find(s=>path.includes('.students[id='+s.id+']'));
    const seat=cls?.freeformLayout?.objects?.find(o=>path.includes('.objects[id='+o.id+']'));
    const field=path.split('.').pop();
    const priorityLabels=field==='needPriority'?new Map(NeedPriority.options):null;
    const key=priorityLabels?'Seating priorities':field==='fillOrder'?'Seat fill order':field.includes('[')||field.includes(']')?'Record':field.replace(/([A-Z])/g,' $1').trim();
    const label=[cls?.name,pupil&&studentDisplay(pupil),seat&&(seat.label||seat.type),key].filter(Boolean).join(' · ');
    const sensitive=/notes|password|protected|sourceIdentifiers|accommodationHistory/i.test(path);
    const value=v=>{
      if(v===undefined)return 'Deleted';
      if(v===null||v==='')return 'Empty';
      if(sensitive)return 'Private value hidden';
      if(priorityLabels)return NeedPriority.normalize(v).map(k=>priorityLabels.get(k)).join(' → ');
      if(field==='fillOrder')return FillOrder.label(v);
      if(typeof v==='object')return Array.isArray(v)?v.length+' entries':'Record present';
      if(field==='assignedStudentId'){
        const s=cls?.students.find(p=>p.id===v);
        return s?studentDisplay(s):'Other student';
      }
      return String(v).slice(0,160);
    };
    return '<div class="drive-merge-conflict"><label>'+esc(label)+'<select data-merge-choice="'+index+'"><option value="local">Use my change</option><option value="remote">Use remote change</option></select></label>'+
      '<p style="overflow-wrap:anywhere">Original · '+esc(value(conflict.base))+'<br>Mine · '+esc(value(conflict.local))+'<br>Drive · '+esc(value(conflict.remote))+'</p></div>';
  }

  async function mergeRemoteDriveChanges(saveOptions = {}) {
    const fileId = googleDriveConfig().fileId;
    if (!fileId) throw new Error('No linked Google Drive file is available to merge.');
    assertCanWriteCurrentDriveFile();
    const base = uiState.sharedDriveBaseFileId === fileId && uiState.sharedDriveBaseDocument ? cloneJsonValue(uiState.sharedDriveBaseDocument) : null;
    if (!base) throw new Error('This tab does not have a base revision for three-way merge. Reload the Drive file, then retry.');
    const local = workspaceDocument();
    const originalBase = uiState.sharedDriveBaseDocument;
    const meta = await driveFileInfo(fileId);
    const { remote } = await readRemoteRevision(fileId);
    const latest = await driveFileInfo(fileId);
    if (!meta.md5Checksum || latest.md5Checksum !== meta.md5Checksum || !latest.capabilities?.canEdit ||
        uiState.pageLocked || uiState.driveOpening || uiState.visibilityMode || uiState.loggingOut ||
        googleDriveConfig().fileId !== fileId || uiState.sharedDriveBaseDocument !== originalBase ||
        !collaborationDocumentsEqual(local,workspaceDocument())) throw new Error('Changes detected during review. Review again.');
    assertCanWriteCurrentDriveFile();
    saveOptions = { ...saveOptions, expectedChecksum: meta.md5Checksum, mergeFileId: fileId };
    const conflicts = [];
    const merged = mergeThreeWay(base, local, remote, '$', conflicts);
    const mergeContext = { base, local, remote };
    if (!conflicts.length) return applyMergedDocument(merged, saveOptions, mergeContext);
    uiState.sharedDriveMergePending = { merged, conflicts, saveOptions, mergeContext };
    node('driveMergeConflictList').innerHTML='<p>'+conflicts.length+' overlapping edits. Check each selection before saving.</p>'+
      conflicts.map((conflict,index)=>fieldReview(conflict,index,mergeContext)).join('');
    node('driveMergeModal').classList.add('show');
    DialogManager.synchronize();
    return false;
  }

  async function applyMergedDocument(documentToApply, saveOptions = {}, mergeContext = {}) {
    const unchanged = () => !uiState.driveOpening && !uiState.loggingOut &&
      googleDriveConfig().fileId === saveOptions.mergeFileId && collaborationDocumentsEqual(mergeContext.local, workspaceDocument());
    if (!unchanged()||uiState.pageLocked||uiState.visibilityMode||!CrossTabCoordinator.canWrite({announce:false})) throw new Error('Local changes detected. Review again.');
    assertCanWriteCurrentDriveFile();
    checkCombinedSeating(documentToApply,mergeContext);
    const rollback = createHistorySnapshot();
    const previousBase = uiState.sharedDriveBaseDocument;
    let applied = false;
    try {
      const finalized = finalizeMergedDriveDocument(documentToApply, mergeContext);
      const manifested = await addBackupManifest(JSON.stringify(finalized, null, 2), 'all');
      const { parsed } = await parseSupportedPayloadText(manifested, 'merged Drive save');
      const latest = await driveFileInfo(saveOptions.mergeFileId);
      if (!unchanged() || !latest.capabilities?.canEdit || uiState.pageLocked || uiState.visibilityMode || latest.md5Checksum !== saveOptions.expectedChecksum) throw new Error('Changes detected during review. Review again.');
      assertCanWriteCurrentDriveFile();
      clearFreeformGeometrySession();
      if (DriveWorkspaces.isShared()) uiState.sharedDriveBaseDocument = mergeContext.remote;
      applied = true;
      importStateCore(JSON.stringify(parsed));
      const saved = await writeGoogleDriveSaveFile({ ...saveOptions, forceOverwrite: true, announce: true });
      if (!saved) throw new Error('The merged document could not be saved to Google Drive.');
      if (el('remoteDriveChangeBanner')) el('remoteDriveChangeBanner').hidden = true;
      resetDriveHistory();
      setLiveStatusMessage('Remote and local Google Drive changes were merged and saved.');
      return true;
    } catch (error) {
      if (applied && !uiState.pageLocked && !uiState.driveOpening && googleDriveConfig().fileId === saveOptions.mergeFileId) {
        if (uiState.sharedDriveBaseDocument === mergeContext.remote) uiState.sharedDriveBaseDocument = previousBase;
        if (collaborationDocumentsEqual(documentToApply, workspaceDocument())) restoreHistorySnapshot(rollback);
      }
      throw error;
    }
  }

  async function commitMergeChoices() {
    const pending = uiState.sharedDriveMergePending;
    if (!pending) return false;
    // Replay with the selected values. IDs can contain punctuation, and a
    // deletion must remove the array item rather than set a synthetic property.
    const choices = Array.from(node('driveMergeConflictList').querySelectorAll('[data-merge-choice]'), select => select.value);
    const { base, local, remote } = pending.mergeContext;
    pending.merged = mergeThreeWay(base, local, remote, '$', [], choices);
    node('driveMergeModal').classList.remove('show');
    uiState.sharedDriveMergePending = null;
    return applyMergedDocument(pending.merged, pending.saveOptions, pending.mergeContext);
  }

  function collaborationAreaForTarget(target) {
    if (!target) return '';
    if(target.closest('#todayModeModal')&&!target.closest('#closeTodayModeBtn'))return 'attendance';
    if (target.closest('#printOptionsModal,#printPreviewBanner,#printBtn,[data-v4-action="print"]')) return 'printing';
    if (target.closest('#settingsModal,#settingsBtn,#googleHubSettingsBtn')) return 'settings';
    if (target.closest('.class-manager,#v4ClassMenu')) return 'classes';
    if (target.closest('#sharedDriveModal,#openSharedDriveManagerBtn,#googleHubDriveShareBtn,.v4-share-dashboard')) return 'share';
    const saveAction = target.closest('[data-save-menu-action]')?.dataset.saveMenuAction || '';
    if (saveAction) {
      if (['safe-share','export-all','export-current','download-students','download-groups','download-rooms','download-package','drive-share-manager'].includes(saveAction)) return 'share';
      if (['save-primary','open-save-options','choose-linked-file','google-drive-save'].includes(saveAction)) return 'save';
      return 'classes';
    }
    if (target.closest('#saveLoadMenuBtn,#inlineSaveStatus')) return 'save';
    if (target.closest('.app,#v4WorkflowContext')) return String(document.body.dataset.workflow || 'setup');
    return '';
  }

  function blockCollaborationInteraction(event, area, mode) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const label = COLLABORATION_AREA_LABELS[area] || 'This area';
    setLiveStatusMessage(mode === 'none'
      ? `${label} is hidden by your collaborator interface profile.`
      : `${label} is view only for your collaborator account.`);
  }

  function readOnlySafeTarget(target, area) {
    if (target.closest('[data-help-nav],[data-guided-start],summary,.hint-close,[data-dialog-close],.v41-section-toggle,.v41-panel-toggle,[role="tab"],.side-tab')) return true;
    if (target.matches('input[type="search"]') || target.closest('label')?.querySelector?.('input[type="search"]') === target) return true;
    if (area === 'setup' && target.closest('#classSetupMobileSectionSelect,[data-class-setup-section],#classSetupRequirementsStudentsBtn,#toggleClassSetupHeaderBtn,#setupRoom,#setupNext,#classSetupTopContinueBtn')) return true;
    if(area==='printing'||area==='attendance'&&target.closest('#todaySearch'))return true;
    if (area === 'review' && target.closest('#printOptionsModal,#printPreviewBanner,#printBtn,[data-v4-action="print"],#analyzeBtn')) return true;
    if (area === 'share' && !target.closest('[data-drive-write-action],[data-share-role],[data-collaboration-preset],[data-collaboration-capability],[data-remove-permission],[data-save-interface-policy]')) return true;
    if (area === 'classes' && target.closest('#classSelect')) return true;
    if (area === 'settings' && target.closest('#closeSettingsBtn,[data-settings-page],.settings-page-tab')) return true;
    return false;
  }

  function readOnlyMutationTarget(target) {
    return target.closest('button,input:not([type="search"]),select,textarea,[contenteditable="true"],[draggable="true"],.cell,.freeform-object,.student-card,.group-card,.zone-list-card,[data-seat-id],[data-cell-key]');
  }

  function readOnlyInteractionGuard(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const isReader = uiState.googleDriveAccessRole === 'reader';
    const policy = uiState.sharedDriveInterfacePolicy;
    if (!isReader && (!policy || policy.preset === 'full')) return;
    const workflowButton = target.closest('.v4-workflow-step[data-workflow]');
    if (workflowButton) {
      const mode = currentInterfaceMode(workflowButton.dataset.workflow);
      if (mode === 'none') blockCollaborationInteraction(event, workflowButton.dataset.workflow, mode);
      return;
    }
    const area = collaborationAreaForTarget(target);
    if (event.type === 'keydown') {
      const key = String(event.key || '').toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === 's' && !currentUserCanEdit('save')) return blockCollaborationInteraction(event, 'save', currentInterfaceMode('save'));
      if ((event.ctrlKey || event.metaKey) && key === 'p' && currentInterfaceMode('printing') === 'none') return blockCollaborationInteraction(event, 'review', 'none');
      if (!area) return;
      const mode = currentInterfaceMode(area);
      if (mode === 'none') return blockCollaborationInteraction(event, area, mode);
      if (!isReader && mode === 'edit') return;
      if (readOnlySafeTarget(target, area) || ['tab', 'escape'].includes(key)) return;
      if (readOnlyMutationTarget(target) || (event.ctrlKey || event.metaKey || event.altKey)) blockCollaborationInteraction(event, area, 'view');
      return;
    }
    if (!area) return;
    const mode = currentInterfaceMode(area);
    if (mode === 'none') return blockCollaborationInteraction(event, area, mode);
    if (!isReader && mode === 'edit') return;
    if (readOnlySafeTarget(target, area)) return;
    if (readOnlyMutationTarget(target)) blockCollaborationInteraction(event, area, 'view');
  }

  function appendMarkup() {
    const style = document.createElement('style');
    style.textContent = `.shared-drive-modal{max-width:min(980px,96vw)}.shared-drive-howto{margin-bottom:10px;padding:10px 12px;border:1px solid #bfdbfe;border-radius:12px;background:#eff6ff;color:#1e3a8a;font-size:12px;line-height:1.4}.shared-drive-howto strong{color:#172554}.shared-drive-howto ol{margin:6px 0;padding-left:20px}.shared-drive-howto p{margin:6px 0 0}#sharedDriveModal .modal{width:min(860px,96vw)}
    #sharedDriveModal :is(.section,.field,.button-row,.row,details,select,input,textarea){min-width:0;max-width:100%}
    #sharedDriveModal .row{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))}
    #sharedDriveModal .button-row{flex-wrap:wrap}
    #sharedDriveModal .modal-body{overflow-wrap:anywhere}
    #sharedDriveModal summary{cursor:pointer;font-weight:700}
    #sharedDriveModal .shared-drive-permission-list{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
    .shared-drive-permission-row{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:10px;border:1px solid var(--border);border-radius:10px}
    .shared-drive-permission-identity,.shared-drive-permission-controls{display:grid;grid-template-columns:minmax(0,1fr);gap:6px}
    .shared-drive-permission-identity span{font-size:12px;color:var(--muted)}
    .shared-drive-capability-details{border:1px solid var(--border);border-radius:10px;padding:10px}
    #sharedDriveModal .shared-drive-capability-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,265px),1fr));gap:12px 18px;margin-top:12px}
    #sharedDriveModal .shared-drive-capability-row{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-end;gap:5px;margin:0;text-transform:none;letter-spacing:0;font-size:13px;line-height:1.35}
    #sharedDriveModal .shared-drive-capability-row select{width:100%;margin:0}
    #driveLinkRow{margin:10px 0}
    #sharedDriveModal #sharedDriveLink{flex:1 1 220px;cursor:pointer;color:#124f84;text-decoration:underline;text-overflow:ellipsis}
    #driveLinkResult:not(:empty){margin-top:6px;font-size:13px}
    #driveInviteResult:not(:empty){margin:8px 0;padding:10px;border-left:4px solid #197964;background:#eaf9f4;color:#104a42}
    #driveInviteResult[data-error=true]{background:#fff1ec;color:#8a3014;border-color:#bc451d}
    #sharedDriveModal .drive-share-pair,#driveClassCopy .drive-share-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,215px),1fr));gap:10px;align-items:end}
    #sharedDriveModal .drive-share-pair>*,#driveClassCopy .drive-share-pair>*{min-width:0;margin:0}
    #sharedDriveModal #driveInviteForm,#driveClassCopy[open],#driveCopyInvite{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;overflow-wrap:anywhere}
    #sharedDriveModal :is(#driveInviteForm,#sharedDriveHowTo)>*,#driveClassCopy :is(p,label){margin:0}
    #sharedDriveModal :is(#driveInviteForm,#sharedDriveHowTo) label,#driveClassCopy label{text-transform:none;letter-spacing:0;font-size:13px}
    #driveClassCopy :is(input,select){min-width:0;max-width:100%}
    #driveClassCopy :is(input:not([type=checkbox]),select){width:100%;margin-top:5px}
    #sharedDriveModal .shared-drive-howto{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
    #sharedDriveModal #driveInviteScope{flex:1 1 275px;min-width:0;font-size:13px}
    #sharedDriveModal :is(#driveInviteForm,#driveLinkRow) .button-row{padding:0}
    #driveClassCopy :is(#copyOptions,#driveCopyInvite){padding:12px;border-radius:10px;border:1px solid #b9cde3;background:#f2f7fd;color:#193c5e}
    #driveClassCopy summary{cursor:pointer;font-weight:700}
    #driveClassCopy #copyOptions[open]>*+*{margin-top:10px}
    #drivePollingModal.drive-copy-only .modal-body>:not(#driveClassCopy),#drivePollingModal.drive-copy-only #driveClassCopy>summary,
    #sharedDriveModal [hidden],#driveClassCopy [hidden]{display:none!important}
    #sharedDriveModal #sharedDriveStatus:empty,#driveClassCopy p:empty{display:none}
    .shared-viewer-grid{display:grid;gap:8px}.shared-viewer-cell,.shared-viewer-object{box-sizing:border-box;border:1px solid var(--border);border-radius:10px;background:#fff;padding:8px;display:grid;place-items:center;text-align:center;min-height:72px}.shared-viewer-cell.seat{background:#dbeafe}.shared-viewer-canvas{position:relative;background:#fff;border:1px solid var(--border);overflow:auto}.shared-viewer-object{position:absolute}.drive-merge-conflict{display:grid;gap:7px;padding:9px;border:1px solid #fed7aa;border-radius:10px;background:#fffbeb}.drive-merge-conflict pre{max-height:180px;overflow:auto;white-space:pre-wrap;font-size:11px}.shared-drive-permission-identity{display:grid;gap:3px;min-width:0}.shared-drive-permission-controls{display:grid;gap:7px;min-width:min(520px,100%)}.shared-drive-capability-details{border:1px solid var(--border);border-radius:10px;background:#f8fafc;padding:7px}.shared-drive-capability-details summary{cursor:pointer;font-size:11px;font-weight:850;color:var(--text)}.shared-drive-capability-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px;margin-top:8px}.shared-drive-capability-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(108px,140px);gap:7px;align-items:center;margin:0;padding:5px 0;border-bottom:1px solid rgba(148,163,184,.22);text-transform:none;letter-spacing:0}.shared-drive-capability-row span{font-size:11px;color:var(--text);font-weight:750}.shared-drive-capability-row select{min-width:0}.collaboration-access-banner{position:fixed;left:50%;bottom:14px;z-index:38800;transform:translateX(-50%);max-width:min(720px,calc(100vw - 28px));padding:9px 12px;border:1px solid #bfdbfe;border-radius:12px;background:#eff6ff;color:#1e3a8a;box-shadow:0 12px 34px rgba(15,23,42,.22);font-size:12px;font-weight:800}.collaboration-access-banner[hidden]{display:none}body[data-drive-access-role="reader"] [data-drive-write-action]{display:none!important}.drive-read-only-banner{position:fixed;left:50%;bottom:14px;z-index:39000;transform:translateX(-50%);max-width:min(680px,calc(100vw - 28px));padding:9px 12px;border:1px solid #f2ca83;border-radius:12px;background:#fffbeb;color:#7c2d12;box-shadow:0 12px 34px rgba(15,23,42,.22);font-size:12px;font-weight:800}.drive-read-only-banner[hidden]{display:none}body[data-drive-access-role="reader"] .app button,body[data-drive-access-role="reader"] .app input,body[data-drive-access-role="reader"] .app select,body[data-drive-access-role="reader"] .app textarea,body[data-drive-access-role="reader"] .app [draggable="true"]{cursor:not-allowed}`;
    document.head.appendChild(style);
    document.body.insertAdjacentHTML('beforeend', `<div id="sharedDriveModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sharedDriveTitle"><div class="modal shared-drive-modal"><div class="panel-header"><div><span class="v44-modal-eyebrow">Google Drive</span><h2 id="sharedDriveTitle">Share and collaborate</h2></div><div class="button-row"><button id="sharedDriveGuideBtn" type="button" class="tiny ghost" data-guided-start="drive-collaboration" data-guided-mode="explain">Guide me</button><button id="closeSharedDriveBtn" type="button" class="tiny secondary">Close</button></div></div><div class="modal-body"><div id="sharedDriveHowTo" class="shared-drive-howto">
          <strong id="driveInviteScope"></strong>
          <button id="driveCopyFromManager" type="button" class="secondary">Share a separate copy</button>
        </div>
        <section class="section" id="driveInviteForm">
          <h3>Invite to this workspace</h3>
          <div class="field"><label for="sharedDriveEmail">Google account email</label>
            <input id="sharedDriveEmail" type="email" autocomplete="off" placeholder="teacher@example.org">
          </div>
          <div class="drive-share-pair">
            <label>Google Drive role<select id="sharedDriveRole"><option value="reader">Viewer</option><option value="writer">Editor</option></select></label>
            <label>Planner tools<select id="sharedDriveInterfacePreset">${presetOptionsMarkup("reviewer")}</select></label>
          </div>
          <details class="shared-drive-capability-details"><summary>Message, expiration and custom tool access</summary>
            <div class="field"><label for="sharedDriveMessage">Optional message for Google notification</label>
              <textarea id="sharedDriveMessage" rows="2" placeholder="Open Print &amp; share → Open a shared classroom."></textarea>
            </div>
            <label>Optional access expiration (local time)<input type="datetime-local" id="inviteExpiry"></label>
            <p>Tool settings limit what people can change in the planner. Anyone with the file and password can read its contents.</p>
            <div id="sharedDriveCapabilityGrid" class="shared-drive-capability-grid"></div>
          </details>
          <label class="checkline"><input id="sharedDriveNotify" type="checkbox" checked> Send Google notification</label>
          <p id="driveInviteDisclosure"></p>
          <button id="addSharedDrivePermissionBtn" type="button" data-drive-write-action>Invite</button>
        </section>
        <div id="driveInviteResult" role="status" aria-live="polite"></div><div id="driveLinkRow" hidden><div class="button-row"><input type="text" aria-label="Shared Drive file link" id="sharedDriveLink" readonly title="Click to copy the Drive file link"><button id="copySharedDriveLinkBtn" type="button" class="secondary">Copy Drive link</button></div><div id="driveLinkResult" role="status"></div></div><section class="section" id="sharedDriveAccess">
          <div class="button-row"><h3>People with access</h3><span id="sharedDriveRoleBadge" class="pill">Role unknown</span>
            <button id="refreshSharedDriveBtn" type="button" class="secondary">Refresh access</button>
          </div>
          <p id="sharedDriveStatus" class="hint"></p><div class="hint mini">Change a person's role here or remove access. Removing access does not recall a file the person already downloaded or printed.</div><div id="sharedDrivePermissionList" class="shared-drive-permission-list"></div></section><details class="section"><summary>Create a separate encrypted viewer</summary><div class="field"><label for="sharedViewerPreset">Viewer profile</label><select id="sharedViewerPreset"><option value="substitute">Substitute chart and substitute notes</option><option value="student">Student-facing names only</option><option value="anonymous">Anonymous numbered chart</option><option value="room">Room layout only</option></select></div><div class="row"><div class="field"><label for="sharedViewerPassword">Viewer password <small>(8 minimum, longer recommended)</small></label><input id="sharedViewerPassword" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD_LENGTH}" maxlength="256"></div><div class="field"><label for="sharedViewerPasswordConfirm">Confirm</label><input id="sharedViewerPasswordConfirm" type="password" autocomplete="new-password" minlength="${MIN_PASSWORD_LENGTH}" maxlength="256"></div></div><div class="button-row"><button id="createDriveViewerFileBtn" type="button" data-drive-write-action>Create in Drive</button><button id="downloadEncryptedViewerHtmlBtn" type="button" class="secondary">Download encrypted HTML</button></div><p id="sharedViewerResult" class="muted">Use this for a stable read-only copy, not collaborative editing. Send the password through another channel.</p></details><details id="ownershipPanel" hidden><summary>Transfer classroom ownership</summary><p>Changing ownership of <strong id="ownershipName"></strong> transfers every class and saved record in this file. To copy just this class, use Work together in Drive → Create a separate file for this class.</p><ol><li>Make an encrypted backup. Review the recipient and their access before proceeding.</li><li>Open the file in Google Drive. In Share, choose the eligible editor and select Transfer ownership if available. Complete the confirmation in Drive.</li><li>Use Refresh to check permissions after the change. Share the file password separately with the approved recipient.</li></ol><a id="ownershipDrive" target="_blank" rel="noopener noreferrer">Open the file in Google Drive</a></details></div></div></div><div id="sharedViewerModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sharedViewerModalTitle"><div class="modal shared-drive-modal"><div class="panel-header"><h2 id="sharedViewerModalTitle">Shared classroom view</h2><button id="closeSharedViewerBtn" type="button" class="tiny secondary">Close</button></div><div id="sharedViewerModalBody" class="modal-body"></div></div></div><div id="driveMergeModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="driveMergeTitle"><div class="modal shared-drive-modal"><div class="panel-header"><h2 id="driveMergeTitle">Resolve Drive merge conflicts</h2><button id="cancelDriveMergeBtn" type="button" class="tiny secondary">Cancel</button></div><div class="modal-body"><div class="hint">Non-conflicting local and remote classroom changes were merged automatically. Save timestamps, revision hashes, backup manifests, and record update times are resolved automatically and are never presented as classroom conflicts. Choose which value wins only for genuine overlapping edits.</div><div id="driveMergeConflictList" class="list" style="margin-top:10px"></div><div class="button-row" style="margin-top:10px"><button id="commitDriveMergeBtn" type="button">Merge and save</button></div></div></div></div>`);
  }

  function scopeKey(){
    return hashString(JSON.stringify(state.classes.map(cls=>[cls.id,cls.name,!!cls.archived])));
  }
  function bindShareScope(file){
    const form=node('driveInviteForm');
    form.dataset.file=file;
    form.dataset.scope=scopeKey();
    const count=state.classes.length;
    node('driveInviteScope').textContent=(file ? googleDriveConfig().fileName||'Current file' : 'New Drive workspace')+
      ' · '+count+' classroom'+(count===1?'':'s')+' · '+state.classes.map(c=>c.name+(c.archived?' (archived)':'')).join(', ');
    node('driveInviteDisclosure').textContent=(file?'':'This saves all classes to Drive now and makes Drive the save location. Your email appears in the filename. ')+
      'The password unlocks the entire file, including notes and history. Send it separately. To keep your password private, share a separate copy instead.';
    node('sharedDriveAccess').hidden=!file;
    node('addSharedDrivePermissionBtn').textContent=file?'Invite to workspace':'Save and invite to workspace';
    node('driveCopyFromManager').hidden=!ClassPrivacy.mayCopy();
  }
  function openManager() {
    resetOwnership();
    displayDriveLink();
    if (!inviting) {
      inviteMessage('');
      const form = node('driveInviteForm');
      const file = googleDriveConfig().fileId;
      if (form.dataset.file !== file) {
        node('sharedDriveNotify').checked=true;
        node('driveInviteForm').querySelector('details').open=false;
        node('sharedDriveEmail').value = node('inviteExpiry').value = node('sharedDriveMessage').value = '';
        node('sharedDriveRole').value = 'reader';
        node('sharedDriveInterfacePreset').value = 'reviewer';
        renderAddPermissionControls();
      }
      form.dataset.session=uid('share');
      bindShareScope(file);
    }
    node('sharedDrivePermissionList').textContent = 'Checking permissions…';
    node('sharedDriveModal')?.classList.add('show');
    DialogManager.synchronize();
    if (!googleDriveConfig().fileId) return;
    void listPermissions().catch(error => { node('sharedDrivePermissionList').textContent = error.message; node('sharedDriveStatus').textContent = error.message; });
  }

  function installEntryPoint() {
    const saveMenu = node('saveLoadMenu');
    if (saveMenu && !saveMenu.querySelector('[data-save-menu-action="drive-share-manager"]')) saveMenu.insertAdjacentHTML('beforeend', '<button type="button" data-save-menu-action="drive-share-manager">Share Drive Save with People...</button>');
  }

  function installEvents() {
    node('openSharedDriveManagerBtn')?.addEventListener('click', openManager);
    node('googleHubDriveShareBtn')?.addEventListener('click', openManager);
    node('closeSharedDriveBtn')?.addEventListener('click', () => { node('sharedDriveModal')?.classList.remove('show'); DialogManager.synchronize(); });
    node('driveCopyFromManager').addEventListener('click',()=>{
      if(inviting || !ClassPrivacy.mayCopy())return;
      node('closeSharedDriveBtn').click();
      DrivePollingV66.openCopy();
    });
    node('refreshSharedDriveBtn')?.addEventListener('click', async () => {
      if (inviting) return;
      inviteMessage('');
      try { await listPermissions(true); }
      catch(error) { inviteMessage(error.message,true); }
    });
    node('addSharedDrivePermissionBtn')?.addEventListener('click', submitInvitation);
    node('createDriveViewerFileBtn')?.addEventListener('click', () => void uploadViewerFile().catch(error => { node('sharedViewerResult').textContent = error.message; }));
    node('downloadEncryptedViewerHtmlBtn')?.addEventListener('click', () => void downloadEncryptedViewerHtml().catch(error => { node('sharedViewerResult').textContent = error.message; }));
    node('copySharedDriveLinkBtn').addEventListener('click', copyDriveLink);
    node('sharedDriveLink').addEventListener('click', copyDriveLink);
    node('sharedDriveRole')?.addEventListener('change', () => { const preset = node('sharedDriveRole').value === 'reader' ? 'reviewer' : 'full'; if (node('sharedDriveInterfacePreset')) node('sharedDriveInterfacePreset').value = preset; renderAddPermissionControls(); });
    node('sharedDriveInterfacePreset')?.addEventListener('change', event => {
      if (event.target.value==='custom') {
        node('driveInviteForm').querySelector('details').open=true;
        return;
      }
      applyPresetToCapabilityContainer(node('sharedDriveCapabilityGrid'), event.target.value, node('sharedDriveRole')?.value === 'reader' ? 'reader' : 'writer');
    });
    node('sharedDriveCapabilityGrid').addEventListener('change',()=>{node('sharedDriveInterfacePreset').value='custom';});
    node('sharedDrivePermissionList')?.addEventListener('change', event => {
      const roleSelect = event.target.closest('[data-share-role]');
      const presetSelect = event.target.closest('[data-collaboration-preset]');
      const row = event.target.closest('[data-permission-row]');
      if (roleSelect) void updatePermission(roleSelect.dataset.shareRole, roleSelect.value, row).catch(error => { node('sharedDriveStatus').textContent = error.message; void listPermissions().catch(() => {}); });
      if (presetSelect && row) applyPresetToCapabilityContainer(row.querySelector('[data-collaboration-grid]'), presetSelect.value, row.querySelector('[data-share-role]')?.value === 'reader' ? 'reader' : 'writer');
      if (event.target.closest('[data-collaboration-capability]') && row) {
        const preset = row.querySelector('[data-collaboration-preset]');
        if (preset) preset.value = 'custom';
      }
    });
    node('sharedDrivePermissionList')?.addEventListener('click', event => {
      const button = event.target.closest('[data-remove-permission]');
      const savePolicyButton = event.target.closest('[data-save-interface-policy]');
      const row = event.target.closest('[data-permission-row]');
      if (button) showInAppConfirm('Remove this collaborator from the Google Drive file?', () => void removePermission(button.dataset.removePermission).catch(error => { node('sharedDriveStatus').textContent = error.message; }), { title: 'Remove Drive Access', confirmText: 'Remove Access', cancelText: 'Cancel', danger: true });
      if (savePolicyButton) void saveInterfacePolicy(savePolicyButton.dataset.saveInterfacePolicy, row).catch(error => { node('sharedDriveStatus').textContent = error.message; });
    });
    node('closeSharedViewerBtn')?.addEventListener('click', () => { node('sharedViewerModal')?.classList.remove('show'); uiState.sharedViewerDocument = null; DialogManager.synchronize(); });
    node('commitDriveMergeBtn')?.addEventListener('click', () => void commitMergeChoices().catch(error => setLiveStatusMessage(`Drive merge failed: ${error.message}`)));
    node('cancelDriveMergeBtn')?.addEventListener('click', () => { node('driveMergeModal')?.classList.remove('show'); uiState.sharedDriveMergePending = null; DialogManager.synchronize(); });
    ['click','change','input','pointerdown','dragstart','drop','contextmenu','keydown'].forEach(type => document.addEventListener(type, readOnlyInteractionGuard, true));
  }

  function install() {
    if (installed) return;
    installed = true;
    appendMarkup();

    renderAddPermissionControls();
    installEntryPoint();
    installEvents();
    applyDriveCapabilities(uiState.googleDriveCapabilities);
    restoreCurrentDriveUser();
    void refreshCurrentUserAccess(false);
  }

  return Object.freeze({
    install,
    openManager,
    offerCopyInvite,resetCopyInvite,inviteCopy,openCreatedCopy,copyTeamLink,
    applyDriveCapabilities,
    assertCanWriteCurrentDriveFile,
    captureBaseDocument,
    matchesLocalBase,
    captureBaseFromCurrent,
    tryOpenEncryptedViewerPayload,
    inspectRemoteDriveChange,
    acceptMetadataOnly,
    mergeRemoteDriveChanges,
    mergeThreeWay,
    checkCombinedSeating,
    finalizeMergedDriveDocument,
    collaborationDocumentsEqual,
    viewerClassData,
    encryptedViewerPayload,
    fetchCurrentDriveUser,refreshCurrentUserAccess,
    currentInterfaceMode,
    currentUserCanEdit,
    applyInterfacePolicy,
    collaborationPolicy
  });
})();

