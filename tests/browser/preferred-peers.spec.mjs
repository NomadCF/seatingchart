import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    for(const [id,firstName,schoolId] of [['a','Ari','101'],['b','Bea','102'],['c','Cole','103']])
      addStudent({id,firstName,schoolId,grade:id==='c'?'4':'5'});
    const E=ClassroomEngine,r=E.template('empty');
    E.add(r,'seat',300,300).assignedStudentId='a';
    E.add(r,'seat',1740,300).assignedStudentId='b';
    E.add(r,'seat',540,300);
    E.commit(r,'Two classmates and one waiting',true);
    Classroom.navigate('chart');
  });
});

const near=(page,id)=>page.locator('#editRequirementPeers [data-peer-rule=preferredStudentIds][value='+id+']');
const apart=(page,id)=>page.locator('#editRequirementPeers [data-peer-rule=minDistanceStudentIds][value='+id+']');
const read=page=>page.evaluate(()=>state.students.map(({requirements:r})=>[r.preferredStudentIds,r.minDistanceStudentIds]));
const open=(page,id)=>page.evaluate(id=>openStudentEditModal(id,{needsOnly:true}),id);
const save=async page=>{
  await page.click('#saveStudentEditBtn');
  await expect(page.locator('#studentEditModal')).toBeHidden();
};

test('the nearby list keeps filtered names, updates both students, and undoes a seat change with both histories',async({page})=>{
  await page.click('#cpList [data-cp=needs-0]');
  const list=page.locator('#editRequirementPeers');
  for(const title of ['Prefer to sit near','Keep apart from'])await expect(list.getByRole('group',{name:title})).toBeVisible();
  await expect(near(page,'a')).toHaveCount(0);
  const search=list.getByRole('searchbox');
  await search.fill('102');
  await near(page,'b').check();
  await search.fill('grade:4');
  await expect(near(page,'b')).toBeHidden();
  await near(page,'c').check();
  await search.fill('no matching student');
  await expect(list.getByText('No matching classmates.')).toBeVisible();
  await expect(page.locator('#needsPreview')).toContainText('added for Bea, Cole');
  expect(await read(page)).toEqual([[[],[]],[[],[]],[[],[]]]);
  await save(page);
  expect(await read(page)).toEqual([[['b','c'],[]],[['a'],[]],[['a'],[]]]);
  const seats=()=>page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).map(s=>s.assignedStudentId));
  expect(await seats()).toEqual(['a',null,'b']);
  expect(await page.evaluate(()=>state.students.map(s=>s.accommodationHistory.length))).toEqual([1,1,1]);
  await page.click('.cp-heading [data-cp=undo]');
  expect(await read(page)).toEqual([[[],[]],[[],[]],[[],[]]]);
  expect(await seats()).toEqual(['a','b',null]);
  expect(await page.evaluate(()=>state.students.map(s=>s.accommodationHistory.length))).toEqual([0,0,0]);
  await page.evaluate(()=>redoLastChangeCore());
  await open(page,'b');
  await expect(near(page,'a')).toBeChecked();
  await near(page,'a').uncheck();
  await page.click('#showStudentDetails');
  await expect(page.locator('#needsPreview')).toContainText('removed for Ari');
  await save(page);
  expect(await read(page)).toEqual([[['c'],[]],[[],[]],[['a'],[]]]);
});

test('a separation takes precedence over a nearby preference, including a group rule',async({page})=>{
  await page.evaluate(()=>{
    getStudent('a').requirements.preferredStudentIds=['b'];
    getStudent('b').requirements.preferredStudentIds=['a'];
    state.groups.push({id:'avoid',name:'Separate tables',type:'avoid',priority:10,studentIds:['a','c']});
  });
  await open(page,'a');
  await expect(near(page,'c')).toBeDisabled();
  await expect(page.locator('#editRequirementPeers')).toContainText('Separated by Separate tables');
  await expect(near(page,'b')).toBeChecked();
  await apart(page,'b').check();
  await expect(near(page,'b')).not.toBeChecked();
  await expect(near(page,'b')).toBeDisabled();
  await expect(page.locator('#needsPreview')).toContainText('Conflicting nearby preferences');
  await save(page);
  expect(await read(page)).toEqual([[[],['b']],[[],['a']],[[],[]]]);
  await open(page,'b');
  await expect(near(page,'a')).toBeDisabled();
  await apart(page,'a').uncheck();
  await near(page,'a').check();
  await page.click('#cancelStudentEditBtn');
  expect(await read(page)).toEqual([[[],['b']],[[],['a']],[[],[]]]);
});

test('nearby requests preserve older hidden IDs and reject a stale peer edit',async({page})=>{
  await page.evaluate(()=>{
    getStudent('a').requirements.preferredStudentIds=['older-peer'];
    getStudent('a').requirements.minDistanceStudentIds=['another-unlisted-person'];
  });
  await open(page,'a');
  await near(page,'b').check();
  await save(page);
  expect(await read(page)).toEqual([[['older-peer','b'],['another-unlisted-person']],[['a'],[]],[[],[]]]);
  await open(page,'b');
  await near(page,'a').uncheck();
  await page.evaluate(()=>getStudent('a').requirements.aisle=true);
  await page.click('#saveStudentEditBtn');
  await expect(page.locator('#needsPreview')).toContainText('Classroom changed');
  expect(await read(page)).toEqual([[['older-peer','b'],['another-unlisted-person']],[['a'],[]],[[],[]]]);
});

test('both classmate lists fit six names and keep the whole row clickable in both editors',async({page})=>{
  await page.evaluate(()=>{
    for(const firstName of ['Dia','Eli','Fran','Gabe','Hana','Ivan','Jae'])
      addStudent({id:firstName,firstName});
  });
  async function checkLists(selector){
    const lists=page.locator(selector+' fieldset > div');
    await expect(lists).toHaveCount(2);
    for(const list of await lists.all()){
      await expect(list).toBeVisible();
      const layout=await list.evaluate(box=>{
        const rows=box.querySelectorAll('label');
        const row=rows[0].getBoundingClientRect();
        return {height:row.height,pitch:rows[1].getBoundingClientRect().top-row.top,
          sixFit:rows[5].getBoundingClientRect().bottom<=box.getBoundingClientRect().bottom+1,
          overflow:box.scrollWidth>box.clientWidth};
      });
      expect(layout.height).toBeGreaterThanOrEqual(24);
      expect(layout.pitch).toBeLessThanOrEqual(30);
      expect(layout.sixFit).toBe(true);
      expect(layout.overflow).toBe(false);
      const first=list.locator('label').first(),choice=first.getByRole('checkbox');
      await first.locator('span').click();
      await expect(choice).toBeChecked();
      await first.locator('span').click();
      await expect(choice).not.toBeChecked();
    }
  }
  await open(page,'a');
  await checkLists('#editRequirementPeers');
  await page.click('#cancelStudentEditBtn');
  await page.evaluate(()=>StudentDirectory.profile(state.activeClassId,'a'));
  await checkLists('#dirPeers');
  expect(await page.evaluate(()=>getStudent('a').requirements.preferredStudentIds)).toEqual([]);
});
