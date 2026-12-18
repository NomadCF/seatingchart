// A single active planner. Returning to a file always rechecks its password and,
// for Drive files, downloads the current revision and rechecks account access.
const DriveWorkspaces=(()=>{
  const localPrefix='device~';
  const names=new Map();
  let currentLocal='';
  const local=id=>String(id||'').startsWith(localPrefix);
  const preference=id=>'classroom-seating-planner-live-'+id;
  function setLivePreference(id,enabled){
    if(id)safeStorageSet('sessionStorage',preference(id),enabled?'yes':'no');
  }
  function liveDefault(file){
    if(!file?.id || file.appProperties?.kind==='shared-viewer')return false;
    const choice=safeStorageGet('sessionStorage',preference(file.id));
    if(choice)return choice==='yes';
    return !!(file.shared || file.driveId || file.ownedByMe===false || file.appProperties?.teamCopy==='true');
  }
  function choose(file){
    uiState.googleDriveSelectedFileId=file?.id||'';
    el('driveLiveOpen').checked=liveDefault(file);
    el('driveLiveOpen').closest('label').hidden=file?.appProperties?.kind==='shared-viewer';
  }
  function currentId(){return googleDriveConfig().fileId || currentLocal;}
  function reset({erase=false}={}){
    if(erase)currentLocal='';
    names.clear();
    el('currentWorkspace')?.replaceChildren();
    el('googleDriveFileStatus')?.replaceChildren();
    uiState.sharedViewerDocument=null;
    el('sharedViewerModalBody')?.replaceChildren();
    el('sharedViewerModalTitle')?.replaceChildren();
    uiState.googleDriveFiles=[];
    uiState.googleDriveSelectedFileId='';
    uiState.googleDriveChooserContext=null;
    el('deviceWorkspaces')?.replaceChildren();
    el('googleDriveFileList')?.replaceChildren();
    if(el('workspaceUpload'))el('workspaceUpload').value='';
  }
  function deviceLabel(row){
    return (names.get(row.id)||'Browser planner')+' · '+new Date(row.at).toLocaleString();
  }
  async function renderDeviceList(context){
    const list=el('deviceWorkspaces');
    list.replaceChildren();
    if(context.fromWelcome || context.shared)return;
    const rows=await BrowserDataStore.recoveryRecords().catch(()=>[]);
    if(uiState.googleDriveChooserContext!==context||uiState.pageLocked)return;
    for(const row of rows){
      if(!local(row.id) || row.id===currentLocal)continue;
      const button=document.createElement('button');
      button.type='button';button.className='secondary';button.textContent='Return to '+deviceLabel(row);
      button.onclick=()=>openDevice(row.id);
      list.append(button);
    }
  }
  function activeGuard(){
    const source=googleDriveConfig().fileId, signature=currentSaveSignature();
    return ()=>{
      if(uiState.pageLocked||uiState.autoLockInProgress||uiState.visibilityMode||uiState.loggingOut||!uiState.appReady||
        uiState.sharedDriveMergePending||uiState.googleDriveBusy||uiState.linkedSaveBusy||
        uiState.autosaveInProgress||!CrossTabCoordinator.canWrite({announce:false})||
        googleDriveConfig().fileId!==source||currentSaveSignature()!==signature)
        throw Error('The open planner changed or is busy. Finish saving or reviewing edits, then switch again.');
    };
  }
  // Use the same encrypted recovery store and retention controls as Drive. A
  // browser-only file has no Drive identity, so cannot be retried as an upload.
  async function preserve(check){
    check();
    const id=googleDriveConfig().fileId;
    if(id && uiState.googleDriveAccessRole==='reader')return;
    if(id && id===uiState.sharedDriveBaseFileId){
      await DriveRecovery.preserve();
    }else{
      // A restored session may lack a verified Drive base. Keep that snapshot
      // apart from the remote revision and any queued upload for its file.
      const key=(!id && currentLocal) || localPrefix+uid('planner');
      const {payload}=await prepareExportPayload('all');
      check();
      if(!await DriveRecovery.store(key,payload))throw Error('Browser recovery is unavailable. Download a backup and free browser storage before switching.');
      currentLocal=key;
      names.set(key,activeClassName());
    }
    check();
  }
  async function preserveStartup(){
    if(!uiState.startupRecoveryPending)return;
    const payload=await BrowserDataStore.getPrimarySave();
    if(!payload)return;
    let encrypted=false;
    try{encrypted=!!JSON.parse(payload)?.encrypted;}catch{return;}
    if(encrypted&&!await DriveRecovery.store(localPrefix+uid('planner'),payload))
      throw Error('Cannot preserve the encrypted browser planner. Unlock it and download a backup before switching.');
  }
  function settings(parsed){
    const local=pageSettings();
    const next={...parsed.pageSettings};
    for(const key of ['autoSaveMinutes','googleDriveConflictPolicy','googleDriveFolderName','keepUnlocked','protectShare','settingsAccessMethod','autoLockMinutes','autoLockOnBlur','autoLockOnTabHidden','autoLockOnReturnMinutes']){
      next[key]=local[key];
    }
    return next;
  }
  async function stage(text,label){
    let secret;
    const {parsed,encrypted}=await parseSupportedPayloadText(text,label,{onKey:key=>{secret=key;}});
    if(!encrypted||!secret)throw Error('Choose an encrypted planner file.');
    return {parsed,secret};
  }
  async function activate(key,check,localId=''){
    check();
    if(uiState.linkedSaveHandle)await forgetLinkedSaveFile();
    check();
    currentLocal=localId;
    clearAutosaveSchedule();
    clearFreeformGeometrySession();
    resetDriveHistory();
    DriveRecovery.stop();
    DrivePollingV66.leave();
    setSessionEncryptionKey(key);
  }
  function resetTarget(){
    uiState.driveFileGroup='';
    uiState.driveLocalBase=null;
    uiState.sharedDriveMergePending=null;
    uiState.sharedDriveBaseDocument=null;
    uiState.sharedDriveBaseFileId='';
    SharedDriveCollaborationV64.applyDriveCapabilities(null);
    SharedDriveCollaborationV64.applyInterfacePolicy(null,'');
    updateGoogleDriveSettings({preferredStorage:'browser',googleDriveFileId:'',googleDriveFileName:'',
      googleDriveFileVersion:'',googleDriveHeadRevisionId:'',googleDriveRemoteMd5:'',googleDriveLastSavedAt:''},{persist:false});
  }
  async function openDevice(source){
    if(uiState.driveOpening||uiState.pageLocked||uiState.visibilityMode||!uiState.appReady)return;
    const check=activeGuard();
    uiState.driveOpening=true;
    clearTimeout(uiState.pageSettingsPersistTimer);
    try{
      const fromStore=typeof source==='string';
      const text=fromStore?(await DriveRecovery.read(source))?.payload:await readTextFileWithinLimits(source,'planner file');
      if(!text)throw Error('This browser copy is no longer available.');
      check();
      closeGoogleDriveFileChooser({returnToWelcome:false});
      const {parsed,secret}=await stage(text,'personal planner');
      await preserve(check);
      await activate(secret,check,fromStore?source:'');
      resetTarget();
      importStateCore(JSON.stringify({...parsed,pageSettings:{...settings(parsed),preferredStorage:'browser'}}));
      clearTimeout(uiState.pageSettingsPersistTimer);
      clearSaveFallbackWarning();
      Classroom.enter();
      const saved=await writeLocalBrowserSave({reason:'settings',announce:false,skipDurablePrompt:true});
      if(!saved)setSaveFallbackWarning('Planner opened but browser save failed. Download an encrypted backup now.');
      else setLiveStatusMessage('Personal planner opened. Changes stay in this browser until you choose another save location.');
    }catch(err){
      if(!uiState.pageLocked){
        setLiveStatusMessage(err.message);
        if(err.message!=='Encrypted load canceled.')showInAppConfirm(err.message,null,{title:'Check planner file',confirmText:'OK',cancelText:'Close'});
      }
    }finally{
      uiState.driveOpening=false;
      if(uiState.autosaveDirtySince&&!uiState.pageLocked)scheduleLinkedAutoSave('pending-save');
    }
  }
  return {currentId,liveDefault,setLivePreference,choose,reset,renderDeviceList,openDevice,activeGuard,preserve,preserveStartup,settings,stage,activate,resetTarget,local,deviceLabel};
})();
