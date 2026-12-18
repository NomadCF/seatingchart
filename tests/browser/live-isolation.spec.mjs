import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test('live updates and merges keep separate passwords and owner settings on legacy shared planners',async({page})=>{
  await ready(page);
  const password='synthetic team passphrase';
  await page.evaluate(async key=>{
    Classroom.navigate('chart');
    clearAutosaveSchedule();
    Object.assign(pageSettings(),{autoSaveMinutes:0,generatorSeed:'PERSONAL',seatTextScale:120});
    Object.assign(uiState,{googleDriveAccessToken:'fake',googleDriveTokenExpiresAt:Date.now()+3600000});
    const doc=JSON.parse(exportState('all',{commitIdentity:false}));
    doc.classes[0].students=[normalizeStudent({id:'example',firstName:'First',lastName:'Student'})];
    doc.pageSettings={generatorSeed:'OWNER',seatTextScale:80,preferredStorage:'browser',googleDriveFileId:'wrong-file'};
    doc.preferences={dismissedHintKeys:['OWNER-HINT']};
    const meta={id:'shared',name:'Shared.json',ownedByMe:false,shared:true,capabilities:{canEdit:true},appProperties:{}};
    const drive=window.fakeLegacy={doc,writes:0,personal:currentSessionEncryptionKey()};
    let revision=0;
    const update=text=>{drive.payload=text;meta.md5Checksum='sum'+(++revision);meta.version=String(revision);};
    drive.change=async(seed,first)=>{
      doc.pageSettings.generatorSeed=seed;
      if(first)doc.classes[0].students[0].firstName=first;
      update(await encryptTextWithSecret(await addBackupManifest(JSON.stringify(doc),'all'),key,'all'));
    };
    await drive.change('OWNER');
    window.googleDriveFetch=async(url,options={})=>{
      if(url.includes('/about?'))return Response.json({user:{displayName:'Other teacher',permissionId:'guest'}});
      if(url.includes('alt=media'))return new Response(drive.payload);
      if(!url.includes('/files/shared?'))throw Error('Unexpected Drive destination');
      if(options.method==='PATCH'){
        if(url.includes('/upload/')){
          update(options.body.split('\r\n')[7]);
          drive.writes++;
        }else Object.assign(meta.appProperties,JSON.parse(options.body).appProperties);
      }
      return Response.json(meta,{headers:{ETag:'"v'+revision+'"'}});
    };
    drive.open=loadGoogleDriveFileById(meta,{direct:true,live:true});
  },password);
  await page.fill('#encryptionKeyPromptInput',password);
  await page.click('#encryptionKeyContinueBtn');
  expect(await page.evaluate(()=>fakeLegacy.open)).toBe(true);
  const local=()=>page.evaluate(()=>[currentSessionEncryptionKey()===fakeLegacy.personal,
    pageSettings().generatorSeed,pageSettings().seatTextScale,loadDismissedHintKeys().has('OWNER-HINT'),
    googleDriveConfig().fileId,DrivePollingV66.isLive()]);
  const expected=[true,'PERSONAL',120,false,'shared',true];
  expect(await local()).toEqual(expected);
  await page.evaluate(async()=>{
    await fakeLegacy.change('UPDATED','Remote');
    await DrivePollingV66.checkNow();
  });
  await expect.poll(()=>page.evaluate(()=>state.students[0].firstName)).toBe('Remote');
  expect(await local()).toEqual(expected);
  // An owner's setting-only change must survive a subsequent guest upload.
  const save=await page.evaluate(async()=>{
    state.students[0].lastName='Local';
    await fakeLegacy.change('UPDATED-AGAIN');
    await DrivePollingV66.checkNow();
    return [SharedDriveCollaborationV64.matchesLocalBase(),await writeGoogleDriveSaveFile({reason:'auto',announce:false})];
  });
  expect(save).toEqual([false,true]);
  const checkRemote=()=>page.evaluate(async key=>{
    const envelope=JSON.parse(fakeLegacy.payload);
    const saved=JSON.parse(await decryptTextEnvelope(envelope,key));
    await verifyBackupManifest(saved);
    const pupil=saved.classes[0].students[0];
    return [fakeLegacy.writes,pupil.firstName,pupil.lastName,saved.pageSettings.generatorSeed,saved.pageSettings.seatTextScale,
      saved.preferences.dismissedHintKeys,JSON.stringify(saved).includes('PERSONAL')];
  },password);
  expect(await checkRemote()).toEqual([1,'Remote','Local','UPDATED-AGAIN',80,['OWNER-HINT'],false]);
  const merged=await page.evaluate(async key=>{
    state.students[0].lastName='Revised';
    const previous=JSON.parse(await decryptTextEnvelope(JSON.parse(fakeLegacy.payload),key));
    Object.assign(fakeLegacy.doc,previous);
    await fakeLegacy.change('AT-MERGE','Final');
    return SharedDriveCollaborationV64.mergeRemoteDriveChanges();
  },password);
  expect(merged).toBe(true);
  expect(await local()).toEqual(expected);
  expect(await checkRemote()).toEqual([2,'Final','Revised','AT-MERGE',80,['OWNER-HINT'],false]);
});
