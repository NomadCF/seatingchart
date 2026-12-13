import { test, expect } from '@playwright/test';
import { copyFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

test('a standalone download can shuffle names and seat a sample class offline', async ({ page, context }, testInfo) => {
  const file = testInfo.outputPath('My seating planner.html');
  copyFileSync(new URL('../../dist/Classroom-Seating-Planner.html', import.meta.url), file);
  await context.setOffline(true);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(file).href, { waitUntil: 'domcontentloaded' });

  const act = key => page.locator(`button[data-cp="${key}"]:visible`).first().click();
  await act('guest');
  await page.locator('#cpNames').fill('Alex Ray\nSam Reed\nDrew Lee');
  await act('random');
  await expect(page.locator('#cpResults li')).toHaveCount(3);
  await act('back');

  const password = 'fictional offline classroom';
  await page.locator('#welcomeEncryptionKeyInput').fill(password);
  await page.locator('#welcomeEncryptionKeyConfirmInput').fill(password);
  await page.locator('#welcomeSecurityStartBtn').click();
  await act('sample');
  const count = await page.evaluate(() =>
    ClassroomEngine.seats(ClassroomEngine.fresh()).filter(seat => seat.assignedStudentId).length);
  expect(count).toBe(24);
  expect(errors).toEqual([]);
});
