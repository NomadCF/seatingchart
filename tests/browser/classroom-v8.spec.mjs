import {test,expect} from '@playwright/test';
import {ready,releaseVersion} from './ready.mjs';

const go=(p,key)=>p.evaluate(k=>Classroom.navigate(k),key);
const action=(p,key)=>p.locator('.cp-main [data-cp="'+key+'"]').first().click();
const current=page=>page.evaluate(()=>JSON.stringify({
  id:state.activeClassId,students:state.students.map(s=>s.id),
  seats:state.freeformLayout.objects.map(s=>[s.id,s.assignedStudentId,s.manual,s.x,s.y])
}));

test.beforeEach(async({page})=>{
  await ready(page);
  await go(page,'chart');
});

test('v8 source of truth covers releases, furniture, diagrams and draft tools',async({page})=>{
  expect(await page.evaluate(()=>[APP_REVISION,ClassroomDigitalTwinV700.version,ActivityLayoutsV701.version,
    StationRotationsV702.version,TestingModeV703.version,PlannerPacksV720.version])).toEqual(Array(6).fill(releaseVersion));
  await action(page,'sample');
  await go(page,'design');
  await expect(page.locator('.cp-catalog [data-kit]')).toHaveCount(23);
  await page.evaluate(()=>addCustomObject('Reading corner'));
  await expect(page.locator('.cp-catalog [data-kit=custom-reading-corner]')).toHaveText('Reading corner');
  const before=await current(page);
  await action(page,'roomTools');
  await page.click('#cpPopover [data-cp=studio]');
  await expect(page.locator('#roomStudio [data-kit=custom-reading-corner]')).toHaveText('Reading corner');
  const differences=await page.evaluate(()=>Object.keys(ClassroomEngine.catalog).filter(key=>{
    const item=id=>document.querySelector('#'+id+' [data-kit="'+key+'"]');
    const a=item('classroom'),b=item('roomStudio');
    return !a||!b||a.textContent!==b.textContent||a.querySelector('svg').outerHTML!==b.querySelector('svg').outerHTML;
  }));
  expect(differences).toEqual([]);
  await page.click('#rsCancel');
  expect(await current(page)).toEqual(before);
  await expect(page.locator('#layoutModeSelect,#mobileGridModeBtn,[data-cp=grid]')).toHaveCount(0);
});

test('an older grid opens with desks, fixtures, labels, locks, access and assignments intact',async({page})=>{
  const model=await page.evaluate(()=>{
    const c=createClassRecord('Imported 7.x class');
    Object.assign(c,{rows:2,cols:2,students:[normalizeStudent({id:'A',firstName:'Alex'})],layoutMode:'grid',freeformLayout:null});
    const types=['seat','empty','seat','door'];
    types.forEach((type,i)=>{
      const row=Math.floor(i/2)+1,col=i%2+1;
      c.cells[keyOf(row,col)]={row,col,type,anchorGroupIds:[],zoneIds:[],assignedStudentId:null};
    });
    Object.assign(c.cells['1-1'],{assignedStudentId:'A',manual:true,accessible:true,comment:'Near aisle',surface:'high'});
    state.classes.push(c);
    state.activeClassId=c.id;applyClassToState(c.id);renderAll();
    persistActiveClass();applyClassToState(c.id);renderAll();
    return {mode:state.layoutMode,objects:state.freeformLayout.objects};
  });
  expect(model.mode).toBe('freeform');
  expect(model.objects.map(o=>o.type)).toEqual(['seat','seat','door']);
  expect(model.objects[0]).toMatchObject({assignedStudentId:'A',locked:true,manual:true,accessible:true,comment:'Near aisle',surface:'high'});
  await go(page,'design');
  await expect(page.locator('#cpPaper [data-kind=seat]')).toHaveCount(2);
});

test('edit needs directly on chart and roster without changing records or placements',async({page})=>{
  await action(page,'sample');
  await page.evaluate(()=>{
    state.students[0].notesPrivate='Retain this test note';
    state.students[0].sourceIds={sample:'import-01'};
    state.freeformLayout.objects.find(o=>o.assignedStudentId===state.students[0].id).manual=true;
    renderAll();
  });
  const before=await current(page);
  await page.locator('#cpList [data-cp=needs-0]').click();
  await expect(page.locator('#editFirstName')).toBeHidden();
  await page.selectOption('#editRequirementFront','require');
  await page.check('#editRequirementAda');
  await page.click('#saveStudentEditBtn');
  await expect(page.locator('#studentEditModal')).toBeHidden();
  expect(await current(page)).toEqual(before);
  expect(await page.evaluate(()=>state.students[0])).toMatchObject({
    notesPrivate:'Retain this test note',sourceIds:{sample:'import-01'},requirements:{front:'require',ada:true}
  });
  await go(page,'students');
  await action(page,'needs-0');
  await expect(page.locator('#editRequirementFront')).toHaveValue('require');
  await expect(page.locator('#editRequirementAda')).toBeChecked();
  await page.click('#cancelStudentEditBtn');
  await action(page,'edit-0');
  await expect(page.locator('#editFirstName')).toBeVisible();
});

test('safer-save opt-out is browser-specific, reversible and isolated from other confirmations',async({page})=>{
  const prompt=()=>page.evaluate(()=>{
    safeStorageRemove('sessionStorage',LOCAL_DURABLE_SAVE_PROMPT_SESSION_KEY);
    uiState.lastDurableSavePromptAt=0;
    updateSaveMeta({localOnlyChangeCount:9,localSavePromptCount:0,localSavePromptLastAt:'',localSavePromptLastAtMs:0});
    maybePromptDurableSaveAfterLocalChanges();
  });
  await prompt();
  await expect(page.locator('#confirmModalTitle')).toHaveText('Create a Safer Save File?');
  await page.check('#suppressSaveReminder');
  await page.click('#confirmCancelBtn');
  await prompt();
  await expect(page.locator('#confirmModal')).toBeHidden();
  expect(await page.evaluate(()=>localStorage.getItem(SAVE_REMINDER_KEY))).toBe('true');
  await page.evaluate(()=>showInAppConfirm('Another action',()=>{}));
  await expect(page.locator('#confirmReminderRow')).toBeHidden();
  await page.click('#confirmCancelBtn');
  await page.evaluate(()=>openSaveSetupModal());
  await expect(page.locator('#saveReminderToggle')).not.toBeChecked();
  await page.check('#saveReminderToggle');
  await page.click('#closeSaveSetupBtn');
  await prompt();
  await expect(page.locator('#suppressSaveReminder')).toBeVisible();
  await expect(page.locator('#suppressSaveReminder')).not.toBeChecked();
});

test('all lessons follow visible classroom targets with no forced edits or stuck steps',async({page})=>{
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  const before=await current(page);
  const issues=await page.evaluate(async()=>{
    const issues=[];
    for(const lesson of GuidedLearning.lessons){
      GuidedLearning.startLesson(lesson.id);
      for(let i=0;i<lesson.steps.length;i++){
        const step=lesson.steps[i];
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const card=el('guidedLessonPopover').getBoundingClientRect();
        const ring=el('guidedLessonSpotlight').getBoundingClientRect();
        const {active,stepIndex,lessonId}=GuidedLearning.state();
        if(!active || stepIndex!==i || lessonId!==lesson.id || Classroom.currentPage()!==step.page ||
          card.width<=0 || card.left<0 || card.right>innerWidth+1 || card.bottom>innerHeight+1 ||
          ring.width<=0 || ring.height<=0 || ring.top>=innerHeight || ring.bottom<=0)
          issues.push([lesson.id,step.title,Classroom.currentPage(),card.toJSON(),ring.toJSON()]);
        el('guidedLessonNextBtn').click();
      }
      if(GuidedLearning.state().active)issues.push('Still active after '+lesson.id);
    }
    return issues;
  });
  expect(issues).toEqual([]);
  expect(errors).toEqual([]);
  expect(await current(page)).toEqual(before);
});

test('each main page opens a matching guide and supports navigation, resume and practice',async({page})=>{
  await action(page,'sample');
  const before=await current(page);
  for(const key of ['chart','design','students','groups','review','share','tools','shuffle']){
    await go(page,key);
    await action(page,'guide');
    await expect(page.locator('#guidedLessonPopover')).toBeVisible();
    expect(await page.evaluate(()=>Classroom.currentPage())).toBe(key);
    await page.click('#guidedLessonNextBtn');
    await page.click('#guidedLessonBackBtn');
    await page.keyboard.press('Escape');
    await expect(page.locator('#guidedLessonOverlay')).toBeHidden();
  }
  await go(page,'design');
  await action(page,'guide');
  await page.click('#guidedLessonNextBtn');
  await page.click('#guidedLessonHelpBtn');
  await page.click('#helpGuideResumeLessonBtn');
  await expect(page.locator('#guidedLessonTitle')).toHaveText('Place a desk set');
  await page.click('#guidedLessonHelpBtn');
  await page.click('[data-guided-start="student-needs"][data-guided-mode="practice"]');
  expect(await page.evaluate(()=>state.students[0].id)).toBe('practice-1');
  await page.click('#guidedLessonExitBtn');
  expect(await current(page)).toEqual(before);
});

test('reference guide indexes every teaching tool, current workflows and help from Settings',async({page})=>{
  await go(page,'tools');
  await action(page,'guides');
  await page.click('#helpGuideReferenceTab');
  const missing=await page.evaluate(()=>Classroom.tools().flatMap(([,rows])=>rows.map(r=>r[1]))
    .filter(term=>!HELP_GUIDE_SECTIONS.some(topic=>helpGuideMatches(topic,term))));
  expect(missing).toEqual([]);
  for(const term of ['room designer','seating needs','station rotations','save reminders','quick shuffle','guide me','testing mode']){
    await page.fill('#helpGuideSearch',term);
    await expect(page.locator('#helpGuideContent section').first()).toBeVisible();
  }
  await page.click('#closeHelpGuideBtn');
  await action(page,'settings');
  await page.fill('#settingsAccessInput','browser regression secure classroom passphrase 2026');
  await page.click('#settingsAccessContinueBtn');
  await expect(page.locator('#settingsModal')).toBeVisible();
  if(await page.locator('#settingsMobilePageSelect').isVisible())
    await page.selectOption('#settingsMobilePageSelect','help');
  else await page.click('#settingsPageHelpBtn');
  await page.click('#settingsQuickStartBtn');
  await expect(page.locator('#guidedLessonTitle')).toHaveText('Add students');
});
