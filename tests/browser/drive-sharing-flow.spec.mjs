import {test,expect} from '@playwright/test';
import {ready} from './ready.mjs';

test.beforeEach(async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    Classroom.navigate('share');
    clearAutosaveSchedule();
    window.google={accounts:{oauth2:{initTokenClient:options=>({
      requestAccessToken:()=>options.callback({access_token:'simulated',expires_in:3600})
    })}}};
    window.uploads=[];
    window.googleDriveFetch=async(url,opts={})=>{
      if(url.includes('/about?'))return Response.json({user:{permissionId:'abc',displayName:'Taylor',emailAddress:'taylor+class@example.org'}});
      if(url.includes('/upload/')){
        const parts=opts.body.split('\r\n');
        const meta=JSON.parse(parts[3]);
        uploads.push({meta,payload:JSON.parse(parts[7])});
        return Response.json({id:'new',name:meta.name,version:'1',md5Checksum:'abcd',capabilities:{canEdit:true}});
      }
      return Response.json({files:[{id:'folder'}]});
    };
  });
});

test('connecting storage immediately uploads encrypted classes with the Google address',async({page})=>{
  await page.evaluate(()=>openSaveSetupModal());
  await page.click('#saveSetupModal [data-save-menu-action=google-drive-connect]');
  await expect.poll(()=>page.evaluate(()=>googleDriveConfig().fileId)).toEqual('new');
  const uploads=await page.evaluate(()=>window.uploads);
  expect(uploads).toHaveLength(1);
  expect(uploads[0].meta.name).toContain('taylor+class@example.org');
  expect(uploads[0].payload.encrypted).toBe(true);
  expect(uploads[0].meta.parents).toEqual(['folder']);
});

test('every share card has a guide and opening an invitation avoids personal files and writes',async({page})=>{
  await expect(page.locator('.cp-main [data-cp=save]')).toHaveCount(0);
  expect(await page.evaluate(()=>{
    const steps=GuidedLearning.lessons.find(l=>l.id==='print-share').steps;
    return Array.from(document.querySelectorAll('.cp-main .cp-tile')).filter(b=>!steps.some(s=>s.selectors.some(x=>b.matches(x)))).map(b=>b.dataset.cp);
  })).toEqual([]);
  await expect(page.locator('[data-cp=drive-shared]')).toBeDisabled();
  await page.click('[data-cp=drive-connect]');
  await page.evaluate(()=>{window.listGoogleDriveSaveFiles=async()=>[
    {id:'mine',name:'Personal.json',ownedByMe:true},
    {id:'shared',name:'Invitation.json',ownedByMe:false,owners:[{displayName:'Casey'}]}];});
  await page.click('[data-cp=drive-shared]');
  await expect(page.locator('#driveSharedLink')).toBeVisible();
  await expect(page.locator('#googleDriveFileList')).toContainText('Invitation.json');
  await expect(page.locator('#googleDriveFileList')).not.toContainText('Personal.json');
  await expect(page.locator('#openGoogleDriveFileBtn')).toBeDisabled();
  expect(await page.evaluate(()=>uploads.length)).toBe(0);
});

test('one or all active class copies have independent passwords and exclude private records',async({page})=>{
  await page.evaluate(()=>{
    state.students=[normalizeStudent({id:'first',firstName:'Original'})];
    const other=createClassRecord('Period B');
    other.students=[normalizeStudent({id:'private-id',firstName:'Taylor',notesPrivate:'SECRETNOTE'})];
    other.teamLog=[{text:'SECRETLOG',author:'Sam'}];
    state.classes.push(other,{...createClassRecord('ARCHIVEDCLASS'),archived:true});
    persistActiveClass();
  });
  await page.click('[data-cp=drive-connect]');
  await page.click('[data-cp=drive-copy]');
  await page.selectOption('#driveCopyScope',{label:'Period B'});
  const password='separate team password';
  for(const key of ['browser regression secure classroom passphrase 2026',password,password]){
    if(await page.evaluate(()=>uploads.length))await page.selectOption('#driveCopyScope','all');
    await page.fill('#driveClassPassword',key);
    await page.fill('#driveClassConfirm',key);
    await page.click('#createDriveClassCopy');
    await expect(page.locator('#driveClassCopyResult')).toContainText(key===password?'Created':'separate password');
  }
  const result=await page.evaluate(async password=>{
    const copies=[];
    for(const {payload} of uploads){
      const doc=JSON.parse(await decryptTextEnvelope(payload,password));
      await verifyBackupManifest(doc);
      assertSupportedSaveDocument(doc);
      copies.push(doc.classes.map(c=>c.students[0].firstName));
      if(/SECRETNOTE|SECRETLOG|ARCHIVEDCLASS|private-id/.test(JSON.stringify(doc)))throw Error('Private field copied');
    }
    return [copies,googleDriveConfig().fileId,state.classes.length];
  },password);
  expect(result).toEqual([[['Taylor'],['Original','Taylor']],'',3]);
});

test('local and signed-in history records changes without storing note text or logging redraws',async({page})=>{
  const entries=await page.evaluate(()=>{
    renderAll();
    const log=activeClassRecord().teamLog,n=log.length;
    state.students.push(normalizeStudent({id:'demo',firstName:'Test'}));
    renderAll();
    Object.assign(uiState,{googleDriveUser:{displayName:'Taylor',permissionId:'abc'},googleDriveAccessToken:'fake',googleDriveTokenExpiresAt:Date.now()+3600000});
    state.students[0].notesPrivate='DO NOT LOG';
    renderAll();renderAll();
    return JSON.parse(exportState('current')).classes[0].teamLog.slice(n);
  });
  expect(entries).toHaveLength(2);
  expect(entries[0].author).toBe('This device');
  expect(entries[1].author).toBe('Taylor');
  expect(entries[1].text).toContain('notes');
  expect(JSON.stringify(entries)).not.toContain('DO NOT LOG');
  await page.click('[data-cp=team-log]');
  await expect(page.locator('#teamMessage')).toBeHidden();
  await page.fill('#teamSearch','Taylor');
  await expect(page.locator('#teamEntries article:visible')).toHaveCount(1);
});

test('failed first Drive upload preserves a browser backup and does not claim a linked file',async({page})=>{
  const result=await page.evaluate(async()=>{
    const send=window.googleDriveFetch;
    window.googleDriveFetch=async(url,opts)=>{
      if(url.includes('/upload/'))throw Error('Test upload denied');
      return send(url,opts);
    };
    const ok=await connectGoogleDriveFromUi();
    return [ok,googleDriveConfig().fileId,uiState.saveFallbackWarning];
  });
  expect(result.slice(0,2)).toEqual([false,'']);
  expect(result[2]).toContain('Saved an encrypted browser backup');
});

test('Work together checks every five seconds and shortens only the shared save delay',async({page})=>{
  await page.click('[data-cp=drive-connect]');
  const delays=await page.evaluate(()=>{
    const intervals=[],timeouts=[],interval=window.setInterval,timeout=window.setTimeout;
    updateGoogleDriveSettings({preferredStorage:'googleDrive',autoSaveMinutes:1,googleDriveFileId:'shared'},{persist:false});
    uiState.sharedDriveBaseFileId='shared';
    try{
      window.setInterval=(fn,ms)=>{intervals.push(ms);return interval(fn,ms);};
      window.setTimeout=(fn,ms)=>{timeouts.push(ms);return timeout(fn,ms);};
      DrivePollingV66.join({id:'shared',ownedByMe:false},true);
      uiState.autosaveDirtySince=Date.now();
      scheduleLinkedAutoSave();
      const active=timeouts.includes(2000);
      DrivePollingV66.leave();
      timeouts.length=0;
      scheduleLinkedAutoSave();
      return [intervals.includes(5000),active,timeouts.includes(5000)];
    }finally{
      clearAutosaveSchedule();
      window.setInterval=interval;window.setTimeout=timeout;
    }
  });
  expect(delays).toEqual([true,true,true]);
});
