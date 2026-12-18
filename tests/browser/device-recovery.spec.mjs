import { test, expect } from '@playwright/test';
import { ready } from './ready.mjs';

test('an open browser planner survives manual and retention cleanup while inactive device copies can be removed', async ({ page }) => {
  await ready(page);
  await page.evaluate(async () => {
    Classroom.navigate('chart');
    const payload = await exportPayload('all');
    const stale = { at: Date.now() - 180 * 86400000, payload, pending: false, versions: [] };
    for (const id of ['device~active01', 'device~unused02']) {
      await BrowserDataStore.putRecord('classroom-recovery:' + id, stale);
    }
    await DriveWorkspaces.openDevice('device~active01');
    await RecoveryCenter.open();
  });
  const current = page.locator('#classroomHub article').filter({ hasText: 'Current browser planner' });
  await expect(current).toBeVisible();
  await expect(current.locator('[data-hub=remove], [data-hub=retry]')).toHaveCount(0);
  await expect(current.locator('[data-hub=download]')).toBeVisible();
  const inactive = page.locator('#classroomHub article').filter({ hasText: 'Browser planner …unused02' });
  await expect(inactive.locator('[data-hub=remove]')).toBeVisible();
  await page.getByText('Privacy & retention', { exact: true }).click();
  await page.fill('#retentionDays', '30');
  await page.click('[data-hub=retention]');
  await expect(page.locator('[data-expired]')).toHaveCount(1);
  await page.locator('[data-expired]').check();
  await page.click('[data-hub=clean]');
  await page.click('[data-hub=clean]');
  await expect(current).toBeVisible();
  await expect(inactive).toHaveCount(0);
  expect(await page.evaluate(async () => [
    DriveWorkspaces.currentId(),
    !!await DriveRecovery.read('device~active01'),
    !!await DriveRecovery.read('device~unused02')
  ])).toEqual(['device~active01', true, false]);
});
