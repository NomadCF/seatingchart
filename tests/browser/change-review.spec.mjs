import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    Classroom.navigate('chart');
    addStudent({id:'p',firstName:'Ari'});
    const E=ClassroomEngine,room=E.template('rows');
    E.seats(room).at(-1).assignedStudentId='p';
    E.commit(room,'Regular',true);
  });
});
async function temporary(page){
  await page.evaluate(()=>{
    ClassPeriods.temporary(classroomDay());
    const E=ClassroomEngine,room=E.fresh();
    E.seats(room).at(-1).assignedStudentId=null;
    E.seats(room)[0].assignedStudentId='p';
    E.commit(room,'Move');
  });
}
for(const kind of ['locked','needs'])test('12.0.1 temporary seating respects '+kind+' and keeps recovery available',async({page})=>{
  await temporary(page);
  const result=await page.evaluate(kind=>{
    const E=ClassroomEngine,first=E.seats(state.freeformLayout)[0];
    if(kind==='locked')first.locked=true;
    else getStudent('p').requirements.front='require';
    let why='';
    try{ClassPeriods.restore();}catch(e){why=e.message;}
    const kept=!!activeClassRecord().temporarySeats&&E.seats(E.fresh())[0].assignedStudentId==='p';
    first.locked=false;getStudent('p').requirements.front='none';
    ClassPeriods.restore();
    const restored=E.seats(E.fresh()).at(-1).assignedStudentId;
    undoLastChangeCore();
    return [why.includes(kind),kept,restored,!!activeClassRecord().temporarySeats];
  },kind);
  expect(result).toEqual([true,true,'p',true]);
});
test('12.0.1 duplicate offers regular, temporary or unassigned seats without changing original',async({page})=>{
  await temporary(page);
  const original=await page.evaluate(()=>state.activeClassId);
  for(const mode of ['regular','temporary','empty']){
    await page.evaluate(id=>{switchClass(id);duplicateActiveClass();},original);
    await page.click('[data-hub='+mode+']');
    const out=await page.evaluate(()=>{
      const seats=ClassroomEngine.seats(ClassroomEngine.fresh());
      return [!!activeClassRecord().temporarySeats,seats[0].assignedStudentId,seats.at(-1).assignedStudentId];
    });
    expect(out).toEqual([mode==='temporary',mode==='temporary'?'p':null,mode==='regular'?'p':null]);
  }
});
test('12.0.1 stale lesson cannot overwrite newer jobs',async({page})=>{
  await page.evaluate(()=>{
    const cls=activeClassRecord();
    cls.lessons=[LessonPlans.capture('Reading','Books')];LessonPlans.open();
    cls.daily.jobs='New job';
  });
  await page.click('[data-hub=useLesson]');
  await expect(page.locator('#hubStatus')).toContainText('changed');
  expect(await page.evaluate(()=>activeClassRecord().daily.jobs)).toBe('New job');
});
test('12.0.2 shared preflight rejects lock, absence and need conflicts before commit',async({page})=>{
  const errors=await page.evaluate(()=>{
    const E=ClassroomEngine,errors=[];
    for(const kind of ['locked','absent','need']){
      const seat=E.seats(state.freeformLayout).at(-1);
      seat.locked=kind==='locked';
      state.todaySession=normalizeTodaySession(kind==='absent'?{active:true,absentStudentIds:['p']}:null);
      getStudent('p').requirements.ada=kind==='need';
      seat.accessible=kind==='need';
      const trial=E.fresh(),seats=E.seats(trial);
      seats.at(-1).assignedStudentId=null;seats[0].assignedStudentId='p';
      seats[0].accessible=false;
      try{E.commit(trial,'Move');}catch(e){errors.push(e.message);}
    }
    return [...errors,E.seats(state.freeformLayout).at(-1).assignedStudentId];
  });
  expect(errors).toEqual([expect.stringMatching(/locked/),expect.stringMatching(/attendance/),expect.stringMatching(/require/),'p']);
});
test('12.0.2 a shared layout cannot move a desk away from a linked student’s required front area',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,first=activeClassRecord(),r=E.fresh();
    E.seats(r).at(-1).assignedStudentId=null;
    E.seats(r)[0].assignedStudentId='p';E.commit(r,'Regular');
    getStudent('p').requirements.front='require';
    ClassPeriods.create('Second','2026',true);
    const proposed=E.fresh(),firstSeat=E.seats(proposed)[0],y=firstSeat.y;
    firstSeat.y=E.seats(proposed).at(-1).y;
    let rejected=false;
    try{E.commit(proposed,'Move',true);}catch(e){rejected=/requirement/.test(e.message);}
    return [rejected,E.seats(E.fresh())[0].y===y,E.seats(first.freeformLayout)[0].y===y];
  });
  expect(result).toEqual([true,true,true]);
});
test('12.1.0 lesson preview shows consequences, keeps new jobs and supports undo',async({page})=>{
  await page.evaluate(()=>{
    const cls=activeClassRecord(),E=ClassroomEngine;
    cls.lessons=[LessonPlans.capture('Reading','Books')];cls.daily.jobs='New job';
    const room=E.fresh();E.seats(room).at(-1).assignedStudentId=null;
    E.seats(room)[0].assignedStudentId='p';E.commit(room,'Move');
    LessonPlans.open();
  });
  await page.click('[data-hub=useLesson]');
  await expect(page.locator('#classroomHub')).toContainText('1 moved');
  await expect(page.locator('#applyLessonJobs')).not.toBeChecked();
  await page.click('[data-hub=applyLesson]');
  expect(await page.evaluate(()=>{
    const E=ClassroomEngine,after=E.seats(E.fresh()).at(-1).assignedStudentId;
    const jobs=activeClassRecord().daily.jobs;undoLastChangeCore();
    return [after,jobs,E.seats(E.fresh())[0].assignedStudentId];
  })).toEqual(['p','New job','p']);
});
test('12.1.0 changed requirements block a late return and unsafe end-of-day restore',async({page})=>{
  await page.evaluate(()=>{
    ClassroomWorkflowV53.openTodayMode();
    document.querySelector('[data-today-absent-id]').checked=true;
    el('saveTodayModeBtn').click();
    getStudent('p').requirements.front='require';
    el('todayAllPresent').click();el('saveTodayModeBtn').click();
  });
  await expect(page.locator('#todayFeedback')).toContainText('Review seating');
  await page.click('#clearTodayModeBtn');
  await page.click('#confirmContinueBtn');
  expect(await page.evaluate(()=>[state.todaySession.active,ClassroomEngine.seats(ClassroomEngine.fresh()).some(s=>s.assignedStudentId)])).toEqual([false,false]);
});
test('12.1.0 a saved activity applies with a single undo and preserves locked furniture',async({page})=>{
  expect(await page.evaluate(()=>{
    const E=ClassroomEngine,layouts=ActivityLayoutsV701;
    E.seats(state.freeformLayout)[0].locked=true;
    const count=layouts.ensureStore().layouts.length;
    const seat=E.seats(state.freeformLayout)[0],x=seat.x;
    const next=layouts.create('discussion');
    const after=layouts.ensureStore().layouts.length;
    const held=E.seats(state.freeformLayout).find(o=>o.id===seat.id).x;
    undoLastChangeCore();
    return [!!next,after-count,held===x,layouts.ensureStore().layouts.length===count];
  })).toEqual([true,1,true,true]);
});
