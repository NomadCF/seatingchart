import { expect } from '@playwright/test';
import release from '../../package.json' with { type: 'json' };

export const releaseVersion = release.version;

// IndexedDB initialization can finish after DOMContentLoaded. Wait for both real dialogs.
export async function ready(page) {
  await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
  const passphrase = 'browser regression secure classroom passphrase 2026';
  await page.locator('#welcomeEncryptionKeyInput').fill(passphrase);
  await page.locator('#welcomeEncryptionKeyConfirmInput').fill(passphrase);
  await page.locator('#welcomeSecurityStartBtn').click();
  await expect(page.locator('#welcomeSecurityModal')).toBeHidden({ timeout: 15000 });
  // Open the roster editor through the same controls a teacher uses.
  await expect(page.locator('#classroom')).toBeVisible();
  if (!await page.locator('#cpToolkit').isVisible()) await page.locator('button[data-cp=menu]').click();
  await page.locator('#cpAreas [data-cp=nav-students]').click();
  await page.locator('.cp-main [data-cp=section-students]').click();
  await expect(page.locator('#classSetupStudentsPanel')).toBeVisible();
  await expect(page.locator('#gettingStartedModal')).toBeHidden();
}
