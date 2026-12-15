import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    for(const [id,firstName] of [['a','Alex'],['b','Bea'],['c','Cam'],['d','Dee']])
      addStudent({id,firstName,requirements:{nearTeacher:id==='a'}});
    E.add(r,'teacher',1130,400);
    for(const [id,x,y] of [['c',860,610],['a',1130,610],['d',1400,610],['b',2100,1300]])
      E.add(r,'seat',x,y).assignedStudentId=id;
    E.commit(r,'Review test',true);
    Classroom.navigate('chart');
    openStudentEditModal('b',{needsOnly:true});
  });
  await page.check('#editRequirementNearTeacher');
});
const seats=page=>page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).map(s=>s.assignedStudentId));
const options=page=>page.locator('#classroomHub .placementChoices');
const gap=page=>options(page).locator('article').filter({hasText:'one desk between them'}).first();

test('compare the closest pair with one intervening desk before saving, then change the choice and undo',async({page})=>{
  await expect(page.locator('#needsPreview')).toContainText('Second closest desk');
  await expect(page.locator('#needsPreview')).toContainText('2 of 2');
  await page.click('#needsOptions');
  await expect(options(page)).toContainText('Recommended placement');
  await expect(gap(page)).toContainText('Alex');
  await expect(gap(page)).toContainText('Bea');
  expect(await options(page).evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(2);
  await gap(page).getByRole('button').click();
  await expect(page.locator('#needsPreview')).toContainText('one desk between them');
  expect(await seats(page)).toEqual(['c','a','d','b']);
  await page.click('#saveStudentEditBtn');
  const spaced=await seats(page);
  expect([spaced[0],spaced[2]].sort()).toEqual(['a','b']);
  await page.click('[data-cp=needResults]');
  const original=options(page).locator('article').filter({hasText:'Recommended placement'});
  await expect(original).toContainText('Closest desk');
  await original.getByRole('button').click();
  expect((await seats(page))[1]).toEqual('a');
  await page.click('.cp-heading [data-cp=undo]');
  expect(await seats(page)).toEqual(spaced);
  expect(await page.evaluate(()=>getStudent('b').requirements.nearTeacher)).toBe(true);
});

test('an alternative cannot apply after another editor changes a seat or the priority order',async({page})=>{
  await page.click('#saveStudentEditBtn');
  const saved=await seats(page);
  await page.click('[data-cp=needResults]');
  await page.evaluate(()=>{activeClassRecord().needPriority=NeedPriority.normalize(['side']);});
  await gap(page).getByRole('button').click();
  await expect(page.locator('#hubStatus')).toContainText('Classroom changed');
  expect(await seats(page)).toEqual(saved);
});

test('a saved need explains a next-closest desk outside the target with the nearer one held',async({page})=>{
  await page.click('#cancelStudentEditBtn');
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.fresh(),all=E.seats(r);
    all[0].y=1020;all[2].y=1180;
    all[1].locked=true;
    E.commit(r,'Check distance',true);
    openStudentEditModal('b',{needsOnly:true});
  });
  await page.check('#editRequirementNearTeacher');
  await expect(page.locator('#needsPreview')).toContainText('Only one desk');
  await expect(page.locator('#needsPreview')).toContainText('Second closest desk');
  await expect(page.locator('#needsPreview')).toContainText('outside the nearby area');
  await page.click('#saveStudentEditBtn');
  expect((await seats(page)).slice(0,2)).toEqual(['b','a']);
  await page.click('[data-cp=needResults]');
  await expect(page.locator('#classroomHub')).toContainText('1 of 2 near-teacher requests');
  await expect(page.locator('#classroomHub')).toContainText('Unmet preference');
});

test('resaving the closest pair offers a spaced alternative and keeps the chosen desks by default',async({page})=>{
  await page.click('#saveStudentEditBtn');
  const best=await seats(page);
  await page.click('#cpList [data-cp=needs-1]');
  await expect(page.locator('#saveStudentEditBtn')).toHaveText('Save needs');
  await page.click('#needsOptions');
  await expect(options(page)).toContainText('Current seats');
  await expect(gap(page)).toBeVisible();
  await page.click('#classroomHub [data-hub=close]');
  await page.click('#saveStudentEditBtn');
  expect(await seats(page)).toEqual(best);
  await page.click('[data-cp=needResults]');
  await gap(page).getByRole('button').click();
  expect((await seats(page))[1]).not.toBe('a');
  await page.click('[data-cp=needResults]');
  await options(page).locator('article').filter({hasText:'Return to previous seats'}).getByRole('button').click();
  expect(await seats(page)).toEqual(best);
});
