import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{await ready(page);});

// This is the Settings sample with Front Support, which differs from
// the classroom welcome screen's example of a furnished room.
async function loadSettingsSample(page){
  await page.evaluate(()=>{
    el('settingsSampleBtn').click();
    Classroom.navigate('chart');
  });
}
async function place(page,id,cell){
  const [index,target]=await page.evaluate(([id,cell])=>[
    state.students.findIndex(s=>s.id===id),
    state.freeformLayout.objects.findIndex(o=>o.type==='seat'&&o.cellKey===cell)
  ],[id,cell]);
  await page.click('[data-cp="pick-'+index+'"]');
  await page.selectOption('#cpTarget',String(target));
}
const seatOf=(page,id)=>page.evaluate(id=>ClassroomEngine.seats(state.freeformLayout).find(o=>o.assignedStudentId===id)?.cellKey,id);

test('Front Support reserves seats without forcing Mia and Ethan to sit together',async({page})=>{
  await loadSettingsSample(page);
  const prompts=[];
  page.on('dialog',dialog=>{prompts.push(dialog.message());return dialog.accept();});
  await place(page,'1003','2-3');
  await place(page,'1006','2-4');
  await place(page,'1006','5-1');
  expect(await seatOf(page,'1006')).toBe('5-1');
  expect(await seatOf(page,'1003')).toBe('2-3');
  expect(prompts.join(' ')).not.toMatch(/too far apart|nearby-seating/);
  expect(await page.evaluate(()=>ClassroomEngine.alerts(state.freeformLayout).map(a=>a.id))).toContain('group:b-front:anchors');
  await page.click('.cp-heading [data-cp=undo]');
  expect(await seatOf(page,'1006')).toBe('2-4');
  await page.click('#cpList [data-cp=needs-2]');
  await expect(page.locator('#studentOverview')).toContainText('Front Support');
  await expect(page.locator('#studentOverview')).toContainText('Reserved seats');
  await expect(page.locator('#studentOverview')).toContainText('Groups & rules');
});

test('required nearby and separation groups stay visible and block conflicting moves',async({page})=>{
  await loadSettingsSample(page);
  await page.evaluate(()=>{
    state.groups.push({id:'real',name:'Reading <Pair>',type:'together',priority:8,studentIds:['1003','1006'],anchorSeats:[]});
  });
  await place(page,'1003','2-3');
  await place(page,'1006','2-4');
  await place(page,'1006','5-1');
  expect(await seatOf(page,'1006')).toBe('2-4');
  await expect(page.locator('#cpNotice')).toContainText('Reading <Pair>');
  await expect(page.locator('#cpNotice')).toContainText('Groups & rules');
  await page.click('#cpList [data-cp=needs-2]');
  await expect(page.locator('#studentOverview')).toContainText('Reading <Pair>');
  await expect(page.locator('#studentOverview')).toContainText('Ethan Kim');
  await expect(page.locator('#studentOverview')).toContainText('4 seat widths');
  await page.click('#cancelStudentEditBtn');
  await place(page,'1001','1-1');
  await place(page,'1002','1-2');
  expect(await seatOf(page,'1002')).toBeUndefined();
  await expect(page.locator('#cpNotice')).toContainText('Groups & rules');
  await page.evaluate(()=>StudentDirectory.profile(state.activeClassId,'1001'));
  const group=page.locator('#classroomHub .student-group-rules');
  await expect(group).toContainText('Liam Jones');
  await expect(group).toContainText('Noah Brown');
  await expect(group).toContainText('2 seat widths');
  await expect(group).toContainText('Keep Apart');
  await expect(group).not.toContainText('Front Support');
});

test('reserved desks far apart work with a keep-apart group in shuffle, recovery and the generator',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,room=E.template('empty');
    for(const id of ['Ari','Bea'])addStudent({id,firstName:id});
    const a=E.add(room,'seat',420,430),b=E.add(room,'seat',2010,430);
    a.cellKey=keyOf(1,1);b.cellKey=keyOf(1,2);
    a.anchorGroupIds=['reserved'];b.anchorGroupIds=['reserved'];
    state.groups=[
      {id:'reserved',name:'Two desks',type:'special',priority:10,studentIds:['Ari','Bea'],anchorSeats:[a.cellKey,b.cellKey]},
      {id:'space',name:'Keep apart',type:'avoid',priority:10,studentIds:['Ari','Bea'],anchorSeats:[]}
    ];
    E.commit(room,'Reserve opposite desks',true);
    const draft=E.fresh();
    const waiting=E.arrange(draft);
    const report=WorkflowRecoveryV62.analyzeRuleConflicts();
    el('generatorAttemptsInput').value=20;
    ModernizationSuite.startCandidateGeneration();
    return {waiting,issues:E.alerts(draft).map(f=>f.id),opposing:report.findings.some(f=>f.title.includes('opposing group rules'))};
  });
  expect(result).toEqual({waiting:0,issues:[],opposing:false});
  await expect(page.locator('#acceptSeatingCandidateBtn')).toBeEnabled();
  const metrics=await page.evaluate(()=>uiState.seatingCandidates[0].metrics.groupRules);
  expect(metrics.met).toBe(2);
  expect(metrics.details.find(g=>g.id==='reserved').summary).toBe('Reserved seats are used.');
});

test('Students and Student Needs show group-only rules alongside personal desk and classmate needs',async({page})=>{
  await loadSettingsSample(page);
  await page.evaluate(()=>{
    getStudent('1005').requirements.surface='high';
    getStudent('1005').requirements.preferredStudentIds=['1008'];
    Classroom.navigate('students');
  });
  const row=name=>page.locator('#cpRows tr').filter({hasText:name});
  await expect(row('Mia Patel')).toContainText('Front Support');
  await expect(row('Mia Patel')).toContainText('Reserved seats');
  await expect(row('Sophia Garcia')).toContainText('High top');
  await expect(row('Sophia Garcia')).toContainText('Prefer nearby');
  await page.evaluate(()=>Classroom.command('section-requirements'));
  const card=name=>page.locator('#classSetupRequirementsList article').filter({hasText:name});
  await expect(card('Mia Patel')).toContainText('Front Support');
  await expect(card('Mia Patel')).not.toContainText('No individual');
  await expect(card('Sophia Garcia')).toContainText('High top');
  await expect(card('Sophia Garcia')).toContainText('Prefer nearby');
  expect(await page.evaluate(()=>seatingNeedCount(getStudent('1003')))).toBe(0);
});
