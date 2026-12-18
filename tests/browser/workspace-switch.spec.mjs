import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

const original='browser regression secure classroom passphrase 2026';
const separate='independent classroom passphrase';
async function setup(page) {
  await ready(page);
  await page.evaluate(async separate=>{
    Classroom.navigate('chart');
    clearAutosaveSchedule();
    uiState.pageSettings.autoSaveMinutes=0;
    const files=[],payloads={};
    for(const id of ['team','own','reader','device','home']){
      state.students=[normalizeStudent({id,firstName:id})];
      const text=await addBackupManifest(exportState('all',{commitIdentity:false}),'all');
      if(id==='home')break;
      payloads[id]=await encryptTextWithSecret(text,separate,'all');
      if(id==='device')continue;
      files.push({id,name:id+'.json',ownedByMe:id==='own',mimeType:'application/json',capabilities:{canEdit:id!=='reader'},
        modifiedTime:new Date().toISOString(),version:'1',md5Checksum:'sample'+id,appProperties:{app:GOOGLE_DRIVE_APP_PROPERTY,kind:'current-save',dataSchemaVersion:'13',minimumReaderSchemaVersion:'13'}});
    }
    window.deviceFile=payloads.device;
    window.writes=[];
    window.googleDriveFetch=async(url,options={})=>{
      if(options.method&&options.method!=='GET')writes.push(url);
      if(url.includes('/about?'))return Response.json({user:{displayName:'Sample',permissionId:'example'}});
      if(url.includes('/files?'))return Response.json({files});
      const id=new URL(url).pathname.split('/').pop();
      if(url.includes('alt=media'))return new Response(payloads[id]);
      return Response.json(files.find(f=>f.id===id));
    };
    Object.assign(uiState,{googleDriveAccessToken:'test',googleDriveTokenExpiresAt:Date.now()+3600000});
    renderAll();clearAutosaveSchedule();updateGoogleDriveStatus('Connected');
  },separate);
}
async function choose(page,id){
  const button=page.locator('[data-cp=switch-file]:visible');
  await button.click();
  await expect(page.locator('#googleDriveFileTitle')).toHaveText('Switch file');
  if(id)await page.locator('#googleDriveFileList input[value="'+id+'"]').check();
}
async function password(page,value){
  await page.locator('#encryptionKeyPromptInput').fill(value);
  await page.locator('#encryptionKeyContinueBtn').click();
}
async function active(page,id,student){
  await expect.poll(()=>page.evaluate(()=>[googleDriveConfig().fileId,uiState.driveOpening,state.students[0]?.firstName]),{timeout:12000}).toEqual([id,false,student]);
}
test('Switch file preserves unsaved edits for each Drive file and returns to the encrypted local planner',async({page})=>{
  test.setTimeout(75000);
  await setup(page);
  await choose(page,'team');
  await expect(page.locator('#driveLiveOpen')).toBeChecked();
  await page.uncheck('#driveLiveOpen');
  await page.click('#openGoogleDriveFileBtn');
  await password(page,separate);
  await active(page,'team','team');
  expect(await page.evaluate(()=>[currentSessionEncryptionKey(),DriveWorkspaces.fileKey()])).toEqual([original,separate]);
  await page.evaluate(()=>{state.students[0].firstName='Revised';persistActiveClass();});
  await choose(page,'own');
  await expect(page.locator('#driveLiveOpen')).not.toBeChecked();
  await page.click('#openGoogleDriveFileBtn');
  await active(page,'own','own');
  await choose(page,'team');
  await expect(page.locator('#driveLiveOpen')).not.toBeChecked();
  await page.click('#openGoogleDriveFileBtn');
  await active(page,'team','Revised');
  await choose(page);
  await expect(page.locator('#recentWorkspaces button[data-kind=device], #deviceWorkspaces button')).toHaveCount(1);
  await page.locator('#recentWorkspaces button[data-kind=device], #deviceWorkspaces button').click();
  await expect(page.locator('#encryptionKeyPromptInput')).toBeHidden();
  await active(page,'','home');
  expect(await page.evaluate(()=>[pageSettings().preferredStorage,uiState.undoStack.length,writes])).toEqual(['browser',0,[]]);
});
test('Device switch can be canceled without replacing a password or creating a stale return copy',async({page})=>{
  test.setTimeout(55000);
  await setup(page);
  const file={name:'teacher.json',mimeType:'application/json',buffer:Buffer.from(await page.evaluate(()=>deviceFile))};
  await choose(page);
  await page.setInputFiles('#workspaceUpload',file);
  await page.click('#encryptionKeyCancelBtn');
  await active(page,'','home');
  await choose(page);
  await expect(page.locator('#recentWorkspaces button[data-kind=device], #deviceWorkspaces button')).toHaveCount(0);
  await page.setInputFiles('#workspaceUpload',file);
  await password(page,separate);
  await active(page,'','device');
  await choose(page);
  await page.locator('#recentWorkspaces button[data-kind=device], #deviceWorkspaces button').click();
  await expect(page.locator('#encryptionKeyPromptInput')).toBeHidden();
  await active(page,'','home');
});
test('View-only teachers can return to a personal planner without writing to the shared file',async({page})=>{
  test.setTimeout(55000);
  await setup(page);
  await choose(page,'reader');
  await page.click('#openGoogleDriveFileBtn');
  await password(page,separate);
  await active(page,'reader','reader');
  await page.locator('#driveReadOnlyBanner').getByRole('button',{name:'Switch file'}).click();
  await page.locator('#recentWorkspaces button[data-kind=device], #deviceWorkspaces button').click();
  await expect(page.locator('#encryptionKeyPromptInput')).toBeHidden();
  await active(page,'','home');
  await expect(page.locator('#classroom')).toBeVisible();
  await expect(page.locator('#driveReadOnlyBanner')).toBeHidden();
  expect(await page.evaluate(()=>writes)).toEqual([]);
});

test('Recent classrooms reopen from the chart on desktop and phone without a second file search',async({page})=>{
  test.setTimeout(75000);
  await setup(page);
  const shortcut=page.locator('[data-cp=switch-file]:visible');
  const recents=page.locator('#recentWorkspaces');
  await expect(shortcut).toHaveAccessibleName(/Switch file.*Personal/);
  await choose(page,'team');
  await page.uncheck('#driveLiveOpen');
  await page.click('#openGoogleDriveFileBtn');
  await password(page,separate);
  await active(page,'team','team');
  await expect(shortcut).toHaveAccessibleName(/Switch file.*Shared/);
  await shortcut.click();
  await expect(recents.locator('button[data-kind=device]')).toContainText('Personal');
  await recents.locator('button[data-kind=device]').click();
  await active(page,'','home');
  // Returning must work even when the list of available files cannot refresh.
  // The target itself must still be checked with Drive on every visit.
  await page.evaluate(()=>{
    window.quickMediaReads=0;
    const fetch=window.googleDriveFetch;
    window.googleDriveFetch=async(url,options)=>{
      if(url.includes('/files?'))return Response.json({files:[]});
      if(url.includes('/files/team?')&&url.includes('alt=media'))window.quickMediaReads++;
      return fetch(url,options);
    };
  });
  await shortcut.click();
  const shared=recents.locator('button[data-kind=drive]').filter({hasText:'team.json'});
  await expect(shared).toContainText('Shared');
  await expect(page.locator('#googleDriveFileList input')).toHaveCount(0);
  expect(await recents.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await shared.click();
  await active(page,'team','team');
  expect(await page.evaluate(()=>[quickMediaReads,DrivePollingV66.isLive(),writes])).toEqual([1,false,[]]);
});

test('a shared edit, offline fallback and lock leave personal settings, credentials and browser recovery intact',async({page})=>{
  test.setTimeout(90000);
  await setup(page);
  await page.evaluate(()=>{
    pageSettings().seatTextScale=125;
    pageSettings().generatorSeed='MY_PRIVATE_SETTING';
    pageSettings().protectShare=true;
    pageSettings().keepUnlocked=true;
    saveDismissedHintKeys(new Set(['private-hint']));
    state.roomTemplates=[normalizeRoomTemplateRecord({name:'Private template'})];
    clearAutosaveSchedule();
  });
  await choose(page,'team');
  await page.uncheck('#driveLiveOpen');
  await page.click('#openGoogleDriveFileBtn');
  await password(page,separate);
  await active(page,'team','team');
  const result=await page.evaluate(async({original,separate})=>{
    const prefs=()=>[pageSettings().seatTextScale,pageSettings().generatorSeed,pageSettings().protectShare,loadDismissedHintKeys().has('private-hint')];
    const first=prefs();
    state.students[0].firstName='SharedOffline';
    pageSettings().seatTextScale=115;
    const saved=await writeLocalBrowserSave({reason:'google-drive-fallback'});
    const primary=await BrowserDataStore.getPrimarySave();
    const privateSave=JSON.parse(await decryptTextEnvelope(JSON.parse(primary),original));
    await verifyBackupManifest(privateSave);
    const wrong=await decryptTextEnvelope(JSON.parse(primary),separate).then(()=>true,()=>false);
    const pending=await DriveRecovery.prepare('team',separate);
    return {first,saved,wrong,personal:[privateSave.classes[0].students[0].firstName,privateSave.pageSettings.seatTextScale,
      privateSave.roomTemplates[0].name,privateSave.pageSettings.googleDriveFileId],
      shared:pending.data.classes[0].students[0].firstName,personalInTeam:JSON.stringify(pending.data).includes('MY_PRIVATE_SETTING')};
  },{original,separate});
  expect(result).toEqual({first:[125,'MY_PRIVATE_SETTING',true,true],saved:true,wrong:false,
    personal:['home',115,'Private template',''],shared:'SharedOffline',personalInTeam:false});
  await page.evaluate(()=>secureLockWithSecret(currentSessionEncryptionKey(),'encryption-key'));
  expect(await page.evaluate(()=>[uiState.pageLocked,DriveWorkspaces.recent().length,DriveWorkspaces.fileKey()])).toEqual([true,0,'']);
  await page.reload();
  await page.locator('#pageLockUnlockInput').fill(original);
  await page.evaluate(()=>attemptPageUnlock());
  expect(await page.evaluate(()=>[uiState.pageLocked,DriveWorkspaces.isShared(),googleDriveConfig().fileId,
    state.students[0].firstName,pageSettings().seatTextScale,pageSettings().protectShare,currentSessionEncryptionKey()===DriveWorkspaces.fileKey()]))
    .toEqual([false,false,'','home',115,true,true]);
});

test('shared browsing leaves a personal linked file suspended until the teacher returns',async({page})=>{
  test.setTimeout(75000);
  await setup(page);
  await page.evaluate(()=>{
    uiState.linkedSaveHandle={name:'Personal.json'};
    uiState.linkedSaveFileName='Personal.json';
    uiState.linkedFileLastModified=1234;
    pageSettings().preferredStorage='linked';
  });
  await choose(page,'team');
  await page.uncheck('#driveLiveOpen');
  await page.click('#openGoogleDriveFileBtn');
  await password(page,separate);
  await active(page,'team','team');
  expect(await page.evaluate(()=>[uiState.linkedSaveHandle,pageSettings().preferredStorage])).toEqual([null,'googleDrive']);
  await choose(page);
  await page.locator('#recentWorkspaces button[data-kind=device]').click();
  await active(page,'','home');
  expect(await page.evaluate(()=>[uiState.linkedSaveHandle?.name,uiState.linkedFileLastModified,pageSettings().preferredStorage,writes]))
    .toEqual(['Personal.json',1234,'linked',[]]);
});

test('canceling a slow recent-file request cannot replace the active personal planner',async({page})=>{
  test.setTimeout(75000);
  await setup(page);
  await choose(page,'team');
  await page.uncheck('#driveLiveOpen');
  await page.click('#openGoogleDriveFileBtn');
  await password(page,separate);
  await active(page,'team','team');
  await choose(page);
  await page.locator('#recentWorkspaces [data-kind=device]').click();
  await active(page,'','home');
  await page.evaluate(()=>{
    const fetch=googleDriveFetch;
    window.googleDriveFetch=async(url,options)=>{
      if(url.includes('alt=media'))await new Promise(resolve=>{window.releaseDownload=resolve;});
      return fetch(url,options);
    };
  });
  await choose(page);
  await page.locator('#recentWorkspaces [data-kind=drive]').click();
  await page.waitForFunction(()=>!!window.releaseDownload);
  await page.click('#cancelGoogleDriveFileBtn');
  await page.evaluate(()=>releaseDownload());
  await active(page,'','home');
  expect(await page.evaluate(()=>[DriveWorkspaces.isShared(),currentSessionEncryptionKey(),writes])).toEqual([false,original,[]]);
});
