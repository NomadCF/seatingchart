import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{await ready(page);});

test('a nearby request from a locked student can move a classmate through an occupied desk',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    for(const id of ['Ari','Bea','Cole'])addStudent({id,firstName:id});
    Object.assign(E.add(r,'seat',480,420),{assignedStudentId:'Ari',locked:true});
    E.add(r,'seat',740,420).assignedStudentId='Cole';
    E.add(r,'seat',2100,1220).assignedStudentId='Bea';
    E.commit(r,'Three desks',true);
    const s=getStudent('Ari'),next={...s,requirements:{...s.requirements,preferredStudentIds:['Bea']}};
    const p=NeedsPlacement.plan([{s,next}],{recheck:true});
    const ids=room=>E.seats(room).map(s=>s.assignedStudentId);
    return [ids(state.freeformLayout),ids(p.room||state.freeformLayout),p.summary];
  });
  expect(result[0]).toEqual(['Ari','Cole','Bea']);
  expect(result[1]).toEqual(['Ari','Bea','Cole']);
  expect(result[2]).toContain('near Bea');
});

test('nearby preferences can move both endpoints, count once and never occupy skipped desks',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    for(const id of ['Ari','Bea','Cole','Dee'])addStudent({id,firstName:id});
    for(const [x,name] of [[230,'Ari'],[1150,'Cole'],[1400,'Dee'],[2350,'Bea']]){
      E.add(r,'seat',x,500).assignedStudentId=name;
    }
    E.commit(r,'One suitable pair',true);
    getStudent('Ari').requirements.preferredStudentIds=['Bea'];
    getStudent('Bea').requirements.preferredStudentIds=['Ari'];
    const s=getStudent('Ari');
    const score=NeedPriority.chartScore(ClassroomState.roster(),E.rules(r));
    const plan=NeedsPlacement.plan([{s,next:s}],{recheck:true});
    activeClassRecord().fillOrder='alternate';
    const strict=NeedsPlacement.plan([{s,next:s}],{recheck:true});
    return [score.misses,E.seats(plan.room||r).map(o=>o.assignedStudentId),
      strict.moved,strict.summary,E.alerts(r).filter(f=>f.id.startsWith('preferred-pair:')).length];
  });
  expect(result[0]).toEqual(['preferredStudentIds']);
  expect(result[1].slice(1,3).sort()).toEqual(['Ari','Bea']);
  expect(result[2]).toBe(false);
  expect(result[3]).toContain('Every other seat');
  expect(result[4]).toBe(1);
});

test('the generator counts each shared nearby preference once and required separation takes precedence',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    for(const id of ['Ari','Bea','Cole'])addStudent({id,firstName:id,requirements:{preferredStudentIds:id==='Ari'?['Bea','Cole']:['Ari']}});
    for(const x of [240,470,1850])E.add(r,'seat',x,500);
    E.commit(r,'Peer preferences',true);
    state.groups=[{id:'g',name:'Separate',type:'avoid',priority:9,studentIds:['Ari','Cole']}];
    el('generatorAttemptsInput').value=20;
    ModernizationSuite.startCandidateGeneration();
  });
  await expect(page.locator('#acceptSeatingCandidateBtn')).toBeEnabled();
  const metrics=await page.evaluate(()=>uiState.seatingCandidates[0].metrics);
  expect(metrics.requirements.total).toBe(1);
  expect(metrics.requirements.met).toBe(1);
  expect(metrics.hard).toBe(0);
  await page.click('#acceptSeatingCandidateBtn');
  expect(await page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).map(s=>s.assignedStudentId).slice(0,2).sort())).toEqual(['Ari','Bea']);
});
