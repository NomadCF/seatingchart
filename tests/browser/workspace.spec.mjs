import { test, expect } from '@playwright/test';
import { ready } from './ready.mjs';

test.beforeEach(async ({page}) => {
  await ready(page);
  await expect(page.locator('#studioNext')).toBeVisible();
});

test('roster entry protects against blank records and duplicate IDs, then follows active seats', async ({page}) => {
  await expect(page.locator('#welcomeStartFreshBtn')).toBeHidden();
  await page.locator('#studioNext').click();
  await page.locator('#addStudentBtn').click();
  await expect(page.locator('#studentEntryError')).toBeVisible();
  await page.locator('#firstName').fill('Rowan');
  await page.locator('#studentId').fill('A10');
  await page.locator('#studentId').press('Enter');
  await expect(page.locator('#v4SetupRules')).toHaveText('0');
  await page.locator('#firstName').fill('Second');
  await page.locator('#studentId').fill(' A10 ');
  await page.locator('#addStudentBtn').click();
  await expect(page.locator('#studentEntryError')).toContainText('already in use');
  expect(await page.evaluate(() => state.students.map(x=>x.firstName))).toEqual(['Rowan']);
  await page.evaluate(() => ClassSetupWorkspaceV54.setSection('overview'));
  await expect(page.locator('#studioNext')).toHaveText('Seat students');
  await page.locator('#studioNext').click();
  await expect(page.locator('#cpList [data-pupil]')).toHaveCount(1);
});

test('import shortcut stays on import and navigation remains in bounds', async ({page}) => {
  await page.locator('[data-studio-section="import"]').click();
  await expect(page.locator('#classSetupImportPanel')).toBeVisible();
  await expect(page.locator('#classSetupStudentsPanel')).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1)).toBeTruthy();
});

test('capacity, rules, temporary absences and linked Freeform seats use the active room', async ({page}) => {
  const result = await page.evaluate(() => {
    state.students = [normalizeStudent({firstName:'One',id:'1',requirements:{aisle:true}}),normalizeStudent({firstName:'Two',id:'2'})];
    const cell = Object.keys(state.cells)[0];
    state.cells[cell].assignedStudentId='1';
    state.layoutMode='freeform';
    state.freeformLayout.objects=[{type:'seat',cellKey:cell,x:10,y:10,width:50,height:70}];
    const before=PlannerWorkspace.snapshot();
    PlannerWorkspace.update(before);
    const hint=document.querySelector('#studioHint').textContent;
    state.todaySession={...state.todaySession,active:true,absentStudentIds:['2']};
    const after=PlannerWorkspace.snapshot();
    return [before.seatCount,before.placedCount,before.rules,before.roomReady,after.seatingReady,hint];
  });
  expect(result).toEqual([1,1,1,false,true,'Add 1 more seat for the active roster.']);
});

test('command search finds out-of-order words and opens Planner Packs',async ({page})=>{
  await page.evaluate(()=>ProductExperience.openCommandPalette());
  await page.locator('#v4CommandInput').fill('packs planner');
  await page.locator('#v4CommandInput').press('Enter');
  await expect(page.locator('#plannerPacksV720Modal')).toBeVisible();
});

test('sharing destinations open their own dialogs',async ({page})=>{
  await page.evaluate(()=>Classroom.navigate('share'));
  await page.click('.cp-main [data-cp=advanced-share]');
  await expect(page.locator('#v4ShareDashboard .v4-share-card')).toHaveCount(7);
  await page.locator('#exportSupportShareCard button').click();
  await expect(page.locator('#exportSupportModal')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#drivePollingShareCard button').click();
  await expect(page.locator('#drivePollingModal')).toBeVisible();
});

test('search combines with advanced filters without hiding the separate review list',async ({page})=>{
  await page.locator('#studioNext').click();
  await page.evaluate(()=>{
    addStudent({firstName:'Aria',lastName:'Wren',id:'12',notesPrivate:'Sample'});
    addStudent({firstName:'Aria',lastName:'Taylor',id:'13'});
    addStudent({firstName:'Sage',lastName:'Stone',id:'14',notesPrivate:'Sample'});
    renderAll();
  });
  const cards=page.locator('#studentList .student-card:visible');
  await page.locator('#v4StudentSearch').fill('aria');
  await expect(cards).toHaveCount(2);
  await page.locator('#studentAdvancedFilters input[value="notes"]').check();
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Wren');
  await page.locator('#v4StudentSearch').fill('13');
  await expect(cards).toHaveCount(0);
  await expect(page.locator('#rosterMatches')).toContainText('No matches');
  await page.locator('#clearStudentAdvancedFiltersBtn').click();
  await expect(cards).toHaveCount(3);
});

test('class switcher and all toolbar commands fit narrow laptop screens',async ({page})=>{
  for (const width of [940,1024,1241,1280,1366,1440]) {
    await page.setViewportSize({width,height:720});
    const bounds = await page.locator('.v4-topbar').evaluate(bar => {
      const more = document.querySelector('#v4MoreMenuBtn').getBoundingClientRect();
      return [bar.scrollWidth <= innerWidth + 1, more.right <= innerWidth, more.width > 0];
    });
    expect(bounds, String(width)).toEqual([true,true,true]);
  }
});
