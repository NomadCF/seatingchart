import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';
import {connectTeam} from './team-file.mjs';

test('two open team copies show people, seat assignments and furniture moves without manual saves or checks',async({browser,baseURL})=>{
  const a=await browser.newPage({baseURL});
  const b=await browser.newPage({baseURL});
  try{
    await Promise.all([ready(a),ready(b)]);
    const payload=await a.evaluate(async()=>{
      state.students=[normalizeStudent({id:'kid',firstName:'Simulated'})];
      const E=ClassroomEngine;
      E.commit(E.template('rows'),'Prepare seats',true);
      const doc=JSON.parse(exportState('current'));
      // Team copies intentionally omit activity stores and regenerate student IDs.
      await ClassPrivacy.restrict(doc.classes[0],'omit','','team');
      doc.activeClassId=doc.classes[0].id;
      return encryptText(await addBackupManifest(JSON.stringify(doc),'current'),'current');
    });
    const file=await connectTeam(a,b,payload,{autosave:true});
    const seat=page=>page.locator('#cpPaper [data-kind=seat]').first();
    const presence=page=>page.locator('#driveLivePresence');
    await expect(presence(a)).toBeVisible();
    await expect(presence(a)).toContainText('Taylor · viewing');
    await expect(presence(b)).toContainText('Robin · viewing');
    expect(file.writes).toBe(0);
    // An idle filter must not be mistaken for an unsaved student detail.
    await b.fill('#cpFilter','Sim');
    await a.locator('#cpList [data-pupil="0"]').click();
    await seat(a).click();
    await expect(b.locator('#cpList [data-pupil="0"] small')).toHaveText('#1',{timeout:20000});
    await expect(presence(b)).toContainText('Robin · editing');
    await expect(b.locator('#cpFilter')).toHaveValue('Sim');
    expect(file.writes).toBe(1);
    const saved=JSON.parse(file.data);
    await expect.poll(()=>b.evaluate(async()=>JSON.parse((await DriveRecovery.read('file')).payload).encryption.iv)).toBe(saved.encryption.iv);
    await b.evaluate(()=>Classroom.navigate('design'));
    await seat(b).click();
    const before=await seat(a).getAttribute('transform');
    await b.keyboard.press('ArrowRight');
    await expect(seat(b)).not.toHaveAttribute('transform',before);
    await expect(seat(a)).toHaveAttribute('transform',await seat(b).getAttribute('transform'),{timeout:20000});
    await expect(presence(a)).toContainText('Taylor · editing');
    expect(file.writes).toBe(2);
    expect(JSON.stringify(file.props)).not.toContain('Simulated');
    await expect(a.locator('#remoteDriveChangeBanner')).toBeHidden();
    await expect(b.locator('#remoteDriveChangeBanner')).toBeHidden();
    await b.evaluate(()=>DrivePollingV66.leave());
    await expect(presence(b)).toHaveCount(0);
  } finally {await Promise.all([a.close(),b.close()]);}
});

test('period switches preserve dirty edits and late Drive checks cannot affect another workspace',async({page})=>{
  await ready(page);
  const result=await page.evaluate(async()=>{
    state.classes.push(createClassRecord('Second period'));
    const [first,second]=state.classes;
    const file={id:'shared',shared:true,md5Checksum:'base',capabilities:{canEdit:true}};
    Object.assign(uiState,{googleDriveAccessToken:'fake',googleDriveTokenExpiresAt:Date.now()+3600000,
      googleDriveUser:{displayName:'Robin',permissionId:'owner'}});
    updateGoogleDriveSettings({preferredStorage:'googleDrive',googleDriveFileId:file.id,googleDriveRemoteMd5:'base'},{persist:false});
    const api=SharedDriveCollaborationV64;
    api.captureBaseFromCurrent(file.id);
    DrivePollingV66.join(file,true);
    switchClass(second.id);
    const clean=api.matchesLocalBase();
    state.students=[normalizeStudent({id:'kid',firstName:'Simulated'})];
    switchClass(first.id);
    const dirty=!api.matchesLocalBase();
    let release;
    window.googleDriveFetch=()=>new Promise(resolve=>{release=()=>resolve(Response.json({...file,capabilities:{canEdit:false}}));});
    const checking=DrivePollingV66.checkNow();
    DrivePollingV66.open();
    el('driveLiveEnabled').checked=false;
    el('saveDrivePollingBtn').click();
    const optedOut=!DriveWorkspaces.liveDefault(file);
    updateGoogleDriveSettings({googleDriveFileId:'other'},{persist:false});
    release();
    await checking;
    return {clean,dirty,optedOut,staleViewer:uiState.googleDriveAccessRole==='reader',staleStatus:!!el('driveLivePresence')};
  });
  expect(result).toEqual({clean:true,dirty:true,optedOut:true,staleViewer:false,staleStatus:false});
});
