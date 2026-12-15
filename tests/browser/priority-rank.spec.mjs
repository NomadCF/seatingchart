import { test, expect } from '@playwright/test';
import { ready } from './ready.mjs';

test.beforeEach(async ({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    Classroom.navigate('chart');
    const E=ClassroomEngine,room=E.template('empty');
    addStudent({id:'left',firstName:'Jo',requirements:{side:'left'}});
    addStudent({id:'near',firstName:'Bo',requirements:{nearTeacher:true}});
    E.add(room,'teacher',350,165);
    E.add(room,'seat',350,405).label='Near left';
    E.add(room,'seat',2000,1000).label='Far right';
    E.add(room,'seat',600,305).locked=true;
    E.commit(room,'Two open choices',true);
  });
});

test('shuffle, waiting-list placement and the generator honor class priorities and locks',async({page})=>{
  for(const first of ['near','left']){
    const setup=await page.evaluate(first=>{
      const E=ClassroomEngine,room=E.fresh(),seats=E.seats(room);
      const original=seatingInputSignature();
      if(first==='left')activeClassRecord().needPriority=NeedPriority.normalize(['side','side','obsolete']);
      const target=new Set(seats.map(s=>s.id)),ids=new Set(seatingStudents().map(s=>s.id));
      const placements=[];
      for(const filter of [null,{target,ids}]){
        const copy=deepClone(room);
        const waiting=E.arrange(copy,filter);
        placements.push([waiting,E.seats(copy).find(s=>s.label==='Near left').assignedStudentId,
          E.seats(copy).find(s=>s.locked).assignedStudentId]);
      }
      el('generatorAttemptsInput').value=20;
      const changed=original!==seatingInputSignature();
      const before=JSON.stringify(state.cells);
      ModernizationSuite.startCandidateGeneration('generate',{anotherBatch:first==='left'});
      return {placements,changed,order:NeedPriority.order(),untouched:before===JSON.stringify(state.cells),
        batch:uiState.seatingCandidateBatch};
    },first);
    expect(setup.placements).toEqual([[0,first,null],[0,first,null]]);
    expect(setup.changed).toBe(first==='left');
    expect(setup.order[0]).toBe(first==='left'?'side':'nearTeacher');
    expect(setup.order).toHaveLength(8);
    expect(setup.untouched).toBe(true);
    expect(setup.batch).toBe(0);
    await expect(page.locator('#acceptSeatingCandidateBtn')).toBeEnabled();
    const proposal=await page.evaluate(()=>{
      const seats=uiState.seatingGeneratorSeats,candidate=uiState.seatingCandidates[0];
      return [candidate.assignment[seats.find(s=>s.label==='Near left').key],
        candidate.assignment[seats.find(s=>s.manual).key]||null,candidate.metrics.hard];
    });
    expect(proposal).toEqual([first,null,0]);
    if(first==='near')await page.click('#closeSeatingCandidateBtn');
    else await page.click('#acceptSeatingCandidateBtn');
  }
  expect(await page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout)
    .find(s=>s.label==='Near left').assignedStudentId)).toBe('left');
});

test('hard requirements outrank preferences, and a repair never drops the other student',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,copy=E.fresh();
    const near=E.seats(copy).find(s=>s.label==='Near left');
    const far=E.seats(copy).find(s=>s.label==='Far right');
    const best=SeatGuidanceV66.bestSeatForStudent('near');
    getStudent('left').requirements.front='require';
    const waiting=E.arrange(copy);
    const required=[waiting,near.assignedStudentId,far.assignedStudentId];
    getStudent('left').requirements.front='none';
    E.commit(copy,'Keep both seated');
    const preview=ClassroomIntelligenceV68.buildRepairPreview();
    const current=E.seats(state.freeformLayout).find(s=>s.label==='Near left');
    const unchanged=current.assignedStudentId;
    current.manual=true;
    const locked=ClassroomIntelligenceV68.buildRepairPreview();
    return {best:best?.target.label,required,unchanged,swaps:preview.moved.map(m=>m.studentId).sort(),locked:locked.moved.length};
  });
  expect(result).toEqual({best:'Near left',required:[0,'left','near'],unchanged:'left',swaps:['left','near'],locked:0});
});
