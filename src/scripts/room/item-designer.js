// Only structured geometry is stored. No user-supplied SVG markup or references.
const ItemDesigner=(()=>{
  const shapes=['Rectangle','Ellipse','Triangle','Diamond','Line','Star','Leaf','Freehand'];
  const iconType=kind=>typeof kind==='string'&&kind.startsWith('icon-')&&Object.hasOwn(StudioModel.catalog,kind.slice(5))?kind.slice(5):'';
  const number=(v,min,max,fallback)=>Number.isFinite(+v)?Math.min(max,Math.max(min,+v)):fallback;
  const color=v=>/^#[a-f0-9]{6}$/i.test(String(v))?String(v):'#397cba';
  const raster=value=>typeof value==='string'&&value.length<60000&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(value)?value:'';
  const parts=/<(rect|ellipse|circle|path|polygon|line)\b[^>]*>/g;
  const paint=value=>['oak','blue','marine','glass','grain'].includes(value)?'url(#cf'+value+')':color(value);
  function art(source){
    return {parts:Object.fromEntries(Object.entries(source?.parts||{}).filter(([k])=>/^\d{1,3}$/.test(k)).slice(0,256).map(([k,v])=>[k,v==='hide'?'hide':color(v)])),
      base:source?.base!==false,tint:source?.tint?color(source.tint):'',
      layers:(Array.isArray(source?.layers)?source.layers:[]).slice(0,40).map(p=>({
        ...(p?.kind==='Image'&&raster(p.src)?{src:p.src}:{}),
        material:['oak','blue','marine','glass','grain'].includes(p?.material)?p.material:'',
        kind:p?.kind==='Image'&&raster(p.src)?'Image':shapes.includes(p?.kind)||iconType(p?.kind)?p.kind:'Rectangle',fill:color(p?.fill),
        x:number(p?.x,0,100,50),y:number(p?.y,0,100,50),w:number(p?.w,1,100,40),h:number(p?.h,1,100,40),
        flip:p?.flip===true,points:p?.kind==='Freehand'&&Array.isArray(p.points)?p.points.slice(0,256).map(pt=>[0,1].map(i=>Math.round(number(pt?.[i],-50,50,0)))):[],
        angle:number(p?.angle,-360,360,0),radius:number(p?.radius,0,50,8)
      }))};
  }
  function recipe(raw){
    const kind=Object.hasOwn(StudioModel.catalog,raw?.kind)?raw.kind:'plant';
    const [,w,h]=StudioModel.catalog[kind];
    return {kind,width:Math.round(number(raw.width,kind==='seat'?160:28,2000,w)),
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
      case 'Image':return '<image x="-50" y="-50" width="100" height="100" href="'+p.src+'"/>';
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
    return base+'<svg x="0" y="0" width="'+w+'" height="'+h+'" overflow="hidden">'+a.layers.map((p,i)=>
      `<g data-layer="${i}" transform="translate(${w*p.x/100} ${h*p.y/100}) rotate(${p.angle}) scale(${(p.flip?-1:1)*w*p.w/10000} ${h*p.h/10000})">${shape(p)}${i===selected?'<rect x="-50" y="-50" width="100" height="100" fill="none" stroke="#075ea8" stroke-dasharray="5 3" stroke-width="2" vector-effect="non-scaling-stroke"/>':''}</g>`).join('')+'</svg>';
  }
  function open({item=null,apply,refresh,guard,updateArtwork}){
    const E=ClassroomEngine,F=ClassroomFloor,esc=escapeHtml,catalog=StudioModel.catalog;
    const cls=activeClassRecord(),saved=state.customObjects.filter(o=>o.design);
    const copies=state.classes.filter(c=>c!==cls).flatMap(c=>(c.customObjects||[]).filter(o=>o.design).map(o=>({...o,from:c.name})));
    const history=[],future=[];
    let source='',active=-1,drag=null;
    const original=item?.type==='table'&&item.shape==='round'?'round':item?.type;
    const legacy=item&&!Object.hasOwn(catalog,original);
    const iconOptions=Object.entries(catalog).map(([id,[label]])=>'<option value="icon-'+id+'">'+esc(label)+'</option>').join('');
    const options=Object.entries(catalog).map(([id,[label]])=>'<option value="'+id+'">'+esc(label)+'</option>').join('');
    const fields=[['x','Across',0,100],['y','Down',0,100],['w','Width',1,100],['h','Height',1,100],['angle','Angle °',-360,360],['radius','Corners',0,50]];
    const node=ClassroomHome.panel('Item designer',`
      <div id="itemStudio">
      <div><label>Saved designs<select id="itemLibrary"><option value="">New design</option>${copies.map((s,i)=>'<option value="copy'+i+'">Copy · '+esc(s.from)+' / '+esc(s.label)+'</option>').join('')}${saved.map((s,i)=>'<option value="'+i+'">'+esc(s.label)+'</option>').join('')}</select></label>
      <label>Name<input id="itemName" maxlength="28" placeholder="My reading table"></label>
      <label>Behaves like<select id="itemKind">${options}</select></label>
      <div class="itemPair"><label>Width<input type="number" id="itemW" min="28" max="2000"></label><label>Depth<input type="number" id="itemH" min="24" max="2000"></label></div>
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
      <fieldset id="itemProps"><legend>Layer properties</legend><label>Fill <input type="color" id="layerFill"></label>
      <label>Material<select id="artMaterial"><option value="">Solid fill</option><option value="oak">Oak</option><option value="blue">Blue</option><option value="marine">Teal</option><option value="glass">Glass</option><option value="grain">Grain</option></select></label>
      <div class="itemPair">${fields.map(([k,label,min,max])=>'<label>'+label+'<input type="number" id="layer'+k+'" min="'+min+'" max="'+max+'"></label>').join('')}</div>
      <div class="hubBar">${[['mirror','Mirror'],['center','Center'],['left','Align left'],['top','Align top'],['back','Lower'],['front','Raise'],['clone','Copy'],['remove','Remove']].map(([k,v])=>'<button class="secondary" data-hub="'+k+'">'+v+'</button>').join('')}</div></fieldset></div></div>
      <div class="hubBar"><button data-hub="place">${item?'Apply to item':'Save & place'}</button><button class="secondary" data-hub="saveDesign">Save as new design</button>
      <button class="secondary" data-hub="replace" hidden>Update saved design</button><button class="danger" data-hub="deleteDesign" hidden>Delete design</button></div>
      <label id="artUpdateRow" hidden><input id="artUpdate" type="checkbox"> Also update linked artwork in this room. Keep sizes and assignments.</label>
      <small>Saved designs belong to this class. By default, updating a design keeps placed items unchanged. Customizing an individual item detaches it.</small>`,action);
    const $=id=>node.querySelector('#'+id),canvas=$('itemCanvas');
    let draft;
    function remember(){
      history.push(deepClone(draft));if(history.length>40)history.shift();future.length=0;
    }
    function load(data,label){
      draft=recipe(data);active=draft.art.layers.length-1;
      $('itemKind').value=legacy?'legacy':draft.kind;$('itemName').value=label||'';
      $('itemW').min=draft.kind==='seat'?160:28;$('itemH').min=draft.kind==='seat'?100:24;
      $('itemW').value=draft.width;$('itemH').value=draft.height;$('itemCount').value=draft.capacity;
      $('itemBase').checked=draft.art.base;$('itemTint').checked=!!draft.art.tint;
      $('itemColor').value=draft.art.tint||'#387ba5';
      for(const a of ['replace','deleteDesign'])node.querySelector('[data-hub='+a+']').hidden=!source;
      $('artUpdate').checked=false;
      $('artUpdateRow').hidden=!source||!updateArtwork||!state.freeformLayout.objects.some(o=>o.designId===source);
      const raw=F.symbol(E.make(legacy?original:draft.kind,0,0));
      $('itemPart').innerHTML=Array.from(raw.matchAll(parts),([,kind],i)=>'<option value="'+i+'">'+(i+1)+' · '+kind+'</option>').join('');
      controls();preview();
    }
    function controls(){
      const list=draft.art.layers,p=list[active];
      $('itemLayers').innerHTML=list.map((v,i)=>'<option value="'+i+'">'+(i+1)+' · '+(catalog[iconType(v.kind)]?.[0]||v.kind)+'</option>').join('');
      $('itemLayers').selectedIndex=active;
      $('itemProps').disabled=!p;
      if(p){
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
      $('itemPlaces').hidden=!table;
      const o=E.make(legacy?original:kind,0,0);
      Object.assign(o,{width:draft.width,height:draft.height});
      if(table)E.table({objects:[o],groups:[]},o,draft.capacity);
      canvas.setAttribute('viewBox',[-10,-10,o.width+20,o.height+20].join(' '));
      canvas.innerHTML=(F.defs+draw({...o,art:draft.art},F.symbol(o),active)).replaceAll('id="cf','id="editcf').replaceAll('url(#cf','url(#editcf');
      $('itemInfo').textContent=(legacy?'Custom object':catalog[kind][0])+' · '+o.width+' × '+o.height+(table?' · '+draft.capacity+' places (chairs added on placement)':'');
    }
    function action(a,b){
      if(cls!==activeClassRecord()||!node.open||uiState.pageLocked||uiState.visibilityMode)throw Error('Reopen the room.');
      guard();
      const layers=draft.art.layers;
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
      if(['mirror','center','left','top','addLayer','clone','remove','front','back'].includes(a))remember();
      const p=layers[active];
      if(a==='mirror')p.flip=!p.flip;
      else if(a==='center')p.x=p.y=50;
      else if(a==='left')p.x=p.w/2;
      else if(a==='top')p.y=p.h/2;
      else if(['addLayer','clone'].includes(a)){
        if(layers.length>=40)throw Error('Use up to 40 layers.');
        layers.push(a==='clone'?{...layers[active]}:art({layers:[{kind:$('itemShape').value}]}).layers[0]);active=layers.length-1;
      }else if(a==='remove'){layers.splice(active,1);active=Math.min(active,layers.length-1);}
      else if(a==='front'||a==='back'){
        const next=active+(a==='front'?1:-1);
        if(layers[next]){[layers[active],layers[next]]=[layers[next],layers[active]];active=next;}
      }else{
        if(['replace','deleteDesign'].includes(a)&&!source)throw Error('Select a saved design first.');
        if(a==='deleteDesign'){
          if(!source)return;
          if(!b.dataset.confirm){b.textContent='Confirm deletion';b.dataset.confirm='yes';return;}
          pushUndoSnapshot('Remove design');state.customObjects=state.customObjects.filter(v=>v.type!==source);
        }else{
          if(!draft.art.base&&!layers.length)throw Error('Show the original artwork or add a shape.');
          for(const id of ['itemW','itemH',...(['round','table'].includes(draft.kind)?['itemCount']:[])]){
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
          if(replace&&$('artUpdate').checked)updateArtwork(source,draft);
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
    node.oninput=e=>{
      if(e.target.tagName!=='INPUT'||['itemName','artFile','partColor','artUpdate'].includes(e.target.id))return;
      remember();const p=draft.art.layers[active];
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
      const current=draft.art.layers[active];
      if(current?.kind==='Freehand'){
        remember();current.points=[];current.w=current.h=100;current.x=current.y=50;current.angle=0;current.flip=false;
        drag={pen:true,matrix:canvas.getScreenCTM().inverse()};canvas.setPointerCapture(e.pointerId);
        canvas.onpointermove(e);return;
      }
      const layer=e.target.closest('[data-layer]');if(!layer)return;
      active=Number(layer.dataset.layer);const p=draft.art.layers[active];
      const matrix=canvas.getScreenCTM().inverse(),pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix);
      remember();drag={matrix,pt,x:p.x,y:p.y};canvas.setPointerCapture(e.pointerId);controls();preview();
    };
    canvas.onpointermove=e=>{
      if(!drag)return;
      const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(drag.matrix),p=draft.art.layers[active];
      if(drag.pen){
        if(p.points.length<256)p.points.push([pt.x,pt.y].map((v,i)=>Math.round(number(v*100/(i?draft.height:draft.width)-50,-50,50,0))));
        controls();preview();return;
      }
      p.x=number(drag.x+100*(pt.x-drag.pt.x)/(canvas.viewBox.baseVal.width-20),0,100,50);
      p.y=number(drag.y+100*(pt.y-drag.pt.y)/(canvas.viewBox.baseVal.height-20),0,100,50);
      controls();preview();
    };
    canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};
    canvas.onlostpointercapture=()=>{drag=null;};
    if(legacy){
      $('itemKind').insertAdjacentHTML('beforeend','<option value="legacy">Custom object</option>');
      $('itemKind').disabled=true;$('itemLibrary').disabled=true;
      node.querySelector('[data-hub=saveDesign]').hidden=true;
    }
    load(item?{kind:original,width:item.width,height:item.height,capacity:item.capacity,art:item.art}:{kind:'plant'},item?.label||catalog[original]?.[0]);
  }
  return {open,art,recipe,draw};
})();
