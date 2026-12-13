// Each editor advertises a unique intent. A competing intent can delay the save,
// but cannot replace or clear the other editor's intent. Old clients can bypass this.
const DriveRecovery = (() => {
  const key = id => 'classroom-recovery:' + id;
  const read = async id => (await BrowserDataStore.getRecord(key(id)))?.value;
  const patch = (id, appProperties) => googleDriveFetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?supportsAllDrives=true&fields=id', {
    method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({appProperties})
  }, false);
  const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
  let retry, pendingId = '';
  function status(message) {
    uiState.driveSyncLabel = message;
    if (el('driveSyncLabel')) el('driveSyncLabel').textContent = message;
  }
  function stop() { clearTimeout(retry); pendingId=''; status(''); }
  function queue(id) {
    clearTimeout(retry);
    pendingId=id;
    status('Saved locally · Drive pending');
    retry=setTimeout(resume, 20000);
  }
  function resume() {
    if (!pendingId || pendingId !== googleDriveConfig().fileId || pageSettings().preferredStorage!=='googleDrive' || uiState.pageLocked || !uiState.appReady) return;
    if (uiState.visibilityMode || !SharedDriveCollaborationV64.currentUserCanEdit('save')) {status('Local edits pending · check access');return;}
    if (!navigator.onLine || !hasUsableGoogleDriveToken() || uiState.googleDriveBusy || uiState.driveOpening || uiState.sharedDriveMergePending || document.hidden) {
      queue(pendingId);
      if (!hasUsableGoogleDriveToken()) status('Saved locally · Reconnect Drive');
      return;
    }
    void writeGoogleDriveSaveFile({reason:'auto',announce:false,reconcile:true});
  }
  window.addEventListener('online',resume);
  async function store(id,payload,pending=false) {
    if (!id || !payload || !JSON.parse(payload).encrypted) return false;
    const base = pending && uiState.sharedDriveBaseFileId===id && uiState.sharedDriveBaseDocument
      ? await encryptText(JSON.stringify(uiState.sharedDriveBaseDocument)) : null;
    const record = {payload,pending,base,checksum:googleDriveConfig().remoteMd5,at:Date.now()};
    const ok=await BrowserDataStore.putRecord(key(id),record);
    if (id===googleDriveConfig().fileId) {
      if (!ok) status('Browser recovery unavailable');
      else if (pending) queue(id);
      else { stop(); status('Saved to Drive'); }
    }
    return ok;
  }
  async function preserve() {
    const id=googleDriveConfig().fileId;
    if (!id || id!==uiState.sharedDriveBaseFileId || !uiState.appReady || uiState.pageLocked || SharedDriveCollaborationV64.matchesLocalBase()) return;
    if (!await store(id,await exportPayload('all'),true)) throw Error('Save a backup before switching. Browser recovery is full.');
  }
  async function claim(id) {
    const token='writer_'+crypto.getRandomValues(new Uint32Array(2)).join('');
    const release=()=>patch(id,{[token]:null}).catch(()=>{});
    const active=meta=>Object.entries(meta.appProperties||{}).filter(([k,v])=>/^writer_\d+$/.test(k)&&Number(v)>Date.now()).map(([k])=>k);
    for(let i=0;i<5;i++) {
      const meta=await driveFileInfo(id);
      if(!meta.capabilities?.canEdit) throw Error('Drive access is view only.');
      if(!active(meta).length) {
        const expires=Date.now()+90000;
        const changes={[token]:String(expires)};
        for(const k of Object.keys(meta.appProperties||{})) if(/^writer_\d+$/.test(k)&&Number(meta.appProperties[k])<=Date.now()) changes[k]=null;
        await patch(id,changes);
        try {
          await pause(180);
          const latest=await driveFileInfo(id);
          const writers=active(latest);
          if(writers.length===1 && writers[0]===token && Date.now()<expires-60000) return {release,valid:m=>active(m).length===1 && active(m)[0]===token && Date.now()<expires-45000};
        } catch(e) { await release(); throw e; }
        await release();
      }
      status('Waiting for another editor');
      await pause(250+Math.random()*450);
    }
    throw Error('A Drive writer is busy. Your changes will be retried.');
  }
  async function verify(id,saved) {
    const after=await driveFileInfo(id);
    if(!saved.md5Checksum || after.md5Checksum!==saved.md5Checksum) throw Error('Cannot confirm this upload. Your edit is retained for review.');
  }
  async function prepare(id) {
    const item=await read(id);
    if(!item?.pending)return null;
    if(!item.base)throw Error('Missing original revision.');
    const secret=currentSessionEncryptionKey();
    const data=JSON.parse(await decryptTextEnvelope(JSON.parse(item.payload),secret));
    const base=JSON.parse(await decryptTextEnvelope(JSON.parse(item.base),secret));
    await verifyBackupManifest(data);
    assertSupportedSaveDocument(base);
    validateImportDocument(data,'Local recovery');
    return {item,data,base};
  }
  function restore(id,{item,data,base}) {
    if(id!==googleDriveConfig().fileId || uiState.pageLocked)throw Error('Unlock before recovering edits.');
    data.pageSettings=pageSettings();
    clearFreeformGeometrySession();
    importStateCore(JSON.stringify(data));
    uiState.sharedDriveBaseDocument=base;
    uiState.driveLocalBase=base;
    updateGoogleDriveSettings({googleDriveRemoteMd5:item.checksum},{persist:false});
    queue(id);
    return true;
  }
  return {claim,store,verify,preserve,read,prepare,restore,stop,status,resume};
})();
