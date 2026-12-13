  function setKeyboardCarry(studentId) {
    const student = getStudent(studentId);
    uiState.keyboardCarryStudentId = student ? String(student.id) : '';
    document.body.classList.toggle('keyboard-carry-active', Boolean(student));
    document.querySelectorAll('.keyboard-seat-target').forEach(node => node.classList.remove('keyboard-seat-target'));
    if (student) {
      if (el('keyboardCarryText')) el('keyboardCarryText').textContent = `Keyboard placement: ${studentDisplay(student)}. Focus a seat and press Enter or Space to place; Escape cancels.`;
      document.querySelectorAll('.cell.seat,.freeform-object.seat').forEach(node => node.classList.add('keyboard-seat-target'));
    }
  }

  function gridFocusMove(node, key) {
    const cellKey = node.dataset.cellKey;
    const cell = state.cells[cellKey];
    if (!cell) return;
    const delta = { ArrowUp: [-1,0], ArrowDown: [1,0], ArrowLeft: [0,-1], ArrowRight: [0,1] }[key];
    if (!delta) return;
    const next = document.querySelector(`.cell[data-cell-key="${cssEscape(keyOf(Number(cell.row)+delta[0],Number(cell.col)+delta[1]))}"]`);
    next?.focus?.();
  }

  function enhanceKeyboardTargets() {
    document.querySelectorAll('.student-card[data-student-id]').forEach(card => {
      card.tabIndex = -1;
      card.removeAttribute('role');
      card.removeAttribute('aria-label');
      let button = card.querySelector('.keyboard-student-pickup');
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'tiny ghost keyboard-student-pickup';
        button.textContent = 'Place';
        const actions = card.querySelector('.card-actions') || card;
        actions.insertBefore(button, actions.firstChild);
      }
      button.dataset.keyboardStudentId = card.dataset.studentId;
      button.setAttribute('aria-label', `Select ${card.querySelector('.student-name-text')?.textContent || 'student'} for keyboard seat placement`);
      button.title = 'Select this student for keyboard seat placement';
    });
    document.querySelectorAll('.cell[data-cell-key]').forEach(node => {
      node.tabIndex = -1;
      node.removeAttribute('role');
      node.removeAttribute('aria-label');
      const cell = state.cells[node.dataset.cellKey];
      const student = getStudent(cell?.assignedStudentId);
      let button = node.querySelector('.keyboard-seat-focus');
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'keyboard-seat-focus';
        node.appendChild(button);
      }
      button.dataset.keyboardCellKey = node.dataset.cellKey;
      button.setAttribute('aria-label', `Cell ${cell?.row || ''},${cell?.col || ''}, ${objectLabel(cell?.type || 'empty')}${student ? `, assigned to ${studentDisplay(student)}` : ''}. Double-click or press and hold for seat settings.`);
      button.title = uiState.keyboardCarryStudentId
        ? 'Place the selected student here'
        : 'Double-click for seat settings. On touch, double-tap or press and hold.';
    });
    document.querySelectorAll('.freeform-object[data-object-id]').forEach(node => {
      node.tabIndex = -1;
      node.removeAttribute('role');
      let button = node.querySelector('.keyboard-freeform-seat-focus');
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'keyboard-freeform-seat-focus';
        button.title = 'Arrow keys move; Shift moves farther; Alt moves 1 pixel; [ and ] rotate; plus/minus resize; L locks or unlocks.';
        node.appendChild(button);
      }
      button.dataset.keyboardObjectId = node.dataset.objectId;
      const objectName = node.querySelector('.freeform-object-title')?.textContent || node.dataset.type || 'object';
      button.setAttribute('aria-label', `Freeform ${objectName}. Arrow keys move, brackets rotate, plus or minus resize, and L changes lock state.`.trim());
    });
  }

  function keyboardEditFreeformObject(node, event) {
    const id = node?.dataset?.objectId;
    const obj = (state.freeformLayout?.objects || []).find(item => item.id === id);
    if (!obj || eyeModeBlocksRoomEditing()) return false;
    if (event.key.toLowerCase() === 'l') {
      selectFreeformObject(id, false, true);
      lockSelectedFreeformObject(true);
      return true;
    }
    if (obj.locked) return false;
    if (event.key === '[') { selectFreeformObject(id, false, true); rotateFreeformObject(id, event.shiftKey ? -45 : -15); return true; }
    if (event.key === ']') { selectFreeformObject(id, false, true); rotateFreeformObject(id, event.shiftKey ? 45 : 15); return true; }
    const editableKeys = new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','_']);
    if (!editableKeys.has(event.key)) return false;
    const fine = event.altKey ? 1 : Math.max(1, Number(state.freeformLayout?.canvas?.gridSize || pageSettings().freeformGridSize || 10));
    const step = event.shiftKey ? fine * 5 : fine;
    selectFreeformObject(id, false, true);
    const targets=freeformMotionTargets(id);
    if(!targets.length)return true;
    pushUndoSnapshot('Before keyboard Freeform edit');
    if(event.key.startsWith('Arrow')){
      const dx=(event.key==='ArrowRight'?step:event.key==='ArrowLeft'?-step:0);
      const dy=(event.key==='ArrowDown'?step:event.key==='ArrowUp'?-step:0);
      const candidates=targets.map(o=>({...o,x:o.x+dx,y:o.y+dy}));
      if(StudioModel.constrain(candidates,state.freeformLayout.canvas)){
        targets.forEach((o,i)=>{o.x=candidates[i].x;o.y=candidates[i].y;});
      }
    }
    if (event.key === '+' || event.key === '=') {
      obj.width = Math.max(40, Number(obj.width || 0) + step);
      obj.height = Math.max(40, Number(obj.height || 0) + step);
    }
    if (event.key === '-' || event.key === '_') {
      obj.width = Math.max(obj.type === 'seat' ? MIN_FREEFORM_SEAT_WIDTH : 40, Number(obj.width || 0) - step);
      obj.height = Math.max(obj.type === 'seat' ? MIN_FREEFORM_SEAT_HEIGHT : 40, Number(obj.height || 0) - step);
    }
    rememberFreeformGeometry(targets);
    commitFreeformLayoutChange('freeform-keyboard-edit', { render: true, syncToGrid: false });
    setLiveStatusMessage(`Updated ${freeformObjectLabel(obj)} with keyboard controls.`);
    return true;
  }

  function onKeyboardPlacement(event) {
    const pickupButton = event.target.closest?.('.keyboard-student-pickup[data-keyboard-student-id]');
    const studentCard = event.target.closest?.('.student-card[data-student-id]');
    if ((pickupButton || studentCard) && ['Enter',' '].includes(event.key)) {
      event.preventDefault(); setKeyboardCarry(pickupButton?.dataset.keyboardStudentId || studentCard.dataset.studentId); return;
    }
    if (event.key === 'Escape' && uiState.keyboardCarryStudentId) { event.preventDefault(); setKeyboardCarry(''); return; }
    const cellButton = event.target.closest?.('.keyboard-seat-focus[data-keyboard-cell-key]');
    const cellNode = cellButton?.closest('.cell[data-cell-key]') || event.target.closest?.('.cell[data-cell-key]');
    if (cellNode) {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); gridFocusMove(cellNode,event.key); return; }
      if (['Enter',' '].includes(event.key)) {
        const key = cellButton?.dataset.keyboardCellKey || cellNode.dataset.cellKey; const cell = state.cells[key];
        if (uiState.keyboardCarryStudentId && cell?.type === 'seat') { event.preventDefault(); assignStudentToCell(uiState.keyboardCarryStudentId,key,true,true); setKeyboardCarry(''); (cellButton || cellNode).focus(); }
        else if (cell?.assignedStudentId) { event.preventDefault(); setKeyboardCarry(cell.assignedStudentId); }
      }
      if ((event.key === 'Delete' || event.key === 'Backspace') && state.cells[cellNode.dataset.cellKey]?.assignedStudentId && !state.cells[cellNode.dataset.cellKey]?.manual) {
        event.preventDefault(); state.cells[cellNode.dataset.cellKey].assignedStudentId = null; renderAll();
      }
    }
    const freeformButton = event.target.closest?.('.keyboard-freeform-seat-focus[data-keyboard-object-id]');
    const freeformNode = freeformButton?.closest('.freeform-object[data-object-id]') || event.target.closest?.('.freeform-object[data-object-id]');
    if (freeformNode && ['Enter',' '].includes(event.key) && uiState.keyboardCarryStudentId && freeformNode.classList.contains('seat')) {
      event.preventDefault(); assignStudentToFreeformObject(uiState.keyboardCarryStudentId,freeformNode.dataset.objectId,true,true); setKeyboardCarry(''); freeformButton?.focus(); return;
    }
    if (freeformNode && !event.ctrlKey && !event.metaKey && keyboardEditFreeformObject(freeformNode, event)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
