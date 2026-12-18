import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    for(let i=0;i<5;i++)addStudent({id:'S'+i,firstName:'Child'+i,lastName:'Green',grade:i===4?'12':'5',requirements:{aisle:i===1}});
    freeformSeatObjectsSorted()[0].assignedStudentId='S0';
    syncFreeformAssignmentsToGridByPosition();
    renderAll();
  });
});
async function area(page, key) {
  const target=page.locator('#classroom .cp-rail [data-cp=nav-'+key+']');
  if (!await target.isVisible()) await page.locator('#cpDetailMenu').click();
  await target.click();
}
async function openDraft(page) {
  await area(page, 'design');
  await page.click('#classroom [data-cp=roomTools]');
  await page.click('#cpPopover [data-cp=studio]');
  await expect(page.locator('#roomStudio')).toBeVisible();
}
const action=(page,key)=>page.locator('#roomStudio [data-do="'+key+'"]').click();
const assignments=page=>page.evaluate(()=>state.freeformLayout.objects.filter(o=>o.assignedStudentId).map(o=>[o.id,o.assignedStudentId]));
test('grade search accepts plain grades and exact grade plus surname',async({page})=>{
  await page.evaluate(()=>ClassSetupWorkspaceV54.setSection('students'));
  const list=page.locator('#studentList .student-card:visible');
  await page.fill('#v4StudentSearch','12');
  await expect(list).toHaveCount(1);
  await page.fill('#v4StudentSearch','Grade: 05 green');
  await expect(list).toHaveCount(4);
  await page.fill('#v4StudentSearch','grade 1');
  await expect(list).toHaveCount(0);
});
test('rearranging into pods preserves placements and zone links after reopening the class',async({page})=>{
  await openDraft(page);
  await page.fill('#rsQty','6');
  await action(page,'pods');
  await action(page,'pods');
  await expect(page.locator('#rsFloor [data-piece]')).toHaveCount(35);
  await action(page,'all');
  await page.click('#roomStudio [data-tab=zones]');
  await page.fill('#rsZoneName','Workshop');
  await action(page,'zone');
  await action(page,'apply');
  await expect(page.locator('#roomStudio')).toHaveCount(0);
  const before=await assignments(page);
  expect(before).toHaveLength(1);
  expect(before[0][1]).toBe('S0');
  await page.evaluate(()=>{persistActiveClass();applyClassToState(state.activeClassId);});
  expect(await assignments(page)).toEqual(before);
  expect(await page.evaluate(()=>state.freeformLayout.objects.filter(o=>o.zoneIds.includes(state.zones[0].id)).length)).toBe(30);
});
test('drag a set, rotate, undo, redo and discard a draft',async({page})=>{
  await openDraft(page);
  const floor=page.locator('#rsFloor');
  const kit=page.locator('#roomStudio [data-kit=pod]');
  await kit.scrollIntoViewIfNeeded();
  const a=await kit.boundingBox(),b=await floor.boundingBox();
  await page.mouse.move(a.x+a.width/2,a.y+a.height/2);
  await page.mouse.down();
  await page.mouse.move(b.x+.74*b.width,b.y+.5*b.height,{steps:10});
  await page.mouse.up();
  await expect(page.locator('#rsCount')).toContainText('34 desks · 5 selected');
  await action(page,'turn90');
  const piece=floor.locator('[data-piece="30"]');
  await expect(piece).toHaveAttribute('transform',/rotate\(90 /);
  await action(page,'undo');
  await expect(piece).toHaveAttribute('transform',/rotate\(0 /);
  await action(page,'redo');
  await expect(piece).toHaveAttribute('transform',/rotate\(90 /);
  page.once('dialog',d=>d.accept());
  await page.click('#rsCancel');
  expect(await page.evaluate(()=>[state.layoutMode,gridSeatEntriesSorted().length,gridSeatEntriesSorted()[0][1].assignedStudentId])).toEqual(['freeform',30,'S0']);
});
test('subdivide a grade without replacing the original teams or moving students',async({page})=>{
  await area(page, 'groups');
  await page.click('.cp-main [data-cp=split]');
  await page.selectOption('#tbGrade','5');
  await page.selectOption('#tbNeed','aisle');
  await expect(page.locator('#tbList input')).toHaveCount(1);
  await page.selectOption('#tbNeed','');
  await page.click('#tbSelect');
  await expect(page.locator('#tbPreview article')).toHaveCount(2);
  await page.click('#tbSave');
  await expect(page.locator('#teamBuilder')).toHaveCount(0);
  await page.evaluate(()=>TeamBuilder.open());
  await page.selectOption('#tbSource','0');
  await page.fill('#tbName','Readers');
  await page.click('#tbSelect');
  await page.click('#tbSave');
  expect(await page.evaluate(()=>[state.groups.map(g=>g.studentIds.length),gridSeatEntriesSorted()[0][1].assignedStudentId])).toEqual([[2,2,1,1],'S0']);
});
test('table zones are reusable and warn when several teams request too few desks',async({page})=>{
  await openDraft(page);
  await action(page,'pods');
  await page.click('#roomStudio [data-tab=zones]');
  await action(page,'podZones');
  await action(page,'podZones');
  await expect(page.locator('#rsZoneList [data-do=pickZone]')).toHaveCount(8);
  await action(page,'apply');
  await page.evaluate(()=>TeamBuilder.open());
  await page.click('#tbSelect');
  await page.selectOption('#tbPreview [data-area="0"]','0');
  await page.selectOption('#tbPreview [data-area="1"]','0');
  await expect(page.locator('#tbNotice')).toContainText('5 students');
  await page.selectOption('#tbPreview [data-area="1"]','1');
  await expect(page.locator('#tbNotice')).toBeEmpty();
  await page.click('#tbSave');
  expect(await page.evaluate(()=>state.groups.every((g,i)=>g.zoneId===state.zones[i].id&&state.zones[i].groupIds.includes(g.id)))).toBe(true);
});
test('an expanded room reopens without duplicate assignments',async({page})=>{
  // Expand the floor before adding a pod on the right. Starter desks span both sides.
  await page.evaluate(()=>{state.freeformLayout.canvas.width=3500;renderAll();});
  await openDraft(page);
  await page.click('#roomStudio [data-kit=pod]');
  const b=await page.locator('#rsFloor').boundingBox();
  await page.mouse.click(b.x+b.width*.75,b.y+b.height*.5);
  await action(page,'apply');
  await expect(page.locator('#roomStudio')).toHaveCount(0);
  page.on('dialog',d=>d.accept());
  const before=await assignments(page);
  await page.evaluate(()=>{persistActiveClass();applyClassToState(state.activeClassId);});
  expect(await assignments(page)).toEqual(before);
  expect(await page.evaluate(()=>freeformSeatObjectsSorted().length)).toBe(34);
});

test('seat directly in the draft, swap, undo, apply and reopen the encrypted chart',async({page})=>{
  await openDraft(page);
  await page.fill('#rsQty','6');
  await action(page,'pods');
  await page.click('[data-tab="seat"]');
  await page.fill('#rsSearch','grade: 5 Child2');
  await expect(page.locator('#rsRoster button')).toHaveCount(1);
  await page.click('[data-pupil="2"]');
  await page.click('[data-piece="1"]');
  await expect(page.locator('#rsProgress')).toHaveText('2 of 5 seated');
  const swap=async()=>{
    await page.click('[data-piece="0"]');
    await page.click('[data-piece="1"]');
  };
  await swap();
  await expect(page.locator('[data-piece="0"] title')).toContainText('Child2');
  await action(page,'undo');
  await expect(page.locator('[data-piece="0"] title')).toContainText('Child0');
  await action(page,'redo');
  expect(await page.evaluate(()=>gridSeatEntriesSorted()[0][1].assignedStudentId)).toBe('S0');
  await action(page,'apply');
  await expect(page.locator('#roomStudio')).toHaveCount(0);
  await expect(page.locator('#seatGrid.illustrated .map-furniture')).toHaveCount(35);
  await expect(page.locator('#cpPaper svg')).toBeVisible();
  expect(await page.evaluate(()=>el('cpPaper').clientWidth<=el('cpViewport').clientWidth+1)).toBeTruthy();
  expect(await page.evaluate(()=>gridSeatEntriesSorted().slice(0,2).map(([,s])=>s.assignedStudentId))).toEqual(['S2','S0']);
  expect(await page.evaluate(async()=>{
    if(!await writeLocalBrowserSave({reason:'settings'}))return false;
    const payload=JSON.parse(await BrowserDataStore.getPrimarySave());
    return payload.encrypted===true;
  })).toBe(true);
  // Reopen in a fresh tab to test durable storage independently of session state.
  const context=page.context();
  await page.close();
  page=await context.newPage();
  await page.goto('/index.html',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#welcomeSecurityTitle')).toContainText('Unlock',{timeout:15000});
  await page.fill('#welcomeEncryptionKeyInput','browser regression secure classroom passphrase 2026');
  await page.click('#welcomeSecurityStartBtn');
  await expect(page.locator('#welcomeSecurityModal')).toBeHidden();
  expect(await page.evaluate(()=>[state.layoutMode,state.freeformLayout.objects.length,state.freeformLayout.canvas.roomArt,PlannerWorkspace.snapshot().placedCount])).toEqual(['freeform',35,true,2]);
  expect((await assignments(page)).map(row=>row[1]).sort()).toEqual(['S0','S2']);
});

test('a locked desk cannot be reassigned and waiting students never displace others',async({page})=>{
  await openDraft(page);
  await page.click('[data-piece="0"]');
  await page.click('[data-tab=edit]');
  await action(page,'lock');
  await page.click('[data-tab=seat]');
  await page.click('[data-pupil="3"]');
  await page.click('[data-piece="0"]');
  await expect(page.locator('#rsMessage')).toContainText('Unlock');
  await page.selectOption('#rsDest','2');
  await page.click('[data-pupil="4"]');
  await page.click('[data-piece="2"]');
  await expect(page.locator('#rsMessage')).toContainText('occupied');
  await page.click('[data-pupil="3"]');
  await page.click('#rsUnseat');
  await expect(page.locator('#rsProgress')).toHaveText('1 of 5 seated');
  await action(page,'apply');
  expect((await assignments(page)).map(row=>row[1])).toEqual(['S0']);
});

test('removed desks stay removed after reopening the class',async({page})=>{
  await openDraft(page);
  await page.click('[data-piece="2"]');
  await action(page,'delete');
  await action(page,'apply');
  expect(await page.evaluate(()=>{persistActiveClass();applyClassToState(state.activeClassId);return freeformSeatObjectsSorted().length;})).toBe(29);
});

test('hand-chosen membership survives a roster change and overlapping zones warn',async({page})=>{
  await page.evaluate(()=>{
    state.zones=['Front','Reading'].map(name=>normalizeZoneRecord({name}));
    gridSeatEntriesSorted().slice(0,3).forEach(([,s])=>s.zoneIds=state.zones.map(z=>z.id));
    renderAll();
  });
  await area(page, 'groups');
  await page.click('.cp-main [data-cp=split]');
  await page.selectOption('#tbGrade','5');
  await page.click('#tbSelect');
  await page.selectOption('[data-person="2"]',{value:'1'});
  await page.selectOption('#tbGrade','');
  await page.click('#tbSelect');
  await expect(page.locator('[data-person="2"]')).toHaveValue('1');
  await page.selectOption('[data-area="0"]','0');
  await page.selectOption('[data-area="1"]','1');
  await expect(page.locator('#tbNotice')).toContainText('2 more distinct desks');
  await page.click('#tbReset');
  await expect(page.locator('[data-person="2"]')).toHaveValue('0');
});

test('legacy grid changes take precedence over stale desk assignments',async({page})=>{
  await openDraft(page);
  await action(page,'apply');
  await page.evaluate(()=>{
    state.layoutMode='grid'; // Simulate a 7.x file whose grid was the active arrangement.
    const seats=gridSeatEntriesSorted();
    seats[0][1].assignedStudentId=null;
    seats[1][1].assignedStudentId='S0';
    renderAll();
    RoomStudio.open('seat');
  });
  await expect(page.locator('[data-piece="1"] title')).toContainText('Child0');
  await expect(page.locator('[data-piece="0"] title')).not.toContainText('Child0');
  await action(page,'apply');
  expect((await assignments(page)).map(row=>row[1])).toEqual(['S0']);
});

test('match tables links groups to distinct zones that can seat their members',async({page})=>{
  await openDraft(page);
  await action(page,'pods');
  await page.click('[data-tab=zones]');
  await action(page,'podZones');
  await action(page,'apply');
  await page.evaluate(()=>TeamBuilder.open());
  await page.click('#tbSelect');
  await page.click('#tbLink');
  const areas=await page.locator('[data-area]').evaluateAll(nodes=>nodes.map(n=>n.value));
  expect(areas).not.toContain('');
  expect(new Set(areas).size).toBe(2);
  await expect(page.locator('#tbNotice')).toBeEmpty();
});

test('declining a new rule conflict leaves the draft editable and the live class unchanged',async({page})=>{
  await page.evaluate(()=>{
    state.groups.push(normalizeGroupRecord({name:'Separate',type:'avoid',studentIds:['S0','S2']}));
    renderAll();
  });
  await openDraft(page);
  await page.click('[data-tab=seat]');
  await page.click('[data-pupil="2"]');
  await page.selectOption('#rsDest','1');
  await expect(page.locator('#rsIssues summary')).toContainText('Seating alerts');
  const dismissed=page.waitForEvent('dialog').then(async dialog=>{
    const message=dialog.message();
    await dialog.dismiss();
    return message;
  });
  await action(page,'apply');
  expect(await dismissed).toContain('Separate');
  await expect(page.locator('#roomStudio')).toBeVisible();
  expect(await page.evaluate(()=>PlannerWorkspace.snapshot().placedCount)).toBe(1);
  await page.click('[data-pupil="2"]');
  await page.selectOption('#rsDest','29');
  await action(page,'apply');
  expect(await page.evaluate(()=>PlannerWorkspace.snapshot().placedCount)).toBe(2);
});
