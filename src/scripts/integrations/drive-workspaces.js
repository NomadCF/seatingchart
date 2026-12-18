// A single active planner. Returning to a file always rechecks its password and,
// for Drive files, downloads the current revision and rechecks account access.
const DriveWorkspaces=(()=>{
  const localPrefix='device~';
  // Secrets stay in this unlocked tab. Recent-file buttons only receive labels.
  const entries=new Map();
  let active=null, home=null;
  const isShared=()=>!!active;
  const isTeam=()=>!!active?.team;
  const fileKey=()=>isShared()?active.secret:currentSessionEncryptionKey();
  const account=()=>uiState.googleDriveUser?.permissionId||'';
  const available=item=>item && (item.kind==='device'||!item.account||item.account===account());
  function linkTeam(id){
    if(!id||!isTeam()||!local(currentLocal)||googleDriveConfig().fileId!==id)return;
    entries.delete(currentLocal);
    active.id=id;
    currentLocal='';
  }
  function recent(){
    const id=currentId();
    return [...entries.values()].reverse().filter(item=>item.id!==id&&available(item))
      .sort((a,b)=>Number(a.shared)-Number(b.shared))
      .map(({id,name,className,kind,shared})=>({id,name,className,kind,shared}));
  }
  function remember(){
    const id=currentId();
    if(!id||uiState.pageLocked||uiState.loggingOut)return;
    const cfg=googleDriveConfig();
    entries.delete(id);
    entries.set(id,{id,name:cfg.fileName||uiState.linkedSaveFileName||'',className:activeClassName(),
      shared:isShared(),team:isTeam(),kind:local(id)?'device':'drive',account:account(),secret:fileKey()});
  }
  async function reopen(id){
    const item=entries.get(id);
    if(!available(item)||id===currentId()||uiState.pageLocked||uiState.driveOpening)return false;
    if(item.kind==='device')return openDevice(id);
    try{
      return await loadGoogleDriveFileById({id},{direct:true,recentAccount:item.account});
    }catch(error){
      if(!uiState.pageLocked){
        const message='Could not switch files. '+error.message;
        if(uiState.googleDriveChooserContext)el('googleDriveFileStatus').textContent=message;
        setLiveStatusMessage(message);
      }
      return false;
    }
  }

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
    entries.clear();
    active=home=null;
    el('recentWorkspaces')?.replaceChildren();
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
    return ('Browser planner …'+row.id.slice(-6))+' · '+new Date(row.at).toLocaleString();
  }
  async function renderDeviceList(context){
    const list=el('deviceWorkspaces');
    list.replaceChildren();
    if(context.fromWelcome || context.shared)return;
    const rows=await BrowserDataStore.recoveryRecords().catch(()=>null);
    if(!rows||uiState.googleDriveChooserContext!==context||uiState.pageLocked)return;
    const existing=new Set(rows.map(row=>row.id));
    const count=entries.size;
    for(const id of entries.keys()){
      if(local(id)&&id!==currentLocal&&id!==home?.id&&!existing.has(id))entries.delete(id);
    }
    if(entries.size!==count)WorkspaceSwitcher.render(context);
    for(const row of rows){
      if(!local(row.id) || row.id===currentLocal || entries.has(row.id))continue;
      const button=document.createElement('button');
      button.type='button';button.className='secondary';button.textContent='Return to '+deviceLabel(row);
      button.onclick=()=>openDevice(row.id);
      list.append(button);
    }
  }
  function activeGuard(){
    const source=googleDriveConfig().fileId, signature=currentSaveSignature(), epoch=uiState.browserSaveEpoch;
    return ()=>{
      if(uiState.pageLocked||uiState.autoLockInProgress||uiState.visibilityMode||uiState.loggingOut||!uiState.appReady||
        uiState.sharedDriveMergePending||uiState.googleDriveBusy||uiState.linkedSaveBusy||
        uiState.autosaveInProgress||!CrossTabCoordinator.canWrite({announce:false})||
        epoch!==uiState.browserSaveEpoch||googleDriveConfig().fileId!==source||currentSaveSignature()!==signature)
        throw Error('The open planner changed or is busy. Finish saving or reviewing edits, then switch again.');
    };
  }
  // Only the personal file owns the browser's primary slot. A shared file
  // keeps an independent encrypted recovery record and a Drive revision.
  async function preserve(check){
    check();
    const id=googleDriveConfig().fileId;
    if(isShared()){
      if(!await saveLocal({reason:'switch'}))throw Error('Unable to keep an encrypted recovery copy. Save a backup before switching.');
    }else{
      if(id&&id===uiState.sharedDriveBaseFileId)await DriveRecovery.preserve();
      const {payload}=await prepareExportPayload('all');
      check();
      if(!await BrowserDataStore.setPrimarySave(payload))throw Error('Cannot preserve your personal planner. Download an encrypted backup before switching.');
      if(!id||id!==uiState.sharedDriveBaseFileId){
        const key=(!id&&currentLocal)||localPrefix+uid('planner');
        if(!await DriveRecovery.store(key,payload))throw Error('Browser recovery is unavailable. Download a backup before switching.');
        if(!id)currentLocal=key;
      }
      check();
      home={id:currentId(),payload,settings:personalSettings(),handle:uiState.linkedSaveHandle,
        modified:uiState.linkedFileLastModified,status:uiState.linkedSaveStatus};
    }
    check();
    remember();
  }
  function personalSettings(){
    const settings=mergePageSettings(pageSettings());
    for(const key of Object.keys(settings))if(key==='preferredStorage'||key.startsWith('googleDrive'))delete settings[key];
    return settings;
  }
  // Persist intentional local preferences without replacing the private
  // roster, its cloud destination or its encryption password.
  async function savePreferences(){
    const original=home,epoch=uiState.browserSaveEpoch;
    if(!original||uiState.pageLocked||!isShared())return;
    const settings=personalSettings();
    if(JSON.stringify(settings)===JSON.stringify(original.settings))return;
    const key=currentSessionEncryptionKey();
    const doc=JSON.parse(await decryptTextEnvelope(JSON.parse(original.payload),key));
    doc.pageSettings={...doc.pageSettings,...settings};
    const payload=await encryptTextWithSecret(await addBackupManifest(JSON.stringify(doc)),key,'all');
    if(epoch!==uiState.browserSaveEpoch||home!==original||!isShared())return;
    if(!await BrowserDataStore.setPrimarySave(payload))throw Error('Could not save the personal settings.');
    original.payload=payload;
    original.settings=settings;
  }
  async function saveLocal(options){
    const id=currentId(),epoch=uiState.browserSaveEpoch;
    const current=()=>isShared()&&epoch===uiState.browserSaveEpoch&&id===currentId()&&!uiState.pageLocked;
    if(!id||!current())return false;
    await savePreferences();
    if(!current())return false;
    if(local(id)){
      const prepared=await prepareExportPayload('all');
      if(!current()||!await DriveRecovery.store(id,prepared.payload)||!current())return false;
      commitPreparedSave(prepared);
    }else if(uiState.googleDriveAccessRole!=='reader'&&!options.preparedSave && !SharedDriveCollaborationV64.matchesLocalBase()){
      if(id!==uiState.sharedDriveBaseFileId)throw Error('Reopen the shared file to confirm its revision.');
      await DriveRecovery.preserve();
      if(!current())return false;
      if(options.announce)setLiveStatusMessage('Pending edits kept on this device for the shared classroom.');
      return true;
    }
    if(!current())return false;
    if(!options.preparedSave){
      uiState.linkedSaveLastSignature=currentSaveSignature();
      completeAutosaveCycle();
    }
    return true;
  }
  // A lock ends quick switching. Keep uncommitted classroom edits under
  // their file key, then unlock back into the teacher's own planner.
  async function lockDocument(){
    if(!isShared())return exportState('all');
    const source=active;
    const before=currentSaveSignature();
    if(!await saveLocal({reason:'lock'})||active!==source||before!==currentSaveSignature())
      throw Error('The classroom changed while locking. Please save and retry.');
    if(home){
      const doc=JSON.parse(await decryptTextEnvelope(JSON.parse(home.payload),currentSessionEncryptionKey()));
      return JSON.stringify({...doc,lockReturn:{personal:true}});
    }
    // Direct Drive login without an unlocked personal planner. Keep this
    // lock in the tab only and require a fresh Drive open before writing.
    const doc=JSON.parse(exportState('all'));
    return JSON.stringify({...doc,lockReturn:{shared:true,team:isTeam(),id:source.id}});
  }
  function unlockDocument(plain,key){
    const doc=JSON.parse(plain);
    const mode=doc.lockReturn;
    if(!mode)return;
    resetTarget();
    uiState.pageSettings=mergePageSettings(doc.pageSettings);
    if(mode.shared){
      active={team:!!mode.team,secret:key,id:mode.id};
      currentLocal=local(mode.id)?mode.id:'';
      uiState.linkedSaveHandle=null;
      uiState.linkedSaveFileName='';
      if(!currentLocal)SharedDriveCollaborationV64.applyDriveCapabilities({canEdit:false});
    }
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
    const next={...parsed.pageSettings};
    if(isShared()||entries.has(currentId()))return {...next,...personalSettings()};
    for(const key of ['autoSaveMinutes','googleDriveConflictPolicy','googleDriveFolderName','keepUnlocked','protectShare','settingsAccessMethod','autoLockMinutes','autoLockOnBlur','autoLockOnTabHidden','autoLockOnReturnMinutes'])
      next[key]=pageSettings()[key];
    return next;
  }
  async function stage(text,label,id){
    let secret;
    const cached=entries.get(id);
    const initialKey=available(cached)?cached.secret:fileKey();
    const {parsed,encrypted}=await parseSupportedPayloadText(text,label,{initialKey,onKey:key=>{secret=key;}});
    if(!encrypted||!secret)throw Error('Choose an encrypted planner file.');
    return {parsed,secret};
  }
  async function activate(key,check,{file,localId='',team=false,fromWelcome=false}={}){
    check();
    const shared=team||file?.ownedByMe===false||!!file?.driveId||!!file?.shared;
    const returning=localId&&home?.id===localId;
    const linked=returning&&home.handle;
    if(!shared&&!linked&&(uiState.linkedSaveHandle||home?.handle))await forgetLinkedSaveFile();
    check();
    currentLocal=localId;
    clearAutosaveSchedule();
    clearFreeformGeometrySession();
    resetDriveHistory();
    DriveRecovery.stop();
    DrivePollingV66.leave();
    if(shared){
      active={team,secret:key,id:file?.id||localId};
      state.roomTemplates=[];
      uiState.linkedSaveHandle=null;
      uiState.linkedSaveFileName='';
      uiState.linkedSaveStatus='';
      uiState.snapshotIndexPersistToken++;
      uiState.appSnapshotsCache=[];
      uiState.appSnapshotsLoaded=true;
      // A direct Drive login can be the first action on an empty tab.
      // Never use its key to unlock or rewrite a pending personal save.
      if(fromWelcome&&!currentSessionEncryptionKey())setSessionEncryptionKey(key);
    }else{
      active=null;
      if(linked){
        uiState.linkedSaveHandle=linked;
        uiState.linkedSaveFileName=linked.name;
        uiState.linkedFileLastModified=home.modified;
        uiState.linkedSaveStatus=home.status;
      }
      home=null;
      if(key!==currentSessionEncryptionKey())setSessionEncryptionKey(key);
    }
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
    const check=activeGuard(), chooser=uiState.googleDriveChooserContext;
    uiState.driveOpening=true;
    clearTimeout(uiState.pageSettingsPersistTimer);
    try{
      const fromStore=typeof source==='string';
      const text=fromStore?(home?.id===source?home.payload:(await DriveRecovery.read(source))?.payload):await readTextFileWithinLimits(source,'planner file');
      if(chooser&&uiState.googleDriveChooserContext!==chooser)return false;
      if(!text)throw Error('This browser copy is no longer available.');
      check();
      closeGoogleDriveFileChooser({returnToWelcome:false});
      const {parsed,secret}=await stage(text,'planner',fromStore?source:'');
      const team=ClassPrivacy.isTeamFile(null,parsed);
      await preserve(check);
      await activate(secret,check,{team,localId:fromStore?source:localPrefix+uid('planner')});
      resetTarget();
      const preferredStorage=uiState.linkedSaveHandle?'linked':'browser';
      importStateCore(JSON.stringify(team?ClassPrivacy.teamOnly(parsed):{...parsed,pageSettings:{...settings(parsed),preferredStorage}}));
      remember();
      clearTimeout(uiState.pageSettingsPersistTimer);
      clearSaveFallbackWarning();
      Classroom.enter();
      const saved=await writeLocalBrowserSave({reason:'settings',announce:false,skipDurablePrompt:true});
      if(!saved)setSaveFallbackWarning('Planner opened but browser save failed. Download an encrypted backup now.');
      else setLiveStatusMessage(uiState.linkedSaveHandle?'Personal planner opened. Linked file restored.':'Planner opened. Changes stay on this device.');
      return true;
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
  return {isShared,isTeam,fileKey,linkTeam,lockDocument,unlockDocument,hasHome:()=>!!home,hasLinkedHome:()=>!!home?.handle,recent,reopen,remember,saveLocal,currentId,liveDefault,setLivePreference,choose,reset,renderDeviceList,openDevice,activeGuard,preserve,preserveStartup,settings,stage,activate,resetTarget,local,deviceLabel};
})();
