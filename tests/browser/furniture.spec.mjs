import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

const action=(p,name)=>p.locator('button[data-cp="'+name+'"]:visible').first().click();
async function nav(p,key){
  if(!await p.locator('.cp-rail').isVisible()){
    await p.locator('#cpDetailMenu:visible,button[data-cp=menu]:visible').first().click();
  }
  await p.locator('.cp-rail [data-cp="nav-'+key+'"]').click();
}

async function fixture(p,attached=true){
  await ready(p);
  await p.evaluate(attached=>{
    const E=ClassroomEngine,room=E.template('empty');
    const table=E.add(room,'table',1180,780,3);
    const plant=E.add(room,'plant',1500,720,1,23);
    if(attached)plant.tableRef=table.id; // Explicit link with no shared group.
    E.add(room,'shelf',2110,200);
    addStudent({firstName:'Ada',id:'A',grade:'7'});
    E.chairs(room,table)[1].assignedStudentId='A';
    E.commit(room,'Furniture test',true);
    ProductExperience.setWorkflow('room');
  },attached);
  await expect(p.locator('#seatGrid .freeform-object.table')).toHaveCount(1);
}
async function snapshot(p){
  return p.evaluate(()=>state.freeformLayout.objects.map(o=>({
    id:o.id,kind:o.type,angle:o.rotation,x:o.x+o.width/2,y:o.y+o.height/2,
    parent:o.tableRef,student:o.assignedStudentId
  })));
}
function rigid(before,after,degrees,dx=0,dy=0){
  const pivot=before.find(o=>o.kind==='table');
  const a=degrees*Math.PI/180;
  for(const o of before){
    const next=after.find(item=>item.id===o.id);
    if(o!==pivot&&o.parent!==pivot.id){expect(next).toEqual(o);continue;}
    const x=o.x-pivot.x,y=o.y-pivot.y;
    expect(next.x,o.kind+' x').toBeCloseTo(pivot.x+dx+x*Math.cos(a)-y*Math.sin(a),2);
    expect(next.y,o.kind+' y').toBeCloseTo(pivot.y+dy+x*Math.sin(a)+y*Math.cos(a),2);
    expect((next.angle-o.angle-degrees+900)%360,o.kind+' angle').toBeCloseTo(180,3);
    expect(next.parent).toEqual(o.parent);
    expect(next.student).toEqual(o.student);
  }
}

test('Freeform keys, member locks and duplicate use the table as a unit',async({page:p})=>{
  await fixture(p);
  const before=await snapshot(p);
  const key=(type,key)=>p.locator('#seatGrid .freeform-object.'+type).first().dispatchEvent('keydown',{key,bubbles:true});
  await key('plant',']');
  rigid(before,await snapshot(p),15);
  await key('seat','ArrowRight');
  rigid(before,await snapshot(p),15,10);
  await p.evaluate(()=>{
    const t=state.freeformLayout.objects.find(o=>o.type==='table');
    uiState.freeformSelectedObjectIds=new Set([t.id]);
    duplicateSelectedFreeformObject();
  });
  const copies=(await snapshot(p)).filter(o=>!before.some(a=>o.id===a.id));
  expect(copies).toHaveLength(5);
  const twin=copies.find(o=>o.kind==='table');
  expect(copies.filter(o=>o.parent===twin.id)).toHaveLength(4);
  expect(copies.some(o=>o.student)).toBe(false);
  const old=await snapshot(p);
  await p.evaluate(()=>{
    const objects=state.freeformLayout.objects;
    uiState.freeformSelectedObjectIds=new Set([objects.find(o=>o.type==='plant').id]);
    lockSelectedFreeformObject(false);
    rotateFreeformObject(objects.find(o=>o.type==='table').id,45);
  });
  expect(await snapshot(p)).toEqual(old);
});

test('dragging a rotation handle swings chairs and attached items around one pivot',async({page:p})=>{
  await fixture(p);
  const before=await snapshot(p);
  // Use the actual handle listener and a quarter-circle pointer path. The pointer is
  // synthetic so there is no native pointer capture to transfer.
  await p.evaluate(()=>{
    const t=document.querySelector('#seatGrid .freeform-object.table');
    const handle=t.querySelector('[data-freeform-rotate]');
    handle.setPointerCapture=handle.releasePointerCapture=()=>{};
    const r=t.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    const send=(target,type,dx,dy)=>target.dispatchEvent(new PointerEvent(type,{
      bubbles:true,button:0,buttons:1,pointerId:19,pointerType:'mouse',shiftKey:true,
      clientX:x+dx,clientY:y+dy
    }));
    send(handle,'pointerdown',100,0);
    send(document,'pointermove',70,70);
    send(document,'pointermove',0,100);
    send(document,'pointerup',0,100);
  });
  rigid(before,await snapshot(p),90);
  await p.evaluate(()=>document.getElementById('rotateFreeformObjectBtn').click());
  rigid(before,await snapshot(p),105);
  await p.evaluate(()=>{
    document.getElementById('freeformInspectorRotation').value='135';
    document.getElementById('applyFreeformInspectorBtn').click();
  });
  rigid(before,await snapshot(p),135);
  await p.evaluate(()=>ProductExperience.setWorkflow('review'));
  await expect(p.locator('#statSeats')).toHaveText('3');
  await expect(p.locator('#statPlaced')).toHaveText('1');
});

test('designer attaches, turns and detaches an item without disturbing the student',async({page:p})=>{
  await fixture(p,false);
  await nav(p,'design');
  await p.locator('#cpPaper [data-kind=table]').click();
  await action(p,'addLink');
  await expect(p.locator('#cpLink option:checked')).toContainText(/plant/i);
  await action(p,'confirmLink');
  await expect(p.locator('.cp-attached')).toHaveCount(1);
  const before=await snapshot(p);
  await p.fill('#cpDegrees','90');
  await p.evaluate(()=>{renderAll();return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});
  await expect(p.locator('#cpDegrees')).toHaveValue('90');
  await action(p,'update');
  rigid(before,await snapshot(p),90);
  await p.locator('.cp-attached button').click();
  const detached=await snapshot(p);
  expect(detached.find(o=>o.kind==='plant').parent).toBeFalsy();
  await p.locator('#cpPaper [data-kind=table]').click();
  await action(p,'rotate');
  rigid(detached,await snapshot(p),15);
});

test('search and task shortcuts keep the same live class and navigation',async({page:p})=>{
  await ready(p);
  const current=await p.locator('#classSelect').inputValue();
  await nav(p,'tools');
  await expect(p.getByText('All tools',{exact:true})).toHaveCount(0);
  await p.fill('#cpToolSearch','grade');
  await expect(p.locator('#cpToolList .cp-tile')).toHaveCount(1);
  await action(p,'section-students');
  await expect(p.locator('#classSetupStudentsPanel')).toBeVisible();
  await expect(p.locator('#classSelect')).toHaveValue(current);
  await nav(p,'tools');
  await action(p,'filterTools-2');
  await expect(p.locator('#cpToolList .cp-directory')).toHaveCount(1);
  await p.click('#cpToolList [data-cp=nav-design]');
  await expect(p.locator('#classroom .cp-heading h1')).toHaveText('Room designer');
  await nav(p,'students');
  await action(p,'section-students');
  await p.locator('#cpReturn').click();
  await expect(p.locator('#cpClass')).toHaveValue(current);
  await expect(p.locator('#classroom .cp-main')).toBeVisible();
});

test('drag a table by an accessory, then rotate the set in Room Studio',async({page:p})=>{
  await fixture(p);
  await nav(p,'design');
  const before=await snapshot(p);
  const plant=p.locator('#cpPaper [data-kind=plant]');
  await plant.scrollIntoViewIfNeeded();
  const r=await plant.boundingBox();
  const x=r.x+r.width/2,y=r.y+r.height/2;
  await p.mouse.move(x,y);
  await p.mouse.down();
  await p.mouse.move(x+30,y+18,{steps:6});
  await p.mouse.up();
  const moved=await snapshot(p);
  const t=moved.find(o=>o.kind==='table'),old=before.find(o=>o.kind==='table');
  expect(t.x).toBeGreaterThan(old.x);
  rigid(before,moved,0,t.x-old.x,t.y-old.y);
  await nav(p,'tools');
  await action(p,'studio');
  await p.locator('#rsFloor [data-piece="0"]').click();
  await p.locator('#roomStudio [data-do=turn90]').click();
  await p.locator('#roomStudio [data-do=apply]').click();
  await expect(p.locator('#roomStudio')).toHaveCount(0);
  rigid(moved,await snapshot(p),90);
  await expect(p.locator('.cp-main h1')).toHaveText('Room designer');
});

test('activity presets keep an attached plant in place relative to its table',async({page:p})=>{
  await fixture(p);
  const before=await snapshot(p);
  const original=await p.evaluate(()=>{
    const layouts=ActivityLayoutsV701;
    const original=layouts.ensureStore().activeId;
    layouts.create('discussion',{name:'Discussion'});
    return original;
  });
  const after=await snapshot(p);
  const a=before.find(o=>o.kind==='table'),b=after.find(o=>o.kind==='table');
  rigid(before,after,0,b.x-a.x,b.y-a.y);
  await p.evaluate(id=>{
    const layout=ClassroomEngine.fresh();
    const plant=layout.objects.find(o=>o.type==='plant');
    plant.tableRef='';plant.groupId='';
    ClassroomEngine.commit(layout,'Detach in discussion',true);
    ActivityLayoutsV701.activate(id);
  },original);
  const restored=await snapshot(p);
  expect(restored).toHaveLength(before.length);
  rigid(before,restored,0);
});

test('planner search finds a student by grade and opens the roster in place',async({page:p})=>{
  await fixture(p);
  await nav(p,'tools');
  await action(p,'global');
  await p.locator('#globalSearchInput').fill('grade 07 Ada');
  const result=p.locator('#globalSearchResults .global-search-result');
  await expect(result).toHaveCount(1);
  await result.click();
  await expect(p.locator('#classSetupStudentsPanel')).toBeVisible();
  await expect(p.locator('#cpDetailTitle')).toHaveText('Roster tools');
  await nav(p,'review');
  await action(p,'intelligence');
  await expect(p.getByText('Plan for what you are doing today')).toBeVisible();
});
