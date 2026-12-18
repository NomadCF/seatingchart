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
  const button=page.locator('[data-cp=switch-file]').first();
  if(!await button.isVisible())await page.locator('.cp-mast button[data-cp=menu]').click();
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
  await expect(page.locator('#deviceWorkspaces button')).toHaveCount(1);
  await page.locator('#deviceWorkspaces button').click();
  await password(page,original);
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
  await expect(page.locator('#deviceWorkspaces button')).toHaveCount(0);
  await page.setInputFiles('#workspaceUpload',file);
  await password(page,separate);
  await active(page,'','device');
  await choose(page);
  await page.locator('#deviceWorkspaces button').click();
  await password(page,original);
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
  await page.locator('#deviceWorkspaces button').click();
  await password(page,original);
  await active(page,'','home');
  await expect(page.locator('#classroom')).toBeVisible();
  await expect(page.locator('#driveReadOnlyBanner')).toBeHidden();
  expect(await page.evaluate(()=>writes)).toEqual([]);
});
