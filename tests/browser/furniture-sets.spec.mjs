import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

const action=(p,name)=>p.locator('[data-cp="'+name+'"]:visible:not([inert] *)').first().click();
test.beforeEach(async({page})=>{
  page.on('pageerror',error=>{throw error;});
  await ready(page);
  await page.addLocatorHandler(page.getByRole('dialog',{name:'Create a Safer Save File?',exact:true}),async d=>d.locator('#confirmCancelBtn').click());
  await page.evaluate(()=>{Classroom.command('layout-empty');Classroom.navigate('design');});
});

test('furniture sets render immediately, remain grouped and survive reopening',async({page})=>{
  const pieces=page.locator('#cpPaper [data-item]');
  const original=await pieces.count();
  await action(page,'roomTools');
  await expect(page.locator('#cpPopover [data-cp=presets]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  const sets={'pod-4':5,'testing-row':6,'teacher-station':3,'lab-stations':9,'meeting-area':7,'ada-path':3};
  await expect(page.locator('#classroom [data-room-set]')).toHaveCount(6);
  for(const [id,n] of Object.entries(sets)){
    await page.locator('[data-room-set="'+id+'"]').click();
    await expect(pieces,id).toHaveCount(original+n);
    await expect(page.locator('#classroom [data-cp=rotate]')).toBeEnabled();
    const values=await page.evaluate(n=>{
      const l=state.freeformLayout,items=l.objects.slice(-n);
      return {groups:new Set(items.map(o=>o.groupId).filter(Boolean)).size,
        seats:items.filter(o=>o.type==='table').map(t=>ClassroomEngine.chairs(l,t).length),
        inside:items.every(o=>o.x>=0&&o.y>=0&&o.x+o.width<=l.canvas.width&&o.y+o.height<=l.canvas.height)};
    },n);
    expect(values).toEqual({groups:1,seats:id==='pod-4'?[4]:id==='lab-stations'?[2,2,2]:[],inside:true});
    await action(page,'nav-chart');
    await expect(pieces).toHaveCount(original+n);
    await page.evaluate(()=>Classroom.navigate('design'));
    await action(page,'undo');
    await expect(pieces).toHaveCount(original);
  }
});

test('furniture sets honor drops and crowded-room cancellation',async({page,isMobile})=>{
  const floor=page.locator('#cpPaper');
  const before=await floor.locator('[data-item]').count();
  const tile=page.locator('[data-room-set=teacher-station]');
  if(isMobile)await tile.tap();else await tile.dragTo(floor);
  await expect(floor.locator('[data-item]')).toHaveCount(before+3);
  page.once('dialog',d=>d.accept());
  await page.evaluate(()=>Classroom.command('layout-teams'));
  const count=await floor.locator('[data-item]').count();
  await page.locator('[data-room-set=lab-stations]').click();
  await page.click('#confirmCancelBtn',{timeout:4000});
  await expect(floor.locator('[data-item]')).toHaveCount(count);
  await page.locator('[data-room-set=lab-stations]').click();
  await page.click('#confirmContinueBtn');
  await expect(floor.locator('[data-item]')).toHaveCount(count+9);
});

test('room measurement sliders persist their displayed values and quick add updates the visible floor',async({page})=>{
  const floor=page.locator('#cpPaper [data-item]');
  const before=await floor.count();
  await action(page,'roomTools');await action(page,'twin');
  const selectors={Opacity:'opacity',Scale:'scalePct',OffsetX:'offsetXPct',OffsetY:'offsetYPct',Rotation:'rotation'};
  for(const [id,key] of Object.entries(selectors)){
    const input=page.locator('#digitalTwinV700'+id);
    const start=Number(await input.inputValue());
    await input.press('ArrowRight');
    const next=Number(await input.inputValue());
    expect(next).toBeGreaterThan(start);
    const stored=await page.evaluate(k=>ClassroomDigitalTwinV700.physicalRoom().background[k],key);
    expect(stored).toBeCloseTo(key==='opacity'?next/100:next);
    await expect(page.locator('#digitalTwinV700'+id+'Value')).toHaveText(next+(key==='rotation'?'°':'%'));
  }
  const add=page.locator('[data-v700-add-object]');
  const total=await add.count();expect(total).toBeGreaterThan(0);
  for(let i=0;i<total;i++)await add.nth(i).click();
  await page.click('#digitalTwinV700CloseBtn');
  await expect(floor).toHaveCount(before+total);
});

test('measure between objects reaches the room, shows distance and clears',async({page})=>{
  await page.locator('[data-room-set=testing-row]').click();
  await action(page,'roomTools');await action(page,'twin');
  await page.check('#digitalTwinV700Enabled');
  await page.click('#digitalTwinV700ApplyRoomBtn');
  await page.click('#digitalTwinV700MeasureBtn');
  const prompt=page.locator('#roomMeasurePrompt');
  await expect(prompt).toContainText('first room object');
  const pieces=page.locator('#seatGrid .freeform-object[data-object-id]');
  await pieces.first().click({timeout:4000});
  await expect(prompt).toContainText('second room object');
  await pieces.nth(1).click({timeout:4000});
  await expect(page.locator('.v700-distance-line span')).toBeVisible();
  await expect(prompt).toHaveCount(0);
  await page.evaluate(()=>ClassroomDigitalTwinV700.open());
  await expect(page.locator('#digitalTwinV700Status')).toContainText('between object centers');
  await page.click('#digitalTwinV700ClearMeasureBtn');
  await expect(page.locator('.v700-distance-line')).toHaveCount(0);
  await page.click('#digitalTwinV700MeasureBtn');
  await prompt.locator('button').click();
  await expect(prompt).toHaveCount(0);
});
