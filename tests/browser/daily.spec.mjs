import {test,expect} from '@playwright/test';

const button = (p,key) => p.locator('button[data-cp="'+key+'"]:visible').first();
const act = (p,key) => button(p,key).click({timeout:6500});
async function tools(p) {
  if (!await p.locator('.cp-rail').isVisible()) await act(p,'menu');
  await act(p,'nav-tools');
  await act(p,'filterTools-0');
  await expect.poll(()=>p.locator('#cpToolList .cp-tile').evaluateAll(items=>items.map(item=>item.dataset.cp))).toEqual(
    ['today','plans','generate','lessons','activities','rotations','test']);
}
async function create(p,password) {
  await p.fill('#welcomeEncryptionKeyInput',password);
  await p.fill('#welcomeEncryptionKeyConfirmInput',password);
  await p.click('#welcomeSecurityStartBtn');
}
async function open(p,sample=true) {
  await p.goto('/index.html',{waitUntil:'domcontentloaded'});
  await create(p,'abcdefgh');
  await p.evaluate(()=>setSaveReminder(false));
  await expect(p.locator('#classroom')).toBeVisible({timeout:15000});
  if (sample) await act(p,'sample');
  await tools(p);
}
async function fits(p,id) {
  const body = p.locator('#'+id+' .modal-body').first();
  await expect(body).toBeVisible();
  expect(await body.evaluate(n=>n.scrollWidth-n.clientWidth)).toBeLessThanOrEqual(2);
}
const chart = p => p.evaluate(()=>ClassroomEngine.seats(ClassroomEngine.fresh()).map(o=>[o.id,o.assignedStudentId]).sort());
const geometry = p => p.evaluate(()=>state.freeformLayout.objects.map(o=>[o.id,o.x,o.y,o.rotation]).sort());

test('station choices, team counts, round controls and timer work in the same dialog',async({page:p})=>{
  await open(p);
  const before=await chart(p);
  await act(p,'rotations');
  const createBtn=p.locator('#stationRotationsV702CreateBtn');
  const choices=p.locator('[data-v702-station-candidate]');
  await expect(choices).toHaveCount(6);
  for(const box of await choices.all())await box.uncheck();
  await expect(createBtn).toBeDisabled();
  await choices.first().check();
  await expect(createBtn).toBeDisabled();
  await choices.nth(1).check();
  await expect(createBtn).toBeEnabled();
  await p.fill('#stationRotationsV702TeamCount','2');
  await createBtn.click();
  await fits(p,'stationRotationsV702Modal');
  await expect(p.locator('.v702-team-card')).toHaveCount(2);
  const one=p.locator('.v702-team-card header').first();
  const start=await one.textContent();
  await p.locator('#stationRotationsV702StartBtnModal').click({timeout:5000});
  await expect(p.locator('#stationRotationsV702ModalTimer')).toHaveText(/\d+:\d+/);
  await p.locator('#stationRotationsV702NextBtnModal').click({timeout:5000});
  await expect(p.locator('#stationRotationsV702Current')).toContainText('Round 2 of 2');
  await expect(one).not.toHaveText(start);
  await p.click('#stationRotationsV702StopBtnModal');
  await p.click('#stationRotationsV702CloseBtn');
  expect(await chart(p)).toEqual(before);
  await expect(button(p,'rotations')).toContainText('Round 2');
});

test('password length at setup, change, PIN and protected standalone viewer',async({page:p})=>{
  await p.goto('/index.html',{waitUntil:'domcontentloaded'});
  await create(p,'A 2 b!?');
  await expect(p.locator('#welcomeEncryptionError')).toContainText('8 characters');
  await create(p,'abcdefgh');
  await expect(p.locator('#classroom')).toBeVisible();
  await act(p,'sample');
  const check=await p.evaluate(()=>{
    let rejected=false;
    try { DistrictIntegrationsV57.confirmedViewerPassword('A 2 b!?'); } catch { rejected=true; }
    return [currentSessionEncryptionKey(),rejected,newLocalCredentialValidationMessage('123456'),
      !!newLocalCredentialValidationMessage('abcdefg'),newLocalCredentialValidationMessage('abcdefgh'),
      passwordStrengthDetails('a longer memorable passphrase').acceptable];
  });
  expect(check).toEqual(['abcdefgh',true,'',true,'',true]);
  await p.evaluate(()=>{
    el('settingsEncryptionKey').value='abcdefg';
    el('settingsApplyEncryptionKeyBtn').click();
  });
  expect(await p.evaluate(()=>currentSessionEncryptionKey())).toBe('abcdefgh');
  await expect(p.locator('#settingsPasswordStrength')).toContainText('1 more character');
  await p.evaluate(()=>{
    el('settingsEncryptionKey').value='zyxwvuts';
    el('settingsApplyEncryptionKeyBtn').click();
  });
  await p.click('#confirmContinueBtn');
  await expect.poll(()=>p.evaluate(()=>currentSessionEncryptionKey())).toBe('zyxwvuts');
  const html=await p.evaluate(()=>DistrictIntegrationsV57.buildEncryptedReadOnlyHtml('abcdefgh'));
  // Navigate to the portable document in its own context. setContent inherits
  // the planner's script hash, which belongs to a different application.
  const {writeFile}=await import('node:fs/promises');
  const {pathToFileURL}=await import('node:url');
  const file=test.info().outputPath('standalone-viewer.html');
  await writeFile(file,html);
  await p.goto(pathToFileURL(file).href);
  expect(await p.evaluate(()=>{
    const script=document.createElement('script');script.textContent='window.extraScript=true';
    document.head.appendChild(script);return Boolean(window.extraScript);
  })).toBe(false);
  await p.fill('#readonlyViewerPassword','abcdefgh');
  await p.click('#readonlyOpenButton');
  await expect(p.locator('#readonlyProtectedView')).toBeVisible();
});

test('attendance keeps changes through guest entry, generation, and end of day',async({page:p})=>{
  await open(p);
  const before=await chart(p);
  await act(p,'today');
  await fits(p,'todayModeModal');
  await p.fill('#todaySearch','grade 5');
  await expect(p.locator('.today-attendance-row:visible')).toHaveCount(24);
  await p.fill('#todaySearch','Anna King');
  const absent=p.locator('.today-attendance-row:visible input');
  await absent.check();
  const missed=await absent.getAttribute('data-today-absent-id');
  await p.fill('#todayNoteInput','Library visit');
  await p.fill('#todayGuestNameInput','Jamie Guest');
  await p.click('#addTodayGuestBtn');
  await expect(absent).toBeChecked();
  await expect(p.locator('#todayNoteInput')).toHaveValue('Library visit');
  await expect(p.locator('#todayModeStatus')).toContainText('24 present · 1 absent · 1 guest');
  await p.fill('#todaySearch','Ben Wright');
  await absent.check();
  const other=await absent.getAttribute('data-today-absent-id');
  await p.click('#generateTodayBtn');
  await expect(p.locator('#acceptSeatingCandidateBtn')).toBeEnabled();
  await fits(p,'seatingCandidateModal');
  await p.click('#acceptSeatingCandidateBtn');
  await expect(p.locator('#cpPaper')).toBeVisible();
  const occupied=(await chart(p)).map(row=>row[1]).filter(Boolean);
  expect(occupied).toHaveLength(23);
  expect(occupied).not.toContain(missed);
  expect(occupied).not.toContain(other);
  await tools(p);
  await act(p,'today');
  await p.click('#clearTodayModeBtn');
  await p.click('#confirmContinueBtn');
  expect(await chart(p)).toEqual(before);
  expect(await p.evaluate(()=>state.students.length)).toBe(24);
});


test('plans compare placements separately from geometry and both restore options work',async({page:p})=>{
  await open(p);
  const before=await chart(p), room=await geometry(p);
  const save=async name=>{
    await p.fill('#seatingPlanNameInput',name);
    await p.click('#saveSeatingPlanBtn');
    await expect(p.locator('#seatingPlanFeedback')).toContainText(name);
  };
  await act(p,'plans');
  await fits(p,'seatingPlansModal');
  await save('Everyday');
  await expect(p.locator('#compareSeatingPlansBtn')).toBeDisabled();
  await p.click('#closeSeatingPlansBtn');
  await p.evaluate(()=>{
    const room=ClassroomEngine.fresh();
    const seats=ClassroomEngine.seats(room);
    [seats[0].assignedStudentId,seats[1].assignedStudentId]=[seats[1].assignedStudentId,seats[0].assignedStudentId];
    room.objects.find(o=>o.type==='teacher').x+=25;
    ClassroomEngine.commit(room,'Move teacher desk and swap seats',true);
  });
  const different=await geometry(p);
  expect(different).not.toEqual(room);
  await act(p,'plans');
  await save('Visitors');
  await p.click('#compareSeatingPlansBtn');
  await expect(p.locator('#seatingPlanComparison')).toContainText('2 placements changed · Room changed');
  await expect(p.locator('#seatingPlanComparison li')).toHaveCount(2);
  await p.locator('[data-plan-assignments]').last().click();
  await expect(p.locator('#cpPaper')).toBeVisible();
  expect(await chart(p)).toEqual(before);
  expect(await geometry(p)).toEqual(different);
  await tools(p);
  await act(p,'plans');
  await p.locator('[data-plan-full]').last().click();
  await expect(p.locator('#cpPaper')).toBeVisible();
  expect(await geometry(p)).toEqual(room);
  await tools(p);
  await act(p,'plans');
  await p.locator('[data-plan-delete]').first().click();
  await p.click('#confirmCancelBtn');
  await expect(p.locator('.seating-plan-row')).toHaveCount(2);
  await p.locator('[data-plan-delete]').first().click();
  await p.click('#confirmContinueBtn');
  await expect(p.locator('.seating-plan-row')).toHaveCount(1);
});

test('layouts preview and compare, exam settings invalidate old results and original room returns',async({page:p})=>{
  await open(p);
  const before=await chart(p);
  await act(p,'activities');
  await fits(p,'activityLayoutsV701Modal');
  await expect(p.locator('#activityLayoutsV701CurrentSection svg')).toBeVisible();
  await expect(p.locator('#activityLayoutsV701CompareBtn')).toBeDisabled();
  await p.fill('#activityLayoutsV701NewName','Seminar');
  await p.click('[data-v701-create-preset="discussion"]');
  await expect(p.locator('#activityLayoutsV701CurrentSection')).toContainText('Seminar');
  await p.click('#activityLayoutsV701CompareBtn');
  await fits(p,'activityLayoutsV701CompareModal');
  await p.keyboard.press('Escape');
  await p.click('#activityLayoutsV701CloseBtn');
  expect(await chart(p)).toEqual(before);
  const seminar=await geometry(p);
  await act(p,'test');
  await p.click('#testingModeV703GenerateBtn');
  await fits(p,'testingModeV703Modal');
  const use=p.locator('#testingModeV703ApplyBtn');
  await expect(use).toBeEnabled();
  await expect(p.locator('#testingModeV703Report svg')).toBeVisible();
  await p.fill('#testingModeV703Spacing','1.4');
  await expect(use).toBeDisabled();
  await expect(p.locator('#testingModeV703Report svg')).toHaveCount(0);
  await p.click('#testingModeV703GenerateBtn');
  await expect(p.locator('#testingModeV703Spacing')).toHaveValue('1.4');
  await use.click();
  await expect(p.locator('#cpPaper')).toBeVisible();
  expect(await chart(p)).toEqual(before);
  await tools(p);
  await act(p,'test');
  await p.click('#testingModeV703ReturnBtn');
  await expect(p.locator('#cpPaper')).toBeVisible();
  expect(await geometry(p)).toEqual(seminar);
  expect(await chart(p)).toEqual(before);
});

test('daily tasks open directly from an individual desk room without conversion',async({page:p})=>{
  await open(p,false);
  await act(p,'generate');
  await expect(p.locator('#cpDialogTitle')).toContainText('Add students');
  await p.click('#cpPopover [data-cp=add]');
  await expect(p.locator('#cpPaste')).toBeVisible();
  await p.click('#cpPopover [data-cp=dismiss]');
  if (!await p.locator('.cp-rail').isVisible()) await act(p,'menu');
  await act(p,'nav-chart');
  await act(p,'layout-rows');
  await act(p,'add');
  await p.fill('#cpPaste','Robin Fox\nSam Lee');
  await act(p,'append');
  await tools(p);
  await act(p,'activities');
  await expect(p.locator('#activityLayoutsV701Modal')).toBeVisible();
  await p.click('#activityLayoutsV701CloseBtn');
  expect(await p.evaluate(()=>freeformSeatObjectsSorted().length)).toBe(24);
  await act(p,'generate');
  await expect(p.locator('#acceptSeatingCandidateBtn')).toBeEnabled();
  await p.click('#acceptSeatingCandidateBtn');
  const assigned=async()=>p.evaluate(()=>ClassroomEngine.seats(ClassroomEngine.fresh()).map(s=>s.assignedStudentId).filter(Boolean).sort());
  const before=await assigned();
  expect(before).toHaveLength(2);
  await tools(p);
  await act(p,'rotations');
  await expect(p.locator('#rotationSetupHelp')).toContainText('at least two');
  await p.click('#rotationSetupBtn');
  await expect(p.locator('#cpPaper')).toBeVisible();
  expect(await assigned()).toEqual(before);
});

test('attendance restores a late arrival and prints the latest marks',async({page:p})=>{
  await open(p);
  const before=await chart(p);
  await act(p,'today');
  await p.click('#saveTodayModeBtn');
  await expect(p.locator('#todayModeStatus')).toContainText('24 present');
  const first=p.locator('[data-today-absent-id]').first();
  await first.check();
  await p.click('#saveTodayModeBtn');
  expect((await chart(p)).filter(row=>row[1])).toHaveLength(23);
  await p.click('#todayAllPresent');
  await p.click('#saveTodayModeBtn');
  expect(await chart(p)).toEqual(before);
  await first.check();
  await p.click('#closeTodayModeBtn');
  await p.click('#confirmCancelBtn');
  await expect(first).toBeChecked();
  await p.click('#printTodayBtn');
  await expect(p.locator('#printOptionsModal')).toBeVisible();
  expect(await p.evaluate(()=>seatingStudents().length)).toBe(23);
  expect((await chart(p)).filter(row=>row[1])).toHaveLength(23);
});

test('an older short passphrase can still unlock its save and spaces survive a screen lock',async({page:p})=>{
  await open(p);
  const legacy='A 2 b!?';
  const saved=await p.evaluate(async key=>{
    // Simulate a pre-update save that met the former three-word exception.
    setSessionEncryptionKey(key);
    return Boolean(await writeLocalBrowserSave({reason:'settings'}));
  },legacy);
  expect(saved).toBeTruthy();
  const ctx=p.context();
  await p.close();
  p=await ctx.newPage();
  await p.goto('/index.html');
  await expect(p.locator('#welcomeSecurityTitle')).toContainText('Unlock',{timeout:15000});
  await p.fill('#welcomeEncryptionKeyInput',legacy);
  await p.click('#welcomeSecurityStartBtn');
  await expect(p.locator('#classroom')).toBeVisible();
  expect((await chart(p)).filter(row=>row[1])).toHaveLength(24);
  expect(await p.evaluate(async()=>{
    const key=' abcdef ';
    setSessionEncryptionKey(key);
    const wrapped=await wrapSessionEncryptionKeyValue(currentSessionEncryptionKey(),'123456','lock');
    return decryptTextEnvelope(JSON.parse(wrapped),'123456');
  })).toBe(' abcdef ');
});
