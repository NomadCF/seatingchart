import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{await ready(page);});
const occupants=page=>page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).map(s=>s.assignedStudentId));
const conflicts=page=>page.evaluate(()=>ClassroomEngine.alerts(state.freeformLayout).filter(f=>f.severity==='bad'));
async function openNeeds(page,id){
  await page.evaluate(id=>openStudentEditModal(id,{needsOnly:true}),id);
  await expect(page.locator('#studentEditModal')).toBeVisible();
}
async function save(page){
  await page.click('#saveStudentEditBtn');
  await expect(page.locator('#studentEditModal')).toBeHidden();
}

// Ari can use only a standard desk. Bea can give up the nearest one only by
// taking Cole's accessible high desk. Cole can then take Ari's former place.
async function rotationRoom(page,mode='plain'){
  await page.evaluate(mode=>{
    const E=ClassroomEngine,r=E.template('empty');
    addStudent({id:'ari',firstName:'Ari',requirements:{surface:'standard',nearTeacher:true}});
    addStudent({id:'bea',firstName:'Bea',requirements:{ada:true,side:mode==='priority'?'left':'none'}});
    addStudent({id:'cole',firstName:'Cole'});
    E.add(r,'teacher',350,160);
    Object.assign(E.add(r,'seat',350,410),{assignedStudentId:'bea',accessible:true});
    Object.assign(E.add(r,'seat',1620,610),{assignedStudentId:'cole',accessible:true,surface:'high'});
    E.add(r,'seat',2100,1300).assignedStudentId='ari';
    if(mode==='avoid'){
      addStudent({id:'dev',firstName:'Dev'});
      Object.assign(E.add(r,'seat',1880,610),{assignedStudentId:'dev',locked:true});
      state.groups.push({id:'apart',name:'Space',type:'avoid',priority:8,studentIds:['bea','dev']});
    }
    E.commit(r,'Prepare full classroom',true);
    Classroom.navigate('chart');
  },mode);
}

test('resaving an unchanged need rotates three occupants and one undo restores the entire chart',async({page})=>{
  await rotationRoom(page);
  await openNeeds(page,'ari');
  await expect(page.locator('#editRequirementNearTeacher')).toBeChecked();
  for(const name of ['Ari','Bea','Cole'])await expect(page.locator('#needsPreview')).toContainText(name);
  expect(await occupants(page)).toEqual(['bea','cole','ari']);
  await save(page);
  expect(await occupants(page)).toEqual(['ari','bea','cole']);
  expect(await conflicts(page)).toEqual([]);
  await page.click('.cp-heading [data-cp=undo]');
  expect(await occupants(page)).toEqual(['bea','cole','ari']);
  await page.click('.cp-heading [data-cp=redo]');
  expect(await occupants(page)).toEqual(['ari','bea','cole']);
  expect(await page.evaluate(()=>getStudent('ari').accommodationHistory)).toEqual([]);
});

test('a chain cannot bypass a group separation rule or a locked seat',async({page})=>{
  await rotationRoom(page,'avoid');
  const result=await page.evaluate(()=>{
    const s=getStudent('ari');
    const propose=()=>NeedsPlacement.plan([{s,next:s}],{recheck:true});
    const restricted=propose();
    state.groups=[];
    const relaxed=propose();
    return [restricted.moved,relaxed.moved,relaxed.room&&ClassroomEngine.seats(relaxed.room).map(o=>o.assignedStudentId)];
  });
  expect(result).toEqual([false,true,['ari','bea','cole','dev']]);
  expect(await occupants(page)).toEqual(['bea','cole','ari','dev']);
});

test('the preference lost by a second occupant counts against the whole rotation',async({page})=>{
  await rotationRoom(page,'priority');
  const result=await page.evaluate(()=>{
    const s=getStudent('ari');
    return ['side','nearTeacher'].map(first=>{
      activeClassRecord().needPriority=NeedPriority.normalize([first]);
      const p=NeedsPlacement.plan([{s,next:s}],{recheck:true});
      return [p.moved,p.room&&ClassroomEngine.seats(p.room).map(o=>o.assignedStudentId)];
    });
  });
  expect(result).toEqual([[false,null],[true,['ari','bea','cole']]]);
  expect(await occupants(page)).toEqual(['bea','cole','ari']);
});

test('two students share the nearest two desks even if only one is inside the teacher area',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    addStudent({id:'ari',firstName:'Ari',requirements:{nearTeacher:true}});
    addStudent({id:'bea',firstName:'Bea'});
    addStudent({id:'cole',firstName:'Cole'});
    E.add(r,'teacher',350,160);
    E.add(r,'seat',350,410).assignedStudentId='ari';
    E.add(r,'seat',350,690).assignedStudentId='cole';
    E.add(r,'seat',2100,1300).assignedStudentId='bea';
    E.commit(r,'One qualifying desk',true);
    Classroom.navigate('chart');
  });
  await openNeeds(page,'bea');
  await page.check('#editRequirementNearTeacher');
  await save(page);
  expect(await occupants(page)).toEqual(['ari','bea','cole']);
  const outside=await page.evaluate(()=>ClassroomEngine.alerts(state.freeformLayout)
    .filter(f=>f.id.endsWith(':near-teacher')).flatMap(f=>f.studentIds));
  expect(outside).toEqual(['bea']);
});

test('both near the teacher with one desk between them takes precedence over the very closest desk',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    addStudent({id:'ari',firstName:'Ari',requirements:{nearTeacher:true,minDistanceStudentIds:['bea']}});
    addStudent({id:'bea',firstName:'Bea'});
    addStudent({id:'cole',firstName:'Cole'});
    addStudent({id:'dev',firstName:'Dev'});
    E.add(r,'teacher',1130,400);
    E.add(r,'seat',860,610).assignedStudentId='cole';
    E.add(r,'seat',1130,610).assignedStudentId='ari';
    E.add(r,'seat',1400,610).assignedStudentId='dev';
    E.add(r,'seat',2100,1300).assignedStudentId='bea';
    E.commit(r,'Three front desks',true);
    Classroom.navigate('chart');
  });
  await openNeeds(page,'bea');
  await page.check('#editRequirementNearTeacher');
  await save(page);
  const [left,middle,right,back]=await occupants(page);
  expect([left,right].sort()).toEqual(['ari','bea']);
  expect([middle,back].sort()).toEqual(['cole','dev']);
  expect(await page.evaluate(()=>ClassroomEngine.alerts(state.freeformLayout))).toEqual([]);
});

test('post-save alternatives for three waiting students and two places cannot silently unseat anyone',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    for(const firstName of ['Ari','Bea','Cole'])addStudent({id:firstName.toLowerCase(),firstName});
    E.add(r,'teacher',1130,400);
    E.add(r,'seat',860,610);
    E.add(r,'seat',1130,610).locked=true;
    E.add(r,'seat',1400,610);
    E.commit(r,'Two free places',true);
    Classroom.navigate('chart');
    StudentDirectory.open();
  });
  await page.click('[data-hub=bulkNeeds]');
  await page.selectOption('#bulkField','nearTeacher');
  await page.selectOption('#bulkValue','yes');
  for(let i=0;i<3;i++)await page.check('[data-bulk="'+i+'"]');
  await page.click('[data-hub=saveBulk]');
  const seated=(await occupants(page)).filter(Boolean).sort();
  expect(seated).toHaveLength(2);
  await page.click('[data-hub=placement]');
  await page.click('[data-cp=needResults]');
  await expect(page.locator('#classroomHub')).toBeVisible();
  const option=page.locator('[data-hub=placementOption]').first();
  if(await option.isVisible())await option.click();
  const after=await occupants(page);
  expect(after[1]).toBeNull();
  expect(after.filter(Boolean).sort()).toEqual(seated);
});
