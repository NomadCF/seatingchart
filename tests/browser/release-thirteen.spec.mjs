import {test,expect} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {ready,releaseVersion} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>Classroom.navigate('chart'));
});

test('12.7 six primary areas have keyboard navigation, focus return and consistent save status',async({page})=>{
  const areas=page.locator('#cpAreas');
  const menu=page.locator('.cp-mast button[data-cp=menu]');
  if(!await areas.isVisible())await menu.click();
  await expect(areas.locator('button')).toHaveText(['Today','Students','Classroom','Seating','Share','Settings']);
  await areas.locator('[data-cp=nav-chart]').focus();
  await page.keyboard.press('ArrowDown');
  await expect(areas.locator('[data-cp=nav-share]')).toBeFocused();
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  await expect(page.locator('#cpToolSearch')).toBeVisible();
  await page.evaluate(()=>{el('inlineSaveStatus').textContent='Saved locally';});
  await expect(page.locator('#cpStatus')).toHaveText('Saved locally');
  await expect(page.locator('#cpMobileStatus')).toHaveText('Saved locally');
  if(await menu.isVisible()){
    await menu.click();await page.keyboard.press('Escape');
    await expect(menu).toBeFocused();await expect(areas).toBeHidden();
    await menu.click();
  }
  await areas.locator('[data-cp=nav-students]').click();
  await page.locator('.cp-heading [data-cp=directory]').click();
  await expect(page.locator('#hubTitle')).toHaveText('Student directory');
});

test('12.8 cleanup excludes pending edits and aborts an entire stale deletion batch',async({page})=>{
  await page.evaluate(async()=>{
    const stale=Date.now()-180*86400000;
    for(const id of ['first','second','pending'])await BrowserDataStore.putRecord('classroom-recovery:'+id,{at:stale,payload:'synthetic',pending:id==='pending'});
    await RecoveryCenter.open();
  });
  await page.getByText('Privacy & retention',{exact:true}).click();
  await page.click('[data-hub=retention]');
  const boxes=page.locator('[data-expired]');
  await expect(boxes).toHaveCount(2);
  for(const box of await boxes.all())await box.check();
  await page.click('[data-hub=clean]');
  await page.evaluate(async()=>BrowserDataStore.putRecord('classroom-recovery:second',{at:Date.now(),payload:'changed',pending:true}));
  await page.click('[data-hub=clean]');
  await expect(page.locator('#hubStatus')).toContainText('Nothing removed');
  expect(await page.evaluate(async()=>(await BrowserDataStore.recoveryRecords()).length)).toBe(3);
  await page.click('[data-hub=back]');
  await page.getByText('Privacy & retention',{exact:true}).click();
  await page.click('[data-hub=retention]');await expect(boxes).toHaveCount(1);await boxes.check();
  await page.click('[data-hub=clean]');await page.click('[data-hub=clean]');
  await expect(page.locator('#hubTitle')).toHaveText('Data & recovery');
  expect(await page.evaluate(async()=>(await BrowserDataStore.recoveryRecords()).map(r=>r.id).sort())).toEqual(['pending','second']);
});

test('12.8 an encrypted recovery restores only placements to an inactive plan, rejects corruption and supports undo',async({page})=>{
  await page.evaluate(async()=>{
    addStudent({id:'a',firstName:'Fictional'});
    const E=ClassroomEngine,l=E.template('rows');
    E.seats(l)[0].assignedStudentId='a';E.commit(l,'Initial',true);
    const payload=await exportPayload('all');
    await DriveRecovery.store('original',payload);
    const trial=E.fresh();
    E.seats(trial)[0].assignedStudentId=null;E.seats(trial)[1].assignedStudentId='a';E.commit(trial,'Switch');
    await RecoveryCenter.open();
  });
  await page.fill('#recoverySecret','wrong demo passphrase');
  await page.click('[data-hub=restoreItems]');
  await expect(page.locator('#verifyStatus')).toContainText('Could not verify');
  await page.fill('#recoverySecret','browser regression secure classroom passphrase 2026');
  await page.click('[data-hub=restoreItems]');
  await expect(page.locator('#hubTitle')).toHaveText('Recover from backup');
  await page.click('[data-hub=previewPlan]');
  await expect(page.locator('#planReview')).toContainText('move 1');
  await page.click('[data-hub=savePlan]');
  await expect(page.locator('#classroomHub')).toHaveCount(0);
  expect(await page.evaluate(async()=>{
    const E=ClassroomEngine,plan=state.seatingPlans[0];
    const result=[plan.status,E.seats(plan.freeformLayout)[0].assignedStudentId,E.seats(E.fresh())[1].assignedStudentId];
    undoLastChangeCore();
    const record=await DriveRecovery.read('original');
    try{await RecoveryCenter.verify({payload:record.payload.slice(0,-20)},currentSessionEncryptionKey());return 'accepted damaged backup';}
    catch{return [...result,state.seatingPlans.length];}
  })).toEqual(['previous','a','a',0]);
});

test('12.9 deterministic classroom round trips preserve chart appearance and keyboard order',async({page},info)=>{
  await page.evaluate(()=>{
    ClassroomEngine.commit(ClassroomEngine.template('rows',6),'Visual fixture',true);
    Classroom.navigate('chart');
  });
  const chart=page.locator('#cpPaper');
  const capture=async()=>{
    await page.evaluate(async()=>{document.activeElement?.blur();await document.fonts.ready;});
    return chart.screenshot({animations:'disabled',caret:'hide',scale:'css'});
  };
  const first=await capture();
  await page.evaluate(()=>{Classroom.navigate('students');Classroom.navigate('chart');});
  const second=await capture();
  if(!first.equals(second)){
    await info.attach('initial-chart',{body:first,contentType:'image/png'});
    await info.attach('returned-chart',{body:second,contentType:'image/png'});
  }
  expect(first.equals(second)).toBeTruthy();
  const areas=page.locator('#cpAreas');
  if(!await areas.isVisible())await page.locator('.cp-mast [data-cp=menu]').click();
  await expect(areas.getByRole('button')).toHaveCount(6);
  await areas.getByRole('button',{name:'Today'}).focus();
  await page.keyboard.press('Tab');
  await expect(areas.getByRole('button',{name:'Students'})).toBeFocused();
});

test('12.9 randomized seat operations, stale drafts and undo preserve locked and unique assignments',async({page})=>{
  expect(await page.evaluate(()=>{
    const E=ClassroomEngine,l=E.template('rows'),seats=E.seats(l);
    for(let i=0;i<10;i++){const id='p'+i;addStudent({id,firstName:'Sample '+i});seats[i].assignedStudentId=id;}
    seats[0].locked=true;E.commit(l,'Sample',true);
    let seed=7933;
    const next=()=>{seed=seed*16807%2147483647;return seed%10;};
    for(let i=0;i<32;i++){
      const room=E.fresh(),before=ClassroomState.stamp(),items=E.seats(room),a=next(),b=next();
      [items[a].assignedStudentId,items[b].assignedStudentId]=[items[b].assignedStudentId,items[a].assignedStudentId];
      try{E.commit(room,'Swap');}
      catch(e){if(!/locked/.test(e.message)||before!==ClassroomState.stamp())throw e;}
      if(i%5===4&&uiState.undoStack.length>1)undoLastChangeCore();
      const current=E.seats(E.fresh());
      if(current[0].assignedStudentId!=='p0'||new Set(current.map(s=>s.assignedStudentId).filter(Boolean)).size!==10)return false;
    }
    return true;
  })).toBe(true);
});

for(const [version,previous] of [
  ['12.0.0','a556d615eca07373ca28edbdca9022263741029a'],
  ['13.0.0','610f62ead4bb2a231c5cd5b2070e50fcb5e51100'],
  ['13.1.0','c1f109c0ec51323b19844f53ffb2bf9ff5173756'],
  ['13.2.0','3e14cce8efef507da8f56d740b2d9fe049af6d18'],
  ['13.3.0','9b895bdd4cd5d736cd377bb29c75d0f5049793ae'],
  ['13.4.0','bd420892a094000c81ee1b307b5caf1fe8a8753d'],
  ['13.4.1','387f186784d417643a87b4ee514992840343daa3'],
  ['13.4.2','e84dd991cdd58e858804c9ddff0742229db4f20b'],
  ['13.4.3','4c04277fc9cfbfc9b6159febb9c8afb771b36cbf'],
  ['13.4.4','cec4716e3020e5949c213ffb543ebe4c8676ae72'],
  ['13.4.5','f96d257919ee376d9ec3ecf64b02382b9e9a1096'],
  ['13.4.6','0bb32fb82fcbbc2910649bc56f04a0a7aa930bf7'],
  ['13.4.7','fdd31b916dce4761d77b77d359fe99e5a2af0b27'],
  ['13.4.8','43669f113fb39b6a140e29d7cd4d14998c3aa867'],
  ['13.4.9','07be23d44687d7168a32576eb7454d1f1105b254'],
  ['13.4.10','f0b81735d99a4b3a78a1543a0b58ec336a632c27'],
  ['13.5.0','34aad00769aa6d1bbca93b28f24de0b8251d54b8'],
  ['13.6.0','e58ca182fe7a6cf7842d3499d741ced29de89e5d'],
  ['13.7.0','a6a55cd2c7a7cef935cf3b2ef57e5a68a20ac5e4'],
  ['13.7.1','353898fecc4ac624832f7ce6d61fa7482203f0be'],
  ['13.7.2','0b98592b203323c592d241e9783abad80155f2dc']
])test('13.0 previous encrypted release '+version+' migrates offline through another save without losing links',async({page,context},info)=>{
  // Produce synthetic input at runtime from a previous public release. No classroom
  // file, encryption envelope or test roster needs to be stored in the repository.
  const html=execFileSync('git',['show',previous+':dist/Classroom-Seating-Planner.html'],{maxBuffer:8*1024*1024});
  const file=info.outputPath('previous-release.html');
  writeFileSync(file,html);
  await context.setOffline(true);
  const oldPage=await context.newPage();
  const pass='fictional portable upgrade test 2026';
  await oldPage.goto(pathToFileURL(file).href);
  await oldPage.fill('#welcomeEncryptionKeyInput',pass);
  await oldPage.fill('#welcomeEncryptionKeyConfirmInput',pass);
  await oldPage.click('#welcomeSecurityStartBtn');
  await expect(oldPage.locator('#classroom')).toBeVisible({timeout:20000});
  const payload=await oldPage.evaluate(async()=>{
    state.students=[normalizeStudent({id:'one',firstName:'Fictional',requirements:{aisle:true}})];
    const E=ClassroomEngine,layout=E.template('rows',3);
    E.seats(layout)[0].assignedStudentId='one';E.commit(layout,'Sample',true);
    ClassPeriods.create('Second','2027',true);
    return exportPayload('all');
  });
  await oldPage.close();
  expect(await page.evaluate(async text=>{
    const secret='fictional portable upgrade test 2026';
    const envelope=JSON.parse(text),old=JSON.parse(await decryptTextEnvelope(envelope,secret));
    assertSupportedSaveDocument(old);validateImportDocument(old,'Fictional file');
    await verifyBackupManifest(old);
    importStateCore(JSON.stringify(old));
    const {parsed}=await parseSupportedPayloadText(await exportPayload('all'));
    const [a,b]=parsed.classes;
    return [old.version,parsed.version,NeedPriority.normalize(a.needPriority)[0],a.students[0].firstName,a.students[0].requirements.aisle,
      ClassroomEngine.seats(a.freeformLayout)[0].assignedStudentId,!!a.roomLink&&a.roomLink===b.roomLink];
  },payload)).toEqual([version,releaseVersion,'nearTeacher','Fictional',true,'one',true]);
});

test('13.0 ten independently edited copies preserve distinct changes and flag overlapping fields',async({page})=>{
  expect(await page.evaluate(()=>{
    const base={students:Array.from({length:10},(_,i)=>({id:'p'+i,nickName:''}))};
    const conflicts=[],merge=SharedDriveCollaborationV64.mergeThreeWay;
    let current=deepClone(base);
    for(let i=9;i>=0;i--){
      const remote=deepClone(base);remote.students[i].nickName='Initial '+i;
      current=merge(base,current,remote,'$',conflicts);
    }
    const other=deepClone(base);other.students[3].nickName='Conflict';
    const unresolved=merge(base,current,other,'$',conflicts);
    const chosen=merge(base,current,other,'$',[],['remote']);
    return [current.students.filter((s,i)=>s.nickName==='Initial '+i).length,conflicts.length,unresolved.students[3].nickName,chosen.students[3].nickName];
  })).toEqual([10,1,'Initial 3','Conflict']);
});

test('12.9 permission loss blocks history replay and recovery even with an old menu open',async({page})=>{
  const result=await page.evaluate(async()=>{
    pushUndoSnapshot('Before enrollment');addStudent({id:'one',firstName:'One'});renderAll();
    const count=uiState.undoStack.length;
    const previous=uiState.googleDriveAccessRole;
    uiState.googleDriveAccessRole='reader';
    try{
      undoLastChangeCore();
      let blocked=false;
      try{await RecoveryCenter.open();}catch{blocked=true;}
      return [state.students.length,uiState.undoStack.length===count,blocked,
        isPlannerStorageKey('planner-review-days'),isPlannerStorageKey('classroom-display-11')];
    }finally{uiState.googleDriveAccessRole=previous;}
  });
  expect(result).toEqual([1,true,true,true,true]);
});
