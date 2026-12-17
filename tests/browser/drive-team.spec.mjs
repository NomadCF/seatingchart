import { test, expect } from '@playwright/test';
import { ready } from './ready.mjs';

test('authorized Drive classrooms, presence, incoming edits and conflicting changes', async ({page}) => {
  await ready(page);
  await page.evaluate(async () => {
    uiState.googleDriveAccessToken='simulated';
    uiState.googleDriveTokenExpiresAt=Date.now()+3600000;
    const file={id:'shared',name:'Period 2',ownedByMe:false,owners:[{displayName:'Robin'}],capabilities:{canEdit:true},
      modifiedTime:new Date().toISOString(),version:'2',md5Checksum:'a',headRevisionId:'r2',lastModifyingUser:{displayName:'Robin'},
      appProperties:{app:GOOGLE_DRIVE_APP_PROPERTY,kind:'current-save',dataSchemaVersion:'13',minimumReaderSchemaVersion:'13',cp8_123:Date.now()+'|chart|Robin'}};
    state.students=[normalizeStudent({id:'a',firstName:'Alex'})];
    const team=window.team={file, uploads:0, patches:[], payload:await exportPayload('all')};
    state.students=[];
    window.googleDriveFetch=async(url,options={})=>{
      if(url.includes('/about?'))return Response.json({user:{displayName:'Taylor',permissionId:'1234'}});
      if(url.includes('files?'))return Response.json({files:[file,{...file,id:'own',ownedByMe:true,name:'My class',owners:[]},{...file,id:'view',name:'Period 3',capabilities:{canEdit:false}}]});
      if(url.includes('alt=media'))return new Response(team.payload);
      if(url.includes('/upload/')){team.uploads++;return Response.json(file);}
      if(options.method==='PATCH'){team.patches.push(JSON.parse(options.body));Object.assign(file.appProperties,JSON.parse(options.body).appProperties);}
      return Response.json(file);
    };
    team.change=async(name)=>{
      const parsed=JSON.parse(await decryptTextEnvelope(JSON.parse(team.payload),currentSessionEncryptionKey()));
      parsed.classes[0].students[0].firstName=name;
      delete parsed.backupManifest;
      team.payload=await encryptText(await addBackupManifest(JSON.stringify(parsed),'all'),'all');
      file.md5Checksum+=name;
    };
    Classroom.navigate('share');
  });
  await page.locator('[data-cp=drive-files]').click();
  const list=page.locator('#googleDriveFileList');
  await expect(list).toContainText('My classrooms (1)');
  await expect(list).toContainText('Shared with me (2)');
  await expect(list).toContainText('View only');
  await page.locator('#googleDriveFileSearch').fill('robin');
  await expect(list.locator('input')).toHaveCount(2);
  await list.locator('input[value=shared]').check();
  await page.locator('#driveLiveOpen').check();
  await page.locator('#openGoogleDriveFileBtn').click();
  await expect.poll(()=>page.evaluate(()=>DrivePollingV66.isLive())).toBe(true);
  await expect.poll(()=>page.evaluate(()=>team.patches.length)).toBeGreaterThan(0);
  expect(await page.evaluate(()=>JSON.stringify(team.patches))).toContain('Taylor');
  await expect(page.locator('#driveTeamStatus')).toContainText('Robin');
  await page.evaluate(async()=>{await team.change('Morgan');await DrivePollingV66.checkNow();});
  expect(await page.evaluate(()=>({name:state.students[0].firstName, status:uiState.driveTeamStatus, uploads:team.uploads}))).toMatchObject({name:'Morgan',uploads:0});
  await page.evaluate(async()=>{state.students[0].firstName='Casey'; await team.change('Sam');await DrivePollingV66.checkNow();});
  await expect(page.locator('#remoteDriveChangeBanner')).toBeVisible();
  expect(await page.evaluate(()=>state.students[0].firstName)).toBe('Casey');
  await page.evaluate(async()=>{await writeGoogleDriveSaveFile({reason:'auto',announce:false});});
  expect(await page.evaluate(()=>team.uploads)).toBe(0);
  await page.evaluate(async()=>{await SharedDriveCollaborationV64.mergeRemoteDriveChanges();});
  await expect(page.locator('#driveMergeModal')).toBeVisible();
  await page.evaluate(async()=>{await team.change('Chris');});
  await page.locator('#commitDriveMergeBtn').click();
  await expect(page.locator('#driveMergeModal')).toBeHidden();
  expect(await page.evaluate(()=>team.uploads)).toBe(0);
});

test('making a team file leaves the original linked and excludes other classes and history', async ({page}) => {
  await ready(page);
  await page.evaluate(()=>{
    uiState.googleDriveAccessToken='simulated';
    uiState.googleDriveTokenExpiresAt=Date.now()+3600000;
    uiState.googleDriveUser={permissionId:'teacher',emailAddress:'teacher@example.org'};
    updateGoogleDriveSettings({googleDriveFileId:'personal',googleDriveFileName:'Personal.json'},{persist:false});
    state.classes.push(createClassRecord('Other private class'));
    state.students=[normalizeStudent({id:'123',firstName:'Demo'})];
    state.rosterArchive=[normalizeStudent({id:'345',firstName:'Archived'})];
    window.googleDriveFetch=async(url,options)=>{
      const parts=options.body.split('\r\n');
      window.upload={url,method:options.method,metadata:JSON.parse(parts[3]),payload:JSON.parse(parts[7])};
      return Response.json({id:'new',name:'New file'});
    };
    Classroom.navigate('share');
  });
  await page.locator('[data-cp=drive-team]').click();
  await page.locator('#driveClassCopy summary').click();
  const key='unique fictional team password';
  await page.locator('#driveClassPassword').fill(key);
  await page.locator('#driveClassConfirm').fill(key);
  await page.locator('#createDriveClassCopy').click();
  await expect(page.locator('#driveClassCopyResult')).toContainText('Created New file');
  const data=await page.evaluate(async key=>{
    const parsed=JSON.parse(await decryptTextEnvelope(upload.payload,key));
    await verifyBackupManifest(parsed);
    assertSupportedSaveDocument(parsed);
    return {original:googleDriveConfig().fileId, method:upload.method, count:parsed.classes.length, snapshots:parsed.appSnapshots,
      saved:parsed.classes[0].students[0].firstName,archive:parsed.classes[0].rosterArchive,settings:parsed.pageSettings,personal:state.classes.length};
  }, key);
  expect(data).toEqual({original:'personal',method:'POST',count:1,snapshots:[],saved:'Demo',archive:[],settings:{},personal:2});
});

test('two editors follow each other, merge independent edits and respect a downgrade to viewer', async ({browser, baseURL}) => {
  test.setTimeout(90000);
  const a=await browser.newPage({baseURL});
  const b=await browser.newPage({baseURL});
  try {
    await Promise.all([ready(a),ready(b)]);
    let data=await a.evaluate(async()=>{
      state.students=[normalizeStudent({id:'a.1',firstName:'Ada',lastName:'Gray'})];
      return exportPayload('all');
    });
    let version=1, writes=0, viewer=false;
    const props={};
    for (const [page,name] of [[a,'Robin'],[b,'Taylor']]) {
      await page.exposeFunction('driveRequest',({url,method,body,match})=>{
        if(url.includes('/about?'))return {user:{permissionId:name,displayName:name}};
        if(url.includes('alt=media'))return JSON.parse(data);
        if(method==='PATCH'){
          if(viewer && name==='Taylor')throw Error('Read-only file was modified');
          if(url.includes('/upload/')){
            if(match!=='"v'+version+'"')throw Error('412 revision no longer current');
            data=body.split('\r\n')[7];
            writes++;
          }else Object.assign(props,JSON.parse(body).appProperties);
          version++;
        }
        return {id:'file',ownedByMe:name==='Robin',name:'Room',version:String(version),md5Checksum:'sum'+writes,
          headRevisionId:String(writes),appProperties:props,capabilities:{canEdit:!viewer||name==='Robin'}};
      });
      await page.evaluate(async()=>{
        uiState.googleDriveAccessToken='fake';
        uiState.googleDriveTokenExpiresAt=Date.now()+3600000;
        window.googleDriveFetch=async(url,{method,body,headers}={})=>{
          const meta=await window.driveRequest({url,method,body,match:headers?.['If-Match']});
          return Response.json(meta,{headers:meta.version?{ETag:'"v'+meta.version+'"'}:{}});
        };
        await loadGoogleDriveFileById({id:'file'},{direct:true,live:true});
        uiState.pageSettings.autoSaveMinutes=0;
        Classroom.navigate('chart');
      });
    }
    await a.evaluate(()=>DrivePollingV66.checkNow());
    await b.evaluate(()=>DrivePollingV66.checkNow());
    await expect.poll(()=>b.evaluate(()=>uiState.driveTeamStatus)).toContain('Robin');
    expect(await a.evaluate(async()=>{
      state.students[0].firstName='Alex';
      return writeGoogleDriveSaveFile({reason:'auto'});
    })).toBe(true);
    await expect.poll(()=>b.evaluate(async()=>{await DrivePollingV66.checkNow();return state.students[0].firstName;})).toBe('Alex');
    await b.evaluate(()=>state.students[0].lastName='Brown');
    expect(await a.evaluate(async()=>{
      state.students[0].firstName='Morgan';
      return writeGoogleDriveSaveFile({reason:'auto'});
    })).toBe(true);
    expect(await b.evaluate(()=>SharedDriveCollaborationV64.mergeRemoteDriveChanges())).toBe(true);
    expect(writes).toBe(3);
    await expect.poll(()=>a.evaluate(async()=>{
      await DrivePollingV66.checkNow();
      return [state.students[0].firstName,state.students[0].lastName];
    })).toEqual(['Morgan','Brown']);
    // Both editors start with the same revision. Force overlapping save attempts.
    const results=await Promise.all([a,b].map((p,i)=>p.evaluate(async i=>{
      if(i)state.students[0].lastName='Blue'; else state.students[0].firstName='Jules';
      return writeGoogleDriveSaveFile({reason:'auto',announce:false});
    },i)));
    expect(results.filter(Boolean).length).toBeLessThanOrEqual(1);
    for (const p of [a,b]) {
      if(await p.evaluate(async()=>!!(await DriveRecovery.read('file'))?.pending)) {
        expect(await p.evaluate(()=>writeGoogleDriveSaveFile({reason:'auto',announce:false,reconcile:true}))).toBe(true);
      }
    }
    expect(await a.evaluate(async text=>{
      const cls=JSON.parse(await decryptTextEnvelope(JSON.parse(text),currentSessionEncryptionKey())).classes[0];
      return [cls.students[0].firstName,cls.students[0].lastName];
    },data)).toEqual(['Jules','Blue']);
    const beforeViewer=writes;
    viewer=true;
    await b.evaluate(()=>DrivePollingV66.checkNow());
    expect(await b.evaluate(()=>uiState.googleDriveAccessRole)).toBe('reader');
    expect(writes).toBe(beforeViewer);
  } finally { await Promise.all([a.close(),b.close()]); }
});

test('Drive sidebar stays compact and opens the full file details', async ({page}) => {
  await page.goto('/index.html');
  await page.fill('#welcomeEncryptionKeyInput','sample classroom password');
  await page.fill('#welcomeEncryptionKeyConfirmInput','sample classroom password');
  await page.click('#welcomeSecurityStartBtn');
  await page.click('[data-cp=sample]');
  const name='seating-chart-Class-1-current-encrypted-'+ 'long'.repeat(30)+'.json';
  await page.evaluate(fileName=>{
    Object.assign(pageSettings(),{preferredStorage:'googleDrive',googleDriveFileId:'example',googleDriveFileName:fileName});
    Object.assign(uiState,{googleDriveAccessToken:'simulated',googleDriveTokenExpiresAt:Date.now()+3600000,driveFileGroup:'My classrooms',driveSyncLabel:'Saved to Drive'});
    Classroom.navigate('students');
  },name);
  const button=page.locator('#driveTeamStatus');
  if (!await page.locator('#cpToolkit').isVisible()) await page.click('.cp-mast [data-cp=menu]');
  await expect(button).toBeVisible();
  await expect(button).toHaveText(/Saved to Drive/);
  expect(await button.evaluate(b=>b.offsetHeight)).toBeLessThanOrEqual(44);
  expect(await button.innerText()).toBe('Saved to Drive');
  await expect(button).toHaveCSS("display","grid");
  await button.click();
  await expect(page.locator('#driveTeamFile')).toContainText(name);
  await expect(page.locator('#driveTeamFile')).toContainText('My classrooms');
  expect(await page.locator('#driveTeamFile').evaluate(p=>p.scrollWidth<=p.clientWidth)).toBe(true);
  await page.click('#closeDrivePollingBtn');
  await expect(page.locator('#driveTeamFile')).toBeHidden();
});
