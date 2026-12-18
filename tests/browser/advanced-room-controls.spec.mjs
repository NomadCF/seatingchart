import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test('advanced room editor selects tables, duplicates a set and pans a fitted room',async({page,isMobile})=>{
  page.on("pageerror",error=>{throw error;});
  await ready(page);
  await page.evaluate(()=>{Classroom.command('layout-teams');Classroom.navigate('design');});
  await page.getByRole('button',{name:'Advanced room editor',exact:true}).click();
  const objects=page.locator('#seatGrid .freeform-object');
  const tables=objects.and(page.locator('[data-type=table]'));
  await tables.first().click();
  await expect(tables.first()).toHaveClass(/\bselected\b/);
  const selected=objects.and(page.locator('.selected'));
  const count=await objects.count(),unit=await selected.count();
  expect(unit).toBeGreaterThan(1);
  if(!isMobile){
    const duplicate=page.locator('#duplicateFreeformObjectBtn');
    const lock=page.locator('#lockFreeformObjectBtn');
    await lock.click();
    await expect(duplicate).toBeDisabled();
    await lock.click();
    await expect(duplicate).toBeEnabled();
    await duplicate.click();
    await page.locator('#confirmCancelBtn').click();
    await expect(objects).toHaveCount(count);
    await duplicate.click();
    await page.locator('#confirmContinueBtn').click();
    await expect(objects).toHaveCount(count+unit);
    await expect(selected).toHaveCount(unit);
    await expect(tables.last()).toBeInViewport();
    await page.locator('#fitFreeformSelectionInlineBtn').click();
    await page.locator('#fitFreeformRoomInlineBtn').click();
  }
  const geometry=()=>page.evaluate(()=>state.freeformLayout.objects.map(o=>[o.id,o.x,o.y]));
  const before=await geometry();
  const pan=page.locator(isMobile?'#mobileRoomPanBtn':'#toggleFreeformPanBtn');
  await pan.click();
  await expect(pan).toHaveAttribute('aria-pressed','true');
  const wrap=page.locator('.grid-wrap:has(#seatGrid)');
  const start=await wrap.evaluate(w=>w.scrollLeft);
  const rect=await wrap.boundingBox();
  const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
  if(isMobile){
    const session=await page.context().newCDPSession(page);
    const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    await touch('touchStart',[{x,y}]);
    await touch('touchMove',[{x:x-70,y:y-50}]);
    await touch('touchEnd',[]);
  }else{
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x-70,y-50,{steps:6});
    await page.mouse.up();
  }
  await expect.poll(()=>wrap.evaluate(w=>w.scrollLeft)).toBeGreaterThan(start+40);
  expect(await geometry()).toEqual(before);
  await expect(selected).toHaveCount(unit);
  await (isMobile?pan:page.locator('#fitFreeformRoomInlineBtn')).click();
  await expect(pan).toHaveAttribute('aria-pressed','false');
  if(!isMobile){
    await page.locator('#deleteFreeformObjectBtn').click();
    await expect(objects).toHaveCount(count);
  }
});
