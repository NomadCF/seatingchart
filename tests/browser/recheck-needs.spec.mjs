import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    const E=ClassroomEngine,room=E.template('empty');
    addStudent({id:'jo',firstName:'Jo',requirements:{nearTeacher:true}});
    addStudent({id:'sam',firstName:'Sam'});
    E.add(room,'teacher',300,140);
    Object.assign(E.add(room,'seat',300,385),{label:'Birch',assignedStudentId:'sam'});
    Object.assign(E.add(room,'seat',1930,1100),{label:'Cedar',assignedStudentId:'jo'});
    E.commit(room,'Prepare two desks',true);
    Classroom.navigate('chart');
  });
});

const seats=page=>page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).map(s=>s.assignedStudentId));
const history=page=>page.evaluate(()=>getStudent('jo').accommodationHistory.length);
const unchanged=['sam','jo'],improved=['jo','sam'];

test('an unchanged needs save previews both assignments, moves once and undoes without a false history entry',async({page})=>{
  await page.click('#cpList [data-cp=needs-0]');
  await expect(page.locator('#needsPreview')).toContainText('Birch');
  await expect(page.locator('#needsPreview')).toContainText('Sam');
  await expect(page.locator('#saveStudentEditBtn')).toHaveText('Save & move');
  expect(await seats(page)).toEqual(unchanged);
  await page.click('#saveStudentEditBtn');
  await expect(page.locator('#studentEditModal')).toBeHidden();
  expect(await seats(page)).toEqual(improved);
  expect(await history(page)).toBe(0);
  await page.click('[data-cp=undo]');
  expect(await seats(page)).toEqual(unchanged);
  expect(await page.evaluate(()=>getStudent('jo').requirements.nearTeacher)).toBe(true);
});

test('the full editor rechecks on resave, skips a grade-only edit and rejects stale placements',async({page})=>{
  const edit=async()=>{
    await page.evaluate(()=>Classroom.navigate('students'));
    await page.click('[data-cp=edit-0]');
    await expect(page.locator('#needsPreview')).toContainText('Birch');
  };
  await edit();
  await page.fill('#editGrade','06');
  await expect(page.locator('#needsPreview')).toBeHidden();
  await page.click('#saveStudentEditBtn');
  expect(await seats(page)).toEqual(unchanged);
  await edit();
  await page.click('#saveStudentEditBtn');
  expect(await seats(page)).toEqual(improved);
  expect(await history(page)).toBe(0);
  await page.evaluate(()=>undoLastChangeCore());
  await edit();
  await page.evaluate(()=>{activeClassRecord().needPriority.reverse();});
  await page.click('#saveStudentEditBtn');
  await expect(page.locator('#needsPreview')).toContainText('Classroom changed');
  expect(await seats(page)).toEqual(unchanged);
});

test('directory resaves a profile or a bulk setting with the same need and avoids moves for a nickname only',async({page})=>{
  const open=()=>page.evaluate(()=>StudentDirectory.profile(state.activeClassId,'jo'));
  await open();
  await expect(page.locator('#dirImpact')).toContainText('Birch');
  await page.fill('#dirNickname','Joey');
  await page.click('[data-hub=saveProfile]');
  expect(await seats(page)).toEqual(unchanged);
  await open();
  await page.click('[data-hub=saveProfile]');
  await expect(page.locator('#dirPlacement')).toContainText('Birch');
  expect(await seats(page)).toEqual(improved);
  expect(await history(page)).toBe(0);
  await page.evaluate(()=>{ClassroomHome.close();undoLastChangeCore();StudentDirectory.open();});
  await page.click('[data-hub=bulkNeeds]');
  await page.selectOption('#bulkField','nearTeacher');
  await page.check('[data-bulk="0"]');
  await expect(page.locator('#bulkPreview')).toContainText('Recheck existing needs');
  await expect(page.locator('#bulkPreview')).toContainText('Birch');
  expect(await seats(page)).toEqual(unchanged);
  await page.click('[data-hub=saveBulk]');
  expect(await seats(page)).toEqual(improved);
  expect(await history(page)).toBe(0);
});

test('reapplying the same advanced preset previews placement and honors cancellation',async({page})=>{
  await page.evaluate(()=>PlanningToolsV66.open('bulk'));
  await page.check('[data-bulk-student-id=jo]');
  const apply=page.locator('[data-apply-requirement-preset=builtin-near-teacher]');
  await apply.click();
  await expect(page.locator('#confirmModalMessage')).toContainText('Birch');
  await page.click('#confirmCancelBtn');
  expect(await seats(page)).toEqual(unchanged);
  await apply.click();
  await page.click('#confirmContinueBtn');
  expect(await seats(page)).toEqual(improved);
  expect(await history(page)).toBe(0);
});

test('choosing an alternative keeps its exact seat through the full editor and Save',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine,room=E.fresh();
    E.add(room,'seat',535,350).label='Elm';
    E.commit(room,'Add another nearby seat',true);
  });
  await page.click('#cpList [data-cp=needs-0]');
  await page.click('#needsOptions',{timeout:7000});
  await expect(page.locator('#hubTitle')).toContainText('Compare seating options');
  const other=page.locator('[data-hub=placementOption]').first();
  const preview=await other.locator('..').locator('p').textContent();
  await other.click();
  await expect(page.locator('#needsPreview')).toHaveText(preview);
  await page.click('#showStudentDetails');
  await page.fill('#editGrade','07');
  await expect(page.locator('#needsPreview')).toHaveText(preview);
  await page.click('#saveStudentEditBtn');
  const target=preview.includes('→ Seat 3 · Elm')?2:0;
  expect((await seats(page))[target]).toBe('jo');
  expect(await history(page)).toBe(0);
});

test('saving unchanged needs preserves the original peer order without creating a history entry',async({page})=>{
  await page.evaluate(()=>{
    addStudent({id:'annie',firstName:'Annie'});
    getStudent('jo').requirements.minDistanceStudentIds=['sam','annie'];
    openStudentEditModal('jo',{needsOnly:true});
  });
  await page.click('#saveStudentEditBtn');
  expect(await page.evaluate(()=>getStudent('jo').requirements.minDistanceStudentIds)).toEqual(['sam','annie']);
  expect(await history(page)).toBe(0);
});
