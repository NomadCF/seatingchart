import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  page.on('pageerror',error=>{throw error;});
  await ready(page);
  await page.evaluate(()=>{
    Classroom.command('layout-teams');
    addStudent({id:'demo',firstName:'Test'});
    Classroom.navigate('tools');
  });
});
test('Today filters and search change the visible tool list',async({page})=>{
  const buttons=page.locator('[data-cp^="filterTools-"]');
  const list=page.locator('#cpToolList');
  const total=await list.locator('button').count();
  for(const button of await buttons.all()){
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed','true');
    await expect(list.locator('button').first()).toBeVisible();
    if(await button.getAttribute('data-cp')!=='filterTools-')expect(await list.locator('button').count()).toBeLessThan(total);
  }
  await page.fill('#cpToolSearch','zz-no-such-tool');
  await page.click('[data-cp=clearTools]');
  await expect(list.locator('button')).toHaveCount(total);
  await page.fill('#cpToolSearch','presets');
  await list.locator('[data-cp=presets]').click();
  await expect(page.locator('.cp-catalog [data-room-set]').first()).toBeInViewport();
});

const destinations={
  "add": "cpPopover",
  "daily": "classroomHub",
  "directory": "classroomHub",
  "today": "todayModeModal",
  "periods": "classroomHub",
  "plans": "seatingPlansModal",
  "generate": "seatingCandidateModal",
  "import": "detail",
  "lessons": "classroomHub",
  "section-students": "detail",
  "activities": "activityLayoutsV701Modal",
  "rotations": "stationRotationsV702Modal",
  "section-requirements": "detail",
  "needOrder": "classroomHub",
  "test": "testingModeV703Modal",
  "section-rules": "detail",
  "section-manager": "groupManagerModal",
  "split": "teamBuilder",
  "section-review": "detail",
  "classes": "cpPopover",
  "connections": "interopV69Modal",
  "advanced-share": "detail",
  "studio": "roomStudio",
  "printOptions": "printOptionsModal",
  "savedRooms": "roomTemplateModal",
  "safe": "safeShareModal",
  "presets": "design",
  "export": "exportSupportModal",
  "clearances": "classroomHub",
  "save": "saveSetupModal",
  "library": "classroomHub",
  "snapshot": "snapshotModal",
  "packs": "plannerPacksV720Modal",
  "audit": "freeformAuditModal",
  "workspace": "classroomHub",
  "zones": "detail",
  "recovery": "classroomHub",
  "twin": "digitalTwinV700Modal",
  "settings": "settingsAccessModal",
  "guides": "helpGuideModal",
  "advanced-review": "detail",
  "intelligence": "planningToolsModal",
  "nav-design": "design",
  "nav-chart": "chart",
  "nav-shuffle": "shuffle"
};
for(const category of [0,1,2,3])test('Today directory opens each tool in category '+category,async({page})=>{
  const ids=await page.evaluate(i=>Classroom.tools()[i][1].map(row=>row[0]),category);
  for(const key of ids){
    await page.evaluate(()=>{
      ClassroomHome.close();
      for(let i=0;i<5&&DialogManager.top();i++)DialogManager.closeDialog(DialogManager.top());
      Classroom.navigate('tools');
    });
    const button=page.locator('#cpToolList [data-cp="'+key+'"]');
    await button.click({timeout:6000});
    await expect.poll(()=>page.evaluate(()=>{
      const modal=document.querySelector('dialog[open]')||DialogManager.top();
      return modal?.id||(document.body.classList.contains('cp-detail')?'detail':Classroom.currentPage());
    }),{message:key}).toBe(destinations[key]);
    if(key==='connections'){
      await page.keyboard.press('Escape');
      await expect(page.locator('#interopV69Modal')).toBeHidden();
    }
  }
});
test('Settings tabs and search reach the intended panels',async({page})=>{
  await page.click('#cpToolList [data-cp=settings]');
  await page.fill('#settingsAccessInput','browser regression secure classroom passphrase 2026');
  await page.click('#settingsAccessContinueBtn');
  const tabs=page.locator('#settingsPageNav [data-settings-nav]');
  const mobile=page.locator('#settingsMobilePageSelect');
  const compact=await mobile.isVisible();
  await expect(compact?mobile:tabs.first()).toBeVisible();
  const all=await tabs.count();
  expect(all).toBeGreaterThan(5);
  for(const tab of await tabs.all()){
    const id=await tab.getAttribute('data-settings-nav');
    if(compact)await mobile.selectOption(id);
    else await tab.click();
    await expect(page.locator('[data-settings-panel="'+id+'"]'),id).toBeVisible();
    await expect(tab).toHaveAttribute('aria-selected','true');
  }
  for(const q of ['password','zz-nothing','']){
    await page.fill('#settingsSearchInput',q);
    const matches=await page.locator('[data-settings-nav]:not(.settings-search-hidden)').evaluateAll(nodes=>nodes.map(n=>n.dataset.settingsNav));
    expect(await mobile.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value))).toEqual(matches);
    if(!q)expect(matches.length).toBe(all);
    else if(q==='password'){
      expect(matches.length).toBeLessThan(all);
      expect(matches).toContain(await mobile.inputValue());
    }else await expect(mobile).toBeDisabled();
  }
});
