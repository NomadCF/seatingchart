import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{await ready(page);});
const occupants=page=>page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).map(o=>o.assignedStudentId));

test('a newly required accessible desk remains available when a nearby peer can move farther away',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    addStudent({id:'ari',firstName:'Ari',requirements:{minDistanceStudentIds:['bea']}});
    addStudent({id:'bea',firstName:'Bea'});
    E.add(r,'seat',640,600).accessible=true;
    E.add(r,'seat',410,600).assignedStudentId='bea';
    // Other open desks in this pod are also too close to the accessible desk.
    for(const x of [410,640,870])for(const y of [380,820])E.add(r,'seat',x,y);
    E.add(r,'seat',870,600);
    E.add(r,'seat',1750,1200).assignedStudentId='ari';
    E.add(r,'seat',2010,1200);
    E.add(r,'seat',2270,1200);
    E.commit(r,'Accessible desk with nearby classmates',true);
    Classroom.navigate('chart');
    openStudentEditModal('ari',{needsOnly:true});
  });
  const before=await occupants(page);
  await page.check('#editRequirementAda');
  for(const name of ['Ari','Bea'])await expect(page.locator('#needsPreview')).toContainText(name);
  expect(await occupants(page)).toEqual(before);
  await page.click('#saveStudentEditBtn');
  await expect(page.locator('#studentEditModal')).toBeHidden();
  const after=await occupants(page);
  expect(after[0]).toBe('ari');
  expect(after.slice(-3).filter(Boolean)).toEqual(['bea']);
  expect(await page.evaluate(()=>ClassroomEngine.alerts(state.freeformLayout).filter(f=>f.severity==='bad'))).toEqual([]);
  await page.click('.cp-heading [data-cp=undo]');
  expect(await occupants(page)).toEqual(before);
  expect(await page.evaluate(()=>getStudent('ari').requirements.ada)).toBe(false);
});

// Both ends of this room have accessible desks. Keeping Ari's suitable
// assignment can cost more moves than sending Ari alone across the room.
async function separationRoom(page,options){
  await page.evaluate(({locked=false,peerLocked=false,twoPeers=false})=>{
    const E=ClassroomEngine,r=E.template('empty');
    addStudent({id:'ari',firstName:'Ari',requirements:{ada:true}});
    addStudent({id:'bea',firstName:'Bea'});
    Object.assign(E.add(r,'seat',640,600),{accessible:true,assignedStudentId:'ari',locked});
    Object.assign(E.add(r,'seat',380,600),{assignedStudentId:'bea',locked:peerLocked});
    if(twoPeers){
      addStudent({id:'cole',firstName:'Cole'});
      E.add(r,'seat',900,600).assignedStudentId='cole';
    }
    E.add(r,'seat',1750,1200).accessible=true;
    E.add(r,'seat',2010,1200);
    E.commit(r,'Two accessible desks',true);
  },options);
}

async function separationPlan(page,options){
  await separationRoom(page,options);
  return page.evaluate(({twoPeers=false,editPeer=false})=>{
    const s=getStudent(editPeer?'bea':'ari');
    const minDistanceStudentIds=editPeer?['ari']:twoPeers?['bea','cole']:['bea'];
    const next={...s,requirements:{...s.requirements,minDistanceStudentIds}};
    const plan=NeedsPlacement.plan([{s,next}],{recheck:true});
    return {
      proposed:ClassroomEngine.seats(plan.room||state.freeformLayout).map(d=>d.assignedStudentId),
      affected:plan.results.map(r=>r.id).sort(),
      unmet:plan.results.filter(r=>r.unmet).map(r=>r.id)
    };
  },options);
}

for(const editPeer of [false,true]){
  test('keep a suitable accessible desk when separation is added from '+(editPeer?'the peer’s':'the accommodated student’s')+' record',async({page})=>{
    const plan=await separationPlan(page,{editPeer});
    expect(plan.proposed[0]).toBe('ari');
    expect(plan.proposed.slice(-2).filter(Boolean)).toEqual(['bea']);
    expect(plan.unmet).toEqual([]);
    expect(await occupants(page)).toEqual(['ari','bea',null,null]);
  });
}

test('a locked student can stay put while the new separation moves a flexible peer',async({page})=>{
  const plan=await separationPlan(page,{locked:true});
  expect(plan.proposed[0]).toBe('ari');
  expect(plan.proposed.slice(-2).filter(Boolean)).toEqual(['bea']);
  expect(plan.affected).toEqual(['ari','bea']);
  expect(plan.unmet).toEqual([]);
});

test('keep the suitable desk even when two flexible peers need to move',async({page})=>{
  const plan=await separationPlan(page,{twoPeers:true});
  expect(plan.proposed.slice(0,3)).toEqual(['ari',null,null]);
  expect(plan.proposed.slice(-2).sort()).toEqual(['bea','cole']);
  expect(plan.affected).toEqual(['ari','bea','cole']);
  expect(plan.unmet).toEqual([]);
});

test('separation reports a conflict when both current assignments are locked',async({page})=>{
  const plan=await separationPlan(page,{locked:true,peerLocked:true});
  expect(plan.proposed).toEqual(['ari','bea',null,null]);
  expect(plan.unmet).toContain('ari');
});

test('when both students have preferences, class priority decides which one moves to satisfy separation',async({page})=>{
  const plans=await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    addStudent({id:'ari',firstName:'Ari',requirements:{ada:true,nearTeacher:true}});
    addStudent({id:'bea',firstName:'Bea',requirements:{side:'left'}});
    E.add(r,'teacher',640,340);
    Object.assign(E.add(r,'seat',640,600),{accessible:true,assignedStudentId:'ari'});
    E.add(r,'seat',380,600).assignedStudentId='bea';
    E.add(r,'seat',1750,1200).accessible=true;
    E.commit(r,'One desk far enough away',true);
    const s=getStudent('ari'),next={...s,requirements:{...s.requirements,minDistanceStudentIds:['bea']}};
    return ['nearTeacher','side'].map(first=>{
      activeClassRecord().needPriority=NeedPriority.normalize([first]);
      const p=NeedsPlacement.plan([{s,next}],{recheck:true});
      return E.seats(p.room||state.freeformLayout).map(o=>o.assignedStudentId);
    });
  });
  expect(plans).toEqual([['ari',null,'bea'],[null,'bea','ari']]);
});

test('classroom repair previews both peer moves without changing the live chart or leaving anyone unseated',async({page})=>{
  await separationRoom(page,{twoPeers:true});
  const repair=await page.evaluate(()=>{
    // A saved class can gain separation rules after seats are assigned.
    getStudent('ari').requirements.minDistanceStudentIds=['bea','cole'];
    for(const id of ['bea','cole'])getStudent(id).requirements.minDistanceStudentIds=['ari'];
    const before=snapshotAssignments();
    const p=ClassroomIntelligenceV68.buildRepairPreview();
    return {
      before,after:snapshotAssignments(),
      conflicts:p.startingFindings.filter(f=>f.severity==='bad').length,
      remaining:p.finalFindings.filter(f=>f.severity==='bad'),
      moves:p.moved.map(m=>m.studentId).sort(),
      seats:p.proposedSnapshot.__freeform.map(o=>o.assignedStudentId)
    };
  });
  expect(repair.before).toEqual(repair.after);
  expect(repair.conflicts).toBe(2);
  expect(repair.remaining).toEqual([]);
  expect(repair.moves).toEqual(['bea','cole']);
  expect(repair.seats.slice(0,3)).toEqual(['ari',null,null]);
  expect(repair.seats.slice(-2).sort()).toEqual(['bea','cole']);
});

test('a locked unmet need stays visible but does not block a separate repair',async({page})=>{
  await separationRoom(page,{locked:true});
  const result=await page.evaluate(()=>{
    const s=getStudent('ari');
    const next={...s,requirements:{...s.requirements,surface:'high',minDistanceStudentIds:['bea']}};
    const plan=NeedsPlacement.plan([{s,next}],{recheck:true});
    return {assignments:ClassroomEngine.seats(plan.room||state.freeformLayout).map(o=>o.assignedStudentId),
      ari:plan.results.find(r=>r.id==='ari'),bea:plan.results.find(r=>r.id==='bea')};
  });
  expect(result.assignments.slice(0,2)).toEqual(['ari',null]);
  expect(result.assignments.slice(-2)).toContain('bea');
  expect(result.ari.unmet).toBe(true);
  expect(result.ari.summary).toMatch(/locked/i);
  expect(result.ari.summary).toContain('high-top surface at Seat 1');
  expect(result.ari.summary).not.toContain('suitable desk');
  expect(result.bea.unmet).toBe(false);
  expect(await occupants(page)).toEqual(['ari','bea',null,null]);
});
