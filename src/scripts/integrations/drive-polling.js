window.DrivePollingV66 = (() => {
  const STORAGE_KEY = 'classroom-seating-planner-drive-polling-v1';
  let installed = false;
  let timer = null;
  let checking = null;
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
  let editingUntil = 0;
  const heartbeat = 12000;
  const presenceLifetime = 35000;
  let pointerDown = false;
  const presenceKey = 'cp8_' + crypto.getRandomValues(new Uint32Array(2)).join('');
  const interval = 2000;

  function isLive(id = googleDriveConfig().fileId) {
    return !!liveId && liveId === id && pageSettings().preferredStorage === 'googleDrive';
  }

  // Only activity in the open file can publish a recent-edit indicator.
  function noteEdit() {
    if (isLive() && !uiState.driveOpening && !uiState.pageLocked) editingUntil = Date.now() + heartbeat;
  }

  function renderPresence() {
    let panel = el('driveLivePresence');
    if (!panel && !uiState.driveTeamStatus) return;
    const heading = document.querySelector('#classroom .cp-heading');
    const banner = document.querySelector(':is(#driveReadOnlyBanner,#collaborationAccessBanner):not([hidden])');
    const message = uiState.driveTeamStatus;
    if (!message || !isLive() || uiState.visibilityMode || uiState.pageLocked || !(banner || heading)) {
      panel?.remove();
      return;
    }
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'driveLivePresence';
      panel.className = 'no-print';
      panel.setAttribute('role', 'status');
      panel.setAttribute('aria-atomic', 'true');
    }
    if (banner) {
      if (panel.parentNode !== banner) banner.append(panel);
    } else if (panel.previousElementSibling !== heading) heading.after(panel);
    const text = 'Drive · ' + message;
    if (panel.textContent !== text) panel.textContent = text;
  }

  function report(message) {
    uiState.driveTeamStatus = message;
    renderPresence();
    for (const id of ['driveTeamActivity', 'driveTeamDetails']) {
      if (el(id)) el(id).textContent = message;
    }
  }

  function leave() {
    sequence++;
    liveId = '';
    lastBeat = 0;
    editingUntil = 0;
    checking = null;
    lastEdit = '';
    peers=[];following=lastPresence='';selection=null;clearMarks();
    if(el('driveShareFocus'))el('driveShareFocus').checked=false;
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
      setTimeout(() => { if (!document.hidden && ticket === sequence) void checkNow({ announce: false }); }, 450);
    }
    window.Classroom?.refresh();
  }

  // A focus token is a position in a known, shared revision. Never publish a name,
  // account ID, student key or furniture label in a selection.
  let selection=null,peers=[],following='',lastPresence='';
  function clearMarks(){
    document.querySelectorAll('[data-drive-focus]').forEach(n=>{
      n.removeAttribute('data-drive-focus');n.style.removeProperty('outline');n.style.removeProperty('outline-offset');
    });
  }
  function pickFocus(event){
    if(!isLive()||uiState.visibilityMode||uiState.pageLocked)return;
    const item=event.target.closest?.('#cpPaper [data-item]'),student=event.target.closest?.('[data-pupil]');
    if(item||student){
      const id=item?state.freeformLayout.objects[+item.dataset.item]?.id:state.students[+student.dataset.pupil]?.id;
      selection={id,kind:item?'i':'s',classId:state.activeClassId,until:Date.now()+60000};
      following='';
    }else if(event.target.closest?.('#cpPaper,.cp-rail'))selection=null;
  }
  function focusToken(meta){
    if(!el('driveShareFocus')?.checked||!isLive(meta.id)||meta.md5Checksum!==googleDriveConfig().remoteMd5)return '';
    const base=uiState.sharedDriveBaseDocument;
    const c=base?.classes?.findIndex(x=>x.id===state.activeClassId);
    if(!(c>=0))return '';
    const student=el('studentEditModal')?.classList.contains('show')&&el('editStudentOriginalId')?.value;
    const target=student?{kind:'s',id:student}:selection?.until>Date.now()&&selection.classId===state.activeClassId?selection:null;
    if(!target)return '';
    const source=target.kind==='s'?base.classes[c].students:base.classes[c].freeformLayout.objects;
    const i=source.findIndex(item=>item.id===target.id);
    return i<0?'':[hashString(meta.md5Checksum),c,target.kind,i].join('.');
  }
  function resolveFocus(value){
    if(!value||!isLive()||uiState.visibilityMode||uiState.pageLocked)return null;
    const [sum,c,kind,index]=String(value).split('.');
    if(sum!==hashString(googleDriveConfig().remoteMd5)||!/^\d+$/.test(c)||!/^\d+$/.test(index)||!['i','s'].includes(kind))return null;
    const old=uiState.sharedDriveBaseDocument?.classes?.[+c];
    if(!old||old.id!==state.activeClassId)return null;
    const pupil=kind==='s',area=pupil?'setup':'room';
    if(SharedDriveCollaborationV64.currentInterfaceMode(area)==='none')return null;
    const id=(pupil?old.students:old.freeformLayout.objects)[+index]?.id;
    if(!id)return null;
    const i=(pupil?state.students:state.freeformLayout.objects).findIndex(o=>o.id===id);
    if(i<0)return null;
    const seat=pupil?state.freeformLayout.objects.findIndex(o=>o.type==='seat'&&o.assignedStudentId===id):i;
    const label=pupil?'student '+(i+1):'room item '+(i+1);
    return {label,seat,pupil:pupil?i:-1};
  }
  function showFocus(center=false){
    clearMarks();
    if(!isLive()||uiState.pageLocked||uiState.visibilityMode||document.hidden)return;
    const select=el('driveFollowEditor');
    const options=[new Option('No one','')];
    for(const {name,key,token,until} of peers){
      if(until<Date.now())continue;
      const focus=resolveFocus(token);
      if(!focus)continue;
      options.push(new Option(name+' · '+focus.label,key));
      const nodes=[document.querySelector('#cpPaper [data-item="'+focus.seat+'"]'),document.querySelector('#cpList [data-pupil="'+focus.pupil+'"]')].filter(Boolean);
      for(const node of nodes){
        node.dataset.driveFocus=name;
        node.style.outline='3px dashed '+ClassroomTeam.color(name);
        node.style.outlineOffset='2px';
      }
      if(center&&following===key&&!editing()&&!document.querySelector('.modal-backdrop.show'))nodes[0]?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    if(select&&document.activeElement!==select){
      select.replaceChildren(...options);
      select.value=options.some(o=>o.value===following)?following:'';
      select.disabled=options.length===1;
    }
  }

  function teamSummary() {
    const active = peers.map(peer => peer.label).join(', ') || 'No other active editors';
    return [active, lastEdit].filter(Boolean).join(' · ');
  }

  async function showEditors(meta) {
    const now = Date.now();
    const changes = {};
    const classIndex = uiState.sharedDriveBaseDocument?.classes?.findIndex(cls => cls.id === state.activeClassId) ?? -1;
    peers=[];
    for (const [key, value] of Object.entries(meta.appProperties || {})) {
      if (!/^cp8_\d+$/.test(key)) continue;
      const [time, tool, name, token, mode, index] = String(value).split('|');
      // Older clients send less frequent heartbeats without an activity flag.
      const lifetime = mode ? presenceLifetime : 90000;
      const until = Number(time) + lifetime;
      if (until <= now || Number(time) > now + lifetime || !Number.isFinite(until)) {
        changes[key] = null;
      } else if (key !== presenceKey) {
        const who = name || 'Editor';
        const activity = mode === 'e' ? 'editing' : mode === 'v' ? 'viewing' : 'active';
        const where = classIndex >= 0 && Number(index) >= 0 && Number(index) !== classIndex ? 'another class' : tool;
        const label = [who, activity, where, resolveFocus(token)?.label].filter(Boolean).join(' · ');
        peers.push({key, name:who, token, until, label});
      }
    }
    showFocus(true);
    const summary = teamSummary();
    report(summary);
    const activity=el('driveTeamDetails');
    if(activity) {
      activity.replaceChildren();
      for(const person of peers){
        const chip=document.createElement('span');
        chip.style.cssText='display:block;font-weight:bold;color:'+ClassroomTeam.color(person.name);
        chip.textContent='● '+person.label;
        activity.append(chip);
      }
      activity.append(lastEdit);
    }
    // Never write for viewers, interfere with an upload or delay a pending content read.
    if (document.hidden || !meta.capabilities?.canEdit || !SharedDriveCollaborationV64.currentUserCanEdit('save') ||
        meta.md5Checksum !== googleDriveConfig().remoteMd5 ||
        Object.entries(meta.appProperties||{}).some(([k,v])=>k.startsWith('writer_')&&Number(v)>now)) return;
    const token=focusToken(meta);
    const name = String(uiState.googleDriveUser?.displayName || 'Editor').replace(/\|/g, ' ');
    const tool = document.querySelector('.cp-rail [aria-current="page"]')?.dataset.cp?.replace('nav-', '') || document.body.dataset.workflow || 'planner';
    const focus=el('studentEditModal')?.classList.contains('show')?'student':el('classroomHub')?'discussion':tool;
    const mode = editingUntil > now ? 'e' : 'v';
    // Drive limits each property to 124 UTF-8 bytes including the key.
    const display = Array.from(name).slice(0,32);
    const activityToken = () => [focus.slice(0,14),display.join(''),token,mode,classIndex].join('|');
    while (display.length && utf8ByteLength(presenceKey + now + '|' + activityToken()) > 124) display.pop();
    const presence = activityToken();
    if (now - lastBeat < heartbeat && lastPresence === presence) return;
    changes[presenceKey] = now + '|' + presence;
    const ticket = sequence;
    try {
      await googleDriveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(meta.id)}?supportsAllDrives=true&fields=id`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appProperties: changes })
      }, false);
      if(ticket===sequence && isLive(meta.id)){lastBeat=now;lastPresence=presence;}
    } catch {
      if (ticket===sequence && isLive(meta.id)) report(summary + ' · Could not share your presence');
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
      for (const [key, label] of Object.entries({ daily:'jobs and participation',itemHolds:'item reservations',bell:'schedule',roomRevision:'room revision',students:'student details', groups:'groups', cells:'seats', freeformLayout:'room layout', todaySession:'attendance', name:'class name', seatingPlans:'plans',needPriority:'seating priorities',fillOrder:'seat fill order',lessons:'lesson setups',temporarySeats:'temporary seating',zones:'zones',protectedNotes:'protected notes',customObjects:'designs' })) {
        if (stableJsonStringify(old[key] ?? null) !== stableJsonStringify(cls[key] ?? null)) sections.add(label);
      }
    }
    return [...sections].join(', ') || 'classroom data';
  }

  function editing() {
    // Filtering the roster or leaving a period selector focused is not an edit.
    return !!el('classroomHub') || pointerDown ||
      document.activeElement?.matches('textarea,input:not([readonly],[type=checkbox],[type=radio],[type=range],#cpFilter,#cpRoster,#cpToolSearch),[contenteditable=true]')
      || document.querySelector('.modal-backdrop.show:not(#drivePollingModal),.cp-dialog,[role=dialog][open]')
      || uiState.sharedDriveMergePending;
  }

  async function checkNow(options = {}) {
    if (checking) {
      if (options.announce === false) return false;
      const ticket = sequence;
      await checking;
      if (ticket !== sequence) return false;
      if (checking) return checking;
    }
    const pending = poll(options);
    checking = pending;
    try { return await pending; }
    finally { if (checking === pending) checking = null; }
  }

  async function poll(options) {
    if (uiState.visibilityMode || !uiState.appReady || uiState.startupRecoveryPending || uiState.googleDriveBusy || uiState.autosaveInProgress || uiState.driveOpening || uiState.pageLocked) return false;
    const config = googleDriveConfig();
    const id = config.fileId;
    const live = isLive(id);
    const ticket = sequence;
    const current = () => sequence === ticket && googleDriveConfig().fileId === id && !uiState.pageLocked && !uiState.visibilityMode
      && !uiState.driveOpening && !uiState.googleDriveBusy && !uiState.autosaveInProgress && (!live || isLive(id))
      && !uiState.loggingOut && hasUsableGoogleDriveToken() && googleDriveConfig().remoteMd5 === config.remoteMd5;
    if (!id || !hasUsableGoogleDriveToken()) {
      const message = 'Reconnect Google Drive and open a classroom to check changes.';
      if (live) report(message);
      if (options.announce !== false) setLiveStatusMessage(message);
      return false;
    }
    const status = el('drivePollingStatus');
    try {
      const meta = await driveFileInfo(id);
      if (!current()) return false;
      if (!uiState.googleDriveUser || ['canEdit','canShare','canCopy'].some(k=>meta.capabilities?.[k]!==uiState.googleDriveCapabilities?.[k])) {
        SharedDriveCollaborationV64.applyDriveCapabilities(meta.capabilities);
        await SharedDriveCollaborationV64.refreshCurrentUserAccess(false);
        window.Classroom?.refresh();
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
      // While a form or drag is in progress keep checking presence, but avoid
      // downloading and decrypting a complete classroom on every tick.
      if (live && editing() && SharedDriveCollaborationV64.matchesLocalBase()) {
        report(uiState.driveTeamStatus + ' · Changes waiting for you to finish');
        return true;
      }
      const inspection = await SharedDriveCollaborationV64.inspectRemoteDriveChange(id);
      const { remote, reference, metadataOnly, encrypted } = inspection;
      if (!current()) return false;
      if(remote?.version&&remote.version!==APP_REVISION){
        const major=Number(String(remote.version).split('.')[0]);
        if(major>Number(APP_REVISION.split('.')[0])){report('A newer planner saved this file. Update before syncing.');return false;}
        uiState.driveVersionNotice='Last saved with '+String(remote.version).slice(0,20)+'. Ask collaborators to use '+APP_REVISION+'.';
      }else uiState.driveVersionNotice='';
      if (metadataOnly) {
        if (meta.md5Checksum && uiState.sharedDriveBaseFileId === id) {
          if (DriveWorkspaces.isShared()) {
            const latest = await driveFileInfo(id);
            if (!current() || latest.md5Checksum !== meta.md5Checksum) return false;
            SharedDriveCollaborationV64.acceptMetadataOnly(inspection,id);
          }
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
      if (!current()) return false;
      const summary = who + ' changed ' + describeEdits(reference, remote);
      const api = SharedDriveCollaborationV64;
      const clean = () => uiState.sharedDriveBaseFileId === id && api.matchesLocalBase();
      if (live && clean()) {
        if (editing()) { report(summary + ' · Waiting for you to finish'); return true; }
        const latest = await driveFileInfo(id);
        if (!current() || editing() || !clean()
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
        config.remoteMd5 = latest.md5Checksum;
        api.captureBaseDocument(remote, id);
        await api.refreshCurrentUserAccess(false);
        if (!current() || !clean()) return true;
        // Preserve the exact encrypted revision we authenticated. Re-encrypting
        // a normalized copy here delays updates and can invalidate its manifest.
        await DriveRecovery.store(id, encrypted);
        if(!current() || !clean())return true;
        uiState.linkedSaveLastSignature = currentSaveSignature();
        completeAutosaveCycle();
        ensureBanner().hidden = true;
        lastEdit = summary + ' at ' + new Date().toLocaleTimeString();
        report(teamSummary());
        status.textContent = lastEdit;
        setLiveStatusMessage(lastEdit);
        if (!await writeLocalBrowserSave({ reason: 'google-drive-mirror', announce: false }) && current()) report(lastEdit + ' · Browser backup failed');
        return true;
      }
      ensureBanner().hidden = false;
      el('remoteDriveChangeText').textContent = summary + '. Local edits are preserved. Review before saving.';
      status.textContent = summary;
      if (live) report(summary + ' · Review edits');
      return true;
    } catch (error) {
      if (current()) {
        if(error.driveAccessLost){
          SharedDriveCollaborationV64.applyDriveCapabilities({canEdit:false,canShare:false,canCopy:false});
          peers = [];
          clearMarks();
          window.Classroom?.refresh();
          DriveRecovery.status('Drive access unavailable · Check access before editing');
        }
        status.textContent = 'Drive check failed: ' + error.message;
        if (live) report(status.textContent);
        if (options.announce !== false) setLiveStatusMessage(status.textContent);
      }
      return false;
    }
  }

  function schedule() {
    clearInterval(timer);
    if (!liveId && !settings.enabled) return;
    timer = setInterval(() => {
      if (!document.hidden && (!liveId || isLive())) void checkNow({ announce: false });
    }, liveId ? interval : settings.minutes * 60000);
  }

  function previewClassCopy(){
    const privateText={omit:'Private notes excluded',seal:'Private notes locked separately',include:'Private notes visible to editors'};
    const extras=el('copyExtra').checked;
    const classes=driveCopyClasses();
    el('driveCopyName').textContent=classes.map(c=>c.name).join(', ');
    el('copyPreview').textContent=[
      'Preview for everyone who unlocks the new file',
      classes.reduce((count,c)=>count+c.students.filter(s=>!s.archived&&(extras||!s.todayGuest&&!c.todaySession.guestStudentIds.includes(s.id))).length,0)+' students with names, grades and needs',
      'Groups, current seats, room, artwork and labels',
      extras?'Today’s attendance, guests, pronunciation, public and substitute notes, saved seating plans and plan notes':'No attendance, guests, public notes, substitute notes or saved plans',
      privateText[el('copyNotes').value],
      el('copySchoolId').checked?'School IDs included':'School IDs excluded',
      el('copySourceId').checked?'Import identifiers included. Usernames and emails may contain school numbers.':'Import identifiers excluded',
      'New internal keys replace omitted IDs. No linked profiles, unused designs or history. Review names, labels and artwork for personal details before sharing.'
    ].join(' · ');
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
      <div class="modal drive-polling-modal"><div class="panel-header"><div><span class="v44-modal-eyebrow">Collaboration without a server</span><h2 id="drivePollingTitle">Work together in Drive</h2></div><button id="closeDrivePollingBtn" class="secondary mobile-compact-close" type="button" aria-label="Close">Close</button></div><div class="modal-body"><p id="driveTeamFile" class="hint"></p><div class="warningbox"><label class="checkline"><input type="checkbox" id="driveLiveEnabled"> Follow this classroom every 2 seconds</label>Editors share their display name, tool, class position and recent editing activity in Drive metadata. Viewers can follow changes but cannot announce their presence. Saved changes appear when you finish editing. Conflicting edits require review. Enable Drive autosave or save manually.<p id="driveTeamDetails" role="status"></p>
      <div id="driveFocusTools" hidden>
        <label class="checkline"><input type="checkbox" id="driveShareFocus"> Share selected roster and furniture positions with this file’s editors</label>
        <p>Selections update on the next check and expire after inactivity. Only positions in the same saved revision are matched. A dashed border marks a collaborator’s selection.</p>
        <label>Keep a selection in view on this chart<select id="driveFollowEditor"><option value="">No one</option></select></label>
      </div></div><section class="section"><label class="checkline"><input id="drivePollingEnabled" type="checkbox"> Use slower alerts only when collaboration is off</label><div class="field"><label for="drivePollingMinutes">Check interval</label><select id="drivePollingMinutes"><option value="2">Every 2 minutes</option><option value="5">Every 5 minutes</option><option value="10">Every 10 minutes</option><option value="15">Every 15 minutes</option><option value="30">Every 30 minutes</option></select></div><div class="button-row"><button id="saveDrivePollingBtn" type="button">Save collaboration checks</button><button id="checkDriveNowBtn" class="secondary" type="button">Check now</button><button id="openSharedDriveFromPollingBtn" class="secondary" type="button">Open sharing manager</button></div><p id="drivePollingStatus" class="hint">Checks are disabled.</p></section><details class="section" id="driveClassCopy"><summary>Create a password-protected classroom copy</summary>
          <label>Classrooms to share<select id="driveCopyScope"></select></label>
          <p>Make an independent copy of <strong id="driveCopyName"></strong> in My Drive. Your email appears in its filename. Only this copy will be shared.</p>
          <div class="drive-share-pair">
            <label>New classroom password<input type="password" autocomplete="new-password" id="driveClassPassword" maxlength="256" placeholder="At least 8 characters"></label>
            <label>Confirm password<input type="password" autocomplete="new-password" id="driveClassConfirm" maxlength="256"></label>
          </div>
          <details id="copyOptions"><summary>Optional notes, attendance and IDs</summary>
          <label>Private student notes (Leave out also excludes separately protected notes) <select id="copyNotes"><option value="omit">Leave out</option><option value="seal">Protect with a separate password</option><option value="include">Include for everyone with file access</option></select></label>
          <div id="copySecret" hidden><p>Edit these notes separately in Team activity → Protected notes. Any new notes entered later in the regular editor will be shared.</p><label>Notes password<input type="password" id="copyNotesPassword" autocomplete="new-password"></label><label>Confirm notes password<input type="password" id="copyNotesConfirm" autocomplete="new-password"></label></div>
          <label class="checkline"><input type="checkbox" id="copyExtra"> Include attendance, public and substitute notes, and saved seating plans</label>
          <label class="checkline"><input type="checkbox" id="copySchoolId"> Include school student IDs</label>
          <label class="checkline"><input type="checkbox" id="copySourceId"> Include imported usernames, email addresses, course and roster identifiers</label>
          </details>
          <p class="hint" id="copyPreview" role="status"></p>
          <button type="button" id="createDriveClassCopy">Create encrypted copy</button>
          <p id="driveClassCopyResult" role="status"></p>
          <div id="driveCopyInvite" hidden>
            <h3>Invite to the new copy</h3>
            <p>Editors can change everything in the copy. Send the new password separately.</p>
            <div class="drive-share-pair">
              <label>Google account email<input type="email" id="driveCopyEmail" autocomplete="off" placeholder="teacher@example.org"></label>
              <label>Access<select id="driveCopyRole"><option value="reader">Viewer</option><option value="writer">Editor</option></select></label>
            </div>
            <label class="checkline"><input type="checkbox" id="driveCopyNotify" checked> Send Google notification</label>
            <div class="button-row"><button id="inviteDriveCopy" type="button">Invite to copy</button>
            <button type="button" class="secondary" id="copyTeamDriveLinkBtn">Copy link</button></div>
            <input id="driveCopyLink" aria-label="Copy file link" type="text" readonly hidden>
            <p id="driveCopyInviteResult" role="status"></p>
            <p>Open the copy to work together or manage detailed permissions. Your original stays separate.</p>
            <button type="button" id="openCreatedCopyBtn" class="secondary">Open this copy</button>
          </div>
        </details>
        <section class="section"><h3>Shared-file editing notice</h3><p class="muted">The next save records this device’s current workflow and timestamp in the shared planner metadata. Other editors see the information after loading or checking the file.</p><button id="recordDrivePresenceBtn" class="secondary" type="button">Record my editing notice</button></section><section class="section"><h3>Recent collaboration activity</h3><div id="driveCollaborationLedger" class="planning-history-list" aria-live="polite"><p class="muted">No collaboration activity has been recorded yet.</p></div></section></div></div>`;
    document.body.appendChild(modal);
    el('driveShareFocus').onchange=()=>{lastBeat=0;void checkNow({announce:false});};
    el('driveFollowEditor').onchange=()=>{
      following=el('driveFollowEditor').value;
      if(following){close();if(!document.querySelector('#cpPaper')&&SharedDriveCollaborationV64.currentInterfaceMode('seating')!=='none')Classroom.navigate('chart');}
      requestAnimationFrame(()=>showFocus(true));
    };
    el('inviteDriveCopy').onclick=SharedDriveCollaborationV64.inviteCopy;
    el('openCreatedCopyBtn').onclick=SharedDriveCollaborationV64.openCreatedCopy;
    el('copyTeamDriveLinkBtn').onclick=SharedDriveCollaborationV64.copyTeamLink;
    el('copyNotes').onchange=()=>{el('copySecret').hidden=el('copyNotes').value!=='seal';};
    el('driveClassCopy').addEventListener('change',event=>{
      if(event.target.closest('#driveCopyInvite'))return;
      if(!el('driveCopyInvite').hidden){
        SharedDriveCollaborationV64.resetCopyInvite();
        el('driveClassCopyResult').textContent='Settings changed. Create a new copy to use them. Your previous copy stays in Drive.';
      }
      previewClassCopy();
    });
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
      if (id) DriveWorkspaces.setLivePreference(id, live);
      if (live) join({id, keepGroup:true}, true);
      else leave();
      el('driveFocusTools').hidden=!isLive();showFocus();
      saveSettings();
      schedule();
      el('drivePollingStatus').textContent = live ? "Following saved edits every 2 seconds." : settings.enabled ? `Remote changes will be checked every ${settings.minutes} minutes while this page is open.` : 'Checks are disabled.';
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
    persistActiveClass();
    const scope=el('driveCopyScope');
    scope.replaceChildren(new Option('Current classroom · '+activeClassName(),'current'));
    if(SharedDriveCollaborationV64.currentUserCanEdit('classes')){
      for(const cls of state.classes) if(!cls.archived && cls.id!==state.activeClassId)
        scope.add(new Option(cls.name,'class:'+cls.id));
      if(state.classes.filter(c=>!c.archived).length>1) scope.add(new Option('All active classrooms','all'));
    }
    el('driveTeamFile').textContent = [uiState.driveFileGroup,googleDriveConfig().fileName].filter(Boolean).join(' · ') || 'Open a Drive classroom to follow changes.';
    el('driveClassCopy').hidden=!ClassPrivacy.mayCopy();
    el('copyExtra').disabled=!ClassPrivacy.mayCopy(true);
    el('copyNotes').value='omit';
    el('copySecret').hidden=true;
    el('copyExtra').checked=el('copySchoolId').checked=el('copySourceId').checked=false;
    previewClassCopy();
    el('copyNotesPassword').value=el('copyNotesConfirm').value='';
    el('drivePollingModal').classList.remove('drive-copy-only');
    el('drivePollingTitle').textContent='Work together in Drive';
    el('driveClassCopy').dataset.session=uid('sharing');
    el('copyOptions').open=false;
    SharedDriveCollaborationV64.resetCopyInvite();
    el('driveClassCopy').open = false;
    el('driveClassCopyResult').textContent = '';
    el('driveClassPassword').value = el('driveClassConfirm').value = '';
    el('driveLiveEnabled').checked = isLive();
    el('driveFocusTools').hidden=!isLive();showFocus();
    if (el('drivePollingEnabled')) el('drivePollingEnabled').checked = settings.enabled;
    if (el('drivePollingMinutes')) el('drivePollingMinutes').value = String(settings.minutes);
    const last = safeStorageGet('sessionStorage', 'classroom-seating-planner-drive-last-check-v1');
    if (el('drivePollingStatus')) el('drivePollingStatus').textContent = isLive() ? 'Following saved edits every 2 seconds.' : settings.enabled
      ? `Checks run every ${settings.minutes} minutes.${last ? ` Last checked ${new Date(last).toLocaleString()}.` : ''}`
      : 'Checks are disabled.';
    renderLedger();
    DialogManager.synchronize();
  }

  function openCopy(){
    if(!ClassPrivacy.mayCopy())return setLiveStatusMessage('This classroom does not allow copying.');
    open();
    el('drivePollingModal').classList.add('drive-copy-only');
    el('drivePollingTitle').textContent='Share a classroom copy';
    const copy=el('driveClassCopy');
    copy.open=true;
    copy.scrollIntoView({block:'start'});
    el('driveCopyScope').focus({preventScroll:true});
  }

  function close() {
    delete el('driveClassCopy').dataset.session;
    SharedDriveCollaborationV64.resetCopyInvite();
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
    document.addEventListener('click',pickFocus,true);
    document.addEventListener('classroom-updated',()=>{if(isLive())requestAnimationFrame(()=>showFocus());});
    setInterval(()=>{if(peers.some(p=>p.until<Date.now())){peers=peers.filter(p=>p.until>Date.now());showFocus();}},15000);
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

  return Object.freeze({ install, afterReady, open, openCopy, join, leave, isLive, checkNow, renderPresence, noteEdit, updatePresence, appendLedger });
})();

'use strict';

