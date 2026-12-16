import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    for(const id of ['Avery','Blake','Casey','Dee'])addStudent({id,firstName:id,notesPrivate:'PRIVATE-NOTE',schoolId:'PRIV-'+id});
    const E=ClassroomEngine,room=E.template('rows',12);
    E.seats(room).at(-1).assignedStudentId='Avery';
    E.commit(room,'Prepare test room',true);
    state.classes.push(createClassRecord('Second period'));
    Classroom.navigate('chart');
  });
});

const occupied=page=>page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).flatMap((s,i)=>s.assignedStudentId?[i]:[]));

test('Fill order belongs to one class and survives undo, redo, encryption and sanitized sharing',async({page})=>{
  const select=page.getByRole('combobox',{name:'Fill order',exact:true});
  await expect(select).toHaveValue('random');
  await expect(select.locator('option')).toHaveText(['Random','Front to back','Back to front','Every other seat']);
  const signature=await page.evaluate(()=>seatingInputSignature());
  await select.selectOption('alternate');
  expect(await page.locator('.cp-heading').evaluate(n=>n.scrollWidth-n.clientWidth)).toBeLessThanOrEqual(1);
  expect(await page.evaluate(()=>state.classes.map(c=>c.fillOrder))).toEqual(['alternate','random']);
  expect(await page.evaluate(()=>seatingInputSignature())).not.toEqual(signature);
  await page.click('.cp-heading [data-cp=undo]');
  await expect(select).toHaveValue('random');
  await page.click('.cp-heading [data-cp=redo]');
  await expect(select).toHaveValue('alternate');
  expect(await occupied(page)).toEqual([11]);
  expect(await page.evaluate(async()=>{
    const {parsed}=await parseSupportedPayloadText(await exportPayload('all'));
    const cls=parsed.classes.find(c=>c.id===state.activeClassId);
    const clean=await ClassPrivacy.restrict(cls,'omit');
    const bad=await ClassPrivacy.restrict({...cls,fillOrder:'PRIVATE-NOTE'},'omit');
    return [cls.fillOrder,clean.fillOrder,bad.fillOrder,normalizeClassRecord({}).fillOrder,
      /PRIVATE-NOTE|PRIV-Avery/.test(JSON.stringify([clean,bad]))];
  })).toEqual(['alternate','alternate','random','random',false]);
});

test('Seat options sets the default, one-time fills keep it and a full shuffle reports skipped seats used',async({page})=>{
  await page.click('.cp-heading [data-cp=seatTools]');
  await page.selectOption('#cpMenuFillOrder','front');
  await page.click('#cpPopover [data-cp=dismiss]');
  await expect(page.locator('#cpFillOrder')).toHaveValue('front');
  await page.click('[data-cp=fill]');
  await expect(page.locator('#cpWaitingFillOrder')).toHaveValue('front');
  await page.selectOption('#cpWaitingFillOrder','alternate');
  await page.click('[data-cp=fillNow]');
  expect(await occupied(page)).toEqual([0,2,4,11]);
  expect(await page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).at(-1).assignedStudentId)).toBe('Avery');
  await page.click('[data-cp=assign]');
  expect(await occupied(page)).toEqual([0,1,2,3]);
  await page.click('[data-cp=add]');
  await page.fill('#cpPaste','Em Lee\nFin Kim\nGia Roy');
  await expect(page.locator('#cpAddFillOrder')).toHaveValue('front');
  await page.selectOption('#cpAddFillOrder','back');
  await page.click('[data-cp=append-assign]');
  expect(await occupied(page)).toEqual([0,6,7,8,9,10,11]);
  await expect(page.locator('#cpFillOrder')).toHaveValue('front');
  await page.selectOption('#cpFillOrder','alternate');
  await page.click('[data-cp=assign]');
  await expect(page.locator('#cpNotice')).toContainText('Used 1 skipped seat');
  expect(await occupied(page)).toEqual([0,1,2,4,6,8,10]);
});

test('Stale or read-only fill changes cannot overwrite a newer setting or seat waiting students',async({page})=>{
  await page.click('.cp-heading [data-cp=seatTools]');
  await page.evaluate(()=>{uiState.googleDriveAccessRole='reader';});
  await page.selectOption('#cpMenuFillOrder','front');
  await expect(page.locator('#cpError')).toContainText('Editing is unavailable');
  await expect(page.locator('#cpMenuFillOrder')).toHaveValue('random');
  await page.evaluate(()=>{uiState.googleDriveAccessRole='writer';activeClassRecord().fillOrder='back';});
  await page.selectOption('#cpMenuFillOrder','alternate');
  await expect(page.locator('#cpError')).toContainText('Classroom changed');
  await expect(page.locator('#cpMenuFillOrder')).toHaveValue('back');
  await page.click('#cpPopover [data-cp=dismiss]');
  await page.click('[data-cp=assign]');
  await expect(page.locator('#cpNotice')).toContainText('Classroom changed');
  expect(await occupied(page)).toEqual([11]);
  await page.evaluate(()=>{
    activeClassRecord().itemHolds=[{id:ClassroomEngine.seats(state.freeformLayout)[0].id,by:'other',until:Date.now()+60000}];
  });
  await page.click('[data-cp=fill]');
  await expect(page.locator('#cpDestination option').first()).toContainText('10 open');
  await page.evaluate(()=>{activeClassRecord().fillOrder='front';});
  await page.click('[data-cp=fillNow]');
  await expect(page.locator('#cpError')).toContainText('Classroom changed');
  expect(await occupied(page)).toEqual([11]);
  expect(await page.evaluate(()=>FillOrder.current())).toBe('front');
});
