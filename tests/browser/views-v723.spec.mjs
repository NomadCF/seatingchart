import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {ready} from './ready.mjs';

// Visible named controls recorded on revision 62ce2d5 with this two-student scenario.
const controls=JSON.parse(readFileSync(new URL('./controls-v723.json',import.meta.url),'utf8'));
test('7.2.3 seating views retain their visible controls',async({page,isMobile})=>{
  const width=isMobile?390:1440;
  await page.setViewportSize({width,height:900});
  await ready(page);
  await page.evaluate(()=>{
    addStudent({firstName:'Alice',lastName:'Smith',grade:'12',id:'Z01'});
    addStudent({firstName:'Robin',lastName:'Jones',grade:'5',id:'Z02'});
    state.cells[Object.keys(state.cells)[0]].assignedStudentId='Z01';
    renderAll();
    ClassSetupWorkspaceV54.setSection('students');
  });
  async function verify(key){
    await expect.poll(()=>page.evaluate(ids=>ids.filter(id=>{
      const n=document.getElementById(id);
      return !n?.getClientRects().length || getComputedStyle(n).visibility==='hidden';
    }),controls[width][key]),{message:key+' missing controls'}).toEqual([]);
  }
  const show=v=>page.locator('.v4-workflow-step[data-workflow="'+v+'"]').click();
  for(const layout of ['grid','freeform']){
    await page.evaluate(mode=>switchLayoutMode(mode),layout);
    for(const view of ['room','seating','review','share']){
      await show(view);
      await verify(layout+'-'+view);
    }
  }
  await show('seating');
  await page.click('#v4MoreMenuBtn');
  await verify('menu');
  await page.click('#visibilityModeBtn');
  await verify('presentation');
});
