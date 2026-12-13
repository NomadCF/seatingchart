  function freeformSelectedObjects({ includeLocked = true } = {}) {
    const selected = uiState.freeformSelectedObjectIds || new Set();
    return (state.freeformLayout?.objects || []).filter(obj => selected.has(obj.id) && (includeLocked || !obj.locked));
  }

  function selectedFreeformBounds(objects = freeformSelectedObjects()) {
    if (!objects.length) return null;
    const bounds = objects.map(freeformObjectBounds);
    const x = Math.min(...bounds.map(item => item.x));
    const y = Math.min(...bounds.map(item => item.y));
    const right = Math.max(...bounds.map(item => item.x + item.width));
    const bottom = Math.max(...bounds.map(item => item.y + item.height));
    return { x, y, width:right-x, height:bottom-y, right, bottom };
  }

  function alignmentGuideElements() {
    const grid = el('seatGrid');
    if (!grid || state.layoutMode !== 'freeform') return {};
    let vertical = grid.querySelector('.freeform-alignment-guide.vertical');
    let horizontal = grid.querySelector('.freeform-alignment-guide.horizontal');
    if (!vertical) { vertical=document.createElement('div'); vertical.className='freeform-alignment-guide vertical no-print'; grid.appendChild(vertical); }
    if (!horizontal) { horizontal=document.createElement('div'); horizontal.className='freeform-alignment-guide horizontal no-print'; grid.appendChild(horizontal); }
    return { vertical, horizontal };
  }

  function clearAlignmentGuides() {
    document.querySelectorAll('.freeform-alignment-guide').forEach(node => node.classList.remove('show'));
  }

  function applyMagneticAlignment(drag, candidateMap) {
    const canvas = state.freeformLayout?.canvas || {};
    if (!canvas.magneticGuides || drag.resize || !candidateMap?.size) { clearAlignmentGuides(); return candidateMap; }
    const movingIds = drag.ids || new Set(candidateMap.keys());
    const moving = (state.freeformLayout?.objects || []).filter(obj => movingIds.has(obj.id)).map(obj => ({ ...obj, ...(candidateMap.get(obj.id) || {}) }));
    const external = (state.freeformLayout?.objects || []).filter(obj => !movingIds.has(obj.id));
    const movingBounds = selectedFreeformBounds(moving);
    if (!movingBounds || !external.length) { clearAlignmentGuides(); return candidateMap; }
    const gridSize = Math.max(5, Number(canvas.gridSize) || 40);
    const threshold = Math.max(9, Math.min(18, gridSize * 0.3)) / Math.max(0.2, freeformCanvasZoom());
    const movingX = [movingBounds.x, movingBounds.x + movingBounds.width/2, movingBounds.right];
    const movingY = [movingBounds.y, movingBounds.y + movingBounds.height/2, movingBounds.bottom];
    let bestX = null, bestY = null;
    external.forEach(obj => {
      const b=freeformObjectBounds(obj);
      [b.x,b.x+b.width/2,b.x+b.width].forEach(target => movingX.forEach(source => { const delta=target-source; if(Math.abs(delta)<=threshold && (!bestX || Math.abs(delta)<Math.abs(bestX.delta))) bestX={delta,target}; }));
      [b.y,b.y+b.height/2,b.y+b.height].forEach(target => movingY.forEach(source => { const delta=target-source; if(Math.abs(delta)<=threshold && (!bestY || Math.abs(delta)<Math.abs(bestY.delta))) bestY={delta,target}; }));
    });
    if (bestX || bestY) {
      drag.magneticAlignedX = Boolean(bestX);
      drag.magneticAlignedY = Boolean(bestY);
      const adjusted = new Map();
      candidateMap.forEach((candidate,id)=>adjusted.set(id,{...candidate,x:candidate.x==null?candidate.x:candidate.x+(bestX?.delta||0),y:candidate.y==null?candidate.y:candidate.y+(bestY?.delta||0)}));
      const {vertical,horizontal}=alignmentGuideElements();
      if(vertical){vertical.classList.toggle('show',!!bestX);if(bestX)vertical.style.left=`${bestX.target}px`;}
      if(horizontal){horizontal.classList.toggle('show',!!bestY);if(bestY)horizontal.style.top=`${bestY.target}px`;}
      return adjusted;
    }
    drag.magneticAlignedX = false;
    drag.magneticAlignedY = false;
    clearAlignmentGuides();
    return candidateMap;
  }

  function onFreeformSelectionChanged() {
    const count = uiState.freeformSelectedObjectIds?.size || 0;
    if (el('freeformSelectionSummary')) {
      const selected = freeformSelectedObjects({includeLocked:true});
      const layers = selected.map(obj=>Number(obj.zIndex)||1);
      const layerText = layers.length ? ` · layer${layers.length===1?'':'s'} ${Math.min(...layers)}${layers.length>1?`–${Math.max(...layers)}`:''}` : '';
      el('freeformSelectionSummary').textContent = `${count} object${count===1?'':'s'} selected${count>1?' · drag any selected object to move the selection together':''}${layerText}`;
    }
    const disabled = count === 0;
    document.querySelectorAll('[data-requires-freeform-selection]').forEach(button => { button.disabled=disabled; });
    const selected=freeformSelectedObjects({includeLocked:true});
    const selectedGroupIds=new Set(selected.map(obj=>String(obj.groupId||'')).filter(Boolean));
    const groupButton=el('groupFreeformSelectionBtn');
    if(groupButton)groupButton.disabled=count<2;
    const ungroupButton=el('ungroupFreeformSelectionInlineBtn');
    if(ungroupButton)ungroupButton.disabled=!selectedGroupIds.size;
    const lockGroupButton=el('lockFreeformGroupBtn');
    if(lockGroupButton){
      const groupObjects=(state.freeformLayout?.objects||[]).filter(obj=>selectedGroupIds.has(String(obj.groupId||'')));
      const groupsLocked=groupObjects.length>0&&groupObjects.every(obj=>obj.locked);
      lockGroupButton.disabled=!selectedGroupIds.size;
      lockGroupButton.textContent=groupsLocked?'Unlock group':'Lock group';
      lockGroupButton.setAttribute('aria-label',groupsLocked?'Unlock all objects in the selected group':'Lock all objects in the selected group');
    }
    updateFreeformMinimap();
  }
