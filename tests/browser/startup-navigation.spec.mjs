import { test, expect } from '@playwright/test';

const original = 'fictional planner password';

async function createPassword(page, password) {
  await expect(page.locator('#welcomeEncryptionKeyConfirmInput')).toBeVisible();
  await page.locator('#welcomeEncryptionKeyInput').fill(password);
  await page.locator('#welcomeEncryptionKeyConfirmInput').fill(password);
  await page.locator('#welcomeSecurityStartBtn').click();
  await expect(page.locator('#classroom [data-cp="layout-rows"]')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.v4-workflow-shell')).toBeHidden();
}

async function reopen(page) {
  // A new tab keeps the encrypted browser save without the reload session key.
  const context = page.context();
  await page.close();
  const next = await context.newPage();
  await next.goto('/index.html');
  await expect(next.locator('#welcomeStartFreshBtn')).toBeVisible({ timeout: 15000 });
  return next;
}

async function expectSampleChart(page) {
  await expect(page.locator('#cpPaper')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('.v4-workflow-shell')).toBeHidden();
  await expect(page.locator('#cpList [data-pupil]')).toHaveCount(24);
  await expect(page.locator('#cpList')).toContainText('Avery Chen');
  await expect(page.locator('.cp-stats strong')).toHaveText(['24', '24', '0']);
}

async function useSidebar(page, action) {
  const button = page.locator(`#classroom .cp-rail [data-cp="${action}"]`);
  if (!await button.isVisible()) await page.locator('button[data-cp="menu"]').click();
  await button.click();
}

test('Start Fresh returns to room choices and autosaves changes under the new password', async ({ page }) => {
  await page.goto('/index.html');
  await createPassword(page, original);
  const fresh = await reopen(page);
  await fresh.locator('#welcomeStartFreshBtn').click();
  await fresh.locator('#confirmContinueBtn').click();
  const replacement = 'new fictional planner password';
  await createPassword(fresh, replacement);
  await fresh.locator('[data-cp="sample"]').click();
  await expectSampleChart(fresh);
  // Allow the regular idle autosave to finish. A manual save would mask a paused planner.
  await expect.poll(() => fresh.evaluate(() => !uiState.autosaveDirtySince && !uiState.autosaveInProgress),
    { timeout: 20000 }).toBe(true);

  const saved = await reopen(fresh);
  await saved.locator('#welcomeEncryptionKeyInput').fill(replacement);
  await saved.locator('#welcomeSecurityStartBtn').click();
  await expectSampleChart(saved);
});

test('opening an encrypted backup from recovery enters the restored chart after a password retry', async ({ page }) => {
  await page.goto('/index.html');
  await createPassword(page, original);
  await page.locator('[data-cp="sample"]').click();
  const backup = await page.evaluate(() => exportPayload('all'));
  const recovery = await reopen(page);
  const chooser = recovery.waitForEvent('filechooser');
  await recovery.locator('#welcomeLoadExistingBtn').click();
  await (await chooser).setFiles({
    name: 'fictional-class.json', mimeType: 'application/json', buffer: Buffer.from(backup)
  });
  await recovery.locator('#encryptionKeyPromptInput').fill('incorrect password');
  await recovery.locator('#encryptionKeyContinueBtn').click();
  await expect(recovery.locator('#encryptionKeyModalMessage')).toContainText('did not unlock');
  await expect(recovery.locator('#classroom')).toBeHidden();
  await recovery.locator('#encryptionKeyPromptInput').fill(original);
  await recovery.locator('#encryptionKeyContinueBtn').click();
  await expectSampleChart(recovery);
});

test('reloading a locked planner keeps the chart hidden until a successful unlock', async ({ page }) => {
  await page.goto('/index.html');
  await createPassword(page, original);
  await page.locator('[data-cp="sample"]').click();
  await useSidebar(page, 'lock');
  const pin = '32109876';
  await page.locator('#pageLockSetupInput').fill(pin);
  await page.locator('#pageLockSetupConfirmInput').fill(pin);
  await page.locator('#pageLockSetupSaveBtn').click();
  const unlock = page.locator('#pageLockUnlockInput');
  await expect(unlock).toBeVisible({ timeout: 15000 });
  await page.reload();
  await unlock.fill('00000000');
  await page.locator('#pageUnlockBtn').click();
  await expect(page.locator('#pageLockError')).toContainText('Incorrect');
  await expect(page.locator('#classroom')).toBeHidden();
  await unlock.fill(pin);
  await page.locator('#pageUnlockBtn').click();
  await expectSampleChart(page);
  await useSidebar(page, 'nav-students');
  await page.locator('.cp-main [data-cp=section-students]').click();
  await expect(page.locator('#classSetupStudentsMain #studentList')).toBeVisible();
  await expect(page.locator('#classSetupStudentsMain .student-card')).toHaveCount(24);
});

test('an editable Drive class opened from recovery goes straight to the seating chart', async ({ page }) => {
  await page.goto('/index.html');
  await createPassword(page, original);
  await page.locator('[data-cp="sample"]').click();
  const backup = await page.evaluate(() => exportPayload('all'));
  const recovery = await reopen(page);
  await recovery.evaluate(payload => {
    uiState.googleDriveAccessToken = 'simulated';
    uiState.googleDriveTokenExpiresAt = Date.now() + 3600000;
    const file = {
      id: 'example', name: 'Fictional classroom', ownedByMe: false, capabilities: { canEdit: true },
      version: '1', md5Checksum: 'same', appProperties: {
        app: GOOGLE_DRIVE_APP_PROPERTY, kind: 'current-save',
        dataSchemaVersion: String(DATA_SCHEMA_VERSION), minimumReaderSchemaVersion: String(MIN_SUPPORTED_DATA_SCHEMA_VERSION)
      }
    };
    window.googleDriveFetch = async url => {
      if (url.includes('/about?')) return Response.json({ user: { displayName: 'Taylor', permissionId: '1234' } });
      if (url.includes('files?')) return Response.json({ files: [file] });
      if (url.includes('alt=media')) return new Response(payload);
      return Response.json(file);
    };
  }, backup);
  await recovery.locator('#welcomeLoadGoogleDriveBtn').click();
  await recovery.getByRole('radio', { name: 'Select Fictional classroom' }).check();
  await recovery.locator('#openGoogleDriveFileBtn').click();
  await recovery.locator('#encryptionKeyPromptInput').fill(original);
  await recovery.locator('#encryptionKeyContinueBtn').click();
  await expectSampleChart(recovery);
  await expect(recovery.locator('#driveTeamStatus')).toContainText('Shared with me');
  expect(await recovery.evaluate(async()=>{
    const rows=await BrowserDataStore.recoveryRecords();
    const previous=rows.find(row=>DriveWorkspaces.local(row.id));
    return previous && JSON.parse((await DriveRecovery.read(previous.id)).payload).encrypted;
  })).toBe(true);
  await recovery.locator('[data-cp="pick-0"]').click();
  await recovery.locator('[data-cp="unseat"]').click();
  await expect(recovery.locator('.cp-stats strong')).toHaveText(['24', '23', '1']);
});

test('Factory Reset after a normal unlock accepts a new password and opens an empty classroom', async ({ page }) => {
  await page.goto('/index.html');
  await createPassword(page, original);
  const unlocked = await reopen(page);
  await unlocked.locator('#welcomeEncryptionKeyInput').fill(original);
  await unlocked.locator('#welcomeSecurityStartBtn').click();
  await unlocked.locator('[data-cp="sample"]').click();
  await expectSampleChart(unlocked);
  await useSidebar(unlocked, 'settings');
  await unlocked.locator('#settingsAccessInput').fill(original);
  await unlocked.locator('#settingsAccessContinueBtn').click();
  await expect(unlocked.locator('#settingsModal')).toBeVisible();
  const picker = unlocked.locator('#settingsMobilePageSelect');
  if (await picker.isVisible()) await picker.selectOption('maintenance');
  else await unlocked.locator('#settingsPageMaintenanceBtn').click();
  await unlocked.locator('#factoryResetEverythingBtn').click();
  await unlocked.locator('#confirmContinueBtn').click();
  await createPassword(unlocked, 'fictional password after reset');
  await unlocked.locator('[data-cp="layout-rows"]').click();
  await expect(unlocked.locator('.cp-stats strong')).toHaveText(['0', '0', '24']);
});
