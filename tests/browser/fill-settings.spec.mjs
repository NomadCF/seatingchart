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
  await expect(select.locator('option')).toHaveText(['Random','Front to back','Back to front','Every other seat','Zigzag']);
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
  await expect(page.locator('#cpPopover')).toContainText('6 of 7 seated · 1 waiting');
  await expect(page.locator('#cpPopover')).toContainText('Moving to the waiting list');
  expect(await occupied(page)).toEqual([0,6,7,8,9,10,11]);
  await page.click('#cpCancelFill');
  expect(await occupied(page)).toEqual([0,6,7,8,9,10,11]);
  await page.click('[data-cp=assign]');
  await page.click('#cpUseSkipped');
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

test('Zigzag shifts alternate rows and spacing decisions are guarded against stale changes',async({page})=>{
  await page.selectOption('#cpFillOrder','zigzag');
  await page.click('[data-cp=assign]');
  expect(await occupied(page)).toEqual([0,2,4,7]);
  await page.click('[data-cp=add]');
  await page.fill('#cpPaste','Em Lee\nFin Kim\nGia Roy');
  await page.click('[data-cp=append-assign]');
  await expect(page.locator('#cpPopover')).toContainText('6 of 7 seated · 1 waiting');
  expect(await page.evaluate(()=>state.students.length)).toBe(4);
  await page.click('#cpCancelFill');
  await expect(page.locator('#cpPaste')).toHaveValue('Em Lee\nFin Kim\nGia Roy');
  await page.click('[data-cp=append-assign]');
  await page.evaluate(()=>{activeClassRecord().fillOrder='front';});
  await page.click('#cpUseSkipped');
  await expect(page.locator('#cpError')).toContainText('Classroom changed');
  expect(await page.evaluate(()=>state.students.length)).toBe(4);
  expect(await occupied(page)).toEqual([0,2,4,7]);
});

test('Keep spacing leaves gaps, adds students and seats them in one undo even with protected notes',async({page})=>{
  await page.evaluate(async()=>{
    activeClassRecord().protectedNotes=await encryptTextWithSecret('[]','sample-private-password','private-notes');
  });
  await page.click('[data-cp=add]');
  await page.fill('#cpPaste','Em Lee\nFin Kim\nGia Roy');
  await page.selectOption('#cpAddFillOrder','alternate');
  await expect(page.locator('#cpSpacing')).toContainText('6 seats in the pattern · 6 skipped');
  await page.click('[data-cp=append-assign]');
  await page.click('#cpKeepSpacing');
  expect(await occupied(page)).toEqual([0,2,4,6,8,10]);
  expect(await page.evaluate(()=>[
    state.students.length,ClassroomEngine.seats(state.freeformLayout).filter(s=>s.assignedStudentId&&!getStudent(s.assignedStudentId)).length,
    FillOrder.current()
  ])).toEqual([7,0,'random']);
  await page.click('.cp-heading [data-cp=undo]');
  expect(await occupied(page)).toEqual([11]);
  expect(await page.evaluate(()=>state.students.length)).toBe(4);
});

test('Seat waiting counts gaps within its selected zone and keeps every existing assignment',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.fresh();
    r.zones.push(normalizeZoneRecord({id:'test-zone',name:'Test area'},0));
    E.seats(r).slice(0,3).forEach(s=>s.zoneIds=['test-zone']);
    E.commit(r,'Choose first three desks',true);
    Classroom.navigate('chart');
  });
  await page.click('[data-cp=fill]');
  await page.selectOption('#cpWaitingFillOrder','alternate');
  await expect(page.locator('#cpSpacing')).toContainText('1 occupied seat stays outside the pattern');
  await page.selectOption('#cpDestination','ztest-zone');
  await expect(page.locator('#cpSpacing')).toContainText('2 open seats in the pattern · 1 skipped');
  await page.click('[data-cp=fillNow]');
  await expect(page.locator('#cpPopover')).toContainText('2 placed · 1 still waiting');
  await page.click('#cpKeepSpacing');
  expect(await occupied(page)).toEqual([0,2,11]);
  await page.click('[data-cp=fill]');
  await page.selectOption('#cpWaitingFillOrder','alternate');
  await page.selectOption('#cpDestination','ztest-zone');
  await page.click('[data-cp=fillNow]');
  await expect(page.locator('#cpKeepSpacing')).toHaveCount(0);
  await page.click('#cpUseSkipped');
  expect(await occupied(page)).toEqual([0,1,2,11]);
  expect(await page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout)[11].assignedStudentId)).toBe('Avery');
  await expect(page.locator('#cpNotice')).toContainText('Used 1 skipped seat');
});
