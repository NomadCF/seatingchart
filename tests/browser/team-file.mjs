// Two separate clients share only a simulated Drive file. Metadata changes
// advance the Drive version and ETag without changing the content checksum.
export async function connectTeam(a,b,data,{autosave=false}={}){
  const file={version:1,writes:0,viewer:false,data,props:{},blockedWrites:0};
  for (const [page,name] of [[a,'Robin'],[b,'Taylor']]) {
    await page.exposeFunction('driveRequest',({url,method,body,match})=>{
      if(url.includes('/about?'))return {user:{permissionId:name,displayName:name}};
      if(url.includes('alt=media'))return JSON.parse(file.data);
      if(method==='PATCH'){
        if(file.viewer && name==='Taylor'){
          file.blockedWrites++;
          throw Error('Read-only file was modified');
        }
        if(url.includes('/upload/')){
          if(match!=='"v'+file.version+'"')throw Error('412 revision no longer current');
          file.data=body.split('\r\n')[7];
          file.writes++;
        }else Object.assign(file.props,JSON.parse(body).appProperties);
        file.version++;
      }
      return {id:'file',shared:true,ownedByMe:name==='Robin',name:'Room',version:String(file.version),md5Checksum:'sum'+file.writes,
        headRevisionId:String(file.writes),appProperties:file.props,capabilities:{canEdit:!file.viewer||name==='Robin'}};
    });
    await page.evaluate(async autosave=>{
      uiState.googleDriveAccessToken='fake';
      uiState.googleDriveTokenExpiresAt=Date.now()+3600000;
      window.googleDriveFetch=async(url,{method,body,headers}={})=>{
        const meta=await window.driveRequest({url,method,body,match:headers?.['If-Match']});
        return Response.json(meta,{headers:meta.version?{ETag:'"v'+meta.version+'"'}:{}});
      };
      await loadGoogleDriveFileById({id:'file'},{direct:true});
      if (!autosave) uiState.pageSettings.autoSaveMinutes=0;
      Classroom.navigate('chart');
    },autosave);
  }
  return file;
}
