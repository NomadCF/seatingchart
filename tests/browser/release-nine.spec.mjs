import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
test.beforeEach(async({page})=>{await ready(page);await page.evaluate(()=>Classroom.navigate('chart'));});

test('851 linked reservations, history redaction and independent copies',async({page})=>{
  const result=await page.evaluate(async()=>{
    const E=ClassroomEngine,P=ClassPeriods;
    E.commit(E.template('rows'),'Rows',true);
    state.freeformLayout.objects[0].comment='sensitive marker';
    ModernizationSuite.saveRoomVersion('Before',false);
    state.freeformLayout.objects[0].comment='';
    const copy=JSON.parse(exportState('current',{commitIdentity:false})).classes[0];
    await ClassPrivacy.restrict(copy,'omit','','shared',false);
    const first=activeClassRecord(),second=P.create('Second','2027',true);
    first.teamReservation={by:'someone-else',author:'Robin',until:Date.now()+500000};
    const old=E.seats(first.freeformLayout)[0].x;
    const room=E.fresh();E.seats(room)[0].x+=8;
    let blocked=false;try{E.commit(room,'Linked move',true);}catch(e){blocked=e.message.includes('Robin');}
    second.nextRotation='2027-01-05';second.rotationDays=7;
    duplicateActiveClass();
    const dup=activeClassRecord();
    return [blocked,E.seats(first.freeformLayout)[0].x===old,dup.roomLink,dup.nextRotation,dup.teamLog.length,
      copy.freeformLayout.roomHistory.length,second.freeformLayout.roomHistory.length];
  });
  expect(result).toEqual([true,true,'','',0,0,0]);
});
test('851 clear local data deletes Drive copies and dashboard preferences',async({page})=>{
  await page.evaluate(async()=>{
    ClassroomHome.visit('sample',true);
    await DriveRecovery.store('demo',await exportPayload('all'));
    clearAllLocalData();
  });
  await page.getByRole('button',{name:'Clear Local Data',exact:true}).click();
  await expect.poll(()=>page.evaluate(async()=>[!!await DriveRecovery.read('demo'),!!localStorage.getItem('planner-home-v1')])).toEqual([false,false]);
});

test('86 offline recovery verifies without replacing current work and protects account switches',async({page})=>{
  await page.evaluate(async()=>{
    uiState.googleDriveUser={permissionId:'one'};
    await DriveRecovery.store('recovery',await exportPayload('all'));
    state.students=[normalizeStudent({id:'kept',firstName:'Kept'})];
    await RecoveryCenter.open();
  });
  await page.fill('#recoverySecret','wrong');
  await page.click('[data-hub=verify]');
  await expect(page.locator('#verifyStatus')).toContainText('Could not verify');
  await page.fill('#recoverySecret','browser regression secure classroom passphrase 2026');
  await page.click('[data-hub=verify]');
  await expect(page.locator('#verifyStatus')).toContainText('Verified');
  expect(await page.evaluate(async()=>{
    window.googleDriveFetch=async()=>Response.json({user:{permissionId:'two'}});
    try{await DriveRecovery.guardAccount('recovery');}catch(e){return [state.students[0].id,e.message.includes('account changed')];}
  })).toEqual(['kept',true]);
  await page.click('[data-hub=remove]');await page.click('[data-hub=confirm]');
  await expect(page.locator('#classroomHub')).toContainText('No Drive recovery');
});

test('87 history compares seats, filters discussions and re-encrypts private edits',async({page})=>{
  await page.evaluate(async()=>{
    state.students=[normalizeStudent({id:'a',firstName:'Alex'})];
    const E=ClassroomEngine;E.commit(E.template('rows'),'Rows',true);
    const room=E.fresh();E.seats(room)[0].assignedStudentId='a';E.commit(room,'Assign');
    activeClassRecord().protectedNotes=await encryptTextWithSecret('[]','sample-private-password','private-notes');
    ClassroomTeam.open();
  });
  await expect(page.locator('#teamEntries table')).toContainText('Alex');
  await page.fill('#teamSearch','Assign');
  await expect(page.locator('#teamEntries article:visible')).toHaveCount(1);
  await page.click('[data-hub=notes]');await page.fill('#notesKey','sample-private-password');
  await page.click('[data-hub=view]');await page.fill('[data-note]','encrypted example');
  await page.click('[data-hub=saveNotes]');await expect(page.locator('#classroomHub')).toHaveCount(0);
  expect(await page.evaluate(async()=>[exportState('all').includes('encrypted example'),
    JSON.parse(await decryptTextEnvelope(JSON.parse(activeClassRecord().protectedNotes),'sample-private-password'))[0].text])).toEqual([false,'encrypted example']);
});

test('88 make a layered table, place, edit, encrypt and reopen',async({page})=>{
  await page.evaluate(()=>Classroom.navigate('design'));
  await page.click('[data-cp=designer]');
  await page.selectOption('#itemKind','round');await page.fill('#itemName','Library table');
  await page.fill('#itemCount','5');await page.selectOption('#itemShape','Leaf');
  await page.click('[data-hub=addLayer]');await page.fill('#layerx','35');
  expect(await page.evaluate(()=>el('classroomHub').scrollWidth<=el('classroomHub').clientWidth)).toBeTruthy();
  await page.click('[data-hub=place]');
  await page.locator('#cpPaper').click({force:true});
  await page.click('[data-cp=customize]',{timeout:5000});
  await page.click('[data-hub=clone]');await page.fill('#layerx','75');
  await page.click('[data-hub=place]');
  const out=await page.evaluate(async()=>{
    const E=ClassroomEngine;
    const {parsed}=await parseSupportedPayloadText(await exportPayload('all'));
    const cls=normalizeClassRecord(parsed.classes[0]),room=cls.freeformLayout,o=room.objects.find(o=>o.label==='Library table');
    return [o.type,o.shape,E.chairs(room,o).length,o.art.layers.map(p=>p.x),cls.customObjects[0].design.art.layers.length,ClassroomFloor.plan(room).includes('data-layer')];
  });
  expect(out).toEqual(['table','round',5,[35,75],1,true]);
});
test('88 all catalog items render and custom desks retain seating behavior',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine;
    for(const kind of Object.keys(E.catalog)){
      const record=normalizeCustomObject({label:'My '+kind,design:{kind,art:{layers:[{kind:'Star'}]}}});
      state.customObjects.push(record);
      const room=E.template('empty'),obj=E.add(room,record.type,800,700);
      if(!ClassroomFloor.plan(room).includes('data-layer')||obj.type!==E.make(kind,0,0).type)throw Error(kind);
      if(kind==='seat'&&E.seats(room).length!==1)throw Error('Desk');
    }
    return state.customObjects.length;
  });
  expect(result).toBeGreaterThan(20);
});

test('89 preview seats a waiting student without moving the class',async({page})=>{
  await page.evaluate(()=>{
    state.students=['Ada','Sam','Val'].map(id=>normalizeStudent({firstName:id,id}));
    const E=ClassroomEngine,room=E.template('rows'),seats=E.seats(room);
    Object.assign(seats[0],{assignedStudentId:'Ada',manual:true});seats[1].assignedStudentId='Sam';
    E.commit(room,'Start',true);Classroom.navigate('review');
  });
  await page.click('[data-cp=seatReview]');
  await page.selectOption('#seatPerson','2');
  await expect(page.locator('[data-hub=candidate]')).toHaveCount(3);
  await page.click('[data-hub=fix]');
  await expect(page.locator('#seatDiff')).toContainText('1 change');
  const positions=()=>page.evaluate(()=>ClassroomEngine.seats(ClassroomEngine.fresh()).map(s=>s.assignedStudentId).filter(Boolean));
  expect(await positions()).toEqual(['Ada','Sam']);
  await page.click('[data-hub=apply]');
  expect(await positions()).toEqual(['Ada','Sam','Val']);
});
test('90 emergency roster excludes details and ignores stale attendance',async({page})=>{
  await page.evaluate(()=>{
    state.students=['Ava','Ben','Guest'].map(id=>normalizeStudent({id,firstName:id,notesPrivate:'secret',notesSubstitute:'restricted'}));
    state.todaySession=normalizeTodaySession({active:true,absentStudentIds:['Ava'],guestStudentIds:['Guest']});
    Classroom.navigate('share');
  });
  await page.click('[data-cp=rollCall]');
  const sheet=page.locator('#rosterSheet');
  await expect(sheet).toContainText('Marked absent');
  await expect(sheet.locator('tbody tr')).toHaveCount(3);
  await expect(sheet).not.toContainText(/secret|restricted/);
  await page.emulateMedia({media:'print'});
  await page.evaluate(()=>{window.print=()=>{};el('classroomHub').querySelector('[data-hub=print]').click();});
  await expect(page.locator('#rollCallPrint')).toBeVisible();
  await expect(page.locator('#classroom')).toBeHidden();
  const output=await page.evaluate(()=>{state.todaySession.date='2020-01-01';return RollCall.sheet();});
  expect(output).not.toContain('Guest');expect(output).not.toContain('Marked absent');
});
test('90 larger roster, old layout defaults and student details',async({page})=>{
  const result=await page.evaluate(()=>{
    const E=ClassroomEngine,l=E.template('rows',120);
    state.students=Array.from({length:120},(_,i)=>normalizeStudent({id:'s'+i,firstName:'Student'+i}));
    const left=E.arrange(l);
    const old=normalizeClassRecord({id:'old',name:'Old',freeformLayout:l});
    openStudentEditModal('s0',{needsOnly:true});
    return [left,new Set(E.seats(l).map(o=>o.assignedStudentId)).size,old.rotationHistory.length,old.roomLink];
  });
  expect(result).toEqual([0,120,0,'']);
  await page.click('#showStudentDetails');await expect(page.locator('#editFirstName')).toBeVisible();
});

test('90 saved design edits leave installed artwork and the underlying seats alone',async({page})=>{
  await page.evaluate(()=>Classroom.navigate('design'));
  await page.click('[data-cp=designer]');
  await expect(page.locator('[data-hub=replace]')).toBeHidden();
  await page.fill('#itemName','Garden shelf');
  await page.selectOption('#itemKind','shelf');
  await page.selectOption('#itemShape','icon-plant');await page.click('[data-hub=addLayer]');
  const layer=page.locator('#itemCanvas [data-layer]').first();
  await expect(layer).toBeInViewport();
  const box=await layer.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();await page.mouse.move(box.x+box.width/2+12,box.y+box.height/2,{steps:3});await page.mouse.up();
  expect(Number(await page.inputValue('#layerx'))).toBeGreaterThan(50);
  await page.click('[data-hub=place]');await page.locator('#cpPaper').click({force:true});
  await page.click('[data-cp=clear]');await page.click('[data-cp=designer]');
  await page.selectOption('#itemLibrary','0');await page.selectOption('#itemShape','icon-seat');
  await page.click('[data-hub=addLayer]');await page.click('[data-hub=replace]');
  expect(await page.evaluate(()=>{
    const saved=state.customObjects[0],installed=state.freeformLayout.objects.find(o=>o.label==='Garden shelf');
    const l=ClassroomEngine.template('empty'),second=ClassroomEngine.add(l,saved.type,500,500);
    return [installed.art.layers.length,second.art.layers.length,ClassroomEngine.seats(l).length,ClassroomFloor.plan(l).includes('NaN')];
  })).toEqual([1,2,0,false]);
});

test('90 recovery retains two earlier confirmed revisions and supports offline verification',async({page})=>{
  await page.evaluate(async()=>{
    for(let i=0;i<4;i++){
      updateGoogleDriveSettings({googleDriveRemoteMd5:'sum'+i},{persist:false});
      state.students=[normalizeStudent({id:'s',firstName:'Example'+i})];
      await DriveRecovery.store('earlier',await exportPayload('all'));
    }
    await RecoveryCenter.open();
  });
  await expect(page.locator('#restoreVersion0 option')).toHaveCount(3);
  await page.selectOption('#restoreVersion0','1');
  await page.fill('#recoverySecret','browser regression secure classroom passphrase 2026');
  await page.click('[data-hub=verify]');await expect(page.locator('#verifyStatus')).toContainText('Verified');
  expect(await page.evaluate(()=>state.students[0].firstName)).toBe('Example3');
});
