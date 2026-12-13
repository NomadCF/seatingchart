const DesignLibrary=(()=>{
  function check(){
    if(uiState.pageLocked||uiState.visibilityMode||!SharedDriveCollaborationV64.currentUserCanEdit('room'))throw Error('Room editing access required.');
  }
  async function pack(items,password){
    check();
    if(!SharedDriveCollaborationV64.currentUserCanEdit('share')||uiState.googleDriveCapabilities?.canCopy===false)throw Error('Sharing disabled.');
    if(!items.length||items.length>100)throw Error('Select 1–100 designs.');
    if(password.length<MIN_PASSWORD_LENGTH||password===currentSessionEncryptionKey())throw Error('Choose a different password of at least '+MIN_PASSWORD_LENGTH+' characters.');
    const designs=items.map(o=>({label:o.label,design:ItemDesigner.recipe(o.design)}));
    const payload=await encryptTextWithSecret(JSON.stringify({kind:'classroom-art-v1',designs}),password,'designs');
    if(new Blob([payload]).size>12000000)throw Error('Select fewer designs to stay below 12 MB.');
    return payload;
  }
  async function unpack(payload,password){
    check();
    if(!password||payload.length>12000000)throw Error('Choose an encrypted library under 12 MB and enter its password.');
    const envelope=JSON.parse(payload);
    if(!envelope.encrypted)throw Error('Select an encrypted library.');
    const data=JSON.parse(await decryptTextEnvelope(envelope,password));
    if(data.kind!=='classroom-art-v1'||!Array.isArray(data.designs)||!data.designs.length||data.designs.length>100)throw Error('Invalid design library.');
    return data.designs.map(o=>{
      const item=normalizeCustomObject({label:o?.label,design:o?.design,type:'custom-'+uid('art')});
      if(!item?.design)throw Error('Invalid design.');
      return item;
    });
  }
  function open(){
    check();
    const version=ClassroomState.stamp(),items=state.customObjects.filter(o=>o.design),esc=escapeHtml;
    let pending=[];
    const panel=ClassroomHome.panel('Design library',`
      <p>Only checked designs, including their names, text and images, leave this class. Review them before sharing.</p>
      <label>Library password<input type="password" autocomplete="new-password" id="libraryPassword"></label>
      <details><summary>Export designs (${items.length})</summary>
      ${items.map((o,i)=>'<label><input type="checkbox" data-art-index="'+i+'"> '+esc(o.label)+'</label>').join('')}
      <button data-hub="pack">Download encrypted library</button></details>
      <label>Open a library<input type="file" id="libraryFile" accept=".json"></label>
      <button data-hub="inspect">Preview import</button><p id="libraryPreview"></p>
      <button data-hub="importArt" hidden>Add new designs</button>`,async a=>{
        check();const password=el('libraryPassword').value;
        if(a==='pack'){
          const out=await pack([...panel.querySelectorAll('[data-art-index]:checked')].map(x=>items[x.dataset.artIndex]),password);
          if(panel.open&&!uiState.pageLocked)downloadText('design-library.json',out,'application/json');return;
        }
        if(a==='inspect'){
          pending=[];const file=el('libraryFile').files[0];
          if(!file||file.size>12000000)throw Error('Choose a library up to 12 MB.');
          const incoming=await unpack(await file.text(),password);
          if(!panel.open)return;
          pending=incoming;el('libraryPreview').textContent=incoming.map(x=>x.label).join(', ')+'. Existing names will be skipped.';
          panel.querySelector('[data-hub=importArt]').hidden=false;return;
        }
        ClassroomState.change(version,'room','Import designs',()=>{
          const labels=new Set(state.customObjects.map(x=>x.label.toLowerCase()));
          for(const o of pending)if(!labels.has(o.label.toLowerCase())){state.customObjects.push(o);labels.add(o.label.toLowerCase());}
        });
        ClassroomHome.close();
      });
    el('libraryFile').onchange=()=>{pending=[];el('libraryPreview').textContent='';panel.querySelector('[data-hub=importArt]').hidden=true;};
  }
  return {pack,unpack,open};
})();
