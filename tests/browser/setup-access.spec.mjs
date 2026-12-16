import { test, expect } from '@playwright/test';
import { ready } from './ready.mjs';

async function openSection(page, id) {
  const picker = page.locator('#classSetupMobileSectionSelect');
  if (await picker.isVisible()) await picker.selectOption(id);
  else await page.locator(`#classSetupTopNav [data-class-setup-section="${id}"]`).click();
  await expect(page.locator(`[data-class-setup-panel="${id}"]`)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await ready(page);
  await page.evaluate(() => {
    addStudent({ id: 'sample-1', firstName: 'Rowan' });
    renderAll();
    SharedDriveCollaborationV64.applyDriveCapabilities({ canEdit: false });
    SharedDriveCollaborationV64.applyInterfacePolicy({ driveRole: 'reader', preset: 'reviewer' });
    Classroom.enter();
    ProductExperience.setWorkflow('setup');
  });
});

test('reviewers can navigate student tools and inspect zones without creating one', async ({ page }) => {
  await openSection(page, 'requirements');
  await expect(page.locator('#classSetupRequirementsList')).toContainText('Rowan');
  await openSection(page, 'zones');
  const create = page.locator('#classSetupCreateZoneBtn');
  if (await create.isVisible() && await create.isEnabled()) await create.click();
  expect(await page.evaluate(() => state.zones.length)).toBe(0);
  await openSection(page, 'students');
  await expect(page.locator('#studentList')).toContainText('Rowan');
});

test('revoking room access removes the preview while review setup stays open', async ({ page }) => {
  await openSection(page, 'review');
  await expect(page.locator('#setupRoom')).toBeVisible();
  await page.evaluate(() => SharedDriveCollaborationV64.applyInterfacePolicy({
    driveRole: 'reader', capabilities: { ...collaborationPresetCapabilities('reviewer', 'reader'), room: 'none' }
  }));
  await expect(page.locator('#setupRoom')).toBeHidden();
  await expect(page.locator('#classSetupTopContinueBtn')).toBeHidden();
  await expect(page.locator('.v4-workflow-step[data-workflow="room"]')).toBeHidden();
  await expect(page.locator('#classSetupReviewPanel')).toBeVisible();
  await expect(page.locator('#classSetupReviewSummary strong').first()).toHaveText('1');
});
