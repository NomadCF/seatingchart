import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test('starter desks fill the room evenly with an open center aisle',async({page})=>{
  await ready(page);
  await page.evaluate(()=>Classroom.navigate('design'));
  await expect(page.locator('#cpPaper [data-kind=seat]')).toHaveCount(30);
  const result=await page.evaluate(()=>{
    const room=ClassroomEngine.fresh();
    const {width,height}=room.canvas;
    const desks=room.objects.filter(o=>o.type==='seat');
    const box=StudioModel.bounds(desks);
    const columns=[...new Set(desks.map(o=>o.x))].sort((a,b)=>a-b);
    return {
      occupiedWidth:box.width/width,occupiedHeight:box.height/height,
      centered:box.x===width/2 && box.y===height/2,
      openAisle:columns[3]-columns[2]>columns[1]-columns[0],
      rows:new Set(desks.map(o=>o.y)).size,columns:columns.length,
      cells:new Set(desks.map(o=>o.cellKey)).size,conflicts:ClassroomEngine.hits(room).size
    };
  });
  expect(result.occupiedWidth).toBeGreaterThan(.8);
  expect(result.occupiedHeight).toBeGreaterThan(.8);
  expect(result).toMatchObject({centered:true,openAisle:true,rows:5,columns:6,cells:30,conflicts:0});
});

test('only an untouched starter grid is recentered when reopening a saved class',async({page})=>{
  await ready(page);
  const result=await page.evaluate(()=>{
    const legacy=normalizeFreeformLayout({
      pendingLayout:true,canvas:{width:2800,height:1800,roomArt:true},
      objects:createFreeformObjectsFromGrid()
    });
    function reopen(name,edit){
      const cls=createClassRecord(name);
      cls.cells=deepClone(state.cells);
      cls.freeformLayout=deepClone(legacy);
      edit(cls.freeformLayout,cls.freeformLayout.objects[0],cls);
      state.classes.push(cls);
      applyClassToState(cls.id);
      persistActiveClass();
      applyClassToState(cls.id);
      const {objects,canvas}=state.freeformLayout;
      return [canvas.width,objects[0].x,objects[0].assignedStudentId,objects[0].locked];
    }
    return {
      empty:reopen('Earlier default',()=>{}),
      moved:reopen('My design',(_,desk)=>{desk.x+=19;}),
      saved:reopen('Chosen layout',layout=>{layout.pendingLayout=false;}),
      measured:reopen('Measured',layout=>{layout.physicalRoom.enabled=true;}),
      occupied:reopen('Class with a seating plan',(_,desk,cls)=>{
        cls.students=[normalizeStudent({id:'student1',firstName:'Sam'})];
        desk.assignedStudentId='student1';
        desk.locked=true;
      })
    };
  });
  expect(result.empty[0]).toBeLessThan(2800);
  expect(result.empty[1]).toBeGreaterThan(40);
  expect(result.moved).toEqual([2800,59,null,false]);
  expect(result.saved).toEqual([2800,40,null,false]);
  expect(result.measured).toEqual([2800,40,null,false]);
  expect(result.occupied).toEqual([2800,40,'student1',true]);
});
