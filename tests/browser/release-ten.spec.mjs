import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
test.beforeEach(async({page})=>{await ready(page);await page.evaluate(()=>Classroom.navigate('chart'));});
test('901 school number changes preserve attendance, temporary seating and protected notes',async({page})=>{
 const report=await page.evaluate(async()=>{
  const E=ClassroomEngine,P=ClassPeriods;
  state.students=['Alice','Bob'].map((firstName,i)=>normalizeStudent({id:String(i+1),firstName}));
  const r=E.template('rows');E.seats(r)[0].assignedStudentId='1';E.commit(r,'Seat',true);
  activeClassRecord().protectedNotes=await encryptTextWithSecret(JSON.stringify([{id:'1',text:'Alice only'}]),'private-sample-key','private-notes');
  P.temporary(classroomDay());state.todaySession=normalizeTodaySession({active:true,absentStudentIds:['1']});
  updateStudentRecord('1',{...getStudent('1'),id:'3'});updateStudentRecord('2',{...getStudent('2'),id:'1'});
  const present=seatingStudents().map(s=>s.firstName);
  let blocked=false;try{P.restore();}catch(e){blocked=/attendance/.test(e.message)&&!!activeClassRecord().temporarySeats;}
  state.todaySession=normalizeTodaySession(null);
  P.restore();
  const restored=!activeClassRecord().temporarySeats&&E.seats(E.fresh())[0].assignedStudentId==='1';
  ClassPrivacy.view();return [present,blocked,restored,state.students.map(s=>s.schoolId)];
 });
 expect(report).toEqual([['Bob'],true,true,['3','1']]);
 await page.fill('#notesKey','private-sample-key');await page.click('[data-hub=view]');
 await expect(page.locator('#notesBody label').filter({hasText:'Alice'}).locator('textarea')).toHaveValue('Alice only');
});
test('901 templates, reservations, pack privacy and excluded guest notes',async({page})=>{
 const result=await page.evaluate(async()=>{
  const E=ClassroomEngine;E.commit(E.template('rows'),'Rows',true);
  state.freeformLayout.objects[0].comment='history-marker';ModernizationSuite.saveRoomVersion('Old',false);state.freeformLayout.objects[0].comment='';
  saveRoomTemplate();const t=state.roomTemplates[0];
  const pack=PlannerPacksV720.buildPack({name:'Test',includeCurrentRoom:true,includeRoomTemplates:true});
  state.customObjects.push(normalizeCustomObject({label:'New item',design:{kind:'seat'}}));applyRoomTemplate(t.id);
  const first=activeClassRecord();ClassPeriods.create('Second','2027',true);
  const draft=E.fresh();E.seats(draft)[0].x+=20;E.commit(draft,'Move',true);
  first.teamReservation={by:'other',until:Date.now()+60000,author:'Someone'};applyRoomTemplate(t.id);
  const cls=createClassRecord('Guest');cls.students=[normalizeStudent({id:'guest',todayGuest:true,notesPrivate:'guest note'})];
  await ClassPrivacy.restrict(cls,'seal','private-sample-key','team',false);
  return [JSON.stringify(pack).includes('history-marker'),state.customObjects.length,E.seats(first.freeformLayout)[0].x===E.seats(state.freeformLayout)[0].x,JSON.parse(await decryptTextEnvelope(JSON.parse(cls.protectedNotes),'private-sample-key')).length];
 });expect(result).toEqual([false,1,true,0]);
});
test('91 retired numbers do not revive stale links',async({page})=>{
 expect(await page.evaluate(()=>{
  addStudent({id:'711',firstName:'Ann'});
  updateStudentRecord('711',{id:'712',firstName:'Anne'});
  addStudent({id:'711',firstName:'Barry'});
  const key=state.students.find(s=>s.firstName==='Barry').id;
  deleteStudent('711');addStudent({id:'711',firstName:'Ben'});
  addStudent({id:'712',firstName:'Cathy'});
  return [key!=='711',getStudent(key).firstName,!!getStudent('711'),state.students.some(s=>s.firstName==='Cathy')];
 })).toEqual([true,'Ben',false,true]);
});
test('92 draw mirror undo and redo shapes',async({page})=>{
 await page.evaluate(()=>ItemDesigner.open({guard(){}}));
 await page.selectOption('#itemShape','Freehand');await page.click('[data-hub=addLayer]');
 const canvas=page.locator('#itemCanvas');await canvas.scrollIntoViewIfNeeded();const r=await canvas.boundingBox();
 await page.mouse.move(r.x+50,r.y+50);await page.mouse.down();
 for(const [x,y] of [[80,90],[50,120],[40,80]])await page.mouse.move(r.x+x,r.y+y);
 await page.mouse.up();
 const layer=canvas.locator('[data-layer="0"]');
 await expect(layer.locator('polygon')).toHaveAttribute('points',/ .+ .+ /);
 const before=await layer.getAttribute('transform');
 await page.click('[data-hub=mirror]');await expect(layer).not.toHaveAttribute('transform',before);
 await page.click('[data-hub=undoArt]');await expect(layer).toHaveAttribute('transform',before);
 await page.click('[data-hub=redoArt]');await expect(layer).not.toHaveAttribute('transform',before);
});
test('93 bell exceptions and independent physical rooms',async({page})=>{
 await page.evaluate(()=>{ClassroomEngine.commit(ClassroomEngine.template('rows'),'Test',true);BellSchedule.open('2026-12-14');});
 await page.fill('#bell1','09:30');await page.click('[data-hub=week]');
 await expect(page.locator('[data-hub=go]')).toContainText('09:30');
 await page.fill('#bellOverride','');await page.click('[data-hub=exception]');await expect(page.locator('[data-hub=go]')).toHaveCount(0);
 await page.fill('#bellRoomName','Room 210');await page.click('[data-hub=create]');
 await page.fill('#bellName','English');await page.click('[data-hub=join]');
 await expect(page.locator('#bellRoom')).toContainText('2 linked');
 expect(await page.evaluate(()=>state.students.length===0&&ClassroomEngine.seats(ClassroomEngine.fresh()).length>0)).toBe(true);
});
test('94 version comparison hides notes and team decisions are recorded',async({page})=>{
 const summary=await page.evaluate(()=>{
  ClassroomTeam.open();
  const old={id:'a',name:'Science',students:[{notesPrivate:'sensitive'}]};
  return RecoveryCenter.differences([old],[{...old,students:[]}]);
 });
 expect(summary).toEqual('Science · Roster');
 await page.fill('#teamMessage','Use the round tables');await page.click('[data-hub=suggestion]');
 await page.click('[data-hub=accept]');
 await expect(page.locator('#teamEntries')).toContainText('Accepted · Use the round tables');
});
test('95 withdraw and restore with attendance and temporary seats',async({page})=>{
 await page.evaluate(()=>{
  addStudent({id:'x',firstName:'Amy'});const E=ClassroomEngine,r=E.template('rows');E.seats(r)[0].assignedStudentId='x';E.commit(r,'Test',true);
  ClassPeriods.temporary(classroomDay());state.todaySession=normalizeTodaySession({active:true,absentStudentIds:['x']});Enrollment.open('x');
 });
 await page.click('[data-hub=withdraw]');await page.click('[data-hub=withdraw]');
 expect(await page.evaluate(()=>{ClassPeriods.restore();Enrollment.open();return [!!getStudent('x'),state.todaySession.absentStudentIds.length];})).toEqual([false,0]);
 await page.click('[data-hub=restore]');expect(await page.evaluate(()=>getStudent('x').firstName)).toEqual('Amy');
});
test('96 rotated sightline and route review',async({page})=>{
 const rows=await page.evaluate(()=>{
  const E=ClassroomEngine,r=E.fresh(),desk=E.make('seat',200,500),guide=E.make('walkway',200,500);
  const wall=E.make('wall',150,300);wall.rotation=30;
  r.objects=[desk,E.make('board',0,0),wall,guide];r.physicalRoom={enabled:true,width:30,height:24,unit:'ft'};
  return SeatReview.inspect(r);
 });
 expect(rows[0].flags).toEqual(['Check sightline','Check walkway']);expect(rows[0].distance).toMatch(/ft$/);
});
test('97 partners rotate and labels exclude private information',async({page})=>{
 const result=await page.evaluate(()=>{
  for(const id of ['A','B','C','D','E'])addStudent({id,firstName:id,notesPrivate:'SECRET',notesSubstitute:'SUBONLY'});
  const pairs=new Set();
  for(let i=0;i<5;i++)for(const pair of DailyClass.plan(['A','B','C','D','E'],i))if(pair.length===2)pairs.add(pair.sort().join(''));
  DailyClass.open();return [pairs.size,DailyClass.sheet(true,true),DailyClass.sheet(false,true),DailyClass.sheet(false,false)];
 });
 expect(result[0]).toBe(10);expect(result[1]).not.toMatch(/SECRET|SUBONLY/);expect(result[2]).toContain('SUBONLY');
 expect(result[2]).not.toContain('SECRET');expect(result[3]).not.toMatch(/SECRET|SUBONLY/);
 await page.click('[data-hub=focus]');await expect(page.locator('.dailyFocus')).toHaveText('A');
});
test('99 reject duplicate keys before active data changes and round trip legacy IDs',async({page})=>{
 const result=await page.evaluate(async()=>{
  addStudent({id:'historical',firstName:'Jamie'});const raw=JSON.parse(exportState());
  const cls=raw.classes.find(c=>c.id===state.activeClassId);delete cls.students[0].schoolId;
  cls.students.push({...cls.students[0]});let blocked=false;
  try{importStateCore(JSON.stringify(raw));}catch(e){blocked=/Duplicate internal/.test(e.message);}
  const untouched=state.students.length;cls.students.pop();importStateCore(JSON.stringify(raw));
  const copy=await exportPayload('all');
  const {parsed}=await parseSupportedPayloadText(copy);
  return [blocked,untouched,parsed.classes.find(c=>c.id===state.activeClassId).students[0].schoolId];
 });
 expect(result).toEqual([true,1,'historical']);
});
test('100 original parts, image layers and linked artwork',async({page})=>{
 await page.evaluate(()=>Classroom.navigate('design'));
 await page.click('[data-cp=designer]');
 await page.fill('#itemName','Library plant');
 await page.evaluate(()=>document.querySelector('#itemPart').closest('details').open=true);
 await page.click('[data-hub=hidePart]');
 await expect(page.locator('#itemCanvas [display=none]').first()).toBeAttached();
 await page.setInputFiles('#artFile','app-icon-192.png');
 await expect(page.locator('#itemCanvas image')).toHaveAttribute('href',/^data:image\/png/);
 await page.click('[data-hub=place]');await page.locator('#cpPaper').click({force:true});
 await page.click('[data-cp=clear]');await page.click('[data-cp=designer]');
 await page.selectOption('#itemLibrary','0');
 await page.click('[data-hub=addLayer]');await page.selectOption('#artMaterial','oak');
 await page.check('#artUpdate');await page.click('[data-hub=replace]');
 await expect(page.locator('#itemStudio')).toHaveCount(0);
 expect(await page.evaluate(()=>{
  const r=JSON.parse(exportState()).classes.find(c=>c.id===state.activeClassId);
  const item=r.freeformLayout.objects.find(o=>o.label==='Library plant');
  return [item.art.layers.map(p=>p.kind),item.art.layers[1].material,ItemDesigner.art({layers:[{kind:'Image',src:'https://example.invalid'}]}).layers[0].kind];
 })).toEqual([['Image','Rectangle'],'oak','Rectangle']);
});
test('100 corrected numbers, ambiguous names, cleared notes and attendance cleanup',async({page})=>{
 expect(await page.evaluate(()=>{
  addStudent({id:'a',firstName:'Morgan',notesPrivate:'remove this'});
  updateStudentRecord('a',{id:'b',notesPrivate:''});
  addStudent({id:'c',firstName:'Morgan'});
  const records=[{id:'b',firstName:'Mo'},{id:'d',firstName:'Morgan'},{firstName:'Morgan',hasNumber:false}];
  const draft=DistrictIntegrationsV57.buildRosterDraft(records,'CSV');
  const old={students:state.students.map(s=>({...deepClone(s),id:'old-'+s.id}))};
  old.students.find(s=>s.id==='old-a').requirements.minDistanceStudentIds=['old-c'];
  ClassPeriods.carry(old);
  const links=[...getStudent('a').requirements.minDistanceStudentIds];
  state.todaySession=normalizeTodaySession({active:true,masterAssignments:{__freeform:[{assignedStudentId:'c'}]}});
  deleteStudent('c');
  return [draft.matched[0].existing.id,draft.added[0].id,draft.duplicates.length,getStudent('a').notesPrivate,links,getStudent('a').requirements.minDistanceStudentIds,state.todaySession.masterAssignments.__freeform[0].assignedStudentId];
 })).toEqual(['a','d',1,'',['c'],[],null]);
});
