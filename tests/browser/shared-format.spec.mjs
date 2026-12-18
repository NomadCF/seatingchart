import { test, expect } from '@playwright/test';
import { ready } from './ready.mjs';

const teamPassword='different classroom password 2026';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    clearAutosaveSchedule();
    Object.assign(uiState,{googleDriveAccessToken:'fake',googleDriveTokenExpiresAt:Date.now()+3600000,
      googleDriveUser:{permissionId:'teacher',displayName:'Taylor'}});
    const meta={id:'shared',name:'Period One.json',shared:true,ownedByMe:false,mimeType:'application/json',
      capabilities:{canEdit:true,canShare:true,canCopy:true},appProperties:{},version:'1',md5Checksum:'initial'};
    const drive=window.classDrive={meta,uploads:[]};
    window.googleDriveFetch=async(url,options={})=>{
      if(url.includes('/about?'))return Response.json({user:uiState.googleDriveUser});
      if(url.includes('alt=media'))return new Response(drive.payload);
      if(url.includes('/upload/')){
        if(options.method==='PATCH'&&options.headers['If-Match']!=='"revision"')throw Error('Missing conditional save');
        const parts=options.body.split('\r\n');
        const upload=JSON.parse(parts[3]);
        drive.metadata=upload;
        Object.assign(meta.appProperties,upload.appProperties);
        drive.payload=parts[7];
        drive.uploads.push(drive.payload);
        meta.md5Checksum='written'+drive.uploads.length;
      } else if(options.method==='PATCH'){
        Object.assign(meta.appProperties,JSON.parse(options.body).appProperties);
      }
      return Response.json(meta,{headers:{ETag:'"revision"'}});
    };
    state.students=[normalizeStudent({id:'first',firstName:'Initial'})];
    persistActiveClass();
    Classroom.navigate('share');
    updateGoogleDriveStatus('Connected');
  });
});

test('independent classroom carries only the selected class through password unlock and later Drive saves',async({page})=>{
  await page.evaluate(()=>{
    state.classes.push(createClassRecord('PERSONALROSTER'));
    state.roomTemplates=[normalizeRoomTemplateRecord({name:'PERSONALROOM'})];
    saveDismissedHintKeys(new Set(['PERSONALHINT']));
    updateGoogleDriveSettings({googleDriveFolderName:'PERSONALFOLDER'},{persist:false});
  });
  await page.click('[data-cp=drive-copy]');
  await page.fill('#driveClassPassword',teamPassword);
  await page.fill('#driveClassConfirm',teamPassword);
  await page.click('#createDriveClassCopy');
  await expect(page.locator('#driveClassCopyResult')).toContainText('Created');
  await page.click('#closeDrivePollingBtn');
  const loading=page.evaluate(()=>loadGoogleDriveFileById({id:'shared'},{direct:true,live:false}));
  await page.fill('#encryptionKeyPromptInput',teamPassword);
  await page.click('#encryptionKeyContinueBtn');
  expect(await loading).toBe(true);
  const result=await page.evaluate(async password=>{
    state.students[0].firstName='Updated';
    saveDismissedHintKeys(new Set(['PERSONALHINT']));
    state.roomTemplates=[normalizeRoomTemplateRecord({name:'PERSONALROOM'})];
    updateGoogleDriveSettings({googleDriveFolderName:'PERSONALFOLDER'},{persist:false});
    state.collaborationAccess.policies.other=normalizeCollaborationPolicy({permissionId:'other',driveRole:'reader',preset:'reviewer'});
    const saved=await writeGoogleDriveSaveFile({announce:false});
    const names=[];
    for(const payload of classDrive.uploads){
      const text=await decryptTextEnvelope(JSON.parse(payload),password);
      const document=JSON.parse(text);
      await verifyBackupManifest(document);
      const envelope=JSON.parse(payload);
      assertEnvelopePayloadCompatibility(envelope,document);
      if(envelope.exportScope!==document.exportScope)throw Error('Unexpected classroom scope');
      assertSupportedSaveDocument(document);
      if(/PERSONAL(ROSTER|ROOM|HINT|FOLDER)/.test(text)||text.includes(appDeviceId()))throw Error('Personal data entered the shared file');
      const {workspaceKind,pageSettings,preferences,roomTemplates,appSnapshots,classes,collaborationAccess}=document;
      names.push([workspaceKind,pageSettings,preferences,roomTemplates,appSnapshots,classes.length,
        classes[0].students[0].firstName,!!collaborationAccess.policies.other]);
    }
    return {saved,names};
  },teamPassword);
  expect(result).toEqual({saved:true,names:[
    ['shared-classroom',{},{},[],[],1,'Initial',false],
    ['shared-classroom',{},{},[],[],1,'Updated',true]
  ]});
});

for(const legacyCopy of [true,false]){
  test(legacyCopy?'older team copies drop leaked settings on their next verified save':'editing a legacy whole-file share preserves the owner’s settings and templates',async({page})=>{
    const result=await page.evaluate(async legacyCopy=>{
      const doc=JSON.parse(exportState('all'));
      doc.pageSettings.googleDriveFolderName='ORIGINALFOLDER';
      doc.preferences={dismissedHintKeys:['ORIGINALHINT']};
      doc.roomTemplates=[normalizeRoomTemplateRecord({name:'ORIGINALROOM'})];
      if(legacyCopy)classDrive.meta.appProperties.teamCopy='true';
      classDrive.payload=await encryptText(await addBackupManifest(JSON.stringify(doc),'all'),'all');
      await loadGoogleDriveFileById({id:'shared'},{direct:true,live:false});
      state.students[0].firstName='Updated';
      updateGoogleDriveSettings({googleDriveFolderName:'PERSONALFOLDER'},{persist:false});
      saveDismissedHintKeys(new Set(['PERSONALHINT']));
      state.roomTemplates=[normalizeRoomTemplateRecord({name:'PERSONALROOM'})];
      const saved=await writeGoogleDriveSaveFile({announce:false});
      const current=JSON.parse(await decryptTextEnvelope(JSON.parse(classDrive.payload),DriveWorkspaces.fileKey()));
      await verifyBackupManifest(current);
      assertSupportedSaveDocument(current);
      return [saved,current.classes[0].students[0].firstName,current.workspaceKind||'',
        current.pageSettings.googleDriveFolderName||'',current.preferences.dismissedHintKeys||[],current.roomTemplates.map(t=>t.name)];
    },legacyCopy);
    expect(result).toEqual(legacyCopy?[true,'Updated','shared-classroom','',[],[]]:
      [true,'Updated','','ORIGINALFOLDER',['ORIGINALHINT'],['ORIGINALROOM']]);
  });
}

test('a downloaded team classroom can create its own Drive file without inheriting a personal folder',async({page})=>{
  const result=await page.evaluate(async()=>{
    const legacy=JSON.parse(exportState('current',{advanceRevision:true,commitIdentity:false}));
    const file={name:'seating-chart-Period-2-team-2026-12-17-09-18.json',appProperties:{app:GOOGLE_DRIVE_APP_PROPERTY}};
    if(!ClassPrivacy.isTeamFile(file,legacy)||ClassPrivacy.isTeamFile(file,{...legacy,pageSettings:{generatorSeed:'personal'}}))
      throw Error('Unable to distinguish an old team copy from a personal planner.');
    const doc=ClassPrivacy.teamOnly(legacy);
    const payload=await encryptText(await addBackupManifest(JSON.stringify(doc),'current'),'current');
    await DriveWorkspaces.openDevice(new File([payload],'team.json'));
    updateGoogleDriveSettings({googleDriveFolderId:'personal-folder'},{persist:false});
    const saved=await writeGoogleDriveSaveFile({reason:'connect',announce:false});
    const id=googleDriveConfig().fileId;
    updateGoogleDriveSettings({googleDriveFileId:''},{persist:false});
    return [saved,DriveWorkspaces.isTeam(),id,classDrive.meta.appProperties.teamCopy,
      classDrive.uploads.length,classDrive.metadata.parents||[],DriveWorkspaces.currentId()];
  });
  expect(result).toEqual([true,true,'shared','true',1,[],'']);
});
