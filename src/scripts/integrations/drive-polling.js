window.DrivePollingV66 = (() => {
  const STORAGE_KEY = 'classroom-seating-planner-drive-polling-v1';
  let installed = false;
  let timer = null;
  let checking = false;
  let settings = { enabled: false, minutes: 5 };

  function loadSettings() {
    try {
      const parsed = JSON.parse(safeStorageGet('localStorage', STORAGE_KEY) || '{}');
      settings = {
        enabled: Boolean(parsed.enabled),
        minutes: [2, 5, 10, 15, 30].includes(Number(parsed.minutes)) ? Number(parsed.minutes) : 5
      };
    } catch {
      settings = { enabled: false, minutes: 5 };
    }
    return settings;
  }

  function saveSettings() {
    safeStorageSet('localStorage', STORAGE_KEY, JSON.stringify(settings));
  }

  function ensureBanner() {
    let banner = el('remoteDriveChangeBanner');
    if (banner) return banner;
    banner = document.createElement('section');
    banner.id = 'remoteDriveChangeBanner';
    banner.className = 'remote-drive-change-banner no-print';
    banner.hidden = true;
    banner.innerHTML = `
      <div><strong>Remote Google Drive changes are available</strong><span id="remoteDriveChangeText">Another editor saved a newer copy.</span></div>
      <div class="button-row"><button id="reviewRemoteDriveChangeBtn" type="button">Review and merge</button><button id="dismissRemoteDriveChangeBtn" class="secondary" type="button">Dismiss</button></div>`;
    document.body.appendChild(banner);
    el('reviewRemoteDriveChangeBtn')?.addEventListener('click', async () => {
      try {
        banner.hidden = true;
        await SharedDriveCollaborationV64.mergeRemoteDriveChanges({ reason: 'polling-merge' });
      } catch (error) {
        setLiveStatusMessage(`Remote changes could not be merged: ${error.message}`);
        SharedDriveCollaborationV64.openManager();
      }
    });
    el('dismissRemoteDriveChangeBtn')?.addEventListener('click', () => { banner.hidden = true; });
    return banner;
  }

  function appendLedger(type, summary) {
    state.collaborationAccess = normalizeCollaborationAccess(state.collaborationAccess);
    const user = uiState.googleDriveUser || {};
    const entry = {
      id: uid('collab-log'),
      type: String(type || 'activity').slice(0, 60),
      summary: String(summary || '').slice(0, 500),
      deviceId: appDeviceId(),
      email: String(user.emailAddress || '').slice(0, 200),
      displayName: String(user.name || user.displayName || '').slice(0, 120),
      workflow: document.body.dataset.workflow || 'setup',
      activeClassId: state.activeClassId,
      createdAt: new Date().toISOString()
    };
    state.collaborationAccess.changeLedger = [...(state.collaborationAccess.changeLedger || []), entry].slice(-80);
    state.collaborationAccess.updatedAt = entry.createdAt;
    renderLedger();
    return entry;
  }

  function updatePresence({ recordActivity = true } = {}) {
    state.collaborationAccess = normalizeCollaborationAccess(state.collaborationAccess);
    const user = uiState.googleDriveUser || {};
    state.collaborationAccess.presence = {
      deviceId: appDeviceId(),
      email: String(user.emailAddress || '').slice(0, 200),
      displayName: String(user.name || user.displayName || '').slice(0, 120),
      workflow: document.body.dataset.workflow || 'setup',
      activeClassId: state.activeClassId,
      updatedAt: new Date().toISOString()
    };
    state.collaborationAccess.updatedAt = new Date().toISOString();
    if (recordActivity) appendLedger('editing-notice', 'Recorded an editing notice for the shared planner.');
  }

  function renderLedger() {
    const target = el('driveCollaborationLedger');
    if (!target) return;
    const access = normalizeCollaborationAccess(state.collaborationAccess);
    const entries = [...(access.changeLedger || [])].slice(-20).reverse();
    if (!entries.length) {
      target.innerHTML = '<p class="muted">No collaboration activity has been recorded yet.</p>';
      return;
    }
    target.innerHTML = entries.map(entry => {
      const who = entry.displayName || entry.email || (entry.deviceId ? 'Another device' : 'This planner');
      const when = entry.createdAt ? new Date(entry.createdAt).toLocaleString() : 'Unknown time';
      return `<div class="planning-history-item"><strong>${escapeHtml(entry.summary || entry.type)}</strong><span>${escapeHtml(who)} · ${escapeHtml(when)}</span></div>`;
    }).join('');
  }

  // Live mode belongs to the file opened in this tab. Never inherit it from a save.
  let liveId = '';
  let lastBeat = 0;
  let sequence = 0;
  let lastEdit = '';
  let pointerDown = false;
  const presenceKey = 'cp8_' + crypto.getRandomValues(new Uint32Array(2)).join('');
  const interval = 15000;

  function isLive(id = googleDriveConfig().fileId) {
    return !!liveId && liveId === id && pageSettings().preferredStorage === 'googleDrive';
  }

  function report(message) {
    uiState.driveTeamStatus = message;
    for (const id of ['driveTeamActivity', 'driveTeamDetails']) {
      if (el(id)) el(id).textContent = message;
    }
  }

  function leave() {
    sequence++;
    liveId = '';
    lastBeat = 0;
    lastEdit = '';
    ensureBanner().hidden = true;
    report('');
    window.Classroom?.refresh();
    schedule();
  }

  function join(file, enabled) {
    leave();
    if (!file.keepGroup) uiState.driveFileGroup = driveFileGroup(file);
    if (enabled && file.id && file.id === uiState.sharedDriveBaseFileId) {
      liveId = file.id;
      report('Checking for editors…');
      schedule();
      const ticket = sequence;
      setTimeout(() => { if (ticket === sequence) void checkNow({ announce: false }); }, 1500);
    }
    window.Classroom?.refresh();
  }

  async function showEditors(meta) {
    const now = Date.now();
    const changes = {};
    const others = [];
    for (const [key, value] of Object.entries(meta.appProperties || {})) {
      if (!/^cp8_\d+$/.test(key)) continue;
      const [time, tool, name] = String(value).split('|');
      if (Number(time) < now - 90000 || Number(time) > now + 90000 || !Number.isFinite(Number(time))) {
        changes[key] = null;
      } else if (key !== presenceKey) others.push([name, tool].filter(Boolean).join(' · '));
    }
    const summary = [others.length ? others.join(', ') : 'No other active editors', lastEdit].filter(Boolean).join(' · ');
    report(summary);
    const activity=el('driveTeamActivity');
    if(activity) {
      activity.replaceChildren();
      for(const person of others){
        const chip=document.createElement('span');
        chip.style.cssText='display:block;font-weight:bold;color:'+ClassroomTeam.color(person.split(' · ')[0]);
        chip.textContent='● '+person;
        activity.append(chip);
      }
      activity.append(lastEdit);
    }
    if (document.hidden || !meta.capabilities?.canEdit || !SharedDriveCollaborationV64.currentUserCanEdit('save') || now - lastBeat < 40000) return;
    const name = Array.from(uiState.googleDriveUser?.displayName || 'Editor').slice(0, 14).join('').replace(/\|/g, ' ');
    const tool = document.querySelector('.cp-rail [aria-current="page"]')?.dataset.cp?.replace('nav-', '') || document.body.dataset.workflow || 'planner';
    const seat=ClassroomEngine.seats(state.freeformLayout).findIndex(s=>s.assignedStudentId&&s.assignedStudentId===el('editStudentOriginalId')?.value);
    const focus=el('studentEditModal')?.classList.contains('show')?(seat<0?'student':'seat '+(seat+1)):el('classroomHub')?'discussion':tool;
    changes[presenceKey] = [now, focus.slice(0, 14), name].join('|');
    try {
      await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(meta.id)}?supportsAllDrives=true&fields=id`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appProperties: changes })
      }, false);
      if (isLive(meta.id)) lastBeat = now;
    } catch {
      if (isLive(meta.id)) report(summary + ' · Could not share your presence');
    }
  }

  function describeEdits(base, remote) {
    const sections = new Set();
    if (base.classes.length !== remote.classes.length) sections.add('classes');
    for (const cls of remote.classes) {
      const old = base.classes.find(c => c.id === cls.id);
      if (!old) { sections.add('classes'); continue; }
      const known=new Set((old.teamLog||[]).map(e=>e.id));
      const discussions=(cls.teamLog||[]).filter(e=>e.target&&!known.has(e.id));
      if(discussions.length)sections.add(discussions.some(e=>e.text.startsWith('Suggestion'))?'new suggestion in Team activity':'new team comment');
      for (const [key, label] of Object.entries({ daily:'jobs and participation',itemHolds:'item reservations',bell:'schedule',roomRevision:'room revision',students:'student details', groups:'groups', cells:'seats', freeformLayout:'room layout', todaySession:'attendance', name:'class name', seatingPlans:'plans' })) {
        if (stableJsonStringify(old[key] ?? null) !== stableJsonStringify(cls[key] ?? null)) sections.add(label);
      }
    }
    return [...sections].join(', ') || 'classroom data';
  }

  function editing() {
    return !!el('classroomHub') || pointerDown || document.activeElement?.matches('textarea,input,select,[contenteditable=true]')
      || document.querySelector('.modal-backdrop.show:not(#drivePollingModal),.cp-dialog,[role=dialog][open]')
      || uiState.sharedDriveMergePending;
  }

  async function checkNow(options = {}) {
    if (checking || uiState.visibilityMode || !uiState.appReady || uiState.startupRecoveryPending || uiState.googleDriveBusy || uiState.autosaveInProgress || uiState.driveOpening || uiState.pageLocked) return false;
    const config = googleDriveConfig();
    const id = config.fileId;
    const live = isLive(id);
    const ticket = sequence;
    const current = () => sequence === ticket && googleDriveConfig().fileId === id && !uiState.pageLocked && !uiState.visibilityMode
      && !uiState.driveOpening && !uiState.googleDriveBusy && !uiState.autosaveInProgress && (!live || isLive(id));
    if (!id || !hasUsableGoogleDriveToken()) {
      const message = 'Reconnect Google Drive and open a classroom to check changes.';
      if (live) report(message);
      if (options.announce !== false) setLiveStatusMessage(message);
      return false;
    }
    checking = true;
    const status = el('drivePollingStatus');
    try {
      const meta = await driveFileInfo(id);
      if (!current()) return false;
      if (!uiState.googleDriveUser || meta.capabilities?.canEdit !== uiState.googleDriveCapabilities?.canEdit) {
        SharedDriveCollaborationV64.applyDriveCapabilities(meta.capabilities);
        await SharedDriveCollaborationV64.refreshCurrentUserAccess(false);
      }
      if (!current()) return false;
      if (live) await showEditors(meta);
      if (!current()) return false;
      status.textContent = 'Checked at ' + new Date().toLocaleTimeString();
      const same = config.remoteMd5 && meta.md5Checksum === config.remoteMd5;
      if (same && uiState.sharedDriveBaseFileId === id) {
        ensureBanner().hidden = true;
        return false;
      }
      const { remote, reference, metadataOnly } = await SharedDriveCollaborationV64.inspectRemoteDriveChange(id);
      if (!current() || googleDriveConfig().remoteMd5 !== config.remoteMd5) return false;
      if(remote?.version&&remote.version!==APP_REVISION){
        const major=Number(String(remote.version).split('.')[0]);
        if(major>Number(APP_REVISION.split('.')[0])){report('A newer planner saved this file. Update before syncing.');return false;}
        uiState.driveVersionNotice='Last saved with '+String(remote.version).slice(0,20)+'. Ask collaborators to use '+APP_REVISION+'.';
      }else uiState.driveVersionNotice='';
      if (metadataOnly) {
        if (meta.md5Checksum && uiState.sharedDriveBaseFileId === id) {
          updateGoogleDriveSettings({googleDriveRemoteMd5:meta.md5Checksum, googleDriveFileVersion:String(meta.version || ''), googleDriveHeadRevisionId:meta.headRevisionId || ''}, {persist:false});
        }
        ensureBanner().hidden = true;
        return false;
      }
      // Metadata-only presence updates can change lastModifyingUser. Prefer the content revision.
      let who = 'Another editor';
      if (meta.headRevisionId) {
        try {
          const revision = await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}/revisions/${encodeURIComponent(meta.headRevisionId)}?fields=lastModifyingUser(displayName)`, { cache:'no-store' }, false);
          who = (await revision.json()).lastModifyingUser?.displayName || who;
        } catch { /* Some readers cannot see revision history. */ }
      }
      if (!current() || googleDriveConfig().remoteMd5 !== config.remoteMd5) return false;
      const summary = who + ' changed ' + describeEdits(reference, remote);
      const api = SharedDriveCollaborationV64;
      const clean = () => uiState.sharedDriveBaseFileId === id && api.matchesLocalBase();
      if (live && clean()) {
        if (editing()) { report(summary + ' · Waiting for you to finish'); return true; }
        const latest = await driveFileInfo(id);
        if (!current() || editing() || !clean() || googleDriveConfig().remoteMd5 !== config.remoteMd5
          || !meta.md5Checksum || meta.md5Checksum !== latest.md5Checksum) return true;
        const active = state.activeClassId;
        const next = { ...remote, pageSettings: pageSettings(), preferences: { dismissedHintKeys: Array.from(loadDismissedHintKeys()) } };
        if (remote.classes.some(cls => cls.id === active && !cls.archived)) next.activeClassId = active;
        clearAutosaveSchedule();
        clearFreeformGeometrySession();
        importStateCore(JSON.stringify(next));
        ClassroomTeam.highlight(reference,remote);
        resetDriveHistory();
        updateGoogleDriveSettings({ googleDriveFileVersion: String(latest.version || ''), googleDriveRemoteMd5: latest.md5Checksum,
          googleDriveHeadRevisionId: latest.headRevisionId || '', googleDriveLastSavedAt: latest.modifiedTime || '', googleDriveFileName: latest.name }, { persist: false });
        api.captureBaseDocument(remote, id);
        const mirrored = await encryptText(JSON.stringify(remote));
        if(current() && clean()) await DriveRecovery.store(id,mirrored);
        if(!current() || !clean())return true;
        uiState.linkedSaveLastSignature = currentSaveSignature();
        completeAutosaveCycle();
        ensureBanner().hidden = true;
        lastEdit = summary + ' at ' + new Date().toLocaleTimeString();
        report(lastEdit);
        status.textContent = lastEdit;
        setLiveStatusMessage(lastEdit);
        await api.refreshCurrentUserAccess(false);
        if (current() && clean() && !await writeLocalBrowserSave({ reason: 'google-drive-mirror', announce: false })) report(lastEdit + ' · Browser backup failed');
        return true;
      }
      ensureBanner().hidden = false;
      el('remoteDriveChangeText').textContent = summary + '. Local edits are preserved. Review before saving.';
      status.textContent = summary;
      if (live) report(summary + ' · Review edits');
      return true;
    } catch (error) {
      if (current()) {
        status.textContent = 'Drive check failed: ' + error.message;
        if (live) report(status.textContent);
        if (options.announce !== false) setLiveStatusMessage(status.textContent);
      }
      return false;
    } finally { checking = false; }
  }

  function schedule() {
    clearInterval(timer);
    if (!liveId && !settings.enabled) return;
    timer = setInterval(() => {
      if (!document.hidden && (!liveId || isLive())) void checkNow({ announce: false });
    }, liveId ? interval : settings.minutes * 60000);
  }

  function ensureModal() {
    let modal = el('drivePollingModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'drivePollingModal';
    modal.className = 'modal-backdrop';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'drivePollingTitle');
    modal.innerHTML = `
      <div class="modal drive-polling-modal"><div class="panel-header"><div><span class="v44-modal-eyebrow">Collaboration without a server</span><h2 id="drivePollingTitle">Work together in Drive</h2></div><button id="closeDrivePollingBtn" class="secondary mobile-compact-close" type="button" aria-label="Close">Close</button></div><div class="modal-body"><p id="driveTeamFile" class="hint"></p><div class="warningbox"><label class="checkline"><input type="checkbox" id="driveLiveEnabled"> Follow this classroom every 15 seconds</label>Editors share their display name and current tool in Drive metadata. Saved changes appear when you finish editing. Conflicting edits require review. Enable Drive autosave or save manually.<p id="driveTeamDetails" role="status"></p></div><section class="section"><label class="checkline"><input id="drivePollingEnabled" type="checkbox"> Use slower alerts only when collaboration is off</label><div class="field"><label for="drivePollingMinutes">Check interval</label><select id="drivePollingMinutes"><option value="2">Every 2 minutes</option><option value="5">Every 5 minutes</option><option value="10">Every 10 minutes</option><option value="15">Every 15 minutes</option><option value="30">Every 30 minutes</option></select></div><div class="button-row"><button id="saveDrivePollingBtn" type="button">Save collaboration checks</button><button id="checkDriveNowBtn" class="secondary" type="button">Check now</button><button id="openSharedDriveFromPollingBtn" class="secondary" type="button">Open sharing manager</button></div><p id="drivePollingStatus" class="hint">Checks are disabled.</p></section><details class="section" id="driveClassCopy"><summary>Create a separate file for this class</summary>
          <p>Copy <strong id="driveCopyName"></strong> to My Drive with a new password. This includes the current roster, seat assignments, student needs, groups and room. Other classes, snapshots, archived students and room templates stay behind. You choose who to invite later.</p>
          <label>Private student notes (Leave out also excludes separately protected notes) <select id="copyNotes"><option value="omit">Leave out</option><option value="seal">Protect with a separate password</option><option value="include">Include for everyone with file access</option></select></label>
          <div id="copySecret" hidden><p>Edit these notes separately in Team activity → Protected notes. Any new notes entered later in the regular editor will be shared.</p><label>Notes password<input type="password" id="copyNotesPassword" autocomplete="new-password"></label><label>Confirm notes password<input type="password" id="copyNotesConfirm" autocomplete="new-password"></label></div>
          <label class="checkline"><input type="checkbox" id="copyExtra"> Include attendance, public and substitute notes, and saved seating plans</label>
          <label>New classroom password<input type="password" autocomplete="new-password" id="driveClassPassword" maxlength="256"></label>
          <label>Confirm password<input type="password" autocomplete="new-password" id="driveClassConfirm" maxlength="256"></label>
          <button type="button" id="createDriveClassCopy">Create encrypted copy</button>
          <p id="driveClassCopyResult" role="status"></p>
        </details>
        <section class="section"><h3>Shared-file editing notice</h3><p class="muted">The next save records this device’s current workflow and timestamp in the shared planner metadata. Other editors see the information after loading or checking the file.</p><button id="recordDrivePresenceBtn" class="secondary" type="button">Record my editing notice</button></section><section class="section"><h3>Recent collaboration activity</h3><div id="driveCollaborationLedger" class="planning-history-list" aria-live="polite"><p class="muted">No collaboration activity has been recorded yet.</p></div></section></div></div>`;
    document.body.appendChild(modal);
    el('copyNotes').onchange=()=>{el('copySecret').hidden=el('copyNotes').value!=='seal';};
    el('createDriveClassCopy').addEventListener('click', createDriveClassCopy);
    el('closeDrivePollingBtn')?.addEventListener('click', close);
    el('saveDrivePollingBtn')?.addEventListener('click', () => {
      settings.enabled = Boolean(el('drivePollingEnabled')?.checked);
      settings.minutes = Number(el('drivePollingMinutes')?.value) || 5;
      const live = el('driveLiveEnabled').checked;
      const id = googleDriveConfig().fileId;
      if (live && (!id || id !== uiState.sharedDriveBaseFileId || pageSettings().preferredStorage !== 'googleDrive')) {
        el('drivePollingStatus').textContent = 'Open the Drive classroom first.';
        return;
      }
      if (live) join({id, keepGroup:true}, true);
      else leave();
      saveSettings();
      schedule();
      el('drivePollingStatus').textContent = live ? "Following saved edits every 15 seconds." : settings.enabled ? `Remote changes will be checked every ${settings.minutes} minutes while this page is open.` : 'Checks are disabled.';
    });
    el('checkDriveNowBtn')?.addEventListener('click', () => void checkNow());
    el('openSharedDriveFromPollingBtn')?.addEventListener('click', () => {
      close();
      SharedDriveCollaborationV64.openManager();
    });
    el('recordDrivePresenceBtn')?.addEventListener('click', () => {
      updatePresence();
      persistActiveClass();
      scheduleLinkedAutoSave('collaboration-presence');
      setLiveStatusMessage('Editing notice recorded. Save the shared Drive file to publish it to collaborators.');
    });
    modal.addEventListener('click', event => { if (event.target === modal) close(); });
    return modal;
  }

  function open() {
    loadSettings();
    ensureModal().classList.add('show');
    el('driveCopyName').textContent = activeClassName();
    el('driveTeamFile').textContent = [uiState.driveFileGroup,googleDriveConfig().fileName].filter(Boolean).join(' · ') || 'Open a Drive classroom to follow changes.';
    el('driveClassCopy').hidden = !SharedDriveCollaborationV64.currentUserCanEdit('share') || uiState.googleDriveCapabilities?.canCopy === false;
    el('copyNotes').value='omit';
    el('copySecret').hidden=true;
    el('copyExtra').checked=false;
    el('copyNotesPassword').value=el('copyNotesConfirm').value='';
    el('driveClassCopy').open = false;
    el('driveClassCopyResult').textContent = '';
    el('driveClassPassword').value = el('driveClassConfirm').value = '';
    el('driveLiveEnabled').checked = isLive();
    if (el('drivePollingEnabled')) el('drivePollingEnabled').checked = settings.enabled;
    if (el('drivePollingMinutes')) el('drivePollingMinutes').value = String(settings.minutes);
    const last = safeStorageGet('sessionStorage', 'classroom-seating-planner-drive-last-check-v1');
    if (el('drivePollingStatus')) el('drivePollingStatus').textContent = isLive() ? 'Following saved edits every 15 seconds.' : settings.enabled
      ? `Checks run every ${settings.minutes} minutes.${last ? ` Last checked ${new Date(last).toLocaleString()}.` : ''}`
      : 'Checks are disabled.';
    renderLedger();
    DialogManager.synchronize();
  }

  function close() {
    el('driveClassPassword').value = el('driveClassConfirm').value = '';
    el('copyNotesPassword').value=el('copyNotesConfirm').value='';
    el('drivePollingModal')?.classList.remove('show');
    DialogManager.synchronize();
  }

  function installEntryPoint() {
    let button = el('openDrivePollingBtn');
    if (!button) {
      button = document.createElement('button');
      button.id = 'openDrivePollingBtn';
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = 'Drive change checks';
      button.title = 'Periodically check a shared Drive save for remote changes while this page is open.';
      (el('v4MoreMenu') || document.querySelector('.center-panel > .panel-header .button-row'))?.appendChild(button);
      button.addEventListener('click', open);
    }
    document.querySelector('[data-open-drive-polling]')?.addEventListener('click', open);

  }

  function install() {
    if (installed) return;
    installed = true;
    loadSettings();
    ensureBanner();
    ensureModal();
    window.addEventListener('online', () => { if (isLive() || settings.enabled) void checkNow({ announce: false }); });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && (isLive() || settings.enabled)) void checkNow({ announce: false });
    });
  }

  function afterReady() {
    document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
    for (const event of ['pointerup','pointercancel','blur']) window.addEventListener(event, () => { pointerDown = false; }, true);
    document.addEventListener('click', event => {
      if (event.target.closest('#driveTeamStatus')) open();
      if (event.target.closest('#driveClassroomsBtn')) void openGoogleDriveFileChooser();
    });
    installEntryPoint();
    schedule();
    if (settings.enabled) setTimeout(() => void checkNow({ announce: false }), 3000);
  }

  return Object.freeze({ install, afterReady, open, join, leave, isLive, checkNow, updatePresence, appendLedger });
})();

'use strict';

