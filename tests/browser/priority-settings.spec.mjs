import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    addStudent({id:'ivy',firstName:'Ivy',schoolId:'PRIV-123',notesPrivate:'PRIVATE-NOTE'});
    const E=ClassroomEngine,layout=E.template('rows');
    E.seats(layout).at(-1).assignedStudentId='ivy';
    E.commit(layout,'Prepare test room',true);
    state.classes.push(createClassRecord('Second period'));
    Classroom.navigate('chart');
  });
});

async function seatOptions(page){
  await page.click('.cp-heading [data-cp=seatTools]');
  await page.click('#cpPopover [data-cp=needOrder]');
  await expect(page.locator('#hubTitle')).toHaveText('Seating priorities');
}

test('Seating priorities preview a class-only change, preserve seats and support undo and reset',async({page})=>{
  const seats=()=>page.evaluate(()=>ClassroomEngine.seats(state.freeformLayout).map(s=>[s.id,s.assignedStudentId]));
  const before=await seats(),signature=await page.evaluate(()=>seatingInputSignature());
  await seatOptions(page);
  const save=page.locator('[data-hub=saveOrder]');
  await expect(save).toBeDisabled();
  await expect(page.getByRole('button',{name:'Move Near the teacher up'})).toBeDisabled();
  const up=page.getByRole('button',{name:'Move Left or right side up'});
  await up.focus();
  for(let i=0;i<7;i++)await page.keyboard.press('Enter');
  await expect(page.getByRole('button',{name:'Move Left or right side down'})).toBeFocused();
  await expect(page.locator('#needOrderPreview')).toContainText('“Left or right side” takes priority over “Near the teacher”');
  expect(await page.evaluate(()=>NeedPriority.order()[0])).toBe('nearTeacher');
  expect(await page.locator('#classroomHub').evaluate(n=>n.scrollWidth-n.clientWidth)).toBeLessThanOrEqual(2);
  await save.click();
  await expect(page.locator('#classroomHub')).toHaveCount(0);
  expect(await page.evaluate(()=>state.classes.map(cls=>cls.needPriority[0]))).toEqual(['side','nearTeacher']);
  expect(await page.evaluate(()=>seatingInputSignature())).not.toEqual(signature);
  expect(await seats()).toEqual(before);
  await page.click('.cp-heading [data-cp=undo]');
  expect(await page.evaluate(()=>NeedPriority.order()[0])).toBe('nearTeacher');
  await page.click('.cp-heading [data-cp=redo]');
  await seatOptions(page);
  await expect(page.locator('#needOrderList strong').first()).toHaveText('Left or right side');
  await page.click('[data-hub=resetOrder]');
  await save.click();
  expect(await page.evaluate(()=>NeedPriority.order()[0])).toBe('nearTeacher');
  expect(await seats()).toEqual(before);
});

test('Today search opens priorities and encrypted saves and sanitized Drive copies retain only known preference keys',async({page})=>{
  if(!await page.locator('#cpToolkit').isVisible())await page.click('.cp-mast [data-cp=menu]');
  await page.click('#cpToolkit');
  await page.fill('#cpToolSearch','needs priority');
  await page.click('#cpToolList [data-cp=needOrder]');
  await page.getByRole('button',{name:'Move Prefer the front up'}).click();
  await page.click('[data-hub=saveOrder]');
  expect(await page.evaluate(async()=>{
    const {parsed}=await parseSupportedPayloadText(await exportPayload('all'));
    const cls=parsed.classes.find(c=>c.id===state.activeClassId);
    const initial=normalizeClassRecord(cls).needPriority;
    cls.needPriority.push('front','UNKNOWN-KEY');
    const clean=await ClassPrivacy.restrict(cls,'omit');
    return [initial[0],new Set(initial).size,JSON.stringify(clean.needPriority)===JSON.stringify(initial),
      /PRIVATE-NOTE|PRIV-123|UNKNOWN-KEY/.test(JSON.stringify(clean)),normalizeClassRecord({}).needPriority[0]];
  })).toEqual(['front',8,true,false,'nearTeacher']);
});

test('Stale or read-only priority drafts cannot overwrite the classroom',async({page})=>{
  await seatOptions(page);
  await page.getByRole('button',{name:'Move Near the teacher down'}).click();
  await page.evaluate(()=>{uiState.googleDriveAccessRole='reader';});
  await page.click('[data-hub=saveOrder]');
  await expect(page.locator('#hubStatus')).toContainText('editable classroom');
  expect(await page.evaluate(()=>NeedPriority.order()[0])).toBe('nearTeacher');
  await page.evaluate(()=>{
    uiState.googleDriveAccessRole='writer';
    activeClassRecord().needPriority=NeedPriority.normalize(['side']);
  });
  await page.click('[data-hub=saveOrder]');
  await expect(page.locator('#hubStatus')).toContainText('Classroom changed');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Discard',exact:true}).click();
  expect(await page.evaluate(()=>NeedPriority.order()[0])).toBe('side');
});

test('Drive describes changed priorities and fill order and shows both alternatives during conflict review',async({page})=>{
  await page.evaluate(async()=>{
    const file={id:'orders',name:'Room',ownedByMe:false,capabilities:{canEdit:true},version:'2',md5Checksum:'updated',appProperties:{}};
    uiState.googleDriveAccessToken='simulated';
    uiState.googleDriveTokenExpiresAt=Date.now()+3600000;
    updateGoogleDriveSettings({googleDriveFileId:file.id,googleDriveRemoteMd5:'original'},{persist:false});
    SharedDriveCollaborationV64.captureBaseDocument(exportState('all'),file.id);
    activeClassRecord().needPriority=NeedPriority.normalize(['side']);
    activeClassRecord().fillOrder='alternate';
    const payload=await exportPayload('all');
    activeClassRecord().needPriority=NeedPriority.normalize(['front']);
    activeClassRecord().fillOrder='front';
    window.googleDriveFetch=async url=>{
      if(url.includes('/about?'))return Response.json({user:{displayName:'Taylor',permissionId:'111'}});
      if(url.includes('alt=media'))return new Response(payload);
      return Response.json(file);
    };
    await DrivePollingV66.checkNow();
  });
  await expect(page.locator('#remoteDriveChangeText')).toContainText('seating priorities');
  await expect(page.locator('#remoteDriveChangeText')).toContainText('seat fill order');
  await page.evaluate(()=>SharedDriveCollaborationV64.mergeRemoteDriveChanges());
  const conflict=page.locator('.drive-merge-conflict').filter({hasText:'Seating priorities'});
  await expect(conflict).toContainText('Original · Near the teacher → Prefer the front');
  await expect(conflict).toContainText('Mine · Prefer the front → Near the teacher');
  await expect(conflict).toContainText('Drive · Left or right side → Near the teacher');
  const fill=page.locator('.drive-merge-conflict').filter({hasText:'Seat fill order'});
  await expect(fill).toContainText('Original · Random');
  await expect(fill).toContainText('Mine · Front to back');
  await expect(fill).toContainText('Drive · Every other seat');
  expect(await page.evaluate(()=>FillOrder.current())).toBe('front');
  expect(await page.evaluate(()=>NeedPriority.order()[0])).toBe('front');
});
