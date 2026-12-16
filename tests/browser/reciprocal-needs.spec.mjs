import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    Classroom.navigate('chart');
    addStudent({id:'a',firstName:'Ari'});
    addStudent({id:'b',firstName:'Bea'});
    addStudent({id:'c',firstName:'Cole'});
    const E=ClassroomEngine,r=E.template('empty');
    E.add(r,'seat',300,300).assignedStudentId='a';
    E.add(r,'seat',1600,300).assignedStudentId='b';
    E.add(r,'seat',320,1150);
    E.commit(r,'Prepare a class with one waiting student',true);
    Classroom.navigate('chart');
  });
});

const rules=page=>page.evaluate(()=>state.students.map(s=>s.requirements.minDistanceStudentIds));
const save=async page=>{
  await page.click('#saveStudentEditBtn');
  await expect(page.locator('#studentEditModal')).toBeHidden();
};
const profile=async(page,id,remote=false)=>{
  await page.evaluate(({id,remote})=>StudentDirectory.profile(remote?state.classes.at(-1).id:state.activeClassId,id),{id,remote});
  await expect(page.locator('#dirPeers')).toBeVisible();
};

test('both lists and histories change together, without auto-seating a waiting peer',async({page})=>{
  await page.click('#cpList [data-cp=needs-0]');
  await page.check('#editRequirementPeers [data-peer-rule=minDistanceStudentIds][value=b]');
  await page.check('#editRequirementPeers [data-peer-rule=minDistanceStudentIds][value=c]');
  await expect(page.locator('#needsPreview')).toContainText('added for Bea, Cole');
  expect(await rules(page)).toEqual([[],[],[]]);
  await save(page);
  expect(await rules(page)).toEqual([['b','c'],['a'],['a']]);
  expect(await page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).map(o=>o.assignedStudentId))).toEqual(['a','b',null]);
  expect(await page.evaluate(()=>state.students.map(s=>s.accommodationHistory.length))).toEqual([1,1,1]);
  await page.click('.cp-heading [data-cp=undo]');
  expect(await rules(page)).toEqual([[],[],[]]);
  expect(await page.evaluate(()=>state.students.map(s=>s.accommodationHistory.length))).toEqual([0,0,0]);
  await page.evaluate(()=>redoLastChangeCore());
  await page.evaluate(()=>openStudentEditModal('b',{needsOnly:true}));
  const apart=page.locator('#editRequirementPeers [data-peer-rule=minDistanceStudentIds][value=a]');
  await expect(apart).toBeChecked();
  await apart.uncheck();
  await expect(page.locator('#needsPreview')).toContainText('removed for Ari');
  await save(page);
  expect(await rules(page)).toEqual([['c'],[],['a']]);
});

test('directory replaces conflicting preferences on both sides only in the edited period',async({page})=>{
  await page.evaluate(()=>{
    const other=createClassRecord('Other period');
    other.students=deepClone(state.students);
    other.students[0].requirements.preferredStudentIds=['b','c'];
    other.students[1].requirements.preferredStudentIds=['a'];
    other.students[0].personKey=getStudent('a').personKey='linked';
    state.classes.push(other);
  });
  await profile(page,'a',true);
  await page.check('#dirPeers [data-peer-rule=minDistanceStudentIds][value=b]');
  await page.check('#dirNeeds');
  await expect(page.locator('#dirImpact')).toContainText('Conflicting nearby preferences');
  await page.click('[data-hub=saveProfile]');
  await expect(page.locator('#dirFind')).toBeVisible();
  const remote=()=>page.evaluate(()=>state.classes.at(-1).students.map(({requirements:r})=>[r.minDistanceStudentIds,r.preferredStudentIds]));
  expect(await remote()).toEqual([[['b'],['c']],[['a'],[]],[[],['a']]]);
  expect(await rules(page)).toEqual([[],[],[]]);
  await profile(page,'b',true);
  const apart=page.locator('#dirPeers [data-peer-rule=minDistanceStudentIds][value=a]');
  const near=page.locator('#dirPeers [data-peer-rule=preferredStudentIds][value=a]');
  await expect(apart).toBeChecked();
  await expect(near).toBeDisabled();
  await apart.uncheck();
  await near.check();
  await expect(page.locator('#dirImpact')).toContainText('removed for Ari');
  await page.click('[data-hub=saveProfile]');
  expect(await remote()).toEqual([[[],['c','b']],[[],['a']],[[],['a']]]);
  expect(await rules(page)).toEqual([[],[],[]]);
});

test('one-way rules migrate offline, survive encrypted export and can be cleared from the other profile',async({page})=>{
  await page.context().setOffline(true);
  const migrated=await page.evaluate(async()=>{
    const {parsed}=await parseSupportedPayloadText(await exportPayload('all'));
    const [a,b]=parsed.classes.find(c=>c.id===parsed.activeClassId).students;
    a.requirements.minDistanceStudentIds=['a','b','b'];
    b.requirements.preferredStudentIds=['a','c'];
    importStateCore(JSON.stringify(parsed));
    const roundTrip=await parseSupportedPayloadText(await exportPayload('all'));
    return roundTrip.parsed.classes.find(c=>c.id===state.activeClassId).students.map(({requirements:r})=>[r.minDistanceStudentIds,r.preferredStudentIds]);
  });
  expect(migrated).toEqual([[['b'],[]],[['a'],['c']],[[],['b']]]);
  await page.evaluate(()=>openStudentEditModal('b'));
  const apart=page.locator('#editRequirementPeers [data-peer-rule=minDistanceStudentIds][value=a]');
  await expect(apart).toBeChecked();
  await apart.uncheck();
  await page.fill('#editStudentId','200');
  await save(page);
  expect(await rules(page)).toEqual([[],[],[]]);
  expect(await page.evaluate(()=>getStudent('b'))).toMatchObject({schoolId:'200',requirements:{preferredStudentIds:['c']}});
});

test('cancel and stale saves leave both records alone, including the reciprocal draft',async({page})=>{
  await profile(page,'a');
  await page.check('#dirPeers [data-peer-rule=minDistanceStudentIds][value=b]');
  await page.click('[data-hub=directory]');
  expect(await rules(page)).toEqual([[],[],[]]);
  await page.evaluate(()=>{ClassroomHome.close();openStudentEditModal('a',{needsOnly:true});});
  await page.check('#editRequirementPeers [data-peer-rule=minDistanceStudentIds][value=b]');
  await page.evaluate(()=>{getStudent('b').requirements.aisle=true;});
  await page.click('#saveStudentEditBtn');
  await expect(page.locator('#needsPreview')).toContainText('Classroom changed');
  expect(await rules(page)).toEqual([[],[],[]]);
  expect(await page.evaluate(()=>getStudent('b').requirements.aisle)).toBe(true);
});

test('an advanced separation preset updates each pair once and preserves unrelated rules',async({page})=>{
  await page.evaluate(()=>{
    getStudent('a').requirements.minDistanceStudentIds=['c'];
    getStudent('c').requirements.minDistanceStudentIds=['a'];
    getStudent('b').requirements.preferredStudentIds=['a'];
    PlanningToolsV66.open('bulk');
  });
  await page.check('[data-bulk-student-id=a]');
  await page.check('[data-bulk-student-id=b]');
  await page.check('#bulkSeparateSelected');
  await page.click('#applyBulkRequirementsBtn');
  await expect(page.locator('#confirmModalMessage')).toContainText('Conflicting nearby preferences');
  expect(await rules(page)).toEqual([['c'],[],['a']]);
  await page.click('#confirmContinueBtn');
  expect(await rules(page)).toEqual([['c','b'],['a'],['a']]);
  expect(await page.evaluate(()=>getStudent('b').requirements.preferredStudentIds)).toEqual([]);
  await page.evaluate(()=>undoLastChangeCore());
  expect(await rules(page)).toEqual([['c'],[],['a']]);
  expect(await page.evaluate(()=>getStudent('b').requirements.preferredStudentIds)).toEqual(['a']);
});

test('withdrawal clears the pair and restoring the archived student restores both lists with undo',async({page})=>{
  await page.evaluate(()=>{
    getStudent('a').requirements.minDistanceStudentIds=['b'];
    getStudent('b').requirements.minDistanceStudentIds=['a'];
    Enrollment.open('b');
  });
  await page.click('[data-hub=withdraw]');
  await page.click('[data-hub=withdraw]');
  expect(await rules(page)).toEqual([[],[]]);
  await page.evaluate(()=>Enrollment.open());
  await expect(page.locator('#classroomHub')).toContainText('added for Ari');
  await page.click('[data-hub=restore]');
  expect(await rules(page)).toEqual([['b'],[],['a']]);
  await page.evaluate(()=>undoLastChangeCore());
  expect(await rules(page)).toEqual([[],[]]);
  expect(await page.evaluate(()=>state.rosterArchive.map(s=>s.id))).toEqual(['b']);
});
