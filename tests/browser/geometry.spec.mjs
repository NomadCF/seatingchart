import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
test('Screen and dialog geometry',async({browser,baseURL},info)=>{
 test.setTimeout(180000);
 for(const [width,height] of info.project.name.includes('mobile')?[[390,844],[320,640]]:[[1440,900],[1280,720],[768,1024]]){
 const page=await browser.newPage({baseURL,isMobile:width<500,hasTouch:width<500});
 await page.setViewportSize({width,height});await ready(page);
 await page.addStyleTag({content:'*{transition:none!important;animation:none!important}'});
 const result=await page.evaluate(async()=>{
  const issues=new Set(),visited=[];
  const visible=n=>n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden';
  function scan(name,root=document){
   visited.push(name);
   const rect=e=>e.getBoundingClientRect();
   const key=e=>e.id||e.dataset.cp||e.dataset.hub||e.className||e.tagName;
   const note=(e,t)=>issues.add(name+' '+key(e)+' '+t);
   if(document.documentElement.scrollWidth>innerWidth+2)issues.add(name+' page scroll');
   const fields=[...root.querySelectorAll('input,textarea,button,select,[contenteditable=true]')].filter(visible);
   for(const e of fields){
    const r=rect(e);
    if(!r.width||e.type==='hidden'||r.width<3)continue;
    const parent=e.parentElement;
    if(!parent)continue;
    if(e.matches('input:not([type=radio],[type=checkbox],[type=color],[type=range]),select,textarea')&&r.width<44)note(e,'narrow');
    if(e.matches('button')&&e.scrollWidth>e.clientWidth+3&&r.width>16)note(e,'text');
    if(r.left<-2||r.right>innerWidth+2){
     let a=parent;
     while(a&&a!==document.body&&!(/auto|scroll/.test(getComputedStyle(a).overflowX)&&a.scrollWidth>a.clientWidth))a=a.parentElement;
     if(!a||a===document.body)note(e,'edge');
    }
    for(const other of parent.children){
     if(other===e||!other.matches('input,button,textarea,select')||!visible(other))continue;
     const s=rect(other);
     if(parent.matches('.password-reveal-field')&&e.matches('button,input')&&other.matches('button,input')){
      const field=e.matches('input')?e:other,button=field===e?other:e;
      if(parseFloat(getComputedStyle(field).paddingRight)>=rect(field).right-rect(button).left-1)continue;
     }
     if(Math.min(r.right,s.right)-Math.max(r.left,s.left)>3&&Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)>3)note(e,'overlap '+key(other));
    }
   }
  }
  Classroom.navigate('chart');
  addStudent({id:'123456789',firstName:'Alexandria',lastName:'Montgomery-Smith'});
  ClassroomEngine.commit(ClassroomEngine.template('rows'),'Rows',true);
  for(const view of ['chart','design','students','groups','shuffle','tools','review','share']){
   if(!Classroom.navigate(view))throw Error(view);scan(view);
  }
  for(const a of ['seatTools','classes','add','templates','roomTools','roomSize','deskSet','print','fill','zone']){
   Classroom.navigate(['roomTools','roomSize','deskSet','zone','templates'].includes(a)?'design':'chart');
   Classroom.dailyAction(a);
   const popup=el('cpPopover');
   if(!popup)throw Error('No popup for '+a);
   scan('popover-'+a,popup);Classroom.dailyAction('dismiss');
  }
  for(const section of ['students','rules','zones','requirements','import','review']){
   Classroom.openWorkspace('setup',section);scan('setup-'+section);
   if(section==='rules'){
    const tools=el('classSetupRuleMemberTools');
    const original=tools.style.width;
    tools.style.width='min(100%, 260px)';
    scan('setup-rules-compact-member-tools',tools);
    tools.style.width=original;
   }
   Classroom.navigate('chart');
  }
  for(const task of ['seating','room','review','share']){
   Classroom.openWorkspace(task);scan('advanced-'+task);
   if(task==='room'){
    const tools=el('freeformAdvancedTools');tools.open=true;scan('advanced-room-expanded',tools);tools.open=false;
   }
   Classroom.navigate('chart');
  }
  openSettingsModalCore();
  for(const k of SETTINGS_PAGE_IDS){setSettingsPage(k);scan('settings-'+k,el('settingsModal'));}
  closeSettingsModalCore();
  for(const needsOnly of [true,false]){
   openStudentEditModal('123456789',{needsOnly});scan(needsOnly?'needs':'editor',el('studentEditModal'));closeStudentEditModal();
  }
  activeClassRecord().protectedNotes=await encryptTextWithSecret('[]','geometry-key','private-notes');
  for(const [name,open] of Object.entries({library:()=>DesignLibrary.open(),clearance:()=>RoomClearance.open(),lessons:()=>LessonPlans.open(),directory:()=>StudentDirectory.open(),linkedProfile:()=>StudentDirectory.profile(state.activeClassId,'123456789'),audience:()=>Audience.open(),preferences:()=>WorkspaceOptions.open(),daily:()=>DailyClass.open(),bells:()=>BellSchedule.open(),profile:()=>Enrollment.open('123456789'),archive:()=>Enrollment.open(),home:()=>ClassroomHome.open(),team:()=>ClassroomTeam.open(),review:()=>SeatReview.open(),roll:()=>RollCall.open(),periods:()=>ClassPeriods.open(),recovery:()=>RecoveryCenter.open(),designer:()=>ItemDesigner.open({guard(){}}),privacy:()=>ClassPrivacy.view()})){
   await open();
   if(name==='designer'){
    for(const d of document.querySelectorAll('#itemStudio details'))d.open=true;
    el('itemShape').value='Rectangle';document.querySelector('[data-hub=addLayer]').click();
   }
   if(name==='library'||name==='preferences'||name==='recovery'||name==='audience')for(const d of document.querySelectorAll('#classroomHub details'))d.open=true;
   scan(name+'Dialog',document.querySelector('dialog[open]')||document);ClassroomHome.close();
  }
  const launch={
    groups:()=>openGroupManagerModal(),split:()=>TeamBuilder.open(),save:()=>openSaveSetupModal(),help:()=>GuidedLearning.openHelp(),
    today:()=>ClassroomWorkflowV53.openTodayMode(),plans:()=>ClassroomWorkflowV53.openSeatingPlans(),
    global:()=>ClassroomWorkflowV53.openGlobalSearch(),commands:()=>ProductExperience.openCommandPalette(),
    safe:()=>ModernizationSuite.openSafeShare(),packs:()=>PlannerPacksV720.open(),templates:()=>openRoomTemplateModal(),
    twin:()=>ClassroomDigitalTwinV700.open(),stations:()=>StationRotationsV702.open(),test:()=>TestingModeV703.open(),
    activity:()=>ActivityLayoutsV701.open(),history:()=>PlanningToolsV66.open('history'),studio:()=>RoomStudio.open('build')
  };
  for(const [name,open] of Object.entries(launch)){
   await open();
   if(name==='packs'){
    const api=PlannerPacksV720;
    const pack={...api.builtinPacks()[0],id:'geometry-long-pack',name:'VeryLongClassroomPlannerPackNameWithoutSpaces'.repeat(2),publisher:'LongPublisherNameWithoutSpaces'.repeat(2)};
    await api.installPack(pack);
    api.open();
    const card=document.querySelector('[data-v720-select-pack="geometry-long-pack"]');
    if(!card)throw Error('Long Planner Pack not rendered');
    scan('packs-long-label',card.parentElement);
   }
   for(const box of document.querySelectorAll('.modal-backdrop.show,dialog[open]')){
    if(visible(box))scan(name+'-'+box.id,box);
    box.classList.remove('show');
   }
   ClassroomHome.close();
  }
  for(const box of document.querySelectorAll('.modal-backdrop')){
   const old=box.getAttribute('class'),hidden=box.hidden;
   box.hidden=false;box.classList.add('show');
   if(visible(box))scan(box.id,box);
   box.className=old;box.hidden=hidden;
  }
  return {visited,issues:[...issues]};
 });
 console.log(width,result.visited.length,result.issues.length,JSON.stringify(result.issues));
 await info.attach('screens-'+width,{body:JSON.stringify(result),contentType:'application/json'});
 await page.close();
 expect(result.visited.length).toBeGreaterThan(110);
 expect(result.issues).toEqual([]);
 }
});
