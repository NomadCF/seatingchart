import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>Classroom.navigate('design'));
});
test('12.6 reusable cutouts survive encrypted exchange, grouping and undo',async({page})=>{
  await page.click('[data-cp=designer]');
  await page.fill('#itemName','Round opening');
  await page.click('[data-hub=addLayer]');
  await page.selectOption('#itemShape','Ellipse');
  await page.click('[data-hub=addLayer]');
  await page.fill('#layerw','23');
  await page.locator('#artBatch summary').click();
  for(const i of [0,1])await page.check('[data-pick="'+i+'"]');
  await page.click('[data-hub=batchCut]');
  await expect(page.locator('#itemCanvas mask')).toHaveCount(1);
  await page.click('[data-hub=saveDesign]');
  expect(await page.evaluate(async()=>{
    const key='an-art-library-test';
    const [v]=await DesignLibrary.unpack(await DesignLibrary.pack(state.customObjects,key),key);
    return v.design.art.layers.map(o=>[o.bundle,o.cut]);
  })).toEqual([[1,false],[1,true]]);
  await page.click('[data-cp=designer]');
  await page.locator('#artBatch summary').click();
  await page.selectOption('#artComponent','0');
  await page.click('[data-hub=component]');
  await expect(page.locator('#itemCanvas [mask]')).toHaveCount(1);
  await page.click('[data-hub=batchUngroup]');
  await expect(page.locator('#itemCanvas mask')).toHaveCount(0);
  await page.click('[data-hub=undoArt]');
  await expect(page.locator('#itemCanvas mask')).toHaveCount(1);
});

test('12.6 chair dragging, collision outline and rotating accessory anchors',async({page})=>{
  await page.click('[data-cp=designer]');
  await page.fill('#itemName','Anchor table');
  await page.selectOption('#itemKind','table');
  await page.locator('#chairSettings summary').click();
  const first=page.locator('#itemCanvas [data-place="0"]');
  await first.scrollIntoViewIfNeeded();
  const b=await first.boundingBox();
  await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
  await page.mouse.down();
  await page.mouse.move(b.x+b.width/2+10,b.y+b.height/2,{steps:4});
  await page.mouse.up();
  await expect(page.locator('[data-chair="0"][data-field=dx]')).not.toHaveValue('0');
  await page.locator('#artGeometry summary').click();
  await page.fill('#itemFootprint','0,0 100,100 100,0 0,100');
  await page.click('[data-hub=outline]');
  await expect(page.locator('#hubStatus')).toContainText('convex');
  await page.fill('#itemFootprint','0,0 100,0 50,100');
  await page.fill('#itemAnchors','120,50');
  await page.fill('#artScaleX','75');
  await page.click('[data-hub=outline]');
  await page.click('[data-hub=saveDesign]');
  expect(await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    const t=E.add(r,state.customObjects.at(-1).type,800,700,4,90);
    const o=normalizeFreeformLayout(r).objects.find(o=>o.id===t.id);
    const anchor=ItemDesigner.attachmentLocation(o,0),center=E.center(o);
    return [freeformFootprint(o).length,o.chairPlan[0].dx>0,Math.round(anchor.x-center.x),Math.round(anchor.y-center.y)===Math.round(.7*o.width),o.art.scaleX];
  })).toEqual([3,true,0,true,75]);
});

test('12.6 linked update previews and prior versions do not overwrite newer edits',async({page})=>{
  await page.click('[data-cp=designer]');
  await page.fill('#itemName','Corner plant');
  await page.fill('#itemW','122');
  await page.click('[data-hub=place]');
  await page.locator('#cpPaper').click({force:true});
  await page.click('[data-cp=clear]');
  await page.click('[data-cp=designer]');
  await page.selectOption('#itemLibrary','0');
  await page.fill('#itemW','144');
  await page.check('#artUpdate');
  await page.check('#artResize');
  await expect(page.locator('#artImpact')).toContainText('1 linked');
  await page.click('[data-hub=replace]');
  await expect(page.locator('#itemStudio')).toHaveCount(0);
  expect(await page.evaluate(()=>state.freeformLayout.objects.find(o=>o.designId).width)).toBe(144);
  await page.click('[data-cp=designer]');
  await page.selectOption('#itemLibrary','0');
  await page.locator('#artHistory summary').click();
  await page.click('[data-hub=version]');
  await expect(page.locator('#itemW')).toHaveValue('122');
  await page.evaluate(()=>{state.customObjects[0].label='Newer version';});
  await page.click('[data-hub=replace]');
  await expect(page.locator('#hubStatus')).toContainText('changed');
  expect(await page.evaluate(()=>state.customObjects[0].label)).toBe('Newer version');
});

test('12.6 an accessory snaps to the selected table point and undo releases it',async({page})=>{
  await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.template('empty');
    const table=E.add(r,'table',1180,780,3);
    table.attachmentPoints=[[150,50]];
    E.add(r,'plant',480,700);
    addStudent({firstName:'Rowan',id:'R'});
    E.chairs(r,table)[0].assignedStudentId='R';
    E.commit(r,'Table with attachment points',true);
    Classroom.navigate('design');
  });
  await page.locator('#cpPaper [data-kind=table]').click();
  await page.locator('[data-cp=addLink]:visible').first().click();
  await page.selectOption('#cpLinkPoint','0');
  await page.click('[data-cp=confirmLink]');
  await expect(page.locator('.cp-attached')).toHaveCount(1);
  expect(await page.evaluate(()=>{
    const E=ClassroomEngine,r=E.fresh(),plant=r.objects.find(o=>o.type==='plant'),table=E.tableOf(r,plant);
    const target=ItemDesigner.attachmentLocation(table,0),point=E.center(plant);
    const passenger=E.chairs(r,table)[0].assignedStudentId;
    undoLastChangeCore();
    const prior=E.fresh().objects.find(o=>o.type==='plant');
    return [point.x===target.x,point.y===target.y,passenger,!!prior.tableRef,E.center(prior).x];
  })).toEqual([true,true,'R',false,480]);
});
