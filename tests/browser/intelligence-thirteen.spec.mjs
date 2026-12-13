import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>Classroom.navigate('chart'));
});

test('12.3.0 what-if seat closure previews locked assignments, records the previous plan and supports undo',async({page})=>{
  await page.evaluate(()=>{
    state.students=['A','B'].map(id=>normalizeStudent({id,firstName:id}));
    const E=ClassroomEngine,room=E.template('rows'),seats=E.seats(room);
    Object.assign(seats[0],{assignedStudentId:'A',locked:true});
    seats[1].assignedStudentId='B';
    E.commit(room,'Start',true);Classroom.navigate('review');
  });
  await page.click('[data-cp=seatReview]');
  await page.click('#seatCompare summary');
  await expect(page.locator('#seatUnavailable option[value="0"]')).toHaveCount(0);
  await page.selectOption('#seatUnavailable','1');
  await page.click('[data-hub=compareSeats]');
  await expect(page.locator('[data-hub=tryPlan]')).toHaveCount(3);
  await page.locator('[data-hub=tryPlan]').first().click();
  await expect(page.locator('#seatDiff')).toContainText('1 change');
  const positions=()=>page.evaluate(()=>{
    const seats=ClassroomEngine.seats(ClassroomEngine.fresh());
    return [seats[0].assignedStudentId,seats[1].assignedStudentId,activeClassRecord().rotationHistory.length];
  });
  expect(await positions()).toEqual(['A','B',0]);
  await page.click('[data-hub=apply]');
  await expect(page.locator('#classroomHub')).toHaveCount(0);
  expect(await positions()).toEqual(['A',null,1]);
  await page.evaluate(()=>undoLastChangeCore());
  expect(await positions()).toEqual(['A','B',0]);
});

test('12.3.0 proposal comparison finds shared shortages and honors attendance and peer restrictions',async({page})=>{
  expect(await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('rows',3);
    state.students=['A','B','C'].map(id=>normalizeStudent({id,firstName:id,requirements:{ada:id!=='C'}}));
    E.seats(r)[0].accessible=true;
    const short=SeatReview.compare(r).shortage;
    state.todaySession=normalizeTodaySession({active:true,absentStudentIds:['B']});
    const trial=SeatReview.compare(r);
    return [short.students.sort(),short.places,trial.shortage,trial.options.every(p=>!p.waiting&&!p.conflicts&&!E.seats(p.room).some(s=>s.assignedStudentId==='B'))];
  })).toEqual([['A','B'],1,null,true]);
});

test('12.3.0 table partner history and preferences influence proposals without relaxing separation rules',async({page})=>{
  expect(await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('teams'),seats=E.seats(r);
    const [a,b]=seats.filter(s=>s.tableRef===seats[0].tableRef);
    a.assignedStudentId='A';b.assignedStudentId='B';
    state.students=['A','B'].map(id=>normalizeStudent({id,firstName:id}));
    activeClassRecord().rotationHistory=[{id:'past',date:classroomDay(),places:[{student:'A',id:a.id},{student:'B',id:b.id}]}];
    const trial=SeatReview.compare(r);
    getStudent('A').requirements.preferredStudentIds=['B'];
    getStudent('B').requirements.minDistanceStudentIds=['A'];
    const checks=E.alerts(r);
    const separate=SeatReview.compare(r);
    return [trial.current.pairs,trial.current.repeat,trial.options[1].pairs,checks.some(c=>c.severity==='bad'),separate.options.every(p=>!p.conflicts&&!p.waiting)];
  })).toEqual([1,2,0,true,true]);
});

test('12.3.0 changing needs invalidates an open proposal before applying',async({page})=>{
  await page.evaluate(()=>{
    state.students=[normalizeStudent({id:'A',firstName:'A'})];
    ClassroomEngine.commit(ClassroomEngine.template('rows'),'Start',true);
    SeatReview.open();
  });
  await page.click('#seatCompare summary');
  await page.click('[data-hub=compareSeats]');
  await page.locator('[data-hub=tryPlan]').first().click();
  await page.evaluate(()=>getStudent('A').requirements.ada=true);
  await page.click('[data-hub=apply]');
  await expect(page.locator('#hubStatus')).toContainText('changed');
  expect(await page.evaluate(()=>ClassroomEngine.seats(ClassroomEngine.fresh()).every(s=>!s.assignedStudentId))).toBe(true);
});

test('12.3.0 direct keyboard and mobile placement rejects locked sources, occupied targets and hard conflicts',async({page})=>{
  expect(await page.evaluate(()=>{
    state.students=['A','B','C'].map(id=>normalizeStudent({id,firstName:id}));
    const E=ClassroomEngine,r=E.template('rows'),seats=E.seats(r);
    Object.assign(seats[0],{assignedStudentId:'A',locked:true});seats[1].assignedStudentId='B';
    E.commit(r,'Start',true);
    getStudent('C').requirements.ada=true;
    const move=(id,index)=>assignStudentToFreeformObject(id,seats[index].id,true,false);
    const result=[move('A',3),move('B',0),move('C',1),move('C',4)];
    getStudent('C').requirements.ada=false;
    result.push(move('C',4));
    return [...result,E.seats(E.fresh()).map(s=>s.assignedStudentId).filter(Boolean)];
  })).toEqual([false,false,false,false,true,['A','B','C']]);
});

test('12.3.0 inactive period rule review reads the supplied roster, groups, zones and overrides',async({page})=>{
  expect(await page.evaluate(()=>{
    const students=['A','B'].map(id=>normalizeStudent({id,firstName:id}));
    const r=ClassroomEngine.template('teams'),seats=ClassroomEngine.rules(r);
    const peers=seats.filter(s=>s.tableRef===seats[0].tableRef);
    peers[0].assignedStudentId='A';peers[1].assignedStudentId='B';
    const groups=[{id:'g',name:'Keep apart',type:'avoid',studentIds:['A','B']}];
    const zones=[{id:'z',name:'Other room',studentIds:['A']}];
    const options={students,groups,seats,zones,ruleOverrides:[]};
    const checks=evaluateCurrentRuleViolations(options);
    const other=evaluateCurrentRuleViolations({...options,groups:[],zones:[]});
    const protectedChecks=evaluateCurrentRuleViolations({...options,ruleOverrides:checks});
    return [protectedChecks.some(f=>f.severity==='bad'),checks.some(f=>f.message.includes('Other room')),other.length,state.students.length];
  })).toEqual([true,true,0,0]);
});
