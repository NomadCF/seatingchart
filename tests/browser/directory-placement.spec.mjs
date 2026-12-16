import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    Classroom.navigate('chart');
    addStudent({id:'a',firstName:'Alex',personKey:'person'});
    addStudent({id:'b',firstName:'Blair'});
    addStudent({id:'c',firstName:'Cameron'});
    const E=ClassroomEngine,layout=E.template('rows'),seats=E.seats(layout);
    seats.at(-1).assignedStudentId='a';
    seats.at(-2).assignedStudentId='b';
    Object.assign(seats[0],{assignedStudentId:'c',locked:true});
    E.commit(layout,'Prepare seats',true);
  });
});

test('Directory previews both front moves and restores needs and placements with one undo',async({page})=>{
  await page.evaluate(()=>StudentDirectory.open());
  await page.click('[data-hub=bulkNeeds]');
  await page.selectOption('#bulkValue','require');
  await page.check('[data-bulk="0"]');
  await page.check('[data-bulk="1"]');
  const preview=page.locator('#bulkPreview');
  await expect(preview).toContainText('Alex');
  await expect(preview).toContainText('Blair');
  await expect(preview).toContainText('Undo');
  await page.click('[data-hub=saveBulk]');
  await expect(page.locator('#dirPlacement')).toContainText('Alex');
  expect(await page.evaluate(()=>{
    const E=ClassroomEngine;
    const moved=E.rules(state.freeformLayout).filter(o=>o.frontRatio<=.42&&o.assignedStudentId).map(o=>o.assignedStudentId).sort();
    const fixed=E.seats(state.freeformLayout)[0].assignedStudentId;
    ClassroomHome.close();undoLastChangeCore();
    return [moved,fixed,E.seats(state.freeformLayout).slice(-2).map(o=>o.assignedStudentId),getStudent('a').requirements.front,getStudent('b').requirements.front];
  })).toEqual([['a','b','c'],'c',['b','a'],'none','none']);
});

test('Editing a linked profile only moves seats in the open class and offers the other period for review',async({page})=>{
  await page.evaluate(()=>{
    const other=createClassRecord('Afternoon'),E=ClassroomEngine;
    other.students=[normalizeStudent({id:'remote',personKey:'person',firstName:'Alex'})];
    other.freeformLayout=E.template('rows');
    E.seats(other.freeformLayout).at(-1).assignedStudentId='remote';
    state.classes.push(other);
    StudentDirectory.profile(other.id,'remote');
  });
  await page.selectOption('[data-general=front]','require');
  await page.check('#dirNeeds');
  await expect(page.locator('#dirImpact')).toContainText('outside the required front area');
  await page.click('[data-hub=saveProfile]');
  await expect(page.locator('#dirPlacement')).toContainText('Afternoon');
  expect(await page.evaluate(()=>{
    const other=state.classes.at(-1),E=ClassroomEngine;
    return [E.rules(state.freeformLayout).find(d=>d.assignedStudentId==='a').frontRatio<=.42,
      other.students[0].requirements.front,E.seats(other.freeformLayout).at(-1).assignedStudentId];
  })).toEqual([true,'require','remote']);
  await page.click('[data-hub=reviewPeriod]');
  await expect(page.locator('#seatPerson option:checked')).toHaveText('Alex');
  await expect(page.locator('#seatAlternatives')).toContainText('outside the required front area');
  expect(await page.evaluate(()=>activeClassName())).toBe('Afternoon');
});

test('Directory rejects a stale placement and leaves the profile unchanged',async({page})=>{
  await page.evaluate(()=>StudentDirectory.profile(state.activeClassId,'a'));
  await page.selectOption('[data-general=front]','require');
  await page.evaluate(()=>{activeClassRecord().needPriority.reverse();});
  await page.click('[data-hub=saveProfile]');
  await expect(page.locator('#hubStatus')).toContainText('Classroom changed');
  expect(await page.evaluate(()=>[getStudent('a').requirements.front,ClassroomEngine.seats(state.freeformLayout).at(-1).assignedStudentId])).toEqual(['none','a']);
});

test('Directory honors the dates of temporary needs and explains a locked placement',async({page})=>{
  const today=await page.evaluate(()=>{
    const room=ClassroomEngine.fresh();
    ClassroomEngine.seats(room).at(-1).locked=true;
    ClassroomEngine.commit(room,'Lock',true);
    StudentDirectory.profile(state.activeClassId,'a');
    return classroomDay();
  });
  await page.selectOption('#dirAccess','front');
  await page.fill('#dirFrom','2097-01-01');
  await page.fill('#dirUntil','2097-01-02');
  await expect(page.locator('#dirImpact')).toContainText('Today’s needs are unchanged');
  await page.fill('#dirFrom',today);
  await expect(page.locator('#dirImpact')).toContainText('locked');
  await page.click('[data-hub=saveProfile]');
  await expect(page.locator('#dirPlacement')).toContainText('locked');
  expect(await page.evaluate(()=>[effectiveStudentRequirements(getStudent('a')).front,
    ClassroomEngine.seats(state.freeformLayout).at(-1).assignedStudentId])).toEqual(['require','a']);
  await page.click('[data-hub=placement]');
  await expect(page.locator('#seatUpdate')).toContainText('locked');
  await page.click('[data-cp=needResults]');
  await expect(page.locator('#classroomHub')).toContainText('Review seats');
});
