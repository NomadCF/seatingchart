import { test, expect } from '@playwright/test';
import { ready } from './ready.mjs';

test('Google Picker authorizes newly shared files without replacing the current classroom until Open', async ({page}) => {
  await ready(page);
  await page.evaluate(async () => {
    const file = {id:'new-shared',name:'Shared period',mimeType:'application/json',ownedByMe:false,
      owners:[{displayName:'Robin'}],capabilities:{canEdit:true},version:'1',md5Checksum:'base',
      appProperties:{app:GOOGLE_DRIVE_APP_PROPERTY,kind:'current-save',dataSchemaVersion:'13',minimumReaderSchemaVersion:'13'}};
    state.students=[normalizeStudent({id:'shared-student',firstName:'Shared pupil'})];
    const payload=await exportPayload('all');
    state.students=[normalizeStudent({id:'local-student',firstName:'Local pupil'})];
    uiState.googleDriveAccessToken='test-token';
    uiState.googleDriveTokenExpiresAt=Date.now()+3600000;
    const mock=window.pickerTest={views:[],args:{},authorized:false,downloads:0};
    window.googleDriveFetch=async(url,opts={})=>{
      if(url.includes('/about?'))return Response.json({user:{displayName:'Taylor',permissionId:'111'}});
      if(url.includes('files?'))return Response.json({files:mock.authorized?[file]:[]});
      if(url.includes('/wrong?'))return Response.json({...file,id:'wrong',appProperties:{app:'other-app'}});
      if(!mock.authorized)throw new Error('Not authorized');
      if(url.includes('alt=media')){mock.downloads++;return new Response(payload);}
      if(opts.method==='PATCH')return Response.json(file);
      return Response.json(file);
    };
    class View {
      constructor(id){this.options={id};}
      setMode(v){this.options.mode=v;return this;}
      setMimeTypes(v){this.options.mime=v;return this;}
      setIncludeFolders(v){this.options.folders=v;return this;}
      setSelectFolderEnabled(v){this.options.selectFolder=v;return this;}
      setOwnedByMe(v){this.options.owned=v;return this;}
      setEnableDrives(v){this.options.sharedDrives=v;return this;}
    }
    class Builder {
      setOAuthToken(v){mock.args.token=v;return this;}
      setDeveloperKey(v){mock.args.hasKey=/^AIza[\w-]{35}$/.test(v);return this;}
      setAppId(v){mock.args.appId=v;return this;}
      setOrigin(v){mock.args.origin=v;return this;}
      setTitle(){return this;}
      addView(v){mock.views.push(v.options);return this;}
      setCallback(v){mock.callback=v;return this;}
      build(){
        const bg=document.createElement('div');bg.className='picker-dialog-bg';
        const dialog=document.createElement('div');dialog.className='picker-dialog';
        bg.style.cssText='position:fixed;inset:0;z-index:1000';
        dialog.style.cssText='position:fixed;left:20px;top:20px;background:white;padding:12px;z-index:1001';
        for(const [label,id] of [['Cancel test picker','cancel'],['Select wrong file','wrong'],['Select shared file','new-shared']]){
          const btn=document.createElement('button');btn.textContent=label;dialog.appendChild(btn);
          btn.onclick=()=>{if(id==='new-shared')mock.authorized=true;mock.callback(id==='cancel'?{action:'cancel'}:{action:'picked',docs:[{id}]});};
        }
        return {setVisible(v){if(v){
          document.body.append(bg,dialog);
          // Google assigns its final classes after the hosts are inserted.
          setTimeout(()=>{bg.className='picker picker-dialog-bg';dialog.className='picker picker-dialog';},0);
        }else{bg.remove();dialog.remove();}},dispose(){bg.remove();dialog.remove();}};
      }
    }
    window.gapi={load(_lib,opts){opts.callback();}};
    window.google={picker:{DocsView:View,PickerBuilder:Builder,ViewId:{DOCS:'docs'},DocsViewMode:{LIST:'list'},Action:{PICKED:'picked',CANCEL:'cancel'}}};
    Classroom.navigate('share');
  });
  await page.locator('[data-cp=drive-files]').click();
  await expect(page.locator('#googleDriveFileList')).toContainText('No schema-compatible');
  const browse=page.locator('#drivePickerShared');
  await expect(browse).toBeVisible();
  await browse.click();
  const dialog=page.locator('.picker-dialog');
  await expect(dialog).toHaveClass(/(^| )picker /);
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(el=>!el.inert && +getComputedStyle(el).zIndex > +getComputedStyle(document.querySelector('#googleDriveFileModal')).zIndex)).toBe(true);
  expect(await page.evaluate(()=>pickerTest.args)).toEqual({token:'test-token',hasKey:true,appId:'288395515246',origin:locationOrigin(page)});
  expect(await page.evaluate(()=>pickerTest.views)).toEqual([
    {id:'docs',mode:'list',mime:'application/json',folders:true,selectFolder:false,owned:true},
    {id:'docs',mode:'list',mime:'application/json',folders:true,selectFolder:false,owned:false},
    {id:'docs',mode:'list',mime:'application/json',folders:true,selectFolder:false,sharedDrives:true}
  ]);
  await page.getByRole('button',{name:'Cancel test picker'}).click();
  await expect(page.locator('#googleDriveFileStatus')).toContainText('No file selected');
  await browse.click();
  await page.getByRole('button',{name:'Select wrong file'}).click();
  await expect(page.locator('#googleDriveFileStatus')).toContainText('Choose an encrypted Classroom Seating Planner save');
  await browse.click();
  await page.getByRole('button',{name:'Select shared file'}).click();
  await expect(page.locator('#googleDriveFileList')).toContainText('Shared with me (1)');
  await expect(page.locator('#googleDriveFileList input[value="new-shared"]')).toBeChecked();
  expect(await page.evaluate(()=>[state.students[0].firstName,pickerTest.downloads])).toEqual(['Local pupil',0]);
  await page.locator('#driveLiveOpen').check();
  await page.locator('#openGoogleDriveFileBtn').click();
  await expect.poll(()=>page.evaluate(()=>[googleDriveConfig().fileId,state.students[0].firstName,DrivePollingV66.isLive()])).toEqual(['new-shared','Shared pupil',true]);
});

function locationOrigin(page){return new URL(page.url()).origin;}

test('mismatched OAuth project disables Picker but does not disable Drive', async ({page})=>{
  await ready(page);
  expect(await page.evaluate(()=>{
    const original=googleDriveConfig;
    window.googleDriveConfig=()=>({...original(),clientId:'999999999999-example.apps.googleusercontent.com'});
    return {picker:googlePickerConfigurationStatus(),drive:googleDriveConfigured()};
  })).toMatchObject({picker:{ready:false,missing:['OAuth client from the Picker Cloud project']},drive:true});
});

test('Picker can be stopped and retried after stalled loading and delayed dialog classes', async({page})=>{
  await ready(page);
  await page.evaluate(()=>{
    uiState.googleDriveAccessToken='test-token';
    uiState.googleDriveTokenExpiresAt=Date.now()+3600000;
    window.googleDriveFetch=async()=>Response.json({files:[]});
    window.gapi={load(){}};
    Classroom.navigate('share');
  });
  await page.locator('[data-cp=drive-files]').click();
  const browse=page.locator('#drivePickerShared');
  await browse.click();
  await page.click('#drivePickerStop');
  await expect(browse).toBeEnabled();
  await page.evaluate(()=>{
    window.gapi.load=(_name,opts)=>opts.callback();
    class View{
      setMode(){return this} setMimeTypes(){return this} setIncludeFolders(){return this}
      setSelectFolderEnabled(){return this} setOwnedByMe(){return this} setEnableDrives(){return this}
    }
    class Builder{
      setOAuthToken(){return this} setDeveloperKey(){return this} setAppId(){return this}
      setOrigin(){return this} setTitle(){return this} addView(){return this}
      setCallback(fn){this.callback=fn;return this}
      build(){
        const host=document.createElement('button');
        host.style.cssText='position:fixed;left:30px;top:30px;z-index:1001';
        host.textContent='Cancel delayed picker';
        host.onclick=()=>this.callback({action:'cancel'});
        return {setVisible(show){
          if(!show)return host.remove();
          if(window.stall)return;
          document.body.append(host);
          setTimeout(()=>host.className='picker picker-dialog',40);
        }};
      }
    }
    window.google={picker:{DocsView:View,PickerBuilder:Builder,ViewId:{DOCS:'docs'},DocsViewMode:{LIST:'list'},Action:{CANCEL:'cancel',PICKED:'picked'}}};
    window.stall=true;
  });
  await page.clock.install();
  await browse.click();
  await expect(page.locator('#googleDriveFileStatus')).toContainText('Opening Google Drive');
  await page.clock.fastForward(16500);
  await expect(page.locator('#googleDriveFileStatus')).toContainText('did not appear');
  await expect(browse).toBeEnabled();
  await page.evaluate(()=>window.stall=false);
  await browse.click();
  await page.locator('.picker-dialog').click({timeout:5000});
  await expect(browse).toBeEnabled();
  await expect(page.locator('#drivePickerStop')).toBeHidden();
});
