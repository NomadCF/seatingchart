import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    Classroom.navigate('design');
    const room=ClassroomEngine.template('empty');
    Object.assign(room.canvas,{width:1000,height:1000,snap:false});
    room.physicalRoom=normalizePhysicalRoomRecord({enabled:true,width:10,height:10,unit:'m'});
    room.objects=[
      {type:'seat',id:'desk',x:700,y:720,width:180,height:120},
      {type:'door',id:'entrance',x:40,y:0,width:170,height:170},
      {type:'wall',id:'divider',x:0,y:460,width:1000,height:30},
      {type:'board',id:'teaching',x:700,y:5,width:200,height:35}
    ].map(normalizeFreeformObject);
    ClassroomEngine.commit(room,'Measured test room',true);
  });
});

test('12.5.0 physical routes respect passages, eye height, obstruction and routes to a selected desk',async({page})=>{
  expect(await page.evaluate(()=>{
    const room=ClassroomEngine.fresh();
    const review=()=>{
      const path=RoomClearance.routes(room,80);
      const view=RoomClearance.views(path.items,path.items[3],110)[0];
      return [path.trace(path.targets[0]).length>0,!!view.blocked];
    };
    const all=[review()];
    room.objects[2].width=950;
    all.push(review());
    room.objects[2].heightCm=95;
    all.push(review());
    room.objects[2].width=650;
    all.push(review());
    room.objects[1].width=75;
    all.push(review());
    return all;
  })).toEqual([[false,true],[false,true],[false,false],[true,false],[false,false]]);
  await page.evaluate(()=>RoomClearance.open());
  await page.selectOption('#clearBoard','3');
  await page.click('[data-hub=check]');
  await expect(page.locator('#clearPlan')).toContainText('No route found');
  await expect(page.locator('#clearPlan')).toContainText('View obstructed');
  await page.selectOption('#clearUnit','in');
  await page.click('[data-hub=check]');
  await expect(page.locator('#clearPlan')).toContainText('No route found');
});

test('12.5.0 custom collision outlines and mirrored door swings survive room-only normalization',async({page})=>{
  expect(await page.evaluate(()=>{
    const room=ClassroomEngine.fresh();
    const item=normalizeFreeformObject({type:'plant',x:174,y:132,width:30,height:30});
    room.objects.push(item);
    const issue=layout=>RoomClearance.routes(layout,65).doors[0].issue.includes('Swing');
    const normal=issue(room);
    room.objects[1].doorHinge='right';
    const copy=roomOnlyFreeformLayout(room);
    const shape=normalizeFreeformObject({type:'table',x:0,y:0,width:240,height:190,footprint:[[0,0],[100,0],[0,100]]});
    return [normal,issue(copy),copy.objects[1].doorHinge,StudioModel.conflicts([shape,item]).size,
      StudioModel.conflicts([{...shape,footprint:[]},item]).size];
  })).toEqual([false,true,'right',0,2]);
});

test('12.5.0 draft distribution has a reversible preview and preserves assignments',async({page})=>{
  await page.evaluate(()=>{
    const room=ClassroomEngine.fresh();
    const pieces=[150,390,850].map((x,i)=>({...StudioModel.make('seat',x,700),id:'desk-'+i}));
    addStudent({id:'seated',firstName:'Sample'});
    pieces[0].assignedStudentId='seated';
    room.objects=pieces;ClassroomEngine.commit(room,'Draft distribution test',true);
    RoomStudio.open('build');
  });
  const action=name=>page.locator('#roomStudio [data-do="'+name+'"]').click();
  await action('all');
  await page.selectOption('#rsAlign','distribute-horizontal');
  await action('align');
  await expect(page.locator('#rsImpact')).toContainText('1 furniture changes');
  await action('undo');
  await expect(page.locator('#rsImpact')).toBeHidden();
  await action('redo');
  await action('apply');
  await expect(page.locator('#roomStudio')).toHaveCount(0);
  expect(await page.evaluate(()=>{
    const seats=ClassroomEngine.seats(ClassroomEngine.fresh());
    return [StudioModel.center(seats[1]).x,seats[0].assignedStudentId];
  })).toEqual([500,'seated']);
});
