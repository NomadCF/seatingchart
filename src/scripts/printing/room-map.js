  function previewMap(){
    const include=$('MapNames').value;
    const copy=deepClone(room);
    if(copy.physicalRoom?.background)copy.physicalRoom.background.visible=false;
    for(const o of copy.objects){
      o.accessible=o.locked=o.manual=false;o.surface='standard';
      if(include==='blank')o.assignedStudentId=null;
      if(!$('MapLabels').checked)o.label='';
    }
    const svg=F.plan(copy,{people:include==='names'?seatingStudents():[],prefix:'output',names:include==='names'});
    $('Map').innerHTML=svg;
    $('Map').querySelector('svg').setAttribute('font-family','Arial, sans-serif');
    $('Map').querySelectorAll('[data-item]').forEach(n=>{n.removeAttribute('data-item');n.removeAttribute('data-kind');});
  }
  function mapDialog(){
  if(!APP_CONFIG.district.rosterPrint||SharedDriveCollaborationV64.currentInterfaceMode('printing')==='none')return setLiveStatusMessage('Printing disabled.');
    modal('Print the room',`<div class="cp-duo">
      <label>Seat labels<select id="cpMapNames">${option('numbers','Numbers only','numbers')}${option('names','Student names')}${option('blank','Empty room with seat numbers')}</select></label>
      ${check('MapLabels','Furniture labels',true)}</div>
      <div id="cpMap"></div><small>Review the preview before sharing. This copy omits background photos, notes, accessibility tags and locks.</small>
      <div class="cp-actions">${btn('printOptions','All print options')}${btn('saveMap','Download SVG','share')}${btn('printMap','Print / PDF','print','primary')}</div>`);
    $('MapLabels').onchange=$('MapNames').onchange=previewMap;previewMap();
  }
  function printMap(){
  if(!APP_CONFIG.district.rosterPrint||SharedDriveCollaborationV64.currentInterfaceMode('printing')==='none')return setLiveStatusMessage('Printing disabled.');
    const wrap=document.createElement('div'),style=document.createElement('style');
    wrap.id='cpPrintedRoom';// Unique gradient and pattern IDs keep the printed SVG independent of the hidden preview.
    wrap.innerHTML=$('Map').innerHTML.replaceAll('id="outputcf','id="printcf').replaceAll('url(#outputcf','url(#printcf');
    style.textContent='@page {size:landscape;margin:0.35in}';
    document.body.append(wrap,style);
    const clean=()=>{wrap.remove();style.remove();window.removeEventListener('afterprint',clean);};
    window.addEventListener('afterprint',clean);
    try{window.print();}catch(error){clean();throw error;}
  }
