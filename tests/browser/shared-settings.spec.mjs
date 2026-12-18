import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
import {connectTeam} from './team-file.mjs';

const teamPassword='Only the shared classroom password';
const personalPassword='browser regression secure classroom passphrase 2026';
async function openSettings(page,tryTeamPassword=false){
  if(!await page.locator('#cpToolkit').isVisible())await page.click('.cp-mast [data-cp=menu]');
  await page.locator('#classroom [data-cp=settings]').first().click();
  if(tryTeamPassword){
    await page.fill('#settingsAccessInput',teamPassword);
    await page.click('#settingsAccessContinueBtn');
    await expect(page.locator('#settingsAccessError')).toBeVisible();
  }
  await page.fill('#settingsAccessInput',personalPassword);
  await page.click('#settingsAccessContinueBtn');
  await expect(page.locator('#settingsModal')).toBeVisible();
}

async function settingsSection(page,name){
  const picker=page.locator('#settingsMobilePageSelect');
  if(await picker.isVisible())await picker.selectOption(name);
  else await page.click('[data-settings-nav="'+name+'"]');
}

test('Settings, sample replacement and Undo keep both teachers connected to the same Drive revision',async({browser,page,baseURL})=>{
  const owner=await browser.newPage({baseURL});
  try {
    await Promise.all([ready(page),ready(owner)]);
    const payload=await owner.evaluate(key=>{
      setSessionEncryptionKey(key);
      return exportPayload('all');
    },teamPassword);
    const [file]=await Promise.all([
      connectTeam(owner,page,payload,{autosave:true}),
      (async()=>{
        await page.fill('#encryptionKeyPromptInput',teamPassword);
        await page.click('#encryptionKeyContinueBtn');
      })()
    ]);
    await expect(owner.locator('[data-cp=sample]')).toBeVisible();
    await page.evaluate(()=>{
      Object.assign(pageSettings(),{generatorSeed:'local-test',freeformGridSize:75,googleDriveConflictPolicy:'copy'});
      updatePageSettingsForm();
    });
    const driveState=()=>page.evaluate(()=>{
      const cfg=googleDriveConfig();
      return [cfg.fileId,cfg.remoteMd5,cfg.fileVersion,cfg.headRevisionId,pageSettings().preferredStorage,
        pageSettings().generatorSeed,pageSettings().freeformGridSize,pageSettings().googleDriveConflictPolicy,DrivePollingV66.isLive()];
    });
    const before=await driveState();
    expect(before).toEqual(['file','sum0',expect.any(String),'0','googleDrive','local-test',75,'copy',true]);
    await openSettings(page,true);
    await settingsSection(page,'saving');
    await expect(page.locator('#settingsApplyEncryptionKeyBtn')).toBeDisabled();
    await expect(page.locator('#settingPreferredStorage')).toBeDisabled();
    await expect(page.locator('#googleHubPreferredStorage')).toBeDisabled();
    await expect(page.locator('#settingsGoogleDriveForgetBtn')).toBeDisabled();
    await page.fill('#settingAutoSaveMinutes','2');
    await page.click('#closeSettingsBtn');
    await openSettings(page);
    await settingsSection(page,'maintenance');
    await page.click('#settingsSampleBtn');
    await expect(page.locator('#confirmModalMessage')).toContainText('shared Drive file');
    await page.click('#confirmCancelBtn');
    expect(await driveState()).toEqual(before);
    expect(await page.evaluate(()=>state.students.length)).toBe(0);
    expect(file.writes).toBe(0);
    expect(await page.evaluate(()=>[currentSessionEncryptionKey(),DriveWorkspaces.fileKey()])).toEqual([personalPassword,teamPassword]);
    await page.click('#settingsSampleBtn');
    await page.click('#confirmContinueBtn');
    await page.click('#closeSettingsBtn');
    await expect(owner.locator('#cpList [data-pupil]')).toHaveCount(12,{timeout:23000});
    expect(await owner.evaluate(()=>state.freeformLayout.objects.find(o=>o.cellKey==='2-3')?.anchorGroupIds)).toContain('b-front');
    expect(file.writes).toBe(1);
    await page.locator('.cp-heading [data-cp=undo]').click();
    await expect.poll(()=>owner.evaluate(()=>state.students.length),{timeout:23000}).toBe(0);
    expect(file.writes).toBe(2);
    expect((await driveState()).slice(4)).toEqual(before.slice(4));
  }finally{await owner.close();}
});

test('Shared starter sample requires confirmation and refuses an access change during review',async({browser,page,baseURL})=>{
  const owner=await browser.newPage({baseURL});
  try{
    await Promise.all([ready(page),ready(owner)]);
    const file=await connectTeam(owner,page,await owner.evaluate(()=>exportPayload('all')));
    await page.evaluate(()=>Classroom.enter());
    await page.click('[data-cp=sample]');
    await expect(page.locator('#confirmModalMessage')).toContainText('shared Drive file');
    file.viewer=true;
    await expect.poll(()=>page.evaluate(()=>uiState.googleDriveAccessRole),{timeout:15000}).toBe('reader');
    await page.click('#confirmContinueBtn');
    await expect(page.locator('#confirmModalTitle')).toHaveText('Sample data was not loaded');
    expect(await page.evaluate(()=>state.students.length)).toBe(0);
    expect(file.writes).toBe(0);
  }finally{await owner.close();}
});
