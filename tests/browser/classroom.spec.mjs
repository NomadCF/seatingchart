import {test,expect} from '@playwright/test';

const passphrase='browser regression secure classroom passphrase 2026';
const button=(p,key)=>p.locator('button[data-cp="'+key+'"]:visible').first();
const act=(p,key)=>button(p,key).click({timeout:6000});
const items=(p,kind)=>p.locator('#cpPaper [data-kind="'+kind+'"]');
const nav=async(p,key)=>{
  if(!await p.locator('.cp-rail').isVisible())await act(p,'menu');
  await act(p,'nav-'+key);
};
const seatCount=p=>p.evaluate(()=>ClassroomEngine.seats(ClassroomEngine.fresh()).filter(s=>s.assignedStudentId).length);
async function open(p){
  await p.goto('/index.html',{waitUntil:'domcontentloaded'});
  await p.fill('#welcomeEncryptionKeyInput',passphrase);
  await p.fill('#welcomeEncryptionKeyConfirmInput',passphrase);
  await p.click('#welcomeSecurityStartBtn');
  await expect(p.locator('#classroom')).toBeVisible({timeout:15000});
}
async function paste(p,names,auto=false){
  await act(p,'add');
  await p.fill('#cpPaste',names);
  await p.fill('#cpGrade','05');
  await act(p,auto?'append-assign':'append');
  await expect(p.locator('#cpPopover')).toHaveCount(0);
}
test('guest picker runs before login without writing a roster',async({page:p})=>{
  await p.goto('/index.html');
  await act(p,'guest');
  await expect(p.locator('#cpNames')).toHaveAttribute('placeholder','Avery Chen\nMiles Park\nNora Reed');
  await expect(p.locator('#cpNames')).toHaveCSS('white-space','pre-wrap');
  await p.fill('#cpNames','Nora Lee\nAvery Chen\nKai Bell\nAvery Chen');
  await act(p,'random');
  await expect(p.locator('#cpResults li')).toHaveCount(4);
  await p.fill('#cpSize','2');await act(p,'teams');
  await expect(p.locator('#cpResults h3')).toHaveCount(2);
  await act(p,'one');
  await expect(p.locator('#cpResults h2')).toHaveText(/Avery Chen|Kai Bell|Nora Lee/);
  await act(p,'back');await act(p,'guest');
  await expect(p.locator('#cpNames')).toHaveValue('');
  expect(await p.evaluate(()=>state.students.length)).toBe(0);
});
test('table capacity, grade search, locked swaps and protected occupied seats',async({page:p})=>{
  await open(p);await act(p,'layout-teams');
  await paste(p,'River King\nSam Ellis\nBaker, Rory');
  await p.fill('#cpFilter','grade:5 King');await expect(p.locator('#cpList [data-pupil]')).toHaveCount(1);
  await p.fill('#cpFilter','');
  await act(p,'nav-design');
  const table=items(p,'table').first();await table.click();
  await p.fill('#cpCapacity','2');await act(p,'update');
  await expect(items(p,'seat')).toHaveCount(22);
  await act(p,'nav-chart');
  for(let i=0;i<3;i++){await act(p,'pick-'+i);await table.click();}
  await expect(p.locator('#cpNotice')).toHaveText(/no open places/);
  expect(await seatCount(p)).toBe(2);
  await act(p,'cancel');await act(p,'pick-0');await act(p,'pin');await act(p,'cancel');
  await act(p,'pick-1');await items(p,'seat').first().click();
  await expect(p.locator('#cpNotice')).toHaveText(/Unlock/);
  await act(p,'cancel');await act(p,'pick-0');await act(p,'pin');
  await act(p,'nav-design');await table.click();await p.fill('#cpCapacity','1');await act(p,'update');
  await expect(p.locator('#cpNotice')).toHaveText(/Move students/);
  await expect(items(p,'seat')).toHaveCount(22);
  await nav(p,'students');await p.fill('#cpRoster','Grade 05 baker');
  await expect(p.locator('#cpRows tr')).toHaveCount(1);
  await expect(p.locator('#cpRows')).toContainText('Rory Baker');
});
test('new needs survive assignment, shuffle, encrypted save and reload',async({page:p})=>{
  // Slow runs can complete eight separate autosaves before the second shuffle.
  await p.addLocatorHandler(p.getByRole('dialog',{name:'Create a Safer Save File?',exact:true}),async dialog=>{
    await dialog.locator('#confirmCancelBtn').click();
  });
  await open(p);await act(p,'layout-mixed');await paste(p,'Avery Chen\nSasha Hill');
  await nav(p,'students');await act(p,'edit-0');
  await p.selectOption('#editRequirementSurface','high',{timeout:5000});
  await p.check('#editRequirementAda');await p.click('#saveStudentEditBtn');
  await expect(p.locator('#cpRows')).toContainText('High top');
  await nav(p,'chart');await act(p,'assign');
  await expect.poll(()=>seatCount(p)).toBe(1);
  await act(p,'nav-design');await items(p,'table').first().click();
  await p.selectOption('#cpHeight','high');await p.check('#cpADA');await act(p,'update');
  await act(p,'nav-chart');await act(p,'assign');
  await expect.poll(()=>seatCount(p)).toBe(2);
  const result=()=>{const l=ClassroomEngine.fresh(),s=ClassroomEngine.seats(l).find(s=>s.assignedStudentId===state.students[0].id),t=ClassroomEngine.tableOf(l,s);return [s.accessible,s.surface,t.capacity,t.shape,ClassroomEngine.alerts(l).length];};
  expect(await p.evaluate(result)).toEqual([true,'high',4,'round',0]);
  expect(await p.evaluate(async()=>await writeLocalBrowserSave({reason:'settings'}))).toBeTruthy();
  const ctx=p.context();await p.close();p=await ctx.newPage();await p.goto('/index.html');
  await expect(p.locator('#welcomeSecurityTitle')).toContainText('Unlock',{timeout:15000});
  await p.fill('#welcomeEncryptionKeyInput',passphrase);await p.click('#welcomeSecurityStartBtn');
  await expect(p.locator('#classroom')).toBeVisible();
  expect(await p.evaluate(result)).toEqual([true,'high',4,'round',0]);
});
test('draw a new room, multi-select, duplicate and undo a rotation',async({page:p})=>{
  await open(p);await act(p,'layout-empty');
  const floor=p.locator('#cpPaper svg').first();
  async function place(kind,x,y){
    await act(p,'kit-'+kind);
    await floor.scrollIntoViewIfNeeded();
    const bounds=await floor.boundingBox();
    await floor.click({position:{x:bounds.width*x,y:bounds.height*y}});
    await expect(items(p,kind)).toHaveCount(1);
    await act(p,'clear');
  }
  await place('wall',.33,.3);await place('light',.64,.3);await place('seat',.5,.6);
  await act(p,'multi');await items(p,'seat').first().click();await items(p,'light').first().click();
  await p.locator('.cp-bar [data-cp=copy]').click();await expect(items(p,'seat')).toHaveCount(2);
  await expect(items(p,'light')).toHaveCount(2);
  await act(p,'rotate');await expect(items(p,'seat').last()).toHaveAttribute('transform',/rotate\(15 /);
  await act(p,'undo');await expect(items(p,'seat').last()).toHaveAttribute('transform',/rotate\(0 /);
  await act(p,'redo');await expect(items(p,'seat').last()).toHaveAttribute('transform',/rotate\(15 /);
});
test('place a student directly at a table and move it with its chairs',async({page:p,isMobile})=>{
  await open(p);await act(p,'layout-teams');await paste(p,'Alex Lee');
  const table=items(p,'table').first();
  if(isMobile){
    await button(p,'pick-0').tap();await table.tap();
    await expect.poll(()=>seatCount(p)).toBe(1);
    await items(p,'seat').first().tap();await items(p,'table').nth(1).tap();
    await expect(items(p,'table').nth(1)).toContainText('1 / 4');
    await button(p,'nav-design').tap();await items(p,'table').nth(1).tap();
    await p.locator('.cp-bar button[data-cp=rotate]').tap();
    await expect(items(p,'table').nth(1)).toHaveAttribute('transform',/rotate\(15 /);
    await expect(items(p,'seat').nth(4)).toHaveAttribute('transform',/rotate\(195 /);
    expect(await seatCount(p)).toBe(1);
    return;
  }
  await button(p,'pick-0').dragTo(table);await expect.poll(()=>seatCount(p)).toBe(1);
  const src=await items(p,'seat').first().boundingBox(),dest=await items(p,'table').nth(1).boundingBox();
  await p.mouse.move(src.x+src.width/2,src.y+src.height/2);await p.mouse.down();
  await p.mouse.move(dest.x+dest.width/2,dest.y+dest.height/2,{steps:10});await p.mouse.up();
  await expect(items(p,'table').nth(1)).toContainText('1 / 4');
  await items(p,'seat').nth(4).click();await table.click();
  await act(p,'nav-design');
  const read=()=>p.evaluate(()=>state.freeformLayout.objects.filter(o=>o.groupId===state.freeformLayout.objects.find(o=>o.type==='table').groupId).map(o=>o.x));
  const before=await read(),box=await table.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+25,y+8,{steps:8});await p.mouse.up();
  const after=await read();expect(after).toHaveLength(5);
  expect(after[0]).toBeGreaterThan(before[0]);
  expect(after.every((v,i)=>Math.abs(v-before[i]-(after[0]-before[0]))<.01)).toBeTruthy();
  expect(await seatCount(p)).toBe(1);
});
test('templates, sample and all main pages fit and remain accessible',async({page:p})=>{
  await open(p);
  const counts=await p.evaluate(()=>ClassroomEngine.outfits.map(k=>{
    const l=ClassroomEngine.template(k);return [ClassroomEngine.seats(l).length,ClassroomEngine.hits(l).size];
  }));
  expect(counts).toEqual([[24,0],[24,0],[16,0],[24,0],[0,0]]);
  await act(p,'sample');expect(await seatCount(p)).toBe(24);
  for(const key of ['students','groups','review','design','tools','share','shuffle','chart']){
    await nav(p,key);
    if(key==='students')await expect(p.locator('#cpRows tr').first()).toContainText('Table 1 · #1');
    await expect(p.locator('#classroom')).toHaveClass(new RegExp('cp-page-'+key));
    expect(await p.evaluate(()=>{const n=document.querySelector('#classroom');return n.scrollWidth-n.clientWidth;})).toBeLessThanOrEqual(1);
  }
  await act(p,'assign');expect(await seatCount(p)).toBe(24);
});


test('place a horseshoe and seat only matching students without moving others',async({page:p})=>{
  await open(p);await act(p,'layout-empty');await act(p,'deskSet');
  await p.selectOption('#cpPattern','arc');await p.fill('#cpQuantity','7');await act(p,'armSet');
  await p.locator('#cpPaper svg').first().click();
  await expect(items(p,'seat')).toHaveCount(7);
  await act(p,'zone');await p.fill('#cpZone','Reading');await act(p,'makeZone');
  await act(p,'nav-chart');await paste(p,'Sam Ellis\nKai Ellis\nAli Gray');
  await act(p,'pick-2');await items(p,'seat').first().click();
  await p.fill('#cpFilter','grade 05 Ellis');await act(p,'fill');
  await expect(p.locator('#cpPopover')).toContainText('2 matching');
  await p.selectOption('#cpDestination',{index:1});await act(p,'fillNow');
  await expect.poll(()=>seatCount(p)).toBe(3);
  expect(await p.evaluate(()=>ClassroomEngine.seats(ClassroomEngine.fresh())[0].assignedStudentId===state.students[2].id)).toBeTruthy();
  await expect(p.locator('#cpList [data-pupil]')).toHaveCount(2);
});
test('numbered and named floor plans do not expose private needs',async({page:p})=>{
  await open(p);await act(p,'sample');await act(p,'print');
  await expect(p.locator('#cpMap')).not.toContainText('Avery');
  await p.selectOption('#cpMapNames','names');await expect(p.locator('#cpMap')).toContainText('Avery Chen');
  await p.selectOption('#cpMapNames','blank');await expect(p.locator('#cpMap')).toContainText('0 / 4');
  await expect(p.locator('#cpMap')).not.toContainText('Avery');
  await p.evaluate(()=>window.print=()=>{});
  await act(p,'printMap');await p.emulateMedia({media:'print'});
  await expect(p.locator('#cpPrintedRoom .cf-floor')).toBeVisible();
  await expect(p.locator('#classroom')).toBeHidden();
  await p.emulateMedia({media:'screen'});await p.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  await act(p,'dismiss');await expect(p.locator('#cpPrintedRoom')).toHaveCount(0);
  expect(await seatCount(p)).toBe(24);
});
test('direct startup paste and round trip between chart and designer',async({page:p})=>{
  await open(p);await paste(p,'Avery Chen\nSam Ellis\nKai Ellis\nAli Gray',true);
  await expect.poll(()=>seatCount(p)).toBe(4);
  await nav(p,'tools');await p.click('#cpToolList [data-cp=nav-design]');
  await expect(p.locator('#classroom .cp-catalog')).toBeVisible();
  await act(p,'nav-chart');await expect(p.locator('#cpList [data-pupil]')).toHaveCount(4);
  await act(p,'nav-design');await items(p,'seat').first().click();
  await p.fill('#cpLabel','North');await p.selectOption('#cpHeight','high');await p.check('#cpADA');await act(p,'update');
  expect(await p.evaluate(()=>ClassroomEngine.seats(ClassroomEngine.fresh()).some(s=>s.label==='North'&&s.surface==='high'&&s.accessible))).toBeTruthy();
  await act(p,'nav-chart');await act(p,'names');
  await expect(p.locator('#cpPaper')).not.toContainText('Avery');
});
