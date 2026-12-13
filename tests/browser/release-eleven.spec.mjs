import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
test.beforeEach(async({page})=>{await ready(page);await page.evaluate(()=>Classroom.navigate('chart'));});
test('001 scope, attendance, protected notes, room links and recovery',async({page})=>{
 const result=await page.evaluate(async()=>{
  const E=ClassroomEngine,old=activeClassRecord();
  addStudent({id:'other',firstName:'Sam',notesPrivate:'other marker'});
  E.commit(E.template('rows'),'Rows',true);
  const now=ClassPeriods.create('B','',true);
  addStudent({id:'b',firstName:'Bo'});
  await createAppSnapshotWithName('both',{silent:true});
  const {parsed}=await parseSupportedPayloadText(await exportPayload('current'));
  state.todaySession=normalizeTodaySession({active:true,date:'2001-01-01',absentStudentIds:['b']});
  const present=seatingStudents().length;
  const left=JSON.parse(exportState()).classes,right=deepClone(left);
  right[1].todaySession.absentStudentIds=[];right[1].seatingPlans.push({name:'exam'});
  const diff=RecoveryCenter.differences(left,right);
  const c=deepClone(left[1]);c.protectedNotes=await encryptTextWithSecret('[]','private secret','private-notes');
  const sealed=c.protectedNotes;let safe;
  try{await ClassPrivacy.restrict(c,'include','','password',true);safe=c.protectedNotes===sealed;}catch(e){safe=/protected/i.test(e.message);}
  old.archived=true;E.commit(E.template('empty'),'Reset',true);old.archived=false;
  switchClass(old.id);E.commit(E.fresh(),'Edit',true);
  return [parsed.appSnapshots.length,present,/Attendance/i.test(diff),/plans/i.test(diff),safe,E.seats(now.freeformLayout).length];
 });
 expect(result).toEqual([0,1,true,true,true,0]);
});
test('001 layout download excludes zone memberships and old templates',async({page})=>{
 const pending=page.waitForEvent('download');
 await page.evaluate(async()=>{
  state.zones=[{id:'z1',name:'Zone',studentIds:['student-marker']}];
  state.roomTemplates=[normalizeRoomTemplateRecord({name:'old',zones:state.zones})];
  await downloadRoomLayoutJsonCore();
 });
 const stream=await (await pending).createReadStream();let data='';
 for await(const chunk of stream)data+=chunk;
 expect(await page.evaluate(async raw=>(await decryptTextEnvelope(JSON.parse(raw),currentSessionEncryptionKey())).includes('student-marker'),data)).toBe(false);
});
test('002 limited shares and independent class revisions',async({page})=>{
 expect(await page.evaluate(async()=>{
  addStudent({id:'PRIVATE-ID',firstName:'Alex',notesPrivate:'PRIVATE-NOTE'});
  state.rosterArchive=[normalizeStudent({id:'PRIVATE-ARCHIVE'})];state.todaySession.note='PRIVATE-DAY';
  activeClassRecord().teamLog=[{author:'Sam',text:'PRIVATE-TEAM'}];activeClassRecord().protectedNotes='PRIVATE-SEALED';
  state.zones=[{id:'z',name:'Zone',studentIds:['PRIVATE-ID']}];
  const full=await exportPayload('all');const before=JSON.stringify(uiState.saveIdentity);
  const single=await exportPayload('current');
  const presets=['room','student','anonymous','substitute','support'].map(k=>JSON.stringify(ModernizationSuite.sanitizedShareDocument(k)));
  return [presets.some(s=>s.includes('PRIVATE-')),presets[2].includes('Alex'),before===JSON.stringify(uiState.saveIdentity),!!full,!!single];
 })).toEqual([false,false,true,true,true]);
});
test('101 shared geometry history keeps student assignments and rejects stale writers',async({page})=>{
 expect(await page.evaluate(()=>{
  const E=ClassroomEngine;addStudent({id:'ann',firstName:'Ann'});const l=E.template('rows');
  E.seats(l)[0].assignedStudentId='ann';E.commit(l,'rows',true);
  const first=activeClassRecord(),second=ClassPeriods.create('2','',true),r=E.fresh(),x=E.seats(r)[0].x;
  E.seats(r)[0].x+=10;E.commit(r,'Move',true);
  const room=state.roomTemplates.find(t=>t.id===second.roomLink);
  ClassPeriods.restoreRoom(0);second.roomRevision=0;let blocked=false;
  try{E.commit(E.fresh(),'stale',true);}catch(e){blocked=/revision/.test(e.message);}
  return [room.roomRevision,blocked,E.seats(first.freeformLayout)[0].assignedStudentId,E.seats(E.fresh())[0].x===x];
 })).toEqual([2,true,'ann',true]);
});
test('102 reservations block only changed items and Drive viewers drop history',async({page})=>{
 expect(await page.evaluate(()=>{
  const E=ClassroomEngine,l=E.template('rows');addStudent({id:'PRIVATE-KEY',firstName:'Alex'});
  E.seats(l)[0].assignedStudentId='PRIVATE-KEY';E.commit(l,'initial',true);
  activeClassRecord().itemHolds=[{id:l.objects[0].id,by:'elsewhere',author:'Other',until:Date.now()+300000}];
  const r=E.fresh();r.objects[1].x+=3;E.commit(r,'other',true);
  const changed=E.fresh();changed.objects[0].x+=5;let blocked=false;
  try{E.commit(changed,'blocked',true);}catch(e){blocked=/reserved/.test(e.message);}
  state.freeformLayout.roomHistory=[{name:'PRIVATE-HISTORY'}];
  return [blocked,JSON.stringify(SharedDriveCollaborationV64.viewerClassData('anonymous')).match(/PRIVATE|Alex/)];
 })).toEqual([true,null]);
});
test('103 enrollment links profiles without private notes or room restrictions',async({page})=>{
 await page.evaluate(()=>{
  const c=activeClassRecord();addStudent({id:'123',firstName:'Kit',notesPrivate:'private',requirements:{aisle:true,excludedZoneIds:['z']}});
  ClassPeriods.create('New','',false);StudentDirectory.profile(c.id,'123');
 });
 await page.check('#dirCarry');await page.click('[data-hub=enroll]');await page.click('[data-hub=enroll]');
 await expect(page.locator('#dirFind')).toBeVisible();
 expect(await page.evaluate(()=>{
  const s=state.students[0];s.temporaryAccess='front';s.accessUntil=classroomDay();const before=effectiveStudentRequirements(s).front;
  s.accessUntil='2020-01-01';return [!!s.personKey,s.id!=='123',s.notesPrivate,s.requirements.aisle,s.requirements.excludedZoneIds,before,effectiveStudentRequirements(s).front];
 })).toEqual([true,true,'',true,[],'require','none']);
});
test('104 editable accessible furniture survives save and render',async({page})=>{
 await page.evaluate(()=>ItemDesigner.open({guard(){},refresh(){}}));
 await page.selectOption('#itemKind','table');await page.fill('#itemName','Reading');
 await page.fill('#itemHeightCm','85');await page.locator('#chairSettings summary').click();
 await page.fill('[data-chair="0"][data-field=dx]','35');await page.check('[data-chair="0"][data-field=accessible]');
 await page.selectOption('#itemShape','Text');await page.click('[data-hub=addLayer]');await page.fill('#artText','A & B');
 await page.click('[data-hub=saveDesign]');
 expect(await page.evaluate(()=>{
  const E=ClassroomEngine,r=E.template('empty'),o=E.add(r,state.customObjects.at(-1).type,800,700),l=normalizeFreeformLayout(r);
  return [o.heightCm,E.chairs(l,o).map(s=>s.accessible),o.chairPlan[0].dx,ClassroomFloor.plan(r).includes('A &amp; B')];
 })).toEqual([85,[true,false,false,false],35,true]);
});
test('105 one-way distance rule applies regardless of roster order',async({page})=>{
 expect(await page.evaluate(()=>{
  addStudent({id:'a',firstName:'A'});addStudent({id:'z',firstName:'Z',requirements:{minDistanceStudentIds:['a']}});
  const E=ClassroomEngine,r=E.template('empty');
  for(const [i,id] of ['a','z'].entries())E.add(r,'seat',300+i*205,400).assignedStudentId=id;
  const findings=E.alerts(r).filter(f=>f.id.startsWith('student-distance:'));
  return [findings.length,E.arrange(r),E.alerts(r).length];
 })).toEqual([1,1,0]);
});
test('106 daily tools share attendance, partner rules and persisted history',async({page})=>{
 expect(await page.evaluate(()=>{
  for(const id of ['a','b','c'])addStudent({id,firstName:id});
  getStudent('b').requirements.minDistanceStudentIds=['a'];
  state.todaySession=normalizeTodaySession({active:true,absentStudentIds:['c']});DailyClass.recordAttendance(state.todaySession);
  DailyClass.open();return DailyClass.partners(seatingStudents(),3).map(x=>x.length);
 })).toEqual([1,1]);
 await page.fill('#dailyJobs','Cleanup');await page.click('[data-hub=pick]');await page.click('[data-hub=pick]');
 expect(await page.evaluate(()=>{const d=normalizeClassRecord(activeClassRecord()).daily;return [d.jobs,d.history[0].absent,new Set(d.history.slice(1).map(h=>h.id)).size];})).toEqual(['Cleanup',['c'],2]);
});
test('107 second window follows seats and hides sensitive data',async({page})=>{
 await page.evaluate(()=>{
  addStudent({id:'id-secret',firstName:'Kerry',lastName:'Anderson',notesPrivate:'secret'});
  const E=ClassroomEngine,r=E.template('rows');E.seats(r)[0].assignedStudentId='id-secret';E.commit(r,'Place',true);Audience.open();
 });
 await page.selectOption('#audienceMode','names');
 const popup=page.waitForEvent('popup');await page.click('[data-hub=launch]');const other=await popup;
 await expect(other.locator('body')).toContainText('Kerry');
 expect(await other.content()).not.toMatch(/Anderson|secret/);
 await page.evaluate(()=>{state.todaySession=normalizeTodaySession({active:true,absentStudentIds:['id-secret']});});
 await expect(other.locator('body')).not.toContainText('Kerry');
 await page.keyboard.press('Escape');await expect.poll(()=>other.isClosed()).toBe(true);
});
test('108 preferences survive reopening and dirty artwork requires explicit discard',async({page})=>{
 await page.evaluate(()=>WorkspaceOptions.open());await page.selectOption('#viewTheme','contrast');await page.check('#viewMotion');
 await page.click('[data-hub=saveLook]');await expect(page.locator('body')).toHaveAttribute('data-classroom-view','contrast');
 await page.evaluate(()=>ItemDesigner.open({guard(){}}));await page.fill('#itemName','Draft');await page.keyboard.press('Escape');
 await page.getByText('Keep editing',{exact:true}).click();await expect(page.locator('#itemName')).toHaveValue('Draft');
 await page.click('[data-hub=close]');await page.getByText('Discard',{exact:true}).click();await expect(page.locator('#itemStudio')).toHaveCount(0);
});
test('109 recover deleted student into an independent period',async({page})=>{
 await page.evaluate(()=>{addStudent({id:'back',firstName:'Robin'});Enrollment.open('back');});
 const button=page.locator('[data-hub=remove]:visible');
 await button.click();await button.click();
 await expect(button).toBeHidden();
 expect(await page.evaluate(()=>!!getStudent('back'))).toBe(false);
 await page.evaluate(async()=>{await RecoveryCenter.open()});
 await page.getByText('Deleted items (1)').click();
 await page.getByText('Recover as copy').click();
 await expect.poll(()=>page.evaluate(()=>[!!getStudent('back'),!!activeClassRecord().roomLink,state.classes.length])).toEqual([true,false,2]);
});
test('110 a partial restore cannot import another roster or its activity history',async({page})=>{
 expect(await page.evaluate(()=>{
  addStudent({id:'local',firstName:'Local'});
  const E=ClassroomEngine,l=E.template('rows');
  const seat=E.seats(l)[0];seat.assignedStudentId='local';seat.comment='Here';
  const incoming=deepClone(l);incoming.activityLayouts={marker:'foreign'};incoming.testingMode={marker:'foreign'};
  Object.assign(E.seats(incoming)[0],{assignedStudentId:'foreign',comment:'foreign',anchorGroupIds:['foreign']});
  const copy=layoutOnlyFreeformFromImport(incoming,l);
  return [E.seats(copy)[0].assignedStudentId,E.seats(copy)[0].comment,JSON.stringify(copy).includes('foreign')];
 })).toEqual(['local','Here',false]);
});
test('110 new class files shed reservations and profile links, original stays linked',async({page})=>{
 expect(await page.evaluate(()=>{
  addStudent({id:'abc',firstName:'Jay'});getStudent('abc').personKey='original';
  const c=activeClassRecord();c.itemHolds=[{id:'x',by:'other',until:Date.now()+10000}];
  c.teamReservation={by:'other',until:Date.now()+10000};
  const out=JSON.parse(exportState('current')).classes[0];
  return [out.itemHolds.length,out.teamReservation,out.students[0].personKey,c.itemHolds.length,getStudent('abc').personKey];
 })).toEqual([0,null,'',1,'original']);
});
test('110 multiple layers survive copy, spacing, undo, redo and reopening',async({page})=>{
 await page.evaluate(()=>ItemDesigner.open({guard(){},refresh(){}}));
 await page.fill('#itemName','Layer group');
 const action=a=>page.click('[data-hub='+a+']');
 await action('addLayer');await action('addLayer');
 await page.click('#artBatch summary');
 await page.check('[data-pick="0"]');await page.check('[data-pick="1"]');
 await action('batchSpace');await action('batchCopy');await action('batchPaste');
 await action('undoArt');await expect(page.locator('#itemLayers option')).toHaveCount(2);
 await action('redoArt');await action('saveDesign');
 expect(await page.evaluate(()=>{
   const data=JSON.parse(exportState('all'));importStateCore(JSON.stringify(data));
   return state.customObjects.at(-1).design.art.layers.map(p=>p.x);
 })).toEqual([25,75,25,75]);
});
test('110 linked period, same-day absence, substitute, projection and recovery agree after reopening',async({page})=>{
 const result=await page.evaluate(async()=>{
  const E=ClassroomEngine,first=activeClassRecord(),layout=E.template('rows');
  addStudent({id:'other-class',firstName:'Elsewhere'});
  E.seats(layout)[0].assignedStudentId='other-class';E.commit(layout,'Set up',true);
  const second=ClassPeriods.create('Period 2','',true);
  const live=E.fresh();
  for(const [index,name] of ['Morgan','Taylor'].entries()){
   addStudent({id:name,firstName:name,notesPrivate:'private-detail'});
   E.seats(live)[index].assignedStudentId=name;
  }
  E.seats(live)[0].x+=30;E.commit(live,'Move a shared desk',true);
  const before=seatingInputSignature();
  state.todaySession=normalizeTodaySession({active:true,absentStudentIds:['Taylor']});
  DailyClass.recordAttendance(state.todaySession);
  const invalidated=before!==seatingInputSignature();
  const {parsed}=await parseSupportedPayloadText(await exportPayload('all'));
  importStateCore(JSON.stringify(parsed));
  const sub=ModernizationSuite.sanitizedShareDocument('substitute').class;
  const view=Audience.view('names');
  const joined=state.classes.find(c=>c.id===first.id);
  return [invalidated,activeClassRecord().id===second.id,sub.students.map(s=>s.firstName),
    activeClassRecord().daily.history.at(-1).absent,view.includes('Morgan'),
    /Taylor|Elsewhere|private-detail/.test(view+JSON.stringify(sub)),
    E.seats(joined.freeformLayout)[0].assignedStudentId,
    E.seats(joined.freeformLayout)[0].x===E.seats(E.fresh())[0].x];
 });
 expect(result).toEqual([true,true,['Morgan'],['Taylor'],true,false,'other-class',true]);
});
