import { test, expect } from '@playwright/test';
import { ready } from './ready.mjs';

test.beforeEach(async ({page}) => {
  await ready(page);
  await expect(page.locator('#classSetupOverviewPanel, #classSetupRail, #classSetupManagerPanel')).toHaveCount(0);
});

async function section(page, id) {
  const picker = page.locator('#classSetupMobileSectionSelect');
  if (await picker.isVisible()) await picker.selectOption(id);
  else await page.locator('#classSetupTopNav [data-class-setup-section="'+id+'"]').click();
}

test('roster entry protects against blank records and duplicate IDs, then follows active seats', async ({page}) => {
  await expect(page.locator('#welcomeStartFreshBtn')).toBeHidden();
  await page.locator('#addStudentBtn').click();
  await expect(page.locator('#studentEntryError')).toBeVisible();
  await page.locator('#firstName').fill('Rowan');
  await page.locator('#studentId').fill('A10');
  await page.locator('#studentId').press('Enter');
  await page.locator('#firstName').fill('Second');
  await page.locator('#studentId').fill(' A10 ');
  await page.locator('#addStudentBtn').click();
  await expect(page.locator('#studentEntryError')).toContainText('already in use');
  expect(await page.evaluate(() => state.students.map(x=>x.firstName))).toEqual(['Rowan']);
  await section(page,'review');
  await expect(page.locator('#classSetupReviewSummary strong')).toHaveText(['1','0','0','0']);
  await expect(page.locator('#setupNext')).toHaveText('Seat students');
  await page.locator('#setupNext').click();
  await expect(page.locator('#cpList [data-pupil]')).toHaveCount(1);
});

test('import shortcut stays on import and navigation remains in bounds', async ({page}) => {
  await section(page,'import');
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
    PlannerWorkspace.updateReview(before,100);
    const hint=document.querySelector('#setupHint').textContent;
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
  await expect(page.locator('#v4ShareDashboard .v4-share-card')).toHaveCount(8);
  await page.locator('#exportSupportShareCard button').click();
  await expect(page.locator('#exportSupportModal')).toBeVisible();
  await page.keyboard.press('Escape');
  const drive=page.locator('#drivePollingShareCard button');
  await expect(drive).toBeDisabled();
  await page.evaluate(()=>{
    Object.assign(uiState,{googleDriveAccessToken:'simulated',googleDriveTokenExpiresAt:Date.now()+3600000});
    updateGoogleDriveStatus('Connected');
  });
  await expect(drive).toBeEnabled();
  await drive.click();
  await expect(page.locator('#drivePollingModal')).toBeVisible();
});

test('search combines with advanced filters without hiding the separate review list',async ({page})=>{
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

async function todayFromRoster(page) {
  if (!await page.locator('#cpToolkit').isVisible()) await page.locator('#cpDetailMenu').click();
  await page.locator('#cpToolkit').click();
  await expect(page.locator('#cpToolList')).toBeVisible();
}

test('older overview shortcuts open one Review setup with a route back to roster entry', async ({page}) => {
  await page.evaluate(() => {
    localStorage.setItem('classroom-display-11',JSON.stringify({pins:['advanced-setup','section-review']}));
    sessionStorage.setItem('classroomSeatingPlannerClassSetupV6','overview');
  });
  await todayFromRoster(page);
  await expect(page.locator('[data-cp=advanced-setup]')).toHaveCount(0);
  const shortcuts = page.locator('.cp-panel').filter({has:page.getByRole('heading',{name:'Shortcuts'})});
  await shortcuts.locator('[data-cp=section-review]').click();
  await expect(page.locator('#setupRoom')).toBeVisible();
  await expect(page.locator('#setupProgress')).toContainText('Roster readiness 0%');
  await page.locator('#setupNext').click();
  await expect(page.locator('#firstName')).toBeVisible();
  await expect(page.locator('#classSetupReviewPanel')).toBeHidden();
});

test('review flags identical names and returns to the roster without merging students', async ({page}) => {
  await page.evaluate(() => {
    addStudent({id:'R1',firstName:'Rowan',lastName:'Moss'});
    addStudent({id:'R2',firstName:'Rowan',lastName:'Moss'});
    renderAll();
  });
  await section(page,'review');
  const list=page.locator('#classSetupReviewList');
  await expect(list).toContainText('Possible duplicate names');
  await list.getByRole('button',{name:'Check roster'}).click();
  await expect(page.locator('#studentList .student-card:visible')).toHaveCount(2);
  await section(page,'review');
  await page.locator('#setupRoom').click();
  await expect(page.locator('body')).toHaveAttribute('data-workflow','room');
});

test('Today opens group membership directly and selective class reuse preserves the source roster',async ({page})=>{
  await page.evaluate(() => {
    addStudent({id:'R1',firstName:'Rowan'});
    renderAll();
  });
  await todayFromRoster(page);
  await page.locator('#cpToolList [data-cp=section-manager]').click();
  await expect(page.locator('#groupManagerModal')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#cpToolList [data-cp=classes]').click();
  await page.locator('#cpPopover [data-cp=reuseClass]').click();
  await expect(page.locator('#classTermInput')).toBeVisible();
  await page.locator('#rolloverClassNameInput').fill('Second class');
  await page.locator('#rolloverCopyRoster').uncheck();
  await page.locator('#rolloverCopyRules').uncheck();
  await page.locator('#rolloverCopyLayout').check();
  await page.locator('#createRolloverClassBtn').click();
  await expect(page.locator('#classToolsModal')).toBeHidden();
  expect(await page.evaluate(()=>state.classes.map(c=>[c.name,c.students.length]))).toEqual([['Class 1',1],['Second class',0]]);
});
