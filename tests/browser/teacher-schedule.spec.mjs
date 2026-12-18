import { test, expect } from '@playwright/test';
import { ready } from './ready.mjs';

test('teacher schedule connects daily, weekly and monthly work to term and school-year setup without changing the class', async ({ page }) => {
  await ready(page);
  await page.evaluate(() => Classroom.navigate('chart'));
  await expect(page.locator('.cp-heading [data-cp=import]')).toBeVisible();
  await page.locator('.cp-heading [data-cp=import]').click();
  await expect(page.locator('#classSetupImportPanel')).toBeVisible();
  const before = await page.evaluate(() => {
    Classroom.navigate('tools');
    return [ClassroomState.stamp(), state.classes.length];
  });
  await expect(page.locator('.cp-heading p')).toContainText('Class 1');
  const schedule = page.getByRole('group', { name: 'Browse by schedule' });
  const list = page.locator('#cpToolList');
  for (const [label, action] of [
    ['Daily tasks', 'today'], ['This week', 'lessons'], ['This month', 'snapshot'], ['New term', 'reuseClass']
  ]) {
    await schedule.getByRole('button', { name: label }).click();
    await expect(schedule.getByRole('button', { pressed: true })).toHaveText(label);
    await expect(list.locator('[data-cp='+action+']')).toBeVisible();
  }
  await list.locator('[data-cp=reuseClass]').click();
  await expect(page.locator('#classTermInput')).toBeVisible();
  await page.keyboard.press('Escape');
  await schedule.getByRole('button', { name: 'New year' }).click();
  await list.locator('[data-cp=periods]').click();
  await expect(page.locator('#periodName')).toBeVisible();
  await page.getByText('New school year options').click();
  await expect(page.locator('[data-hub=year]')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => [ClassroomState.stamp(), state.classes.length])).toEqual(before);
});

test('teacher schedule fits a phone and keeps shortcuts unique, searchable and available within filters', async ({ page }) => {
  await ready(page);
  await page.setViewportSize({ width: 320, height: 760 });
  await page.evaluate(() => {
    localStorage.setItem('classroom-display-11', JSON.stringify({ pins: ['today', 'plans'] }));
    activeClassRecord().name = '<b>Homeroom</b>' + 'A'.repeat(56);
    Classroom.navigate('tools');
  });
  await expect(page.locator('.cp-heading p')).toContainText('<b>Homeroom</b>');
  const list = page.locator('#cpToolList');
  await expect(list.locator('h2').first()).toHaveText('Shortcuts');
  await expect(list.locator('[data-cp=today]')).toHaveCount(1);
  await page.fill('#cpToolSearch', 'attendance');
  await expect(list.locator('.cp-tile')).toHaveCount(1);
  await page.click('[data-cp=filterTools-week]');
  await expect(list.getByText('No matching tools')).toBeVisible();
  await page.click('[data-cp=clearTools]');
  await expect(page.locator('#cpToolSearch')).toHaveValue('');
  await page.click('[data-cp=filterTools-0]');
  await expect(list.locator('[data-cp=today]')).toBeVisible();
  expect(await page.locator('.cp-main, .cp-tool-filters, .cp-tool-filters button').evaluateAll(elements =>
    elements.every(el => el.scrollWidth <= el.clientWidth + 2)
  )).toBe(true);
});
