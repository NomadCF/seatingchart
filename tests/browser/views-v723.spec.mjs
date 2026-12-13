import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {ready} from './ready.mjs';

// Retained review, sharing and presentation actions from the pre-8 two-student scenario.
const controls=JSON.parse(readFileSync(new URL('./controls-v723.json',import.meta.url),'utf8'));
test('one designer and one chart retain the class and access to review, sharing and presentation',async({page,isMobile})=>{
  const width=isMobile?390:1440;
  await page.setViewportSize({width,height:900});
  await ready(page);
  await page.evaluate(()=>{
    addStudent({firstName:'Alice',lastName:'Smith',grade:'12',id:'Z01'});
    addStudent({firstName:'Robin',lastName:'Jones',grade:'5',id:'Z02'});
    freeformSeatObjectsSorted()[0].assignedStudentId='Z01';
    renderAll();
    ClassSetupWorkspaceV54.setSection('students');
  });
  async function verify(key){
    await expect.poll(()=>page.evaluate(ids=>ids.filter(id=>{
      const n=document.getElementById(id);
      return !n?.getClientRects().length || getComputedStyle(n).visibility==='hidden';
    }),controls[width][key]),{message:key+' missing controls'}).toEqual([]);
  }
  for (const [key,selector] of [['room','.cp-catalog'],['seating','#cpList']]) {
    await page.evaluate(key=>ProductExperience.setWorkflow(key),key);
    await expect(page.locator(selector)).toBeVisible();
    await expect(page.locator('#layoutModeSelect,#mobileGridModeBtn,#rowsInput,[data-cp=grid]')).toHaveCount(0);
    await expect(page.locator('#cpPaper [data-kind=seat]')).toHaveCount(30);
  }
  // The sidebar replaces the legacy step bar and its two contextual actions.
  await expect(page.locator('#cpList [data-pupil]')).toHaveCount(2);
  await expect(page.locator('.cp-main [data-cp=seatTools]')).toBeVisible();
  await page.click('.cp-main [data-cp=seatTools]');
  for (const key of ['plans','today','generate','clearSeats','section-requirements']) {
    await expect(page.locator('#cpPopover [data-cp="'+key+'"]')).toBeVisible();
  }
  await page.click('#cpPopover [data-cp=dismiss]');
  for(const view of ['review','share']){
    await page.evaluate(key=>ProductExperience.setWorkflow(key),view);
    await verify(view);
  }
  await page.click('#v4MoreMenuBtn');
  await verify('menu');
  await page.click('#visibilityModeBtn');
  await verify('presentation');
});
