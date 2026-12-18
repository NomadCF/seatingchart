import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
async function setup(page,advanced){
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>{throw e;});
  page.on('dialog',d=>d.accept());
  await ready(page);
  await page.addLocatorHandler(page.getByRole('dialog',{name:'Create a Safer Save File?',exact:true}),async dialog=>{await dialog.locator('#confirmCancelBtn').click();});
  await page.evaluate(()=>Classroom.navigate('design'));
  if(advanced)await page.getByRole('button',{name:'Advanced room editor',exact:true}).click();
  if(advanced&&await page.isVisible('#mobileLayoutOptionsBtn'))await page.click('#mobileLayoutOptionsBtn');
}
const cp=(p,key)=>p.locator('[data-cp="'+key+'"]:visible:not([inert] *)').first();
const room=p=>p.evaluate(()=>state.freeformLayout);
async function fixture(page,advanced=true){
  await setup(page,advanced);
  await page.evaluate(()=>{
    const layout=ClassroomEngine.fresh();
    layout.objects=[200,550,1200].map((n,i)=>({...StudioModel.make('plant',n,n),zIndex:i+1,width:120+i*10,height:100+i*10}));
    ClassroomEngine.commit(layout,'test furniture',true);
    if(document.body.classList.contains('cp-detail')){
      uiState.freeformSelectedObjectIds=new Set(state.freeformLayout.objects.map(o=>o.id));
      updateFreeformSelectionVisuals();
    }else Classroom.navigate('design');
  });
}
const more=p=>p.click('#freeformAdvancedTools summary');
test('simple furniture catalog and room options',async({page})=>{
  await fixture(page,false);
  const paper=page.locator('#cpPaper');
  for(const type of await page.locator('[data-kit]').evaluateAll(ns=>ns.map(n=>n.dataset.kit))){
    const count=(await room(page)).objects.length;
    await cp(page,'kit-'+type).click();
    await paper.click();
    const added=(await room(page)).objects.slice(count);
    expect.soft(added.map(o=>o.type),type).toContain(type==='round'?'table':type);
    await cp(page,'clear').click();
  }
  await cp(page,'roomSize').click();
  for(const id of ['RoomW','RoomH','Step'])await page.fill('#cp'+id,id==='Step'?'33':'4800');
  await page.selectOption('#cpFront','right');
  await page.click('#cpSnap');
  await cp(page,'resize').click();
  expect((await room(page)).canvas).toMatchObject({width:4800,height:4800,gridSize:33,frontSide:'right'});
  for(const [key,value] of [['plus','125%'],['minus','100%'],['plus','125%'],['fit','100%']]){
    await cp(page,key).click();
    await expect(cp(page,'fit')).toHaveText(value);
  }
  for(const active of [true,false]){
    await cp(page,'focus').click();
    await expect(page.locator('#classroom')).toHaveClass(active?/cp-focus/:/^(?!.*cp-focus)/);
    await cp(page,'multi').click();
    await expect(cp(page,'multi')).toHaveAttribute('aria-pressed',String(active));
  }
  const before=(await room(page)).canvas.snap;
  await cp(page,'snap').click();
  expect((await room(page)).canvas.snap).toBe(!before);
});
test('advanced furniture catalog, presets and canvas settings',async({page})=>{
  await fixture(page);
  for(const type of await page.locator('#freeformObjectTool option').evaluateAll(ns=>ns.map(n=>n.value))){
    await page.selectOption('#freeformObjectTool',type);
    await page.click('#addFreeformObjectBtn');
    expect.soft((await room(page)).objects.at(-1).type,type).toBe(type);
  }
  await page.click('#openFreeformPresetsBtn');
  const entries=page.locator('[data-insert-freeform-preset]');
  const total=await entries.count();
  expect(total).toBeGreaterThan(0);
  for(let i=0;i<total;i++){
    if(i)await page.click('#openFreeformPresetsBtn');
    const count=(await room(page)).objects.length;
    await entries.nth(i).click();
    if(await page.isVisible('#confirmModal')){await expect(page.locator('#confirmContinueBtn')).toHaveText('Enlarge and add');await page.click('#confirmContinueBtn');}
    expect((await room(page)).objects.length).toBeGreaterThan(count);
  }
  await more(page);
  for(const [field,key,value] of [['CanvasWidth','width',4000],['CanvasHeight','height',3500],['GridSize','gridSize',32]]){
    const input=page.locator('#freeform'+field+'Input');
    await input.fill(String(value));await input.press('Tab');
    expect.soft((await room(page)).canvas[key],key).toBe(value);
  }
  for(const side of ['right','bottom','left','top']){
    await page.selectOption('#freeformFrontSideSelect',side);
    expect.soft((await room(page)).canvas.frontSide).toBe(side);
  }
  for(const [field,key] of Object.entries({Snap:'snap',SeatPassThrough:'allowSeatPassThrough',SeatOverlap:'allowSeatOverlapOnDrop',MagneticGuides:'magneticGuides'})){
    const button=page.locator('#freeform'+field+'Toggle');
    for(let i=0;i<2;i++){
      const prev=await button.isChecked();
      await button.click();
      expect.soft((await room(page)).canvas[key],key).toBe(!prev);
      if(await page.isVisible('#freeformAuditModal'))await page.click('#closeFreeformAuditBtn');
    }
  }
});
test('advanced layer order, grouping and ungrouping',async({page})=>{
  await fixture(page);
  await more(page);
  await page.click('#openFreeformWorkspaceBtn');
  await page.fill('#freeformGroupNameInput','Project');
  await page.click('#createFreeformGroupBtn');
  const group=(await room(page)).groups.find(g=>g.name==='Project');
  expect(group).toBeTruthy();
  expect.soft((await room(page)).objects.every(o=>o.groupId===group.id)).toBe(true);
  await page.selectOption('#freeformGroupSelect',group.id);
  await page.click('#selectFreeformGroupBtn');
  await page.click('#ungroupFreeformBtn',{timeout:2500});
  expect((await room(page)).groups).toHaveLength(0);
  const id=await page.evaluate(()=>{const id=state.freeformLayout.objects[1].id;selectFreeformObject(id);return id;});
  for(const [a,z] of [['forward',3],['backward',2],['back',1],['front',3]]){
    await page.click('[data-freeform-layer='+a+']');
    expect.soft((await room(page)).objects.find(o=>o.id===id).zIndex,a).toBe(z);
  }
});
test('align, distribute and match with either set of controls',async({page})=>{
  await fixture(page);
  await more(page);
  const original=await room(page);
  for(const inline of [true,false]){
    if(!inline)await page.click('#openFreeformWorkspaceBtn');
    const buttons=page.locator(inline?'[data-freeform-inline-arrange]':'[data-freeform-arrange]');
    expect(await buttons.count()).toBe(inline?8:10);
    for(let i=0;i<await buttons.count();i++){
      await page.evaluate(l=>{
        ClassroomEngine.commit(l,'reset test geometry',true);
        uiState.freeformSelectedObjectIds=new Set(l.objects.map(o=>o.id));
        updateFreeformSelectionVisuals();
      },original);
      const button=buttons.nth(i);
      await button.click({timeout:3000});
      const o=(await room(page)).objects;
      const values=o.map(r=>[r.x,r.x+r.width/2,r.x+r.width,r.y,r.y+r.height/2,r.y+r.height,r.x,r.y,r.width,r.height][i]);
      // Each successive fixture object is 10 units larger. Equal gaps therefore
      // put the third origin 10 units farther from the second than the second from the first.
      const diff=i===6||i===7?values[2]-2*values[1]+values[0]-10:Math.max(...values)-Math.min(...values);
      expect.soft(diff,inline+' '+i+' '+values).toBeCloseTo(0);
    }
  }
});
test('advanced inspector, quick groups, clean view and room audit',async({page})=>{
  await fixture(page);
  await page.click('#groupFreeformSelectionBtn');
  await page.fill('#classNameInput','Reading');
  await page.click('#saveClassNameBtn');
  await expect(page.locator('#lockFreeformGroupBtn')).toBeEnabled();
  for(const value of [true,false]){
    await page.click('#lockFreeformGroupBtn');
    expect((await room(page)).objects.every(o=>o.locked===value)).toBeTruthy();
  }
  await page.click('#ungroupFreeformSelectionInlineBtn');
  await page.evaluate(()=>selectFreeformObject(state.freeformLayout.objects[0].id));
  await page.click('#rotateFreeformObjectBtn');
  expect((await room(page)).objects[0].rotation).toBe(15);
  await more(page);
  if(await page.isChecked('#freeformSnapToggle'))await page.click('#freeformSnapToggle');
  for(const [field,value] of Object.entries({Width:160,Height:120,Rotation:30,X:280,Y:250})){
    await page.fill('#freeformInspector'+field,String(value));
    await page.click('#applyFreeformInspectorBtn');
    expect.soft((await room(page)).objects[0][field.toLowerCase()],field).toBeCloseTo(value);
  }
  for(const k of ['CleanView','MinimapInline']){
    const button=page.locator('#toggleFreeform'+k+'Btn');
    const check=()=>page.evaluate(k=>k==='CleanView'?document.body.classList.contains('freeform-clean-view'):state.freeformLayout.canvas.showMinimap,k);
    const start=await check();
    await button.click();expect.soft(await check(),k).toBe(!start);
    await button.click();expect.soft(await check(),k).toBe(start);
  }
  await page.click('#openFreeformAuditBtn');
  for(const id of ['refreshFreeformAuditBtn','resolveFreeformOverlapsBtn','clearFreeformAuditHighlightsBtn','closeFreeformAuditBtn'])await page.click('#'+id);
  await expect(page.locator('#freeformAuditModal')).toBeHidden();
});
test('advanced print and view settings, version history and clear',async({page})=>{
  await fixture(page);
  await more(page);
  await page.click('#openFreeformWorkspaceBtn');
  await page.click('#fitFreeformSelectionBtn');
  await page.click('#fitFreeformRoomBtn');
  await page.click('#resetFreeformViewBtn');
  expect((await room(page)).canvas.zoom).toBe(1);
  await page.click('#toggleFreeformMinimapBtn');
  await expect.soft(page.locator('#freeformShowMinimapToggle')).toBeChecked({checked:(await room(page)).canvas.showMinimap,timeout:500});
  for(const [size,orientation,scale] of [['a4','portrait','fit'],['legal','landscape','actual'],['letter','portrait','tile']]){
    await page.selectOption('#freeformPrintPageSize',size);
    await page.selectOption('#freeformPrintOrientation',orientation);
    await page.selectOption('#freeformPrintScaleMode',scale);
    await page.fill('#freeformPrintMargin','0.5');
    await page.check('#freeformShowPrintBoundariesToggle');
    await page.check('#freeformCropMarksToggle');
    await page.click('#applyFreeformPrintSettingsBtn');
    expect.soft((await room(page)).canvas).toMatchObject({printPageSize:size,printOrientation:orientation,printMargin:0.5,printScaleMode:scale,printCropMarks:true,showPrintBoundaries:true});
  }
  await page.fill('#roomVersionNameInput','Practice');
  await page.click('#saveRoomVersionBtn');
  await expect(page.locator('#roomHistoryList')).toContainText('Practice');
  await page.click('#closeFreeformWorkspaceBtn');
  await page.click('#freeformAdvancedTools summary');
  await page.click('#clearFreeformRoomBtn');
  await page.click('#confirmContinueBtn');
  expect((await room(page)).objects).toHaveLength(0);
  await more(page);
  await page.click('#openFreeformWorkspaceBtn');
  await page.locator('[data-restore-room-version]').first().click();
  expect((await room(page)).objects).toHaveLength(3);
  await page.locator('[data-delete-room-version]').first().click();
  await expect(page.locator('#roomHistoryList')).not.toContainText('Practice');
});
test('simple desk patterns, object properties, zone and history',async({page})=>{
  await fixture(page,false);
  const click=k=>cp(page,k).click();
  await click('kit-seat');
  await page.locator('#cpPaper').click();
  for(const [key,value] of Object.entries({Label:'Lab',W:200,H:140,Degrees:30}))await page.fill('#cp'+key,String(value));
  await page.selectOption('#cpHeight','high');
  await page.check('#cpADA');
  await click('update');
  expect((await room(page)).objects.at(-1)).toMatchObject({label:'Lab',width:200,height:140,rotation:30,surface:'high',accessible:true});
  for(const key of ['pin','pin','zone'])await click(key);
  await page.fill('#cpZone','North');
  await click('makeZone');
  expect((await room(page)).objects.at(-1).zoneIds.length).toBe(1);
  for(const key of ['copy','rotate','remove','undo','redo','clear'])await click(key);
  await click('deskSet');
  const patterns=await page.locator('#cpPattern option').evaluateAll(ns=>ns.map(n=>n.value));
  for(const [i,pattern] of patterns.entries()){
    if(i)await click('deskSet');
    const count=(await room(page)).objects.length;
    await page.selectOption('#cpPattern',pattern);
    await page.fill('#cpQuantity','4');await page.fill('#cpAngle','15');
    await page.selectOption('#cpGap',{index:i%4});
    await click('armSet');await page.locator('#cpPaper').click();
    expect((await room(page)).objects.length,pattern).toBe(count+4);
    await click('undo');
  }
});
test('advanced seat properties and assigned student lookup',async({page})=>{
  await setup(page,true);
  await page.evaluate(()=>{
    addStudent({firstName:'Test',id:'demo'});
    addGroup({name:'Test group',studentIds:['demo']});
    const layout=ClassroomEngine.template('rows');
    layout.zones=[normalizeZoneRecord({name:'Window'},0)];
    ClassroomEngine.commit(layout,'example',true);
    openFreeformSeatSettings(ClassroomEngine.seats(state.freeformLayout)[0].id);
  });
  const seat=async()=>(await room(page)).objects.find(o=>o.type==='seat');
  await page.selectOption('#seatEditStudentSelect','demo');
  await page.click('#seatEditAssignStudentBtn');
  expect((await seat()).assignedStudentId).toBe('demo');
  await page.click('#seatEditLockBtn');
  expect((await seat()).locked).toBe(true);
  await page.click('#seatEditLockBtn');
  for(const [kind,key] of [['Group','anchorGroupIds'],['Zone','zoneIds']]){
    await page.selectOption('#seatEdit'+kind+'Select',{index:1});
    await page.click('#seatEditAdd'+kind+'Btn');
    expect.soft((await seat())[key],kind).toHaveLength(1);
    await page.click('#seatEditClear'+kind+'sBtn');
    expect.soft((await seat())[key]).toHaveLength(0);
  }
  await page.click('#closeSeatEditBtn');
  await more(page);
  await page.click('#openFreeformWorkspaceBtn');
  await page.selectOption('#freeformFindStudentSelect','demo');
  await page.click('#findFreeformStudentBtn');
  const id=(await seat()).id;
  expect(await page.evaluate(id=>uiState.freeformSelectedObjectIds.has(id),id)).toBeTruthy();
  await page.click('#closeFreeformWorkspaceBtn');
  await page.evaluate(id=>openFreeformSeatSettings(id),id);
  await page.click('#seatEditClearStudentBtn');
  expect((await seat()).assignedStudentId).toBeFalsy();
  const types=await page.locator('#seatEditTypeSelect option').evaluateAll(ns=>ns.map(n=>n.value));
  for(const type of types){
    const target=await page.evaluate(()=>{
      const id=ClassroomEngine.seats(state.freeformLayout)[0].id;
      openFreeformSeatSettings(id);
      return id;
    });
    await page.selectOption('#seatEditTypeSelect',type);
    await page.click('#seatEditApplyTypeBtn');
    expect.soft((await room(page)).objects.find(o=>o.id===target)?.type,type).toBe(type);
    if(type!=='seat')await expect(page.locator('#seatEditModal')).toBeHidden();
  }
});
test('simple layout chooser, room tools, saved rooms and table options',async({page})=>{
  await setup(page,false);
  const click=k=>cp(page,k).click();
  for(const [kind,n] of Object.entries({empty:0,teams:24,rows:24,circle:16,mixed:24})){
    await click('templates');await click('layout-'+kind);
    expect((await room(page)).objects.filter(o=>o.type==='seat'),kind).toHaveLength(n);
    await page.evaluate(()=>Classroom.navigate('design'));
  }
  await page.locator('#cpPaper [data-kind=table]').first().click();
  await page.fill('#cpCapacity','3');await page.selectOption('#cpShape','round');await click('update');
  const table=(await room(page)).objects.find(o=>o.type==='table');
  expect(table.shape).toBe('round');
  expect((await room(page)).objects.filter(o=>o.tableRef===table.id&&o.type==='seat')).toHaveLength(3);
  await click('clear');
  await click('roomTools');await click('savedRooms');
  await page.fill('#roomTemplateNameInput','Trial');
  await page.click('#saveRoomTemplateBtn');
  await page.locator('[data-apply-room-template]').first().click();
  if(!await page.isVisible('#roomTemplateModal')){await click('roomTools');await click('savedRooms');}
  await page.locator('[data-delete-room-template]').first().click();
  await expect(page.locator('#roomTemplateList')).not.toContainText('Trial');
  await page.click('#closeRoomTemplateModalBtn');
  for(const [key,close] of [['audit','closeFreeformAuditBtn']]){
    await click('roomTools');await click(key);await page.click('#'+close);
  }
});
test('advanced toolbar mode switches, view controls and linked tools',async({page,isMobile})=>{
  await fixture(page);
  const pan=page.locator('#toggleFreeformPanBtn'),box=page.locator('#toggleFreeformMarqueeBtn');
  const options=async()=>{if(isMobile&&!await pan.isVisible())await page.click('#mobileLayoutOptionsBtn');};
  await box.click();
  await options();
  await expect(box).toHaveAttribute('aria-pressed','true');
  await pan.click();
  await options();
  await expect.soft(box).toHaveAttribute('aria-pressed','false',{timeout:700});
  await expect.soft(pan).toHaveAttribute('aria-pressed','true',{timeout:700});
  await box.click();
  await options();
  await expect.soft(pan).toHaveAttribute('aria-pressed','false',{timeout:700});
  if(isMobile)await expect.soft(page.locator('#mobileRoomPanBtn')).toHaveAttribute('aria-pressed','false',{timeout:700});
  await box.click();await options();
  await more(page);
  for(const [button,key] of [['openDigitalTwinV700Btn','digitalTwinV700'],['activityLayoutsV701ManageBtn','activityLayoutsV701'],['stationRotationsV702ManageBtn','stationRotationsV702'],['testingModeV703OpenBtn','testingModeV703']]){
    await page.click('#'+button);
    await page.click('#'+key+'CloseBtn');
  }
  if(isMobile)await page.click('#closeMobileLayoutToolsBtn');
  for(const id of ['studioArtToggle','hideUnassignedTitlesBtn','layoutNamesOnlyBtn']){
    const control=page.locator('#'+id);
    if(!await control.isVisible())continue;
    const pressed=await control.getAttribute('aria-pressed');
    await control.click();
    expect.soft(await control.getAttribute('aria-pressed'),id).not.toBe(pressed);
    await control.click();
  }
  for(const key of ['seatViewZoom','seatTextSize']){
    const slider=page.locator('#'+key+'Slider');
    if(!await slider.isVisible())continue;
    const before=await slider.inputValue();
    await slider.press('ArrowRight');
    expect(await slider.inputValue()).not.toBe(before);
    await expect(page.locator('#'+key+'Value')).toHaveText((await slider.inputValue())+'%');
  }
});
test('advanced switching of saved activity layouts and rotation plans',async({page})=>{
  await setup(page,true);
  await page.evaluate(()=>{
    addStudent({firstName:'Test',id:'demo'});
    const layout=ClassroomEngine.template('teams');
    ClassroomEngine.commit(layout,'stations',true);
    const stationIds=layout.objects.filter(o=>o.type==='table').slice(0,2).map(o=>o.id);
    for(const name of ['Reading','Science'])StationRotationsV702.createPlan({name,stationIds});
  });
  await more(page);
  async function cycle(id,store,active){
    const select=page.locator('#'+id+'QuickSelect');
    const keys=await select.locator('option').evaluateAll(ns=>ns.map(n=>n.value));
    expect(keys.length).toBeGreaterThan(1);
    for(const key of keys){
      await select.selectOption(key);
      expect((await room(page))[store][active]).toBe(key);
    }
  }
  await cycle('stationRotationsV702','stationRotations','activePlanId');
  await page.evaluate(()=>ActivityLayoutsV701.create('group',{name:'Work time'}));
  await cycle('activityLayoutsV701','activityLayouts','activeId');
});
test('advanced daily shortcuts, mobile action panel and reversible add',async({page,isMobile})=>{
  await fixture(page);
  if(isMobile){
    await page.click('#closeMobileLayoutToolsBtn');
    await page.click('#mobileCanvasFocusBtn');
    await page.click('#mobileCanvasFocusExitBtn');
    await page.click('#mobileMoreRoomActionsBtn');
  }
  const actions={todayModeBtn:'closeTodayModeBtn',openSeatingPlansBtn:'closeSeatingPlansBtn',globalSearchBtn:'closeGlobalSearchBtn',openRoomTemplatesBtn:'closeRoomTemplateModalBtn'};
  if(isMobile)Object.assign(actions,{openFreeformWorkspaceBtn:'closeFreeformWorkspaceBtn',openFreeformPresetsBtn:'closeFreeformPresetsBtn',openFreeformAuditBtn:'closeFreeformAuditBtn'});
  for(const [id,close] of Object.entries(actions)){
    const button=page.locator(isMobile?'[data-mobile-room-action-target='+id+']':'#'+id);
    if(isMobile&&!await button.isVisible())await page.click('#mobileMoreRoomActionsBtn');
    if(!isMobile&&!await button.isVisible())continue;
    await button.click();
    await page.click('#'+close);
  }
  if(isMobile){
    for(const key of ['hideUnassignedTitlesBtn','layoutNamesOnlyBtn']){
      if(!await page.isVisible('#mobileRoomActionsPanel'))await page.click('#mobileMoreRoomActionsBtn');
      const proxy=page.locator('[data-mobile-room-action-target='+key+']');
      const before=await proxy.getAttribute('aria-pressed');
      await proxy.click();
      await expect(proxy).not.toHaveAttribute('aria-pressed',before);
      await proxy.click();
    }
    await page.click('#closeMobileRoomActionsBtn');
    await page.click('#mobileLayoutOptionsBtn');
  }
  await page.click('#addFreeformObjectBtn');
  expect((await room(page)).objects).toHaveLength(4);
  await page.evaluate(()=>undoLastChange());
  expect((await room(page)).objects).toHaveLength(3);
  await page.evaluate(()=>redoLastChange());
  expect((await room(page)).objects).toHaveLength(4);
});
test('simple room tools launch the right dialog and return',async({page})=>{
  await fixture(page,false);
  const click=k=>cp(page,k).click();
  for(const [key,close] of [['roomSize','#cpRoomW'],['deskSet','#cpPattern'],['studio','#rsCancel'],['twin','#digitalTwinV700CloseBtn'],['activities','#activityLayoutsV701CloseBtn']]){
    await click('roomTools');
    await click(key);
    if(['roomSize','deskSet'].includes(key)){
      await expect(page.locator(close)).toBeVisible();
      await page.keyboard.press('Escape');
    }else await page.click(close);
  }
  await click('roomTools');await click('zones');
  await expect(page.locator('#classSetupZonesPanel')).toBeVisible();
  await page.evaluate(()=>Classroom.navigate('design'));
  await click('nav-chart');
  await expect(cp(page,'nav-design')).toBeVisible();
});
test('simple crowded room keeps the original layout on cancel and undo',async({page})=>{
  await setup(page,false);
  await cp(page,'templates').click();
  await cp(page,'layout-teams').click();
  await page.locator('#cpPaper [data-kind=table]').first().click();
  const start=await room(page);
  await cp(page,'copy').click();
  await page.click('#confirmCancelBtn');
  expect((await room(page)).objects).toEqual(start.objects);
  await cp(page,'copy').click();
  await page.click('#confirmContinueBtn');
  const result=await room(page);
  expect(result.objects.length).toBe(start.objects.length+5);
  expect(result.canvas.width).toBeGreaterThan(start.canvas.width);
  await cp(page,'undo').click();
  expect((await room(page)).canvas.width).toBe(start.canvas.width);
  expect((await room(page)).objects.length).toBe(start.objects.length);
});
