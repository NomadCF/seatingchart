import {test,expect} from '@playwright/test';

async function openShare(page){
  await page.goto('/index.html');
  await expect(page.locator('#welcomeLoadGoogleDriveBtn')).toBeEnabled();
  for(const id of ['welcomeEncryptionKeyInput','welcomeEncryptionKeyConfirmInput'])
    await page.fill('#'+id,'testing classroom password');
  await page.click('#welcomeSecurityStartBtn');
  await page.click('[data-cp=sample]');
  await expect(page.locator('#cpPaper')).toBeVisible();
  await page.evaluate(()=>Classroom.navigate('share'));
}

test('Drive actions require a session even with a remembered classroom and expire while open',async({page})=>{
  await openShare(page);
  await page.clock.install();
  await expect(page.locator('[data-save-menu-action=save-primary]')).toBeEnabled();
  await page.evaluate(()=>updateGoogleDriveSettings({preferredStorage:'googleDrive',googleDriveFileId:'stored',googleDriveFolderId:'folder'},{persist:false}));
  const remote=['[data-save-menu-action=save-primary]','[data-save-menu-action=google-drive-save]','[data-cp=drive-files]','[data-cp=drive-team]','#googleHubDriveSaveBtn','#googleHubDriveShareBtn','#drivePickerShared'];
  for(const selector of remote) await expect(page.locator(selector).first()).toBeDisabled();
  for(const selector of ['[data-cp=team-log]','[data-cp=print]','[data-cp=drive-connect]','#googleHubDriveConnectBtn'])
    await expect(page.locator(selector).first()).toBeEnabled();
  await page.evaluate(()=>{
    Object.assign(uiState,{googleDriveAccessToken:'simulated',googleDriveTokenExpiresAt:Date.now()+70000});
    updateGoogleDriveStatus('Connected');
  });
  for(const selector of remote) await expect(page.locator(selector).first()).toBeEnabled();
  await expect(page.locator('#openGoogleDriveFileBtn')).toBeDisabled();
  await page.clock.fastForward(11000);
  await page.evaluate(()=>SharedDriveCollaborationV64.applyDriveCapabilities({canEdit:false}));
  for(const selector of remote) await expect(page.locator(selector).first()).toBeDisabled();
  await expect(page.locator('[data-cp=drive-connect]')).toBeVisible();
  await page.evaluate(()=>{
    uiState.googleDriveTokenExpiresAt=Date.now()+3600000;
    updateGoogleDriveStatus('Reconnected');
  });
  await expect(page.locator('#addSharedDrivePermissionBtn')).toBeDisabled();
  await expect(page.locator('#googleHubDriveLoadBtn')).toBeEnabled();
});

test('Drive rejection disables remote actions and keeps local tools usable',async({page})=>{
  await openShare(page);
  await page.route('**/drive/v3/about*',route=>route.fulfill({json:{user:{permissionId:'teacher',displayName:'Sam',emailAddress:'teacher@example.org'}}}));
  await page.evaluate(()=>{
    window.google={accounts:{oauth2:{initTokenClient:options=>({
      requestAccessToken:()=>options.callback({access_token:'simulated',expires_in:3600})
    })}}};
  });
  const storage=await page.evaluate(()=>pageSettings().preferredStorage);
  await page.click('[data-cp=drive-connect]');
  await expect.poll(()=>page.evaluate(()=>uiState.googleDriveUser?.displayName)).toBe('Sam');
  await expect(page.locator('[data-cp=drive-connect]')).toBeHidden();
  expect(await page.evaluate(()=>pageSettings().preferredStorage)).toBe(storage);
  await expect(page.locator('#googleHubDriveShareBtn')).toBeEnabled();
  await expect(page.locator('#refreshSharedDriveBtn')).toBeDisabled();
  await expect(page.locator('#googleHubDriveSaveBtn')).toBeEnabled();
  await page.route('**/drive/v3/files/test',r=>r.fulfill({status:401,json:{}}));
  expect(await page.evaluate(()=>googleDriveFetch('https://www.googleapis.com/drive/v3/files/test',{},false).catch(e=>e.driveStatus))).toBe(401);
  await expect(page.locator('#googleHubDriveSaveBtn')).toBeDisabled();
  await expect(page.locator('[data-cp=drive-connect]')).toBeVisible();
  await expect(page.locator('[data-cp=print]').first()).toBeEnabled();
});
