const WorkspaceOptions=(()=>{
  const key='classroom-display-11',reasons=new Map();
  function read(){
    try{return JSON.parse(safeStorageGet('localStorage',key)||'{}')||{};}catch{return {};}
  }
  function pins(){
    const saved=read().pins;
    if(!Array.isArray(saved))return [];
    // Older shortcuts to the setup overview now open the combined progress and roster checks.
    return [...new Set(saved.map(id=>id==='advanced-setup'?'section-review':id))].slice(0,6);
  }
  function apply(){
    const prefs=read();
    document.body.dataset.classroomView=['contrast','night','light'].includes(prefs.theme)?prefs.theme:'standard';
    document.body.classList.toggle('reduceMotion',!!prefs.motion);
  }
  function describe(snap,reason){
    reasons.set(hashString(snap),reason);
    if(reasons.size>120)reasons.delete(reasons.keys().next().value);
  }
  function open(){
    const prefs=read(),history=uiState.undoStack||[],chosen=pins();
    const tools=Classroom.tools().flatMap(([,items])=>items);
    const panel=ClassroomHome.panel('Workspace options',`<p>Appearance and shortcuts stay on this device. Drag the lower corner of a large dialog to resize it.</p>
      <div class="hubCards"><article><label>Workspace colors<select id="viewTheme"><option value="standard">Ocean blue</option><option value="light">Light</option><option value="night">Dark</option><option value="contrast">High contrast</option></select></label>
      <label><input type="checkbox" id="viewSimple" ${prefs.simple?'checked':''}> Compact navigation · Ctrl+K for more tools</label>
      <label><input id="viewMotion"  type="checkbox" ${prefs.motion?'checked':''}> Reduce motion</label>
      <button data-hub="saveLook">Save preferences</button>
      <details><summary>Teaching tools shortcuts · up to six</summary>
      ${tools.map(([id,name])=>'<label><input type="checkbox" data-pin="'+escapeHtml(id)+'" '+(chosen.includes(id)?'checked':'')+'>'+escapeHtml(name)+'</label>').join('')}</details></article>
      <article><h3>Recent edits on this device</h3><div class="hubBar"><button data-hub="undo" ${history.length?'':'disabled'}>Undo</button>
      <button data-hub="redo" ${uiState.redoStack?.length?'':'disabled'}>Redo</button></div>
      <ol>${history.slice(-12).reverse().map(v=>'<li>'+escapeHtml(reasons.get(hashString(v))||'Planner change')+'</li>').join('')}</ol>
      <p>Undo and redo affect the whole planner. Use Team activity to reverse an individual seat move.</p></article></div>`,a=>{
      if(a==='saveLook'){
        const pins=Array.from(panel.querySelectorAll('[data-pin]:checked'),n=>n.dataset.pin);
        if(pins.length>6)throw Error('Choose at most six shortcuts.');
        safeStorageSet('localStorage',key,JSON.stringify({pins,simple:el('viewSimple').checked,theme:el('viewTheme').value,motion:el('viewMotion').checked}));
        apply();Classroom.refresh();el('hubStatus').textContent='Preferences saved.';return;
      }
      if(!Classroom.available())throw Error('Return to teacher mode.');
      ClassroomHome.close();el(a+'Btn').click();open();
    });
    el('viewTheme').value=document.body.dataset.classroomView||'standard';
  }
  return {open,apply,pins,describe,simple:()=>!!read().simple};
})();
