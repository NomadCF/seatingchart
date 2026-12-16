import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>Classroom.navigate('chart'));
});

test('fill patterns use the room front and preserve gaps until the teacher permits overflow',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine;
    function enroll(i){addStudent({id:'s'+i,firstName:'Person '+i});}
    for(let i=0;i<4;i++)enroll(i);
    const room=E.template('rows',12);
    const occupied=()=>E.seats(room).flatMap((s,i)=>s.assignedStudentId?[i]:[]);
    function plan(mode,frontSide='top'){
      room.canvas.frontSide=frontSide;
      E.arrange(room,null,null,mode);
      return occupied();
    }
    const initial=[FillOrder.current(),FillOrder.normalize('unknown'),FillOrder.ranks(E.rules(room))];
    const first=[plan('front'),plan('back'),plan('alternate'),plan('front','bottom'),
      plan('front','left'),plan('front','right'),plan('alternate','right')];
    for(let i=4;i<8;i++)enroll(i);
    room.canvas.frontSide='top';
    const waiting=E.arrange(room,null,null,'alternate');
    const strict=occupied();
    const extra=E.arrange(room,null,null,'alternate',true);
    const more=occupied(),overflow=FillOrder.exceptions(room,'alternate');
    // A one-time exception must not persist on the next full shuffle.
    const again=plan('alternate');
    return {initial,first,waiting,strict,extra,more,overflow,again,saved:FillOrder.current()};
  });
  expect(result.initial).toEqual(['random','random',[]]);
  expect(result.first).toEqual([[0,1,2,3],[6,7,8,9],[0,2,4,6],[6,7,8,9],
    [0,1,6,7],[4,5,10,11],[2,3,4,5]]);
  expect(result.waiting).toBe(2);
  expect(result.strict).toEqual([0,2,4,6,8,10]);
  expect(result.again).toEqual(result.strict);
  expect(result.extra).toBe(0);
  expect(result.more).toEqual([0,1,2,3,4,6,8,10]);
  expect(result.overflow).toEqual({gaps:0,overflow:2});
  expect(result.saved).toBe('random');
});

test('waiting and review respect fixed seats, absent students, reserved places and editor holds',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,room=E.template('rows',12),seats=E.seats(room);
    for(const id of ['one','two','three','away','held'])addStudent({id,firstName:id});
    activeClassRecord().fillOrder='front';
    seats[0].locked=true;
    seats[1].anchorGroupIds=['another-group'];
    seats[2].assignedStudentId='away';
    seats[3].assignedStudentId='held';
    seats[4].manual=true;
    state.todaySession=normalizeTodaySession({active:true,date:classroomDay(),absentStudentIds:['away']});
    activeClassRecord().itemHolds=[{id:seats[3].id,by:'other',until:Date.now()+60000}];
    const ids=new Set(seatingStudents().map(s=>s.id)),target=new Set(seats.map(s=>s.id));
    const waiting=E.arrange(room,{ids,target});
    const shape=r=>E.seats(r).map(s=>['one','two','three'].includes(s.assignedStudentId)?'*':s.assignedStudentId||null);
    const plans=SeatReview.compare(room).options;
    return {waiting,arrangement:shape(room),held:plans.map(p=>shape(p.room)[3]),exceptions:FillOrder.exceptions(room)};
  });
  expect(result.waiting).toBe(0);
  expect(result.arrangement).toEqual([null,null,'away','held',null,'*','*','*',null,null,null,null]);
  expect(result.held).toEqual(['held','held','held']);
  expect(result.exceptions).toEqual({gaps:1,overflow:0});
});

test('a flexible peer can exchange occupied seats while the student needing the teacher stays closest',async({page})=>{
  const plans=await page.evaluate(()=>{
    const E=ClassroomEngine,room=E.template('empty');
    addStudent({id:'ari',firstName:'Ari',requirements:{nearTeacher:true,minDistanceStudentIds:['bea']}});
    addStudent({id:'bea',firstName:'Bea',requirements:{minDistanceStudentIds:['ari']}});
    addStudent({id:'cal',firstName:'Cal',requirements:{ada:true}});
    E.add(room,'teacher',650,225);
    E.add(room,'seat',650,480);
    E.add(room,'seat',900,480).accessible=true;
    E.add(room,'seat',1800,1220).accessible=true;
    E.commit(room,'Three desks',true);
    activeClassRecord().fillOrder='back';
    const trials=FillOrder.options.map(([key])=>{
      const copy=E.fresh();
      const waiting=E.arrange(copy,null,null,key,true);
      return [waiting,E.seats(copy).map(s=>s.assignedStudentId),E.alerts(copy).length];
    });
    el('generatorAttemptsInput').value=20;
    ModernizationSuite.startCandidateGeneration();
    return trials;
  });
  expect(plans).toEqual(Array(5).fill([0,['ari','cal','bea'],0]));
  await expect(page.locator('#acceptSeatingCandidateBtn')).toBeEnabled();
  const metrics=await page.evaluate(()=>uiState.seatingCandidates[0].metrics);
  expect(metrics.requirements.total).toBe(3); // Teacher, accessible area and one shared separation.
  expect(metrics.requirements.met).toBe(3);
  await page.click('#acceptSeatingCandidateBtn');
  expect(await page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).map(s=>s.assignedStudentId)))
    .toEqual(['ari','cal','bea']);
});

test('candidate generation keeps the selected pattern and rejects previews after a fill order change',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine;
    for(let i=0;i<4;i++)addStudent({id:'s'+i,firstName:'Person '+i});
    E.commit(E.template('rows',12),'Two rows',true);
    activeClassRecord().fillOrder='alternate';
    el('generatorAttemptsInput').value=20;
    ModernizationSuite.startCandidateGeneration();
  });
  await expect(page.locator('#acceptSeatingCandidateBtn')).toBeEnabled();
  await expect(page.locator('#seatingCandidateIntro')).toContainText('Every other seat');
  const result=await page.evaluate(()=>{
    const seats=ClassroomEngine.seats(state.freeformLayout);
    const plans=uiState.seatingCandidates.map(c=>seats.flatMap((s,i)=>c.assignment[s.cellKey]?[i]:[]));
    activeClassRecord().fillOrder='front';
    return {plans,stale:uiState.generatedFor!==seatingInputSignature()};
  });
  expect(result.stale).toBe(true);
  expect(result.plans.length).toBeGreaterThan(0);
  for(const plan of result.plans)expect(plan).toEqual([0,2,4,6]);
  await page.click('#acceptSeatingCandidateBtn');
  await expect(page.getByText(/fill order changed. Generate new options/)).toBeVisible();
  expect(await page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).some(s=>s.assignedStudentId))).toBe(false);
});

test('a full room can make a chain of moves and leaves a peer waiting if the last safe desk is locked',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,room=E.template('empty');
    for(const [id,requirements] of [
      ['ari',{nearTeacher:true,minDistanceStudentIds:['bea']}],
      ['bea',{}],['cal',{ada:true}],['dev',{surface:'high'}]
    ])addStudent({id,firstName:id,requirements});
    E.add(room,'teacher',450,225);
    E.add(room,'seat',450,480);
    Object.assign(E.add(room,'seat',665,480),{accessible:true,surface:'high'});
    E.add(room,'seat',880,480).surface='high';
    E.add(room,'seat',1900,1180).accessible=true;
    E.commit(room,'One distant desk',true);
    const info=E.rules(E.fresh()),roster=studentsWithEffectiveRuleRequirements();
    // Force the high desk to be taken first, leaving the student who needs
    // access in the only place far enough from Ari to seat Bea.
    function solve(){
      return E.matchSeats(roster,state.groups,info,NeedPriority.order(),{
        random:()=>.5,fillRanks:FillOrder.ranks(info,'front')
      });
    }
    const full=solve();
    info[3].manual=true;
    const locked=solve();
    // In a smaller room the separated peer still cannot sit next to Ari.
    // A third student with no restrictions can use that remaining desk.
    const short=E.matchSeats([...roster.slice(0,2),{id:'extra',requirements:{}}],[],info.slice(0,2),
      NeedPriority.order(),{random:()=>.5,fillRanks:[0,1]});
    return {full,locked,short};
  });
  expect(result.full).toEqual({waiting:0,placements:[[0,'ari'],[1,'cal'],[2,'dev'],[3,'bea']]});
  expect(result.locked).toEqual({waiting:1,placements:[[0,'ari'],[1,'cal'],[2,'dev']]});
  expect(result.short).toEqual({waiting:1,placements:[[0,'ari'],[1,'extra']]});
});

test('zigzag offsets every second row on odd and even widths, using the physical room front',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine;
    for(let i=0;i<27;i++)addStudent({id:'s'+i,firstName:'Person '+i});
    function plan(room,mode,frontSide='top'){
      room.canvas.frontSide=frontSide;
      const waiting=E.arrange(room,null,null,mode);
      const places=E.seats(room).flatMap((s,i)=>s.assignedStudentId?[i]:[]);
      return {places,waiting};
    }
    const odd=E.template('empty');
    for(let r=0;r<3;r++)for(let c=0;c<9;c++)E.add(odd,'seat',230+240*c,390+360*r);
    const straight=plan(odd,'alternate'),staggered=plan(odd,'zigzag');
    const even=E.template('rows',24);
    return {straight,staggered,rotations:['top','bottom','left','right'].map(front=>plan(even,'zigzag',front))};
  });
  expect(result.straight).toEqual({places:[0,2,4,6,8,9,11,13,15,17,18,20,22,24,26],waiting:12});
  expect(result.staggered).toEqual({places:[0,2,4,6,8,10,12,14,16,18,20,22,24,26],waiting:13});
  const topLeft={places:[0,2,4,7,9,11,12,14,16,19,21,23],waiting:15};
  const bottomRight={places:[1,3,5,6,8,10,13,15,17,18,20,22],waiting:15};
  expect(result.rotations).toEqual([topLeft,bottomRight,topLeft,bottomRight]);
});

test('every other seat keeps the physical gaps even with a locked student and a skipped accessible desk',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,room=E.template('rows',12),seats=E.seats(room);
    for(const [id,requirements] of [
      ['fixed',{}],['apart',{minDistanceStudentIds:['fixed']}],['access',{ada:true}],
      ['high',{surface:'high'}],['away',{}],['flexible',{}]
    ])addStudent({id,firstName:id,requirements});
    Object.assign(seats[1],{assignedStudentId:'fixed',locked:true});
    seats[3].accessible=true;
    seats[4].assignedStudentId='away';
    seats[6].anchorGroupIds=['reserved'];
    seats[8].locked=true;
    seats[10].surface='high';
    state.groups.push({id:'reserved',type:'special',priority:9,studentIds:['apart'],anchorSeats:[]});
    state.todaySession=normalizeTodaySession({active:true,date:classroomDay(),absentStudentIds:['away']});
    activeClassRecord().itemHolds=[{id:seats[2].id,by:'other',until:Date.now()+60000}];
    activeClassRecord().fillOrder='alternate';
    const waiting=E.arrange(room),first=seats.map(s=>s.assignedStudentId);
    const exceptions=FillOrder.exceptions(room);
    const target=new Set(seats.map(s=>s.id)),ids=new Set(['access']);
    const stillWaiting=E.arrange(room,{ids,target});
    const override=E.arrange(room,{ids,target},null,'alternate',true);
    return {waiting,first,exceptions,stillWaiting,override,after:seats.map(s=>s.assignedStudentId),
      conflicts:E.alerts(room).filter(f=>f.severity==='bad')};
  });
  expect(result.waiting).toBe(1);
  expect(result.first).toEqual(['flexible','fixed',null,null,'away',null,'apart',null,null,null,'high',null]);
  expect(result.exceptions.overflow).toBe(1);
  expect(result.stillWaiting).toBe(1);
  expect(result.override).toBe(0);
  expect(result.after).toEqual(result.first.with(3,'access'));
  expect(result.conflicts).toEqual([]);
});

test('zigzag review and generated options agree on the six usable desks and two waiting students',async({page})=>{
  const preview=await page.evaluate(()=>{
    const E=ClassroomEngine;
    for(let i=0;i<8;i++)addStudent({id:'s'+i,firstName:'Person '+i});
    E.commit(E.template('rows',12),'Two rows',true);
    activeClassRecord().fillOrder='zigzag';
    const {options,shortage}=SeatReview.compare(E.fresh());
    el('generatorAttemptsInput').value=20;
    ModernizationSuite.startCandidateGeneration();
    return {shortage,plans:options.map(p=>({waiting:p.waiting,
      places:E.seats(p.room).flatMap((s,i)=>s.assignedStudentId?[i]:[])}))};
  });
  const pattern={places:[0,2,4,7,9,11],waiting:2};
  expect(preview.shortage.places).toBe(6);
  expect(preview.plans).toEqual(Array(3).fill(pattern));
  await expect(page.locator('#acceptSeatingCandidateBtn')).toBeEnabled();
  await expect(page.locator('#seatingCandidateIntro')).toContainText('Zigzag');
  await expect(page.locator('#seatingCandidateDetail')).toContainText('2 waiting after applying this option');
  const plans=await page.evaluate(()=>{
    const seats=ClassroomEngine.seats(state.freeformLayout);
    return uiState.seatingCandidates.map(c=>({waiting:c.metrics.unassigned,
      places:seats.flatMap((s,i)=>c.assignment[s.cellKey]?[i]:[])}));
  });
  expect(plans.length).toBeGreaterThan(0);
  for(const plan of plans)expect(plan).toEqual(pattern);
  const places=()=>page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).flatMap((s,i)=>s.assignedStudentId?[i]:[]));
  expect(await places()).toEqual([]);
  await page.click('#acceptSeatingCandidateBtn');
  expect(await places()).toEqual(pattern.places);
  await page.click('.cp-heading [data-cp=undo]');
  expect(await places()).toEqual([]);
});
