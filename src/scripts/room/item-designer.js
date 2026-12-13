// Only structured geometry is stored. No user-supplied SVG markup or references.
const ItemDesigner=(()=>{
  const shapes=['Rectangle','Ellipse','Triangle','Diamond','Line','Star','Leaf','Freehand','Text','Curve'];
  const iconType=kind=>typeof kind==='string'&&kind.startsWith('icon-')&&Object.hasOwn(StudioModel.catalog,kind.slice(5))?kind.slice(5):'';
  const number=(v,min,max,fallback)=>Number.isFinite(+v)?Math.min(max,Math.max(min,+v)):fallback;
  const color=v=>/^#[a-f0-9]{6}$/i.test(String(v))?String(v):'#397cba';
  const raster=value=>typeof value==='string'&&value.length<60000&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(value)?value:'';
  const parts=/<(rect|ellipse|circle|path|polygon|line)\b[^>]*>/g;
  const paint=value=>['oak','blue','marine','glass','grain'].includes(value)?'url(#cf'+value+')':color(value);
  let maskSerial=0;
  // Collision detection uses the separating axis theorem on convex polygons.
  // Check every edge against the other vertices to rule out crossed polygons too.
  function footprint(points){
    if(!Array.isArray(points)||points.length<3||points.length>16||
      points.some(p=>!Array.isArray(p)||p.length!==2||p.some(n=>!Number.isFinite(n)||n<0||n>100)))return [];
    let sign=0;
    for(const [i,[x,y]] of points.entries()){
      const j=(i+1)%points.length,[u,v]=points[j];
      for(const [k,[a,b]] of points.entries()){
        if(k===i||k===j)continue;
        const side=Math.sign((u-x)*(b-y)-(v-y)*(a-x));
        if(!side||sign&&sign!==side)return [];
        sign=side;
      }
    }
    return points.map(p=>[...p]);
  }
  function attachmentLocation(table,index){
    const point=table.attachmentPoints?.[index];
    if(!point)throw Error('Review the selected attachment point.');
    const angle=table.rotation*Math.PI/180,c=StudioModel.center(table);
    const dx=table.width*(point[0]-50)/100,dy=table.height*(point[1]-50)/100;
    return {x:c.x+dx*Math.cos(angle)-dy*Math.sin(angle),y:c.y+dx*Math.sin(angle)+dy*Math.cos(angle)};
  }
  function art(source){
    return {parts:Object.fromEntries(Object.entries(source?.parts||{}).filter(([k])=>/^\d{1,3}$/.test(k)).slice(0,256).map(([k,v])=>[k,v==='hide'?'hide':color(v)])),
      base:source?.base!==false,tint:source?.tint?color(source.tint):'',
      scaleX:number(source?.scaleX,10,100,100),scaleY:number(source?.scaleY,10,100,100),
      layers:(Array.isArray(source?.layers)?source.layers:[]).slice(0,40).map(p=>({
        ...(p?.kind==='Image'&&raster(p.src)?{src:p.src}:{}),
        material:['oak','blue','marine','glass','grain'].includes(p?.material)?p.material:'',
        kind:p?.kind==='Image'&&raster(p.src)?'Image':shapes.includes(p?.kind)||iconType(p?.kind)?p.kind:'Rectangle',fill:color(p?.fill),
        x:number(p?.x,0,100,50),y:number(p?.y,0,100,50),w:number(p?.w,1,100,40),h:number(p?.h,1,100,40),
        bundle:Number.isInteger(p?.bundle)&&p.bundle>0&&p.bundle<=40?p.bundle:0,cut:p?.cut===true,
        locked:p?.locked===true,hidden:p?.hidden===true,pivotX:number(p?.pivotX,-50,50,0),pivotY:number(p?.pivotY,-50,50,0),
        text:String(p?.text||'Text').slice(0,60),opacity:number(p?.opacity,5,100,100),vertical:p?.vertical===true,
        flip:p?.flip===true,points:['Freehand','Curve'].includes(p?.kind)&&Array.isArray(p.points)?p.points.slice(0,256).map(pt=>[0,1].map(i=>Math.round(number(pt?.[i],-50,50,0)))):[],
        angle:number(p?.angle,-360,360,0),radius:number(p?.radius,0,50,8)
      }))};
  }
  function furnitureData(raw){
    return {heightCm:number(raw?.heightCm,0,400,0),
      footprint:footprint(raw?.footprint),
      attachmentPoints:(Array.isArray(raw?.attachmentPoints)?raw.attachmentPoints:[]).slice(0,8)
        .filter(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=-200&&n<=300)).map(p=>[...p]),
      chairPlan:(Array.isArray(raw?.chairPlan)?raw.chairPlan:[]).slice(0,16).map(p=>({
        dx:number(p?.dx,-1000,1000,0),dy:number(p?.dy,-1000,1000,0),turn:number(p?.turn,-360,360,0),accessible:p?.accessible===true
      }))};
  }
  function recipe(raw){
    const kind=Object.hasOwn(StudioModel.catalog,raw?.kind)?raw.kind:'plant';
    const [,w,h]=StudioModel.catalog[kind];
    return {kind,...furnitureData(raw),width:Math.round(number(raw.width,kind==='seat'?160:28,2000,w)),
      height:Math.round(number(raw.height,kind==='seat'?100:24,2000,h)),
      capacity:Math.round(number(raw.capacity,1,16,4)),art:art(raw.art)};
  }
  function shape(p){
    const fill='fill="'+paint(p.material||p.fill)+'"';
    const kind=iconType(p.kind);
    if(kind){
      const obj=StudioModel.make(kind,0,0);
      return '<g transform="translate(-50 -50) scale('+100/obj.width+' '+100/obj.height+')">'+ClassroomFloor.symbol(obj)+'</g>';
    }
    switch(p.kind){
      case 'Text':return '<text x="0" y="10" font-size="30" text-anchor="middle" textLength="96" lengthAdjust="spacingAndGlyphs" '+fill+'>'+escapeHtml(p.text)+'</text>';
      case 'Image':return '<image x="-50" y="-50" width="100" height="100" href="'+p.src+'"/>';
      case 'Curve':{
        const pts=p.points.length>=3?p.points:[[-45,38],[0,-50],[45,38]];
        return '<path d="M'+pts[0]+' Q'+pts[1]+' '+pts[2]+'" stroke="'+p.fill+'" stroke-width="6" fill="none"/>';
      }
      case 'Freehand':return '<polygon points="'+(p.points.length>2?p.points.join(' '):'-40,40 0,-40 40,40')+'" '+fill+'/>';
      case 'Ellipse':return '<circle r="50" '+fill+'/>';
      case 'Triangle':return '<path d="M0 -50L50 50H-50Z" '+fill+'/>';
      case 'Diamond':return '<path d="M0 -50L50 0L0 50L-50 0Z" '+fill+'/>';
      case 'Line':return '<path d="M-45 0H45" stroke="'+p.fill+'" stroke-width="10" stroke-linecap="round"/>';
      case 'Leaf':return '<path d="M-50 50Q-50 -50 50 -50Q50 50 -50 50" '+fill+'/>';
      case 'Star':return '<path d="M0 -50L14 -16L50 -12L23 12L31 50L0 29L-31 50L-23 12L-50 -12L-14 -16Z" '+fill+'/>';
      default:return '<rect x="-50" y="-50" width="100" height="100" rx="'+p.radius+'" '+fill+'/>';
    }
  }
  function draw(o,builtin,selected=-1){
    const a=art(o.art),w=o.width,h=o.height;
    let base=a.base?builtin:'';
    if(a.tint)base=base.replace(/fill="(?!none|transparent)[^"]+"/g,'fill="'+a.tint+'"');
    let index=0;
    if(Object.keys(a.parts).length)base=base.replace(parts,tag=>{
      const v=a.parts[index++];
      if(!v)return tag;
      if(v==='hide')return tag.replace(/^<(\w+)/,'<$1 display="none"');
      return tag.replace(tag.includes('fill="none"')?/stroke="[^"]*"/:/fill="[^"]*"/,attr=>attr.split('=')[0]+'="'+v+'"');
    });
    const transform=p=>`translate(${w*p.x/100} ${h*p.y/100}) rotate(${p.angle} ${p.pivotX*w*p.w/10000} ${p.pivotY*h*p.h/10000}) scale(${(p.flip?-1:1)*w*p.w/10000} ${(p.vertical?-1:1)*h*p.h/10000})`;
    const masks=new Map();
    let defs='';
    for(const p of a.layers){
      if(!p.cut||!p.bundle||p.hidden||!shapes.includes(p.kind))continue;
      const id='artCut'+(++maskSerial);
      masks.set(p.bundle,id);
      defs+='<mask maskUnits="userSpaceOnUse" x="0" y="0" width="'+w+'" height="'+h+'" id="'+id+'"><rect width="'+w+'" height="'+h+'" fill="white"/><g transform="'+transform(p)+'">'+shape({...p,material:'',fill:'#000000'})+'</g></mask>';
    }
    const layers=a.layers.map((p,i)=>{
      if(p.hidden)return '';
      const mask=masks.get(p.bundle),cut=p.cut&&mask;
      const outline=(i===selected||selected?.has?.(i))?'<rect x="-50" y="-50" width="100" height="100" fill="none" stroke="#075ea8" stroke-dasharray="5 3" stroke-width="2" vector-effect="non-scaling-stroke"/>':'';
      const layer='<g data-layer="'+i+'" opacity="'+p.opacity/100+'" transform="'+transform(p)+'">'+(cut?'':shape(p))+outline+'</g>';
      return mask&&!cut?'<g mask="url(#'+mask+')">'+layer+'</g>':layer;
    });
    const image=base+'<svg x="0" y="0" width="'+w+'" height="'+h+'" overflow="hidden">'+defs+layers.join('')+'</svg>';
    if(a.scaleX===100&&a.scaleY===100)return image;
    return '<g data-art-scale="true" transform="translate('+w*(100-a.scaleX)/200+' '+h*(100-a.scaleY)/200+') scale('+a.scaleX/100+' '+a.scaleY/100+')">'+image+'</g>';
  }
  function open({item=null,apply,refresh,guard,updateArtwork}){
    const E=ClassroomEngine,F=ClassroomFloor,esc=escapeHtml,catalog=StudioModel.catalog;
    const cls=activeClassRecord(),saved=state.customObjects.filter(o=>o.design);
    const copies=state.classes.filter(c=>c!==cls).flatMap(c=>(c.customObjects||[]).filter(o=>o.design).map(o=>({...o,from:c.name})));
    const history=[],future=[],version=ClassroomState.stamp();
    let revisions=[],chairSpace=null;
    let source='',active=-1,drag=null;
    const original=item?.type==='table'&&item.shape==='round'?'round':item?.type;
    const legacy=item&&!Object.hasOwn(catalog,original);
    const iconOptions=Object.entries(catalog).map(([id,[label]])=>'<option value="icon-'+id+'">'+esc(label)+'</option>').join('');
    const options=Object.entries(catalog).map(([id,[label]])=>'<option value="'+id+'">'+esc(label)+'</option>').join('');
    const fields=[['x','Across',0,100],['y','Down',0,100],['w','Width',1,100],['h','Height',1,100],['angle','Angle °',-360,360],['pivotX','Pivot X',-50,50],['pivotY','Pivot Y',-50,50],['radius','Corners',0,50],['opacity','Opacity %',5,100]];
    const node=ClassroomHome.panel('Item designer',`
      <div id="itemStudio">
      <div><label>Saved designs<select id="itemLibrary"><option value="">New design</option>${copies.map((s,i)=>'<option value="copy'+i+'">Copy · '+esc(s.from)+' / '+esc(s.label)+'</option>').join('')}${saved.map((s,i)=>'<option value="'+i+'">'+esc(s.label)+'</option>').join('')}</select></label>
      <details id="artHistory" hidden><summary>Design history</summary>
        <p>Load a version from this class’s recent undo history into the editor. The saved design and placed items stay unchanged until you save.</p>
        <label>Previous version<select id="artVersion"></select></label>
        <button data-hub="version">Load into editor</button>
      </details>
      <label>Name<input id="itemName" maxlength="28" placeholder="My reading table"></label>
      <label>Behaves like<select id="itemKind">${options}</select></label>
      <div class="itemPair"><label>Width<input type="number" id="itemW" min="28" max="2000"></label><label>Depth<input type="number" id="itemH" min="24" max="2000"></label></div>
      <label>Physical height (cm) · 0 unknown<input type="number" id="itemHeightCm" min="0" max="400"></label>
      <details id="chairSettings"><summary>Adjust individual chairs</summary><p>Drag numbered places in the preview or enter offsets from standard positions in drawing units. Check spacing after placement.</p><div id="chairRows"></div></details>
      <details id="artGeometry"><summary>Footprint &amp; attachment points</summary>
        <p id="artPhysical"></p>
        <div class="itemPair"><label>Art width %<input type="number" min="10" max="100" id="artScaleX"></label><label>Art depth %<input type="number" min="10" max="100" id="artScaleY"></label></div>
        <p>Scale just the illustration. Enter x,y pairs below as percentages of the full dimensions from the top left.</p>
        <label>Collision outline (3–16 convex corners)<textarea id="itemFootprint" placeholder="0,0 100,0 100,100 0,100" rows="2"></textarea></label>
        <label id="anchorRow">Table attachment points (up to 8)<textarea id="itemAnchors" placeholder="-15,50 115,50" rows="2"></textarea></label>
        <p>Leave blank for defaults. In the chart, Attach item can center a furnishing at a numbered point.</p>
        <button data-hub="outline">Apply to preview</button>
      </details>
      <label id="itemPlaces">Places<input type="number" id="itemCount" min="1" max="16"></label>
      <label><input type="checkbox" id="itemBase"> Show original artwork</label>
      <div class="hubBar"><label><input type="checkbox" id="itemTint"> Recolor</label><input aria-label="Base color" type="color" id="itemColor" value="#387ba5"></div>
      <details><summary>Edit original parts</summary>
      <label>Part<select id="itemPart"></select></label>
      <label>Part color<input type="color" id="partColor" value="#397cba"></label>
      <div class="hubBar"><button data-hub="paintPart">Paint</button><button data-hub="hidePart">Hide</button><button data-hub="resetPart">Reset</button></div></details></div>
      <div><svg id="itemCanvas" aria-label="Item preview"></svg>
      <div class="hubBar"><button data-hub="undoArt">Undo</button><button data-hub="redoArt">Redo</button></div><p id="itemInfo"></p><p>Draw directly on a selected Freehand layer. Drag another layer or use the percentage controls. Only desks and table places seat students.</p></div>
      <div><div class="hubBar"><select id="itemShape" aria-label="New shape"><optgroup label="Shapes">${shapes.map(s=>'<option>'+s+'</option>').join('')}</optgroup><optgroup label="Artwork only">${iconOptions}</optgroup></select><button data-hub="addLayer">Add layer</button></div>
      <details><summary>Add an image</summary><label>PNG or JPEG · saved in the room<input type="file" id="artFile" accept="image/png,image/jpeg"></label><p>Use artwork without student information. Images are reduced to 96 pixels.</p></details>
      <label>Layer<select id="itemLayers"></select></label>
      <details id="artBatch"><summary>Work with multiple layers</summary>
      <p>Group checked layers for reuse. Cut out subtracts the last checked shape in stacking order from the others. Ungroup reverses it.</p>
      <label>Reuse artwork<select id="artComponent"><option value="">Choose a design</option>${saved.map((s,i)=>s.design.art.layers.length?'<option value="'+i+'">'+esc(s.label)+'</option>':'').join('')}</select></label>
      <button data-hub="component">Insert saved layers</button>
      <label><input type="checkbox" id="artSnap"> Snap dragging to 5% steps</label>
      <div id="artSelection"></div><div class="hubBar">
      <button data-hub="batchCopy">Copy checked</button><button data-hub="batchPaste">Paste layers</button>
      <button data-hub="batchGroup">Group</button><button data-hub="batchCut">Cut out</button><button data-hub="batchUngroup">Ungroup</button>
      <button data-hub="batchSpace">Space evenly</button><button data-hub="batchClear">Clear selection</button></div></details>
      <div id="layerFlags" class="hubBar"><button class="secondary" data-hub="lockLayer">Lock layer</button><button class="secondary" data-hub="hideLayer">Hide layer</button></div>
      <fieldset id="itemProps"><legend>Layer properties</legend><label>Fill <input type="color" id="layerFill"></label>
      <div id="pointRow" hidden><label>Points · x,y pairs from −50 to 50<textarea id="artPoints" rows="3"></textarea></label><button data-hub="points">Apply points</button></div>
      <label id="artTextRow">Text<input id="artText" maxlength="60"></label><label>Material<select id="artMaterial"><option value="">Solid fill</option><option value="oak">Oak</option><option value="blue">Blue</option><option value="marine">Teal</option><option value="glass">Glass</option><option value="grain">Grain</option></select></label>
      <div class="itemPair">${fields.map(([k,label,min,max])=>'<label>'+label+'<input type="number" id="layer'+k+'" min="'+min+'" max="'+max+'"></label>').join('')}</div>
      <div class="hubBar">${[['vertical','Flip vertically'],['spread','Distribute across'],['mirror','Mirror'],['center','Center'],['left','Align left'],['top','Align top'],['back','Lower'],['front','Raise'],['clone','Copy'],['remove','Remove']].map(([k,v])=>'<button class="secondary" data-hub="'+k+'">'+v+'</button>').join('')}</div></fieldset></div></div>
      <div class="hubBar"><button data-hub="place">${item?'Apply to item':'Save & place'}</button><button class="secondary" data-hub="saveDesign">Save as new design</button>
      <button class="secondary" data-hub="replace" hidden>Update saved design</button><button class="danger" data-hub="deleteDesign" hidden>Delete design</button></div>
      <div id="artUpdateRow" hidden><label><input id="artUpdate" type="checkbox"> Also update linked artwork in this room. Keep sizes and assignments.</label>
        <label id="artResizeRow" hidden><input id="artResize" type="checkbox"> Include dimensions, footprint, attachments and chair offsets. Seat count must stay the same.</label>
        <p id="artImpact" aria-live="polite"></p>
      </div>
      <small>Saved designs belong to this class. By default, updating a design keeps placed items unchanged. Customizing an individual item detaches it.</small>`,action);
    const $=id=>node.querySelector('#'+id),canvas=$('itemCanvas');
    let draft,clipboard=[];
    const selection=new Set();
    function checked(){
      return draft.art.layers.filter((p,i)=>selection.has(i));
    }
    $('artSelection').onchange=e=>{
      const index=Number(e.target.dataset.pick);
      if(e.target.checked)selection.add(index);else selection.delete(index);
      preview();
    };
    function remember(){
      node.dataset.dirty='yes';history.push(deepClone(draft));if(history.length>40)history.shift();future.length=0;
    }
    // Reuse existing undo checkpoints. Old artwork never enters limited exports.
    function reviewHistory(){
      revisions=[];
      if(source){
        const current=saved.find(o=>o.type===source);
        const seen=new Set([JSON.stringify([current.label,current.design])]);
        for(const entry of [...uiState.undoStack].reverse()){
          const snap=JSON.parse(entry);
          const previous=snap.classes?.find(c=>c.id===cls.id)?.customObjects?.find(o=>o.type===source);
          if(!previous?.design)continue;
          const key=JSON.stringify([previous.label,previous.design]);
          if(seen.has(key))continue;
          seen.add(key);
          revisions.push({...previous,at:snap.createdAt});
          if(revisions.length>=12)break;
        }
      }
      $('artHistory').hidden=!revisions.length;
      $('artVersion').innerHTML=revisions.map((r,i)=>'<option value="'+i+'">'+(i+1)+' · '+esc(r.label)+' · '+esc(new Date(r.at).toLocaleString())+'</option>').join('');
    }
    function readOutline(){
      const pairs=id=>$(id).value.trim()?$(id).value.trim().split(/\s+/).map(pair=>pair.split(',').map(n=>n===''?NaN:Number(n))):[];
      const corners=pairs('itemFootprint'),anchors=$('anchorRow').hidden?[]:pairs('itemAnchors');
      const data=furnitureData({footprint:corners,attachmentPoints:anchors});
      if(data.footprint.length!==corners.length)throw Error('Use 3–16 corners tracing a convex outline. Each x,y must be between 0 and 100.');
      if(data.attachmentPoints.length!==anchors.length)throw Error('Use up to eight x,y pairs between −200 and 300.');
      if(JSON.stringify(corners)!==JSON.stringify(draft.footprint)||JSON.stringify(anchors)!==JSON.stringify(draft.attachmentPoints)){
        remember();draft.footprint=data.footprint;draft.attachmentPoints=data.attachmentPoints;
      }
    }
    function updateImpact(){
      if($('artUpdateRow').hidden)return;
      const matches=state.freeformLayout.objects.filter(o=>o.designId===source);
      const checked=$('artUpdate').checked,resize=checked&&$('artResize').checked;
      $('artResizeRow').hidden=!checked;
      $('artImpact').textContent=matches.length+' linked in this room. '+(!checked?'Placed items will stay unchanged.':
        (resize?'Artwork and geometry will change. ':'Artwork only. ')+matches.slice(0,6).map(o=>E.title(o)+' ('+Math.round(o.x)+', '+Math.round(o.y)+')').join(' · ')+(matches.length>6?' …':'')+
        (cls.roomLink?' Linked periods share this room.':''));
      if(checked){
        try{
          const result=updateArtwork(source,draft,resize,true);
          $('artImpact').textContent+=' '+result.geometry+' placements change. Undo restores the previous version.';
        }catch(error){$('artImpact').textContent+=' Blocked. '+error.message;}
      }
    }
    function load(data,label){
      selection.clear();draft=recipe(data);active=draft.art.layers.length-1;
      $('itemKind').value=legacy?'legacy':draft.kind;$('itemName').value=label||'';
      $('itemW').min=draft.kind==='seat'?160:28;$('itemH').min=draft.kind==='seat'?100:24;
      $('itemW').value=draft.width;$('itemH').value=draft.height;$('itemCount').value=draft.capacity;
      $('itemHeightCm').value=draft.heightCm;
      $('artScaleX').value=draft.art.scaleX;$('artScaleY').value=draft.art.scaleY;
      $('itemFootprint').value=draft.footprint.join(' ');
      $('itemAnchors').value=draft.attachmentPoints.join(' ');
      $('itemBase').checked=draft.art.base;$('itemTint').checked=!!draft.art.tint;
      $('itemColor').value=draft.art.tint||'#387ba5';
      for(const a of ['replace','deleteDesign'])node.querySelector('[data-hub='+a+']').hidden=!source;
      $('artUpdate').checked=$('artResize').checked=false;
      $('artUpdateRow').hidden=!source||!updateArtwork||!state.freeformLayout.objects.some(o=>o.designId===source);
      updateImpact();
      const raw=F.symbol(E.make(legacy?original:draft.kind,0,0));
      $('itemPart').innerHTML=Array.from(raw.matchAll(parts),([,kind],i)=>'<option value="'+i+'">'+(i+1)+' · '+kind+'</option>').join('');
      controls();preview();
    }
    function controls(){
      const list=draft.art.layers,p=list[active];
      $('itemLayers').innerHTML=list.map((v,i)=>'<option value="'+i+'">'+(i+1)+' · '+(catalog[iconType(v.kind)]?.[0]||v.kind)+(v.bundle?' · Group '+v.bundle+(v.cut?' · Cutout':''):'')+'</option>').join('');
      $('itemLayers').selectedIndex=active;
      const choices=$('artSelection'),key=JSON.stringify(list.map(p=>p.kind));
      if(choices.dataset.items!==key){
        choices.dataset.items=key;
        choices.innerHTML=list.map((v,i)=>'<label><input type="checkbox" data-pick="'+i+'"> '+(i+1)+' · '+esc(catalog[iconType(v.kind)]?.[0]||v.kind)+'</label>').join('');
      }
      Array.from(choices.children).forEach((label,i)=>label.firstChild.checked=selection.has(i));
      $('layerFlags').hidden=!p;
      node.querySelector('[data-hub=lockLayer]').textContent=p?.locked?'Unlock layer':'Lock layer';
      node.querySelector('[data-hub=hideLayer]').textContent=p?.hidden?'Show layer':'Hide layer';
      $('itemProps').disabled=!p||p.locked;
      if(p){
        $('pointRow').hidden=!['Curve','Freehand'].includes(p.kind);
        $('artPoints').value=p.points.length?p.points.join(' '):'-45,38 0,-50 45,38';
        $('artTextRow').hidden=p.kind!=='Text';$('artText').value=p.text;
        $('layerFill').disabled=!!iconType(p.kind)||p.kind==='Image';
        $('artMaterial').disabled=$('layerFill').disabled||p.kind==='Line';
        $('artMaterial').value=p.material;
        $('layerradius').disabled=p.kind!=='Rectangle';
        $('layerFill').value=p.fill;
        for(const [k] of fields)$('layer'+k).value=Math.round(p[k]);
      }
    }
    function preview(){
      node.querySelector('[data-hub=undoArt]').disabled=!history.length;
      node.querySelector('[data-hub=redoArt]').disabled=!future.length;
      const kind=draft.kind,table=['table','round'].includes(kind);
      $('itemPlaces').hidden=$('chairSettings').hidden=!table;
      $('anchorRow').hidden=!table;
      if(table&&$('chairRows').dataset.signature!==JSON.stringify([draft.capacity,draft.chairPlan])){
        const plan=draft.chairPlan;
        $('chairRows').innerHTML=Array.from({length:draft.capacity},(_,i)=>{
          const p=plan[i]||{};
          return '<fieldset><legend>Place '+(i+1)+'</legend>'+['dx','dy','turn'].map((k,j)=>'<label>'+['Across','Down','Turn °'][j]+'<input type="number" data-chair="'+i+'" data-field="'+k+'" value="'+(p[k]||0)+'" min="'+(j===2?-360:-1000)+'" max="'+(j===2?360:1000)+'"></label>').join('')+'<label><input type="checkbox" data-chair="'+i+'" data-field="accessible" '+(p.accessible?'checked':'')+'> Accessible</label></fieldset>';
        }).join('');
        $('chairRows').dataset.signature=JSON.stringify([draft.capacity,plan]);
      }
      const o=E.make(legacy?original:kind,0,0);
      Object.assign(o,{width:draft.width,height:draft.height});
      const scene={objects:[o],groups:[]};
      o.chairPlan=draft.chairPlan;
      if(table)E.table(scene,o,draft.capacity);
      canvas.setAttribute('viewBox',[-10,-10,o.width+20,o.height+20].join(' '));
      canvas.innerHTML=(F.defs+draw({...o,art:draft.art},F.symbol(o),selection.size?selection:active)).replaceAll('id="cf','id="editcf').replaceAll('url(#cf','url(#editcf');
      if(table&&$('chairSettings').open){
        const box=StudioModel.bounds(scene.objects);
        if(drag?.chair===undefined)chairSpace=[box.left-o.x-12,box.top-o.y-12,box.width+24,box.height+24].join(' ');
        canvas.setAttribute('viewBox',chairSpace);
        canvas.insertAdjacentHTML('beforeend',E.chairs(scene,o).map((s,i)=>'<g data-place="'+i+'" cursor="grab" transform="translate('+(s.x-o.x+89)+' '+(s.y-o.y+56)+')"><rect x="-89" y="-56" width="178" height="112" rx="18" transform="rotate('+s.rotation+')" fill="'+(s.accessible?'#11705b':'#144471')+'"/><text text-anchor="middle" fill="white" y="20" font-size="60">'+(i+1)+'</text></g>').join(''));
      }
      if($('artGeometry').open){
        const points=(table?draft.attachmentPoints:[]).map(([x,y])=>[x*o.width/100,y*o.height/100]);
        const outline=draft.footprint.map(([x,y])=>[x*o.width/100,y*o.height/100]);
        if(outline.length)canvas.insertAdjacentHTML('beforeend','<polygon pointer-events="none" points="'+outline.join(' ')+'" fill="#197bad" fill-opacity=".15" stroke="#075ea8" stroke-width="2" vector-effect="non-scaling-stroke"/>');
        if(points.length){
          const r=Math.max(o.width,o.height)/22;
          const [x,y,w,h]=canvas.getAttribute('viewBox').split(' ').map(Number);
          const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
          const left=Math.min(x,Math.min(...xs)-r),top=Math.min(y,Math.min(...ys)-r);
          canvas.setAttribute('viewBox',[left,top,Math.max(x+w,Math.max(...xs)+r)-left,Math.max(y+h,Math.max(...ys)+r)-top].join(' '));
          canvas.insertAdjacentHTML('beforeend',points.map(([x,y],i)=>'<g pointer-events="none" transform="translate('+x+' '+y+')"><circle r="'+r+'" fill="#8532a8"/><text y="'+r*.4+'" font-size="'+r*1.25+'" fill="white" text-anchor="middle">'+(i+1)+'</text></g>').join(''));
        }
      }
      $('itemInfo').textContent=(legacy?'Custom object':catalog[kind][0])+' · '+o.width+' × '+o.height+(table?' · '+draft.capacity+' places (chairs added on placement)':'');
      const {physicalRoom:m,canvas:size}=state.freeformLayout;
      $('artPhysical').textContent=m?.enabled?'At room scale, '+(o.width*m.width/size.width).toFixed(2)+' × '+(o.height*m.height/size.height).toFixed(2)+' '+m.unit+'.':'Set Room measurements for a physical size estimate.';
      if($('artUpdate').checked&&!drag)updateImpact();
    }
    function freeBundle(){
      for(let id=1;id<=40;id++)if(!draft.art.layers.some(p=>p.bundle===id))return id;
      throw Error('Ungroup a layer before adding a group.');
    }
    function insertLayers(items,group){
      const list=draft.art.layers;
      if(!items.length)throw Error('Choose a design with layers.');
      if(items.length+list.length>40)throw Error('Use up to 40 layers.');
      remember();selection.clear();
      const remap=new Map();
      for(const p of deepClone(items)){
        const key=p.bundle||(group?'component':0);
        if(key&&!remap.has(key))remap.set(key,freeBundle());
        p.bundle=remap.get(key)||0;
        selection.add(list.length);list.push(p);
      }
      active=list.length-1;
    }
    async function action(a,b){
      if(cls!==activeClassRecord()||!node.open||uiState.pageLocked||uiState.visibilityMode)throw Error('Reopen the room.');
      guard();
      const layers=draft.art.layers;
      if(a==='outline'){readOutline();preview();return;}
      if(a==='component'){
        const chosen=saved[$('artComponent').value];
        insertLayers(chosen?.design.art.layers||[],true);controls();preview();return;
      }
      if(a==='version'){
        const revision=revisions[$('artVersion').value];
        if(!revision)throw Error('Choose an earlier version.');
        remember();load(revision.design,revision.label);
        $('hubStatus').textContent='Earlier version in the editor. Use Undo to return or update the saved design.';
        return;
      }
      if(a==='lockLayer'||a==='hideLayer'){
        const layer=layers[active];if(!layer)return;
        remember();const flag=a==='lockLayer'?'locked':'hidden';
        layer[flag]=!layer[flag];controls();preview();return;
      }
      if(a==='spread'&&layers.some(p=>p.locked)||a==='batchSpace'&&checked().some(p=>p.locked))throw Error('Unlock these layers before distributing.');
      if(a.startsWith('batch')){
        const parts=checked();
        if(a==='batchClear')selection.clear();
        else if(a==='batchPaste'){
          if(!clipboard.length)throw Error('Copy checked layers first.');
          insertLayers(clipboard,false);
        }else if(!parts.length)throw Error('Check layers first.');
        else if(a==='batchCopy'){
          clipboard=deepClone(parts);el('hubStatus').textContent='Copied '+parts.length+' layers.';
        }else if(['batchGroup','batchCut','batchUngroup'].includes(a)){
          if(parts.some(p=>p.locked))throw Error('Unlock the selected layers first.');
          if(a!=='batchUngroup'&&parts.length<2)throw Error('Check at least two layers.');
          if(a==='batchCut'&&!shapes.includes(parts.at(-1).kind))throw Error('Use a drawn shape as the top layer.');
          if(a!=='batchUngroup'&&parts.some(p=>p.bundle))throw Error('Ungroup the selected layers first.');
          const bundle=a==='batchUngroup'?0:freeBundle();
          remember();
          for(const part of parts){part.bundle=bundle;part.cut=a==='batchCut'&&part===parts.at(-1);}
        }else if(a==='batchSpace'){
          remember();parts.sort((a,b)=>a.x-b.x).forEach((p,i)=>p.x=100*(i+.5)/parts.length);
        }
        controls();preview();return;
      }
      if(['front','back','remove','addLayer','clone'].includes(a))selection.clear();
      if(a==='undoArt'||a==='redoArt'){
        const [from,to]=a==='undoArt'?[history,future]:[future,history];
        if(from.length){to.push(deepClone(draft));load(from.pop(),$('itemName').value);}
        return;
      }
      if(['paintPart','hidePart','resetPart'].includes(a)){
        const key=$('itemPart').value;
        if(!key)throw Error('Choose a part first.');
        remember();
        if(a==='resetPart')delete draft.art.parts[key];
        else draft.art.parts[key]=a==='hidePart'?'hide':$('partColor').value;
        preview();return;
      }
      if(['vertical','spread','mirror','center','left','top','addLayer','clone','remove','front','back'].includes(a))remember();
      const p=layers[active];
      if(a==='points'){
        const points=$('artPoints').value.trim().split(/\s+/).map(pair=>pair.split(',').map(v=>v===''?NaN:Number(v)));
        if(points.length<3||points.length>256||p.kind==='Curve'&&points.length!==3||points.some(pt=>pt.length!==2||pt.some(n=>!Number.isInteger(n)||Math.abs(n)>50)))throw Error('Use three points for a curve or 3–256 for a polygon. Each pair must be whole numbers from −50 to 50.');
        remember();p.points=points;
      }else if(a==='vertical')p.vertical=!p.vertical;
      else if(a==='spread')layers.forEach((part,i)=>part.x=100*(i+.5)/layers.length);
      else if(a==='mirror')p.flip=!p.flip;
      else if(a==='center')p.x=p.y=50;
      else if(a==='left')p.x=p.w/2;
      else if(a==='top')p.y=p.h/2;
      else if(['addLayer','clone'].includes(a)){
        if(layers.length>=40)throw Error('Use up to 40 layers.');
        layers.push(a==='clone'?{...deepClone(layers[active]),bundle:0,cut:false}:art({layers:[{kind:$('itemShape').value}]}).layers[0]);active=layers.length-1;
      }else if(a==='remove'){layers.splice(active,1);active=Math.min(active,layers.length-1);}
      else if(a==='front'||a==='back'){
        const next=active+(a==='front'?1:-1);
        if(layers[next]){[layers[active],layers[next]]=[layers[next],layers[active]];active=next;}
      }else{
        ClassroomState.assertCurrent(version,'room');
        if(['replace','deleteDesign'].includes(a)&&!source)throw Error('Select a saved design first.');
        if(a==='deleteDesign'){
          if(!source)return;
          if(!b.dataset.confirm){b.textContent='Confirm deletion';b.dataset.confirm='yes';return;}
          const deleting=source;
          await Recycle.before('design');
          if(deleting!==source)throw Error('Design selection changed. Confirm again.');
          if(!node.open||cls!==activeClassRecord())return;
          guard();
          ClassroomState.assertCurrent(version,'room');
          pushUndoSnapshot('Remove design');state.customObjects=state.customObjects.filter(v=>v.type!==source);
        }else{
          readOutline();
          if(!draft.art.base&&!layers.some(p=>!p.hidden&&!p.cut))throw Error('Show the original artwork or add a shape.');
          for(const id of ['itemW','itemH','artScaleX','artScaleY','itemHeightCm',...(['round','table'].includes(draft.kind)?['itemCount']:[])]){
            const field=$(id);
            if(!field.value||!field.checkValidity())throw Error('Enter valid dimensions and a whole number of places.');
          }
          const label=$('itemName').value.trim();
          if(!label)throw Error('Name this item.');
          if(a==='place'&&item){
            if(draft.kind!==original&&!legacy)throw Error('Keep the same type to preserve assignments. Save a new design for a different type.');
            apply(draft,label);ClassroomHome.close();return;
          }
          const replace=a==='replace';
          if(state.customObjects.some(v=>v.label.toLowerCase()===label.toLowerCase()&&(!replace||v.type!==source)))throw Error('Use another name or update the saved design.');
          const type=replace?source:'custom-'+uid('art').toLowerCase().replace(/[^a-z0-9-]/g,'').slice(-30);
          const record=normalizeCustomObject({type,label,design:draft});
          if(replace&&$('artUpdate').checked)updateArtwork(source,draft,$('artResize').checked);
          else pushUndoSnapshot('Save item design');
          if(replace)state.customObjects=state.customObjects.map(v=>v.type===source?record:v);
          else state.customObjects.push(record);
          persistActiveClass();scheduleLinkedAutoSave();ClassroomHome.close();refresh(a==='place'?record.type:'');return;
        }
        persistActiveClass();scheduleLinkedAutoSave();ClassroomHome.close();refresh('');return;
      }
      controls();preview();
    }
    $('itemLibrary').onchange=e=>{
      history.length=future.length=0;
      const record=saved[e.target.value]||copies[e.target.value.slice(4)||'none'];source=record?.from? '':record?.type||'';
      const del=node.querySelector('[data-hub=deleteDesign]');delete del.dataset.confirm;del.textContent='Delete design';
      load(record?.design||{kind:'plant'},record?.label);
      reviewHistory();
    };
    $('itemKind').onchange=e=>{remember();load({kind:e.target.value,art:{...draft.art,parts:{}}},$('itemName').value);};
    $('itemLayers').onchange=e=>{active=e.target.selectedIndex;controls();preview();};
    $('artMaterial').onchange=e=>{remember();draft.art.layers[active].material=e.target.value;preview();};
    $('artFile').onchange=async e=>{
      const file=e.target.files[0];e.target.value='';
      if(!file)return;
      const originalDraft=draft;
      try{
        if(file.size>3000000||!['image/jpeg','image/png'].includes(file.type))throw Error();
        const image=await createImageBitmap(file,{resizeWidth:96,resizeHeight:96});
        const buffer=document.createElement('canvas');buffer.width=buffer.height=96;
        buffer.getContext('2d').drawImage(image,0,0);image.close();
        if(!node.open||uiState.pageLocked||uiState.visibilityMode||originalDraft!==draft||cls!==activeClassRecord())return;
        if(draft.art.layers.length>=40)throw Error();
        remember();
        draft.art.layers.push(art({layers:[{kind:'Image',src:buffer.toDataURL(),w:90,h:90}]}).layers[0]);
        active=draft.art.layers.length-1;controls();preview();
      }catch{if(node.open)el('hubStatus').textContent='Use a PNG or JPEG up to 3 MB with fewer than 40 existing layers.';}
    };
    $('chairSettings').ontoggle=preview;
    $('artGeometry').ontoggle=preview;
    $('artUpdate').onchange=$('artResize').onchange=updateImpact;
    node.oninput=e=>{
      if(e.target.id==='artSnap'||e.target.hasAttribute('data-pick'))return;
      if(['itemName','itemFootprint','itemAnchors'].includes(e.target.id))node.dataset.dirty='yes';
      if(e.target.tagName!=='INPUT'||['itemName','artFile','partColor','artUpdate','artResize'].includes(e.target.id))return;
      remember();const p=draft.art.layers[active];
      if(e.target.dataset.chair!==undefined){
        const {chair,field}=e.target.dataset;
        const plan=draft.chairPlan;
        while(plan.length<=+chair)plan.push({});
        plan[chair][field]=field==='accessible'?e.target.checked:+e.target.value;
        draft.chairPlan=furnitureData(draft).chairPlan;
        $('chairRows').dataset.signature=JSON.stringify([draft.capacity,draft.chairPlan]);preview();return;
      }
      draft.heightCm=+$('itemHeightCm').value;
      draft.art.scaleX=+$('artScaleX').value;draft.art.scaleY=+$('artScaleY').value;
      if(p&&e.target.id==='artText')p.text=e.target.value;
      if(p){
        p.fill=$('layerFill').value;
        for(const [k,,min,max] of fields)if(e.target.id==='layer'+k)p[k]=number(e.target.value,min,max,p[k]);
      }
      draft.art.tint=$('itemTint').checked?$('itemColor').value:'';
      draft.art.base=$('itemBase').checked;
      draft=recipe({...draft,width:$('itemW').value,height:$('itemH').value,capacity:$('itemCount').value});
      preview();
    };
    canvas.onpointerdown=e=>{
      const place=e.target.closest('[data-place]');
      if(place){
        const chair=Number(place.dataset.place),matrix=canvas.getScreenCTM().inverse();
        const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix);
        remember();
        const plan=draft.chairPlan;
        while(plan.length<=chair)plan.push({});
        drag={chair,matrix,pt,dx:plan[chair].dx||0,dy:plan[chair].dy||0};
        canvas.setPointerCapture(e.pointerId);return;
      }
      const current=draft.art.layers[active];
      if(current?.kind==='Freehand'&&!selection.size&&!current.locked&&!current.hidden){
        remember();current.points=[];current.w=current.h=100;current.x=current.y=50;current.angle=0;current.flip=false;
        drag={pen:true,matrix:($('itemCanvas').querySelector('[data-art-scale]')||canvas).getScreenCTM().inverse()};canvas.setPointerCapture(e.pointerId);
        canvas.onpointermove(e);return;
      }
      const layer=e.target.closest('[data-layer]');if(!layer)return;
      active=Number(layer.dataset.layer);const p=draft.art.layers[active];
      const matrix=(layer.closest('[data-art-scale]')||canvas).getScreenCTM().inverse(),pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix);
      if(!selection.has(active))selection.clear();
      if(p.bundle)draft.art.layers.forEach((layer,i)=>{if(layer.bundle===p.bundle)selection.add(i);});
      const moving=selection.size?checked():[p];
      if(moving.some(m=>m.locked)){controls();preview();el('hubStatus').textContent='Unlock the selected layers to move them.';return;}
      remember();drag={matrix,pt,x:p.x,y:p.y,moving:moving.map(layer=>({layer,x:layer.x,y:layer.y}))};canvas.setPointerCapture(e.pointerId);controls();preview();
    };
    canvas.onpointermove=e=>{
      if(!drag)return;
      const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(drag.matrix),p=draft.art.layers[active];
      if(drag.chair!==undefined){
        const seat=draft.chairPlan[drag.chair];
        seat.dx=number(Math.round(drag.dx+pt.x-drag.pt.x),-1000,1000,0);
        seat.dy=number(Math.round(drag.dy+pt.y-drag.pt.y),-1000,1000,0);
        preview();return;
      }
      if(drag.pen){
        if(p.points.length<256)p.points.push([pt.x,pt.y].map((v,i)=>Math.round(number(v*100/(i?draft.height:draft.width)-50,-50,50,0))));
        controls();preview();return;
      }
      for(const axis of ['x','y']){
        const size=axis==='x'?draft.width:draft.height;
        const target=drag[axis]+100*(pt[axis]-drag.pt[axis])/size;
        const delta=($('artSnap').checked?Math.round(target/5)*5:target)-drag[axis];
        const positions=drag.moving.map(m=>m[axis]);
        const shift=number(delta,-Math.min(...positions),100-Math.max(...positions),0);
        for(const m of drag.moving)m.layer[axis]=m[axis]+shift;
      }
      controls();preview();
    };
    canvas.onpointerup=canvas.onpointercancel=()=>{const chair=drag?.chair;drag=null;if(chair!==undefined)preview();};
    canvas.onlostpointercapture=()=>{drag=null;};
    if(legacy){
      $('itemKind').insertAdjacentHTML('beforeend','<option value="legacy">Custom object</option>');
      $('itemKind').disabled=true;$('itemLibrary').disabled=true;
      node.querySelector('[data-hub=saveDesign]').hidden=true;
    }
    load(item?{...furnitureData(item),kind:original,width:item.width,height:item.height,capacity:item.capacity,art:item.art}:{kind:'plant'},item?.label||catalog[original]?.[0]);
  }
  return {open,art,recipe,draw,furnitureData,attachmentLocation};
})();
