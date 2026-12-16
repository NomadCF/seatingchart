import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    Classroom.navigate('chart');
    addStudent({id:'first',firstName:'Robin',schoolId:'100',notesPrivate:'PRIVATE'});
    addStudent({id:'peer-key',firstName:'Ari',schoolId:'200'});
    const E=ClassroomEngine,layout=E.template('rows');
    E.seats(layout).at(-1).assignedStudentId='first';
    E.commit(layout,'Prepare class',true);
  });
});

test('12.2 bulk needs previews seat impacts, records history and supports undo',async({page})=>{
  await page.evaluate(()=>StudentDirectory.open());
  await page.click('[data-hub=bulkNeeds]');
  await page.selectOption('#bulkValue','require');
  await page.check('[data-bulk="0"]');
  await page.check('[data-bulk="1"]');
  await page.fill('#dirReason','New seating request');
  await expect(page.locator('#bulkPreview')).toContainText('Robin in');
  await expect(page.locator('#bulkPreview')).toContainText('2 changes');
  await page.click('[data-hub=saveBulk]');
  expect(await page.evaluate(()=>{
    const after=ClassroomState.roster('enrolled').map(s=>[s.requirements.front,s.accommodationHistory[0].reason]);
    ClassroomHome.close();
    undoLastChangeCore();
    return [after,getStudent('first').requirements.front,getStudent('first').accommodationHistory.length];
  })).toEqual([[['require','New seating request'],['require','New seating request']],'none',0]);
});

test('12.2 profile preserves peer choices through editing and full save, sanitizes limited copies and blocks stale linked changes',async({page})=>{
  await page.evaluate(()=>{
    const linked=createClassRecord('Second period');
    getStudent('first').personKey='person';
    linked.students=[normalizeStudent({id:'elsewhere',firstName:'Robin',personKey:'person'})];
    state.classes.push(linked);
    StudentDirectory.profile(state.activeClassId,'first');
  });
  await page.check('#dirPeers [data-peer-rule=preferredStudentIds][value=peer-key]');
  await page.fill('#dirReason','HISTORY-ONLY');
  await page.check('#dirNeeds');
  await page.selectOption('[data-general="aisle"]','yes');
  await expect(page.locator('#dirImpact')).toContainText('Second period');
  await page.click('[data-hub=saveProfile]');
  await expect(page.locator('#dirFind')).toBeVisible();
  expect(await page.evaluate(async()=>{
    updateStudentRecord('first',{id:'100',nickName:'R'});
    const {parsed}=await parseSupportedPayloadText(await exportPayload('all'));
    const first=parsed.classes.find(c=>c.id===state.activeClassId).students.find(s=>s.id==='first');
    el('shareIncludeRequirements').checked=true;
    const limited=JSON.stringify(ModernizationSuite.sanitizedShareDocument('support'));
    return [first.requirements.preferredStudentIds,first.accommodationHistory[0].reason,
      state.classes.at(-1).students[0].requirements.aisle,state.classes.at(-1).students[0].requirements.preferredStudentIds,
      limited.includes('peer-key'),limited.includes('HISTORY-ONLY'),limited.includes('PRIVATE')];
  })).toEqual([['peer-key'],'HISTORY-ONLY',true,[],false,false,false]);
  await page.evaluate(()=>{
    StudentDirectory.profile(state.activeClassId,'first');
    state.classes.at(-1).students[0].nickName='Another edit';
  });
  await page.check('#dirSync');
  await page.click('[data-hub=saveProfile]');
  await expect(page.locator('#hubStatus')).toContainText('Another period changed');
  expect(await page.evaluate(()=>state.classes.at(-1).students[0].nickName)).toBe('Another edit');
});

test('12.2 transfer rejects a locked seat, archives the source and undo restores both periods',async({page})=>{
  await page.evaluate(()=>{
    state.classes.push(createClassRecord('New class'));
    getStudent('first').requirements.aisle=true;
    getStudent('first').requirements.preferredStudentIds=['peer-key'];
    const room=ClassroomEngine.fresh();
    ClassroomEngine.seats(room).at(-1).locked=true;
    ClassroomEngine.commit(room,'Lock',true);
    StudentDirectory.profile(state.activeClassId,'first');
  });
  const show=()=>page.getByText('Transfer to another period',{exact:true}).click();
  await show();
  await page.click('[data-hub=transfer]');
  await expect(page.locator('#hubStatus')).toContainText('Unlock');
  await page.evaluate(()=>{
    const room=ClassroomEngine.fresh();
    ClassroomEngine.seats(room).at(-1).locked=false;
    ClassroomEngine.commit(room,'Unlock',true);
    StudentDirectory.profile(state.activeClassId,'first');
  });
  await show();
  await page.click('[data-hub=transfer]');
  await page.click('[data-hub=transfer]');
  await expect(page.locator('#dirFind')).toBeVisible();
  expect(await page.evaluate(()=>{
    const s=state.classes.at(-1).students[0];
    const after=[s.schoolId,s.id!=='first',s.notesPrivate,s.requirements.aisle,s.requirements.preferredStudentIds,
      !!getStudent('first'),state.rosterArchive[0].notesPrivate];
    ClassroomHome.close();undoLastChangeCore();
    return [after,!!getStudent('first'),state.classes.at(-1).students.length];
  })).toEqual([['100',true,'',true,[],false,'PRIVATE'],true,0]);
});

test('12.2 duplicate review preserves existing seat and group links, with archive and undo',async({page})=>{
  await page.evaluate(()=>{
    addStudent({id:'dupe',firstName:'Robin',schoolId:'300',requirements:{ada:true}});
    state.groups.push(normalizeGroupRecord({id:'g',name:'Red',studentIds:['dupe']}));
    getStudent('peer-key').requirements.minDistanceStudentIds=['dupe'];
    StudentDirectory.open();
  });
  await page.selectOption('#dirFilter','duplicates');
  await expect(page.locator('[data-hub=person]')).toHaveCount(2);
  await page.click('[data-hub=person][data-i="0"]');
  await page.getByText('Review possible duplicates',{exact:true}).click();
  await page.click('[data-hub=merge]');
  await page.click('[data-hub=merge]');
  await expect(page.locator('#dirFind')).toBeVisible();
  expect(await page.evaluate(()=>{
    const result=[getStudent('first').requirements.ada,state.rosterArchive[0].id,
      state.groups[0].studentIds,getStudent('peer-key').requirements.minDistanceStudentIds,
      ClassroomEngine.seats(state.freeformLayout).at(-1).assignedStudentId];
    ClassroomHome.close();undoLastChangeCore();
    return [result,!!getStudent('dupe'),state.groups[0].studentIds];
  })).toEqual([[true,'dupe',['first'],['first'],'first'],true,['dupe']]);
});
