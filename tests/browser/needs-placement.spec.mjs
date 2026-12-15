import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    Classroom.navigate('chart');
    const E=ClassroomEngine,room=E.template('empty');
    addStudent({id:'alex',firstName:'Alex'});
    addStudent({id:'bea',firstName:'Bea',requirements:{side:'left'}});
    E.add(room,'teacher',320,150);
    Object.assign(E.add(room,'seat',320,400),{label:'Maple',assignedStudentId:'bea'});
    Object.assign(E.add(room,'seat',2050,1100),{label:'Pine',assignedStudentId:'alex'});
    E.commit(room,'Test seats',true);
    Classroom.navigate('chart');
  });
});
const occupants=p=>p.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).map(s=>s.assignedStudentId));
const needs=async page=>{
  await page.locator('#cpList [data-cp="needs-0"]').click();
  await expect(page.locator('#studentOverview')).toContainText('Pine');
  await page.check('#editRequirementNearTeacher');
};
const save=async page=>{
  await page.click('#saveStudentEditBtn');
  await expect(page.locator('#studentEditModal')).toBeHidden();
};
test('review a swap, save with the updated need, and undo both together',async({page})=>{
  await needs(page);
  await expect(page.locator('#needsPreview')).toContainText('Pine → Seat 1 · Maple');
  await expect(page.locator('#needsPreview')).toContainText('Bea');
  expect(await occupants(page)).toEqual(['bea','alex']);
  await save(page);
  expect(await occupants(page)).toEqual(['alex','bea']);
  await expect(page.locator('#seatUpdate')).toContainText('Bea');
  await page.click('[data-cp=needResults]');
  await expect(page.locator('#classroomHub')).toContainText('left side');
  await expect(page.locator('#classroomHub')).toContainText('Pine → Seat 1 · Maple');
  await page.click('#classroomHub [data-hub=close]');
  await page.click('[data-cp=undo]');
  expect(await occupants(page)).toEqual(['bea','alex']);
  expect(await page.evaluate(()=>getStudent('alex').requirements.nearTeacher)).toBe(false);
  await expect(page.locator('#seatUpdate')).toHaveCount(0);
});

test('a higher ranked side preference prevents the swap and gives the teacher options',async({page})=>{
  await page.evaluate(()=>{activeClassRecord().needPriority=NeedPriority.normalize(['side']);});
  await needs(page);
  await expect(page.locator('#needsPreview')).toContainText('higher preference');
  await save(page);
  expect(await occupants(page)).toEqual(['bea','alex']);
  await expect(page.locator('#seatUpdate')).toContainText('Near the teacher');
  await page.click('[data-cp=needResults]');
  await page.click('[data-hub=order]');
  await expect(page.locator('#needOrderList li').first()).toContainText('side');
});

test('full editor places a waiting student, preserves a separation rule and respects furniture locks',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine,l=E.fresh(),[front,back]=E.seats(l);
    back.assignedStudentId=null;
    front.locked=true;
    E.add(l,'seat',800,1100).accessible=true;
    getStudent('alex').requirements.minDistanceStudentIds=['bea'];
    E.commit(l,'Prepare',true);
    Classroom.navigate('students');
  });
  await page.click('[data-cp=edit-0]');
  await page.check('#editRequirementAda');
  await page.fill('#editNickName','AJ');
  await expect(page.locator('#needsPreview')).toContainText('Waiting → Seat 3');
  await save(page);
  expect(await occupants(page)).toEqual(['bea',null,'alex']);
  expect(await page.evaluate(()=>getStudent('alex'))).toMatchObject({nickName:'AJ',requirements:{ada:true,minDistanceStudentIds:['bea']}});
  await expect(page.locator('#seatUpdate')).toContainText('Seat 3');
  await expect(page.locator('#cpPaper [data-kind=seat] [fill="#0b5797"]')).toHaveCount(1);
});

test('missing furniture and locked seats give distinct reasons without overriding requirements',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.fresh();
    r.objects=r.objects.filter(o=>o.type!=='teacher');
    E.seats(r)[0].locked=true;
    E.commit(r,'Remove teacher',true);
  });
  await needs(page);
  await expect(page.locator('#needsPreview')).toContainText('Add a teacher desk');
  await page.check('#editRequirementAda');
  await expect(page.locator('#needsPreview')).toContainText('No accessible seat');
  await save(page);
  expect(await occupants(page)).toEqual(['bea','alex']);
  await page.click('[data-cp=needResults]');
  await page.click('[data-hub=review]');
  await expect(page.locator('#seatPerson option:checked')).toHaveText('Alex');
});

test('a changed classroom invalidates an open needs edit',async({page})=>{
  await needs(page);
  await page.evaluate(()=>{ClassroomEngine.seats(state.freeformLayout)[0].manual=true;});
  await page.click('#saveStudentEditBtn');
  await expect(page.locator('#needsPreview')).toContainText('Classroom changed');
  expect(await occupants(page)).toEqual(['bea','alex']);
  expect(await page.evaluate(()=>getStudent('alex').requirements.nearTeacher)).toBe(false);
});

test('an advanced needs preset keeps peer rules and previews changes before applying',async({page})=>{
  await page.evaluate(()=>{
    getStudent('alex').requirements.minDistanceStudentIds=['bea'];
    PlanningToolsV66.open('bulk');
  });
  await page.check('[data-bulk-student-id=alex]');
  await page.click('[data-apply-requirement-preset=builtin-near-teacher]');
  await expect(page.locator('#confirmModalMessage')).toContainText('Maple');
  expect(await occupants(page)).toEqual(['bea','alex']);
  await page.click('#confirmContinueBtn');
  expect(await occupants(page)).toEqual(['alex','bea']);
  expect(await page.evaluate(()=>getStudent('alex').requirements.minDistanceStudentIds)).toEqual(['bea']);
});

test('name lists stack examples on separate lines without adding them to the roster',async({page})=>{
  await page.locator('[data-cp=add]:visible').first().click();
  const names=page.locator('#cpPaste');
  await expect(names).toHaveAttribute('placeholder','Avery Chen\nMiles Park\nNora Reed');
  await expect(names).toHaveCSS('white-space','pre-wrap');
  expect(await names.evaluate(n=>getComputedStyle(n,'::placeholder').whiteSpace)).toBe('pre-wrap');
  await expect(names).toHaveValue('');
  await names.fill('Gray, Drew\nLou Green');
  await page.click('[data-cp=append]');
  expect(await page.evaluate(()=>state.students.slice(2).map(s=>s.firstName))).toEqual(['Drew','Lou']);
  await page.evaluate(()=>Classroom.navigate('shuffle'));
  await page.click('[data-cp=erase]');
  await expect(page.locator('#cpNames')).toHaveAttribute('placeholder','Avery Chen\nMiles Park\nNora Reed');
  await expect(page.locator('#cpNames')).toHaveCSS('white-space','pre-wrap');
  await expect(page.locator('#cpNames')).toHaveValue('');
});

test('recheck places a waiting student after a desk becomes accessible and keeps the other occupant seated',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.fresh();
    E.seats(r)[1].assignedStudentId=null;
    E.commit(r,'Vacate seat');
  });
  await page.click('#cpList [data-cp="needs-0"]');
  await page.check('#editRequirementAda');
  await expect(page.locator('#needsPreview')).toContainText('No accessible seat');
  await save(page);
  expect(await occupants(page)).toEqual(['bea',null]);
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.fresh();
    E.seats(r)[0].accessible=true;
    E.commit(r,'Confirm desk access',true);
  });
  await page.click('#cpList [data-cp="needs-0"]');
  await page.click('#recheckSeat');
  await expect(page.locator('#needsPreview')).toContainText('Waiting → Seat 1');
  await expect(page.locator('#needsPreview')).toContainText('Bea');
  await save(page);
  expect(await occupants(page)).toEqual(['alex','bea']);
});

test('attendance prevents placement for an absent student and preserves their need',async({page})=>{
  await page.evaluate(()=>{
    state.todaySession=normalizeTodaySession({active:true,date:classroomDay(),absentStudentIds:['alex']});
    openStudentEditModal('alex',{needsOnly:true});
  });
  await page.check('#editRequirementNearTeacher');
  await expect(page.locator('#needsPreview')).toContainText('Not present today');
  await save(page);
  expect(await occupants(page)).toEqual(['bea','alex']);
  expect(await page.evaluate(()=>getStudent('alex').requirements.nearTeacher)).toBe(true);
});
