import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
test.beforeEach(async({page})=>{await ready(page);await page.evaluate(()=>Classroom.navigate('chart'));});
test('11.0.1 Reset expired attendance and detach recovered profiles',async({page})=>{
 expect(await page.evaluate(async()=>{
 addStudent({id:'one',firstName:'Alex',personKey:'key1'});addStudent({id:'guest',firstName:'Guest',todayGuest:true});
 state.todaySession=normalizeTodaySession({active:true,date:'2025-01-01',absentStudentIds:['one'],guestStudentIds:['guest'],note:'yesterday'});
 const snapshot=await Recycle.before('student');
 ClassroomWorkflowV53.openTodayMode();el('saveTodayModeBtn').click();
 const result=[seatingStudents().map(s=>s.id),el('todayNoteInput').value];el('todayModeModal').classList.remove('show');
 await Recycle.recover(snapshot.id);state.todaySession=normalizeTodaySession({active:true});
 return [...result,state.students.length,!!getStudent('one').personKey,RollCall.sheet().includes('Guest')];
 })).toEqual([['one'],'',1,false,false]);
});
test('11.0.2 Require opt-in analytics and a Drive revision guard and align printing',async({page})=>{
 expect(await page.evaluate(async()=>{
 addStudent({id:'one',firstName:'Alex',notesPublic:'FILTERME'});state.todaySession=normalizeTodaySession({active:true,absentStudentIds:['one']});
 const cfg=googleDriveConfig,fetcher=googleDriveFetch;let blocked=false,sent=false;
 try{googleDriveConfig=()=>({fileId:'mock'});googleDriveFetch=()=>{sent=true};await uploadGoogleDriveCurrentSave('test','','');}
 catch(e){blocked=/revision/.test(e.message)}finally{googleDriveConfig=cfg;googleDriveFetch=fetcher}
 return [googleAnalyticsEnabled(),blocked,sent,printableNotesForCurrentMode({notes:{public:true}}).length,RollCall.sheet().includes('Alex')];
 })).toEqual([false,true,false,0,true]);
});
test('11.1.0 Coordinate mutations, draft validation and undo across features',async({page})=>{
 expect(await page.evaluate(()=>{
 const V=ClassroomState;addStudent({id:'one',firstName:'A'});const version=V.stamp();
 ClassroomState.change(version,'setup','Rename',()=>getStudent('one').firstName='B');
 let stale=false,invalid=false;
 try{ClassroomState.change(version,'setup','Stale',()=>state.students=[])}catch(e){stale=/changed/.test(e.message)}
 try{ClassroomState.change(V.stamp(),'setup','Bad',()=>state.students.push(getStudent('one')))}catch(e){invalid=/Duplicate/.test(e.message)}
 return [stale,invalid,seatingStudents().map(s=>s.firstName),RollCall.sheet().includes('B')];
 })).toEqual([true,true,['B'],true]);
});
test('11.2.0 Add dated needs, linked profile controls and personal history',async({page})=>{
 await page.evaluate(()=>{addStudent({id:'one',firstName:'Lee'});StudentDirectory.profile(state.activeClassId,'one')});
 await page.fill('#dirNickname','Max');await page.selectOption('#dirAccess','front');await page.fill('#dirFrom','2098-01-01');await page.fill('#dirUntil','2099-01-01');await page.click('[data-hub=saveProfile]');
 expect(await page.evaluate(()=>{const s=normalizeStudent(getStudent('one')),a=effectiveStudentRequirements(s).front;s.accessFrom=classroomDay();return [s.nickName,a,effectiveStudentRequirements(s).front]})).toEqual(['Max','none','require']);
});
test('11.3.0 Explain seat choices and capacity shortfalls and reduce unnecessary moves',async({page})=>{
 await page.evaluate(()=>{
 const E=ClassroomEngine,l=E.template('empty');E.add(l,'seat',400,400).assignedStudentId='a';
 for(const id of ['a','b'])addStudent({id,firstName:id});
 E.commit(l,'seat',true);
 for(const student of state.students)student.requirements.ada=true;
 SeatReview.open('a');
 });
 await expect(page.locator('#classroomHub')).toContainText('2 need accessible seating');
 await page.getByText('Why this seat?').click();await expect(page.locator('#seatAlternatives')).toContainText('Accessible area');
});
test('11.4.0 Distinguish shared and offline copies and protect newer Drive revisions',async({page})=>{
 await page.evaluate(()=>{
 uiState.googleDriveAccessToken='simulated';uiState.googleDriveTokenExpiresAt=Date.now()+600000;
 window.listGoogleDriveSaveFiles=async()=>[{name:'Mine',id:'a',ownedByMe:true,shared:true},{name:'Someone else',id:'b',ownedByMe:false,shared:true}];
 ClassroomHome.open();
 });
 await page.selectOption('#hubFilter','Shared by me');await expect(page.locator('#hubCards')).toContainText('Mine');await expect(page.locator('#hubCards')).not.toContainText('Someone else');
 await page.selectOption('#hubFilter','Shared with me');await expect(page.locator('#hubCards')).toContainText('Someone else');
});
test('11.5.0 Add scaled furniture clearance checks and unit conversion',async({page})=>{
 expect(await page.evaluate(()=>{
 const E=ClassroomEngine,l=E.template('empty');l.physicalRoom=normalizePhysicalRoomRecord({enabled:true,width:30,height:24});E.add(l,'seat',350,420);E.add(l,'seat',630,420);
 const a=RoomClearance.measure(l,'cm'),b=RoomClearance.measure(l,'in');
 return [a.length,Math.round(a[0].width/b[0].width*100),a[0].gap>=0];
 })).toEqual([2,254,true]);
});
test('11.6.0 Exchange encrypted design libraries and edit curved vector shapes',async({page})=>{
 expect(await page.evaluate(async()=>{
 addStudent({id:'secret-id',firstName:'NO-ROSTER'});const pass='different-library-pass';
 const data=await DesignLibrary.pack([{label:'Bench',design:{kind:'table',art:{layers:[{kind:'Curve',points:[[-20,0],[0,25],[40,10]]}]}},extra:'NO-ROSTER'}],pass);
 const [item]=await DesignLibrary.unpack(data,pass);
 const plain=await decryptTextEnvelope(JSON.parse(data),pass);
 return [item.label,item.design.art.layers[0].points[1][1],plain.includes('NO-ROSTER'),data.includes('Bench')];
 })).toEqual(['Bench',25,false,false]);
});
test('11.7.0 Recall lesson arrangements with assignments, jobs and instructions',async({page})=>{
 expect(await page.evaluate(()=>{
 const E=ClassroomEngine,l=E.template('rows');addStudent({id:'a',firstName:'A'});E.seats(l)[0].assignedStudentId='a';E.commit(l,'Set',true);
 const cls=activeClassRecord();cls.lessons=[LessonPlans.capture('Reading','Books')];const plan=normalizeClassRecord(cls).lessons[0];
 const moved=E.fresh();E.seats(moved)[0].assignedStudentId=null;E.seats(moved)[1].assignedStudentId='a';E.commit(moved,'Move');
 LessonPlans.apply(plan);const first=E.seats(E.fresh())[0].assignedStudentId;
 state.todaySession=normalizeTodaySession({active:true,absentStudentIds:['a']});LessonPlans.apply(plan);
 return [first,plan.note,E.seats(E.fresh()).some(s=>s.assignedStudentId==='a')];
 })).toEqual(['a','Books',false]);
});
test('11.8.0 Add keyboard command search and a compact workspace',async({page})=>{
 await page.keyboard.press('Control+k');await page.fill('#v4CommandInput','lesson setups');await page.keyboard.press('Enter');
 await expect(page.locator('#lessonName')).toBeVisible();await page.keyboard.press('Escape');
 await page.keyboard.press('Control+k');await page.fill('#v4CommandInput','design library');await page.keyboard.press('Enter');
 await expect(page.locator('#libraryPassword')).toBeVisible();
});
test('11.9.0 Preview deleted records and recover individual students, groups or designs',async({page})=>{
 await page.evaluate(async()=>{
 addStudent({id:'gone',firstName:'Elliot',notesPrivate:'No copy',personKey:'old'});
 const rec=await Recycle.before('student');deleteStudent('gone');await Recycle.recover(rec.id,true);
 });
 await page.getByText('Student · Elliot').click();
 expect(await page.evaluate(()=>[state.classes.length,state.students[0].firstName,state.students[0].notesPrivate,state.students[0].personKey])).toEqual([1,'Elliot','','']);
});
test('12.0.0 Integrate daily activities, classroom policies, recovery and release checks',async({page})=>{
 expect(await page.evaluate(async()=>{
 const E=ClassroomEngine,l=E.template('rows');
 for(const id of ['Alex','Sam'])addStudent({id,firstName:id,notesPrivate:'HIDDEN-NOTE'});
 E.seats(l)[0].assignedStudentId='Alex';E.seats(l)[1].assignedStudentId='Sam';E.commit(l,'Setup',true);
 activeClassRecord().lessons=[LessonPlans.capture('Read','HIDDEN-LESSON')];
 state.todaySession=normalizeTodaySession({active:true,absentStudentIds:['Sam']});
 DailyClass.recordAttendance(state.todaySession);
 const {parsed}=await parseSupportedPayloadText(await exportPayload('all'));importStateCore(JSON.stringify(parsed));
 LessonPlans.apply(activeClassRecord().lessons[0]);
 const share=ModernizationSuite.sanitizedShareDocument('substitute');
 return [seatingStudents().length,RollCall.sheet().includes('Sam'),Audience.view('names').includes('Sam'),share.class.students.length,JSON.stringify(share).includes('HIDDEN')];
 })).toEqual([1,true,false,1,false]);
});
test('12.0 roles keep attendance, notes and recovery independent',async({page})=>{
 expect(await page.evaluate(async()=>{
 const policy=normalizeCollaborationPolicy({driveRole:'writer',preset:'substitute'});
 addStudent({id:'a',firstName:'A'});
 const row=await Recycle.before('student');
 uiState.sharedDriveInterfacePolicy=policy;
 ClassroomWorkflowV53.openTodayMode();const shown=el('todayModeModal').classList.contains('show');
 el('todayModeModal').classList.remove('show');let blocked=false;
 try{await Recycle.recover(row.id)}catch(e){blocked=true}
 return [shown,blocked,policy.capabilities.protected,policy.capabilities.invitations,state.classes.length,collaborationPresetCapabilities('aide','reader').attendance];
 })).toEqual([true,true,'none','none',1,'view']);
});
test('12.0 conditional Drive write carries the exact revision and blocks stale edits',async({page})=>{
 expect(await page.evaluate(async()=>{
 const cfg=googleDriveConfig,fetcher=googleDriveFetch;let headers;
 try{
 googleDriveConfig=()=>({fileId:'mock'});googleDriveFetch=async(url,options)=>{headers=options.headers;throw Error('412 conflict')};
 await uploadGoogleDriveCurrentSave('test','','"revision-12"');
 }catch(e){return [headers?.['If-Match'],e.message]}
 finally{googleDriveConfig=cfg;googleDriveFetch=fetcher}
 })).toEqual(['"revision-12"','412 conflict']);
});
test('12.0 curves, pivots, locks and layer visibility survive a designer save',async({page})=>{
 await page.evaluate(()=>ItemDesigner.open({guard(){},refresh(){}}));
 await page.fill('#itemName','Curved detail');await page.selectOption('#itemShape','Curve');
 await page.click('[data-hub=addLayer]');await page.fill('#artPoints','-40,30 10,-22 45,28');await page.click('[data-hub=points]');
 await page.fill('#layerpivotX','12');await page.click('[data-hub=hideLayer]');await page.click('[data-hub=lockLayer]');
 await expect(page.locator('#layerpivotX')).toBeDisabled();
 await page.click('[data-hub=saveDesign]');
 expect(await page.evaluate(()=>{const l=normalizeCustomObject(state.customObjects.at(-1)).design.art.layers[0];return [l.points[1],l.pivotX,l.hidden,l.locked];})).toEqual([[10,-22],12,true,true]);
});
test('12.0 archive for new year leaves students behind and undo restores the previous class',async({page})=>{
 await page.evaluate(()=>{addStudent({id:'old',firstName:'Old'});ClassPeriods.open();});
 await page.fill('#periodName','Fresh');await page.getByText('New school year options').click();
 await page.check('#archiveLastYear');await page.check('#blankYear');await page.click('[data-hub=year]');
 expect(await page.evaluate(()=>[state.students.length,activeClassName(),state.classes[0].archived])).toEqual([0,'Fresh',true]);
 expect(await page.evaluate(()=>{undoLastChangeCore();return [state.classes.length,state.students[0]?.firstName,!!activeClassRecord().archived]})).toEqual([1,'Old',false]);
});
test('12.0 inactive periods can reserve furniture against layout switches',async({page})=>{
 expect(await page.evaluate(()=>{
 const E=ClassroomEngine,l=E.template('rows');E.commit(l,'Set',true);const a=activeClassRecord();
 ClassPeriods.create('Linked','',true);
 const snapshot=JSON.stringify(state.freeformLayout.objects);
 a.teamReservation={by:'another',author:'Taylor',until:Date.now()+300000};
 const before=ActivityLayoutsV701.ensureStore().layouts.length;
 const result=ActivityLayoutsV701.create('discussion');
 return [!!result,before===ActivityLayoutsV701.ensureStore().layouts.length,snapshot===JSON.stringify(state.freeformLayout.objects)];
 })).toEqual([false,true,true]);
});
