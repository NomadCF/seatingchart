import {test,expect} from '@playwright/test';
const password='fictional planner password';
async function start(page){
  await page.goto('/index.html');
  await page.fill('#welcomeEncryptionKeyInput',password);
  await page.fill('#welcomeEncryptionKeyConfirmInput',password);
  await page.click('#welcomeSecurityStartBtn');
  await page.click('[data-cp=sample]');
  await expect(page.locator('#cpPaper')).toBeVisible();
}
async function command(page,key){
  const button=page.locator('#classroom [data-cp="'+key+'"]').first();
  if(!await page.locator('#cpToolkit').isVisible())await page.click('.cp-mast [data-cp=menu]');
  await button.click({timeout:5000});
}
async function openSecurity(page){
  await expect(page.locator('#settingsModal')).toBeVisible();
  const picker=page.locator('#settingsMobilePageSelect');
  if(await picker.isVisible())await picker.selectOption('security');
  else await page.click('#settingsPageSecurityBtn');
}
async function verify(page,value=password){
  await page.fill('#settingsAccessInput',value);
  await page.click('#settingsAccessContinueBtn');
}
test('keep unlocked permits navigation until password lock, including idle without a PIN',async({page})=>{
  await start(page);
  await command(page,'settings');await verify(page);
  await openSecurity(page);
  await page.check('#settingProtectShare');
  await page.click('#closeSettingsBtn');
  await command(page,'nav-share');await verify(page,'wrong password');
  await expect(page.locator('#settingsAccessError')).toBeVisible();
  await verify(page);
  await expect(page.locator('.cp-main [data-cp=team-log]')).toBeVisible();
  await command(page,'nav-chart');
  await command(page,'settings');await verify(page);
  await openSecurity(page);
  await page.fill('#settingAutoLockMinutes','1');
  await page.check('#settingKeepUnlocked');
  await page.click('#closeSettingsBtn');
  await command(page,'settings');await page.click('#closeSettingsBtn');
  await command(page,'nav-share');
  await expect(page.locator('.cp-main [data-cp=team-log]')).toBeVisible();
  await page.evaluate(()=>performConfiguredAutoLock('inactive timeout'));
  await expect(page.locator('#pageLockOverlay')).toBeVisible();
  await page.fill('#pageLockUnlockInput','wrong password');await page.click('#pageUnlockBtn');
  await expect(page.locator('#pageLockError')).toBeVisible();
  await page.fill('#pageLockUnlockInput',password);await page.click('#pageUnlockBtn');
  await expect(page.locator('#pageLockOverlay')).toBeHidden();
  await expect(page.locator('#classroom')).toBeVisible();
  await command(page,'lock');
  await expect(page.locator('#pageLockOverlay')).toBeVisible();
  await page.reload();
  await expect(page.locator('#pageLockOverlay')).toBeVisible();
  await page.fill('#pageLockUnlockInput',password);await page.click('#pageUnlockBtn');
  await expect(page.locator('#classroom')).toBeVisible();
  expect(await page.evaluate(()=>state.students.length)).toBe(24);
});
test('logout cancels safely and forgets tab access while retaining the encrypted class',async({page})=>{
  await start(page);
  await command(page,'logout');await page.click('#confirmCancelBtn');
  await expect(page.locator('#cpPaper')).toBeVisible();
  await page.evaluate(async()=>{
    await cacheSameTabReloadSessionEncryptionKey();
    sessionStorage.setItem(GOOGLE_DRIVE_TOKEN_SESSION_KEY,'test-token');
    sessionStorage.setItem(GOOGLE_DRIVE_USER_SESSION_KEY,'test-user');
    sessionStorage.setItem('unrelated','retain');
  });
  await command(page,'logout');
  await page.click('#confirmContinueBtn');
  await expect(page.locator('#welcomeStartFreshBtn')).toBeVisible({timeout:15000});
  await expect(page.locator('#welcomeEncryptionKeyInput')).toHaveValue('');
  expect(await page.evaluate(()=>[currentSessionEncryptionKey(),...[
    SAME_TAB_RELOAD_SECRET_SESSION_KEY,SAME_TAB_RELOAD_WRAPPED_KEY_SESSION_KEY,GOOGLE_DRIVE_TOKEN_SESSION_KEY,GOOGLE_DRIVE_USER_SESSION_KEY,'unrelated'
  ].map(k=>sessionStorage.getItem(k))])).toEqual(['',null,null,null,null,'retain']);
  await page.reload();
  await page.fill('#welcomeEncryptionKeyInput',password);await page.click('#welcomeSecurityStartBtn');
  await expect(page.locator('#cpPaper')).toBeVisible();
  expect(await page.evaluate(()=>state.students.length)).toBe(24);
});
test('failed logout save leaves edits and credentials available for recovery',async({page})=>{
  await start(page);
  await page.evaluate(()=>{writeLocalBrowserSave=async()=>false;});
  await command(page,'logout');
  await page.click('#confirmContinueBtn');
  await expect(page.locator('#confirmModalTitle')).toHaveText('Still signed in');
  await page.click('#confirmCancelBtn');
  await expect(page.locator('#cpPaper')).toBeVisible();
  expect(await page.evaluate(()=>[state.students.length,!!currentSessionEncryptionKey(),document.body.inert])).toEqual([24,true,false]);
});
