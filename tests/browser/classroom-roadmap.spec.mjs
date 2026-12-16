import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
test.beforeEach(async ({page})=>{await ready(page);await page.evaluate(()=>Classroom.navigate('chart'));});

test('classroom home filters, favorites, archive and restore',async({page})=>{
  await page.evaluate(()=>{state.classes.push(createClassRecord('Period B'));ClassroomHome.open();});
  await page.locator('#hubFind').fill('Period B');
  const cards=page.locator('#hubCards');
  await expect(cards.locator('article')).toHaveCount(1);
  await expect(cards.locator('svg')).toHaveCount(1);
  await cards.locator('[data-hub=star]').click();
  await page.locator('#hubFilter').selectOption('Favorites');
  await cards.locator('[data-hub=archive]').click();
  await expect(cards.locator('[data-hub=archive]')).toContainText('Archive with roster');
  await cards.locator('[data-hub=archive]').click();
  await page.locator('#hubFilter').selectOption('Archived');
  await cards.locator('[data-hub=archive]').click();
  await expect(cards.locator('[data-hub=archive]')).toContainText('Restore to active');
  await cards.locator('[data-hub=archive]').click();
  await page.locator('#hubFilter').selectOption('My classrooms');
  await cards.locator('[data-hub=open]').click();
  expect(await page.evaluate(()=>activeClassName())).toBe('Period B');
});

test('team comments persist, reservations block design and individual undo preserves other seats',async({page})=>{
  await page.evaluate(()=>ClassroomTeam.open());
  await page.fill('#teamMessage','Move by window');
  await page.click('[data-hub=comment]');
  await expect(page.locator('#classroomHub article')).toContainText('Move by window');
  await page.click('[data-hub=resolve]');
  await expect(page.locator('[data-hub=resolve]')).toHaveText('Reopen');
  await page.click('[data-hub=close]');
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine;
    state.students=['A','B'].map(id=>normalizeStudent({id,firstName:id}));
    E.commit(E.template('rows'),'Create desks',true);
    const assign=(n,id)=>{const l=E.fresh();E.seats(l)[n].assignedStudentId=id;E.commit(l,'Assign');};
    assign(0,'A');const entry=activeClassRecord().teamLog.at(-1);assign(1,'B');ClassroomTeam.revert(entry);
    activeClassRecord().teamReservation={by:'other',author:'Robin',until:Date.now()+20000};
    let blocked=false;try{E.commit(E.fresh(),'Edit',true);}catch{blocked=true;}
    return [blocked,...E.seats(E.fresh()).slice(0,2).map(o=>o.assignedStudentId),normalizeClassRecord(activeClassRecord()).teamLog[0].resolved];
  });
  expect(result).toEqual([true,null,'B',true]);
});

test('separate note encryption, limited exports and role expiration',async({page})=>{
  const data=await page.evaluate(async()=>{
    const key='separate-test-notes-key';
    const cls=createClassRecord('Class');
    cls.students=[normalizeStudent({id:'a',firstName:'Jordan',notesPrivate:'sensitive example',notesSubstitute:'substitute example'})];
    const safe=await ClassPrivacy.restrict(deepClone(cls),'omit','','shared');
    const sealed=await ClassPrivacy.restrict(deepClone(cls),'seal',key,'shared');
    const restored=normalizeClassRecord(sealed);
    const text=await decryptTextEnvelope(JSON.parse(restored.protectedNotes),key);
    let rejected=false;try{ClassPrivacy.expiry('2000-01-01')}catch{rejected=true}
    return [JSON.stringify(safe).includes('example'),JSON.stringify(sealed).includes('example'),JSON.parse(text)[0].text,rejected,
      collaborationPresetCapabilities('aide').share,collaborationPresetCapabilities('coteacher','reader').room,!!el('inviteExpiry')];
  });
  expect(data).toEqual([false,false,'sensitive example',true,'none','view',true]);
});

test('linked geometry, standalone rollover, matching needs and temporary restoration',async({page})=>{
  const report=await page.evaluate(()=>{
    const E=ClassroomEngine,P=ClassPeriods;
    state.students=[normalizeStudent({id:'a',firstName:'A',notesPrivate:'Private',requirements:{aisle:true}})];
    const initial=E.template('rows');E.seats(initial)[0].assignedStudentId='a';E.commit(initial,'Layout',true);
    const first=activeClassRecord(),second=P.create('Second','2027',true);
    const fresh=E.fresh();
    const clean=!second.students.length&&!E.seats(fresh).some(s=>s.assignedStudentId);
    state.students=[normalizeStudent({id:'a',firstName:'A'})];
    P.carry(first);
    E.seats(fresh)[0].x+=2;
    E.commit(fresh,'Move object',true);
    const firstSeat=E.seats(first.freeformLayout)[0];
    P.temporary(classroomDay());
    const next=E.fresh();E.seats(next)[1].assignedStudentId='a';E.commit(next,'Temporary');
    P.restore();
    const restored=!E.seats(E.fresh()).some(s=>s.assignedStudentId);
    const match=state.students[0].requirements.aisle&&!state.students[0].notesPrivate;
    const year=P.create('Next year','2028',false);
    return [clean,firstSeat.x===E.seats(fresh)[0].x,firstSeat.assignedStudentId,restored,match,year.students.length,!!year.roomLink,year.teamLog.length];
  });
  expect(report).toEqual([true,true,'a',true,true,0,false,0]);
});

test('rotation preserves locked seats and records history',async({page})=>{
  const report=await page.evaluate(()=>{
    state.students=['A','B','C'].map(id=>normalizeStudent({id,firstName:id}));
    const E=ClassroomEngine,room=E.template('rows');
    Object.assign(E.seats(room)[0],{manual:true,assignedStudentId:'A'});
    E.commit(room,'Desks',true);ClassPeriods.rotate();
    return [E.seats(E.fresh())[0].assignedStudentId,activeClassRecord().rotationHistory.length];
  });
  expect(report).toEqual(['A',1]);
});

test('scheduled rotation waits for a closed dialog and runs once',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine;
    state.students=['A','B'].map(id=>normalizeStudent({id,firstName:id}));
    E.commit(E.template('rows'),'Desks',true);
    const cls=activeClassRecord();
    cls.nextRotation=classroomDay();cls.rotationDays=7;
    ClassroomHome.open();ClassPeriods.check();
    const before=cls.rotationHistory.length;
    ClassroomHome.close();document.activeElement.blur();
    ClassPeriods.check();ClassPeriods.check();
    return [before,cls.rotationHistory.length,cls.nextRotation>classroomDay()];
  });
  expect(result).toEqual([0,1,true]);
});

test('unconfirmed invitation expiration is revoked and existing access is preserved',async({page})=>{
  await page.evaluate(()=>{
    Object.assign(uiState,{googleDriveAccessToken:'simulated',googleDriveTokenExpiresAt:Date.now()+3600000});
    updateGoogleDriveSettings({googleDriveFileId:'classroom'},{persist:false});
    window.methods=[];
    window.googleDriveFetch=async(url,options)=>{
      methods.push(options.method);
      if(options.method==='POST')return Response.json({id:'added'});
      return Response.json({permissions:methods.length>3?[{id:'prior',type:'user',emailAddress:'reader@example.org'}]:[]});
    };
    el('sharedDriveEmail').value='reader@example.org';
    el('inviteExpiry').value=new Date(Date.now()+86400000).toISOString().slice(0,16);
    el('addSharedDrivePermissionBtn').click();
  });
  await expect(page.locator('#sharedDriveStatus')).toContainText('revoked');
  await page.evaluate(()=>el('addSharedDrivePermissionBtn').click());
  await expect(page.locator('#sharedDriveStatus')).toContainText('already has access');
  expect(await page.evaluate(()=>methods)).toEqual(['GET','POST','DELETE','GET']);
});

test('pending recovery retains the original revision and rejects a changed key before switching',async({page})=>{
  const result=await page.evaluate(async()=>{
    const id='recovery-test';
    updateGoogleDriveSettings({googleDriveFileId:id,googleDriveRemoteMd5:'base'},{persist:false});
    state.students=[normalizeStudent({id:'a',firstName:'First'})];
    SharedDriveCollaborationV64.captureBaseDocument(exportState('all'),id);
    state.students[0].firstName='Updated';
    await DriveRecovery.preserve();
    DriveRecovery.stop();
    const prepared=await DriveRecovery.prepare(id);
    const key=currentSessionEncryptionKey();
    setSessionEncryptionKey('another-secret-browser-test');
    let rejected=false;
    try{await DriveRecovery.prepare(id);}catch{rejected=true;}
    setSessionEncryptionKey(key);
    state.students=[];
    DriveRecovery.restore(id,prepared);
    return [rejected,prepared.base.classes[0].students[0].firstName,state.students[0].firstName,(await DriveRecovery.read(id)).pending];
  });
  expect(result).toEqual([true,'First','Updated',true]);
});

test('sidebar previews fit, viewer edits are blocked and Picker key stays in this tab',async({page})=>{
  if(!await page.locator('[data-cp=home]').isVisible())await page.click('button[data-cp=menu]');
  await page.click('[data-cp=home]');
  expect(await page.evaluate(()=>{
    const preview=document.querySelector('.hubPreview');
    return preview.querySelector('svg').getBoundingClientRect().height<=preview.clientHeight&&el('classroomHub').scrollWidth<=el('classroomHub').clientWidth;
  })).toBe(true);
  await page.click('[data-hub=periods]');
  await page.evaluate(()=>{uiState.googleDriveAccessRole='reader';});
  await page.click('[data-hub=schedule]');
  await expect(page.locator('#hubStatus')).toContainText('Editor access required');
  await page.click('[data-hub=close]');
  await page.evaluate(async()=>{
    uiState.googleDriveAccessRole='writer';
    uiState.googleDriveAccessToken='simulated';
    uiState.googleDriveTokenExpiresAt=Date.now()+3600000;
    window.googleDriveFetch=async()=>Response.json({files:[]});
    await openGoogleDriveFileChooser();
  });
  await expect(page.locator('#drivePickerShared')).toBeVisible();
  await expect(page.locator('#driveKeySetup')).toBeHidden();
  // Exercise the fallback for deployments which have no configured browser key.
  await page.evaluate(async()=>{
    const original=googleDriveConfig;
    window.googleDriveConfig=()=>({...original(),pickerApiKey:uiState.pickerBrowserKey||''});
    await openGoogleDriveFileChooser();
  });
  await page.getByText('Missing a shared classroom?',{exact:true}).click();
  await page.locator('#driveKeySetup summary').click();
  await page.fill('#pickerBrowserKey','invalid');
  await page.click('#usePickerKey');
  await expect(page.locator('#googleDriveFileStatus')).toContainText('valid restricted');
  const sample='AIza'+'X'.repeat(35);
  await page.fill('#pickerBrowserKey',sample);
  await page.click('#usePickerKey');
  await expect(page.locator('#drivePickerShared')).toBeVisible();
  expect(await page.evaluate(value=>[exportState('all'),JSON.stringify(localStorage),JSON.stringify(sessionStorage)].some(s=>s.includes(value)),sample)).toBe(false);
});
