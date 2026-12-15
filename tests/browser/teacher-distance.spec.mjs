import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    const E=ClassroomEngine,room=E.template('empty');
    addStudent({id:'a',firstName:'Alex',requirements:{nearTeacher:true,minDistanceStudentIds:['b']}});
    addStudent({id:'b',firstName:'Blair',requirements:{nearTeacher:true}});
    addStudent({id:'c',firstName:'Casey'});
    E.add(room,'teacher',1250,165);
    E.add(room,'seat',1250,395).label='First';
    E.add(room,'seat',750,365).label='Second';
    E.add(room,'seat',2000,800).label='Third';
    E.add(room,'seat',360,1320).label='Fourth';
    E.commit(room,'Four choices',true);
    Classroom.navigate('chart');
  });
});

test('two students needing separation get the two closest compatible desks even outside the near area',async({page})=>{
  const plans=await page.evaluate(()=>{
    const E=ClassroomEngine,room=E.fresh();
    const distances=E.rules(room).sort((a,b)=>a.teacherDistance-b.teacherDistance);
    const assignments=Array.from({length:10},()=>{
      const copy=deepClone(room);
      E.arrange(copy);
      return [E.seats(copy).slice(0,2).map(d=>d.assignedStudentId).sort(),E.alerts(copy).filter(f=>f.severity==='bad').length];
    });
    const proposals=SeatReview.compare(room).options.map(plan=>
      E.seats(plan.room).slice(0,2).map(d=>d.assignedStudentId).sort());
    ModernizationSuite.startCandidateGeneration();
    return {assignments,proposals,inRange:distances.filter(d=>d.teacherDistance<=2.5).length};
  });
  expect(plans.inRange).toBe(1);
  expect(plans.assignments).toEqual(Array(10).fill([['a','b'],0]));
  expect(plans.proposals).toEqual(Array(3).fill(['a','b']));
  await expect(page.locator('#acceptSeatingCandidateBtn')).toBeEnabled();
  await page.locator('#seatingCandidateDetail').getByText('Distance to the teacher',{exact:true}).click();
  await expect(page.locator('#seatingCandidateDetail')).toContainText('Second closest desk to the teacher');
  await page.click('#acceptSeatingCandidateBtn');
  expect(await page.evaluate(()=>{
    const E=ClassroomEngine,r=state.freeformLayout;
    return [E.seats(r).slice(0,2).map(d=>d.assignedStudentId).sort(),E.alerts(r).filter(f=>f.severity==='bad').length];
  })).toEqual([['a','b'],0]);
});

test('review, guidance and repairs rank teacher distance while preserving other occupants and locks',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,room=E.fresh(),seats=E.seats(room);
    Object.assign(seats[0],{assignedStudentId:'a',locked:true});
    seats[1].assignedStudentId='c';
    seats[3].assignedStudentId='b';
    E.commit(room,'Prepare repair');
    const before=JSON.stringify(snapshotAssignments());
    const repair=ClassroomIntelligenceV68.buildRepairPreview();
    const guidance=SeatGuidanceV66.bestSeatForStudent('b');
    const after=JSON.stringify(snapshotAssignments());
    SeatReview.open('b');
    return [guidance.target.label,repair.proposedSnapshot.__freeform.map(d=>d.assignedStudentId),before===after];
  });
  expect(result).toEqual(['Third',['a','b',null,'c'],true]);
  await expect(page.locator('#classroomHub')).toContainText('2 requested · 1 desk within 2.5 seat widths');
  await expect(page.locator('#seatAlternatives')).toContainText('4th closest desk');
  await expect(page.locator('#seatAlternatives .seatChoice').first()).toContainText('3rd closest desk');
  await page.locator('#seatAlternatives .seatChoice button').first().click();
  await expect(page.locator('#seatDiff')).toContainText('Blair · 3rd closest desk');
});

test('a required accessible desk outranks proximity and a missing teacher gives no spurious ranking',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,room=E.fresh(),seats=E.seats(room);
    seats[1].accessible=true;
    getStudent('c').requirements.ada=true;
    E.arrange(room);
    const ranked=E.rules(room);
    const cost=NeedPriority.chartScore(seatingStudents(),ranked).teacherCost;
    room.objects=room.objects.filter(o=>o.type!=='teacher');
    const unknown=E.rules(room);
    return [[seats[0].assignedStudentId,seats[2].assignedStudentId].sort(),seats[1].assignedStudentId,
      cost>0,NeedPriority.chartScore(seatingStudents(),unknown).teacherCost,NeedPriority.teacherRank(unknown[0],unknown)];
  });
  expect(result).toEqual([['a','b'],'c',true,0,0]);
});

test('within the near area, proximity breaks a tie only when other needs still match',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    state.students=[normalizeStudent({id:'solo',firstName:'Sam',requirements:{nearTeacher:true}})];
    E.add(r,'teacher',1250,165);
    E.add(r,'seat',1100,350).label='Near left';
    Object.assign(E.add(r,'seat',1400,430),{label:'Near right',assignedStudentId:'solo'});
    E.commit(r,'Start nearby',true);
    const best=()=>SeatGuidanceV66.bestSeatForStudent('solo').target.label;
    const moves=()=>ClassroomIntelligenceV68.buildRepairPreview().moved.length;
    const initial=[best(),moves()];
    getStudent('solo').requirements.side='right';
    return [E.rules(r).every(d=>d.teacherDistance<=2.5),initial,best(),moves()];
  });
  expect(result).toEqual([true,['Near left',1],'Near right',0]);
});
