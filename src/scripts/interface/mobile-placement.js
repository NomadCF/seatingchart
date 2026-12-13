function mobileCarryLabel(payload) {
  if (!payload) return '';
  if (payload.type === 'student') {
    const student = getStudent(payload.id);
    return student ? `Place ${studentDisplay(student)}` : 'Place student';
  }
  if (payload.type === 'group') {
    const group = getGroup(payload.id);
    return group ? `Reserve a seat for ${group.name}` : 'Reserve a seat';
  }
  return 'Place item';
}

function mobileCarryPayloadFromTarget(target) {
  if (!isMobileViewport() || uiState.pageLocked || !target) return null;
  if (target.closest?.('#groupManagerModal')) return null;
  if (target.closest?.('button, input, select, textarea, a, .context-menu')) return null;
  const seated = target.closest?.('[data-seat-student-id]');
  if (seated?.dataset?.seatStudentId) return { type: 'student', id: seated.dataset.seatStudentId };
  const studentCard = target.closest?.('.student-card[data-student-id], .group-member-chip[data-student-id], .group-manager-member[data-student-id]');
  if (studentCard?.dataset?.studentId) return { type: 'student', id: studentCard.dataset.studentId };
  const groupCard = target.closest?.('.group-card[data-group-id], .group-manager-group[data-group-id]');
  if (groupCard?.dataset?.groupId) return { type: 'group', id: groupCard.dataset.groupId };
  return null;
}

function mountMobileCarryBanner(banner) {
  if (!banner) return;
  const centerPanel = document.querySelector('main.app > .center-panel');
  const gridWrap = centerPanel ? Array.from(centerPanel.children).find(child => child.classList?.contains('grid-wrap')) : null;
  if (centerPanel && gridWrap) {
    if (banner.parentElement !== centerPanel || banner.nextElementSibling !== gridWrap) centerPanel.insertBefore(banner, gridWrap);
  } else if (banner.parentElement !== document.body) {
    document.body.appendChild(banner);
  }
}

function ensureMobileCarryBanner() {
  let banner = document.getElementById('mobileCarryBanner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'mobileCarryBanner';
    banner.className = 'mobile-carry-banner no-print';
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    banner.innerHTML = `
          <div class="mobile-carry-text"><strong id="mobileCarryTitle">Ready to place</strong><span id="mobileCarryHint">Choose a student, then tap a seat.</span></div>
          <button id="mobileCarryCancelBtn" class="secondary tiny" type="button">Cancel</button>
        `;
    banner.querySelector('#mobileCarryCancelBtn')?.addEventListener('click', clearMobileCarryItem);
  }
  mountMobileCarryBanner(banner);
  return banner;
}

function updateMobileCarryUi() {
  const payload = uiState.mobileCarryItem;
  document.body.classList.toggle('mobile-carrying', Boolean(payload));
  const banner = ensureMobileCarryBanner();
  mountMobileCarryBanner(banner);
  const title = banner.querySelector('#mobileCarryTitle');
  const hint = banner.querySelector('#mobileCarryHint');
  if (title) title.textContent = payload ? mobileCarryLabel(payload) : 'Ready to place';
  if (hint) {
    if (!payload) hint.textContent = 'Choose a student or group, then tap a seat.';
    else if (payload.type === 'student') hint.textContent = 'Tap anywhere on a seat. If it is occupied, the students will swap.';
    else hint.textContent = 'Tap anywhere on a seat to reserve it for this group.';
  }
  document.querySelectorAll('.mobile-carry-selected').forEach(item => item.classList.remove('mobile-carry-selected'));
  if (payload?.type === 'student') {
    document.querySelectorAll(`[data-student-id="${cssEscape(payload.id)}"], [data-seat-student-id="${cssEscape(payload.id)}"]`).forEach(item => item.classList.add('mobile-carry-selected'));
  }
  if (payload?.type === 'group') {
    document.querySelectorAll(`[data-group-id="${cssEscape(payload.id)}"]`).forEach(item => item.classList.add('mobile-carry-selected'));
  }
  document.querySelectorAll('.cell.seat, .freeform-object.seat').forEach(seat => {
    seat.classList.toggle('mobile-placement-target', Boolean(payload));
    seat.toggleAttribute('data-mobile-placement-target', Boolean(payload));
  });
}

function setMobileCarryItem(payload) {
  if (!payload || !isMobileViewport()) return false;
  if (payload.type === 'student' && !getStudent(payload.id)) return false;
  if (payload.type === 'group' && !getGroup(payload.id)) return false;
  uiState.mobileCarryItem = { type: payload.type, id: String(payload.id) };
  if (uiState.mobileActivePanel !== 'layout') setMobilePanel('layout');
  updateMobileCarryUi();
  hideMobileActionDrawer();
  setLiveStatusMessage(`${mobileCarryLabel(uiState.mobileCarryItem)} selected. Tap anywhere on a seat.`);
  return true;
}

function clearMobileCarryItem() {
  uiState.mobileCarryItem = null;
  document.querySelectorAll('.mobile-carry-target').forEach(item => item.classList.remove('mobile-carry-target'));
  updateMobileCarryUi();
  hideMobileActionDrawer();
}

function applyMobileCarryToCell(cellKey) {
  const payload = uiState.mobileCarryItem;
  const cell = state.cells[cellKey];
  if (!payload || !cell) return false;
  if (cell.type !== 'seat') {
    setLiveStatusMessage(`${objectLabel(cell.type)} is not an assignable seat. Choose a seat cell.`);
    updateMobileCarryUi();
    return true;
  }
  if (payload.type === 'student') {
    const student = getStudent(payload.id);
    assignStudentToCell(payload.id, cellKey, true, true, {
      onComplete: (placed, reason = '') => {
        if (placed) {
          clearMobileCarryItem();
          if (student) setLiveStatusMessage(`Placed ${studentDisplay(student)} at seat ${cell.row},${cell.col}.`);
        } else {
          updateMobileCarryUi();
          if (student && reason === 'cancelled') setLiveStatusMessage(`Placement canceled. ${studentDisplay(student)} is still selected; tap another seat or Cancel.`);
          else if (student && reason !== 'pending-confirmation') setLiveStatusMessage(`Could not place ${studentDisplay(student)} in that seat. Choose another seat or Cancel.`);
        }
      }
    });
    return true;
  }
  if (payload.type === 'group') {
    const keys = isContextCellSelectionBatch(cellKey) ? selectedCellKeysArray() : [cellKey];
    let changed = 0;
    keys.forEach(key => { if (addGroupAnchorWithoutRender(payload.id, key)) changed += 1; });
    const group = getGroup(payload.id);
    clearMobileCarryItem();
    renderAll();
    setLiveStatusMessage(`Reserved ${changed || 1} seat${(changed || 1) === 1 ? '' : 's'} for group "${group ? group.name : 'Group'}".`);
    return true;
  }
  return false;
}

function applyMobileCarryToFreeformObject(objectId) {
  const payload = uiState.mobileCarryItem;
  const target = (state.freeformLayout?.objects || []).find(obj => String(obj.id) === String(objectId));
  if (!payload || !target) return false;
  if (target.type !== 'seat') {
    setLiveStatusMessage(`${objectLabel(target.type)} is not an assignable seat. Choose a seat object.`);
    updateMobileCarryUi();
    return true;
  }
  if (target.locked) {
    blockLockedSeatEditAction();
    updateMobileCarryUi();
    return true;
  }
  if (payload.type === 'student') {
    const student = getStudent(payload.id);
    assignStudentToFreeformObject(payload.id, target.id, true, true, {
      onComplete: (placed, reason = '') => {
        if (placed) {
          clearMobileCarryItem();
          if (student) setLiveStatusMessage(`${studentDisplay(student)} placed in the selected Freeform seat.`);
        } else {
          updateMobileCarryUi();
          if (student && reason === 'cancelled') setLiveStatusMessage(`Placement canceled. ${studentDisplay(student)} is still selected; tap another seat or Cancel.`);
          else if (student && reason !== 'pending-confirmation') setLiveStatusMessage(`Could not place ${studentDisplay(student)} in that Freeform seat. Choose another seat or Cancel.`);
        }
      }
    });
    return true;
  }
  if (payload.type === 'group') {
    const cellKey = ensureFreeformSeatGridLink(target);
    if (!cellKey) return true;
    addGroupAnchorWithoutRender(payload.id, cellKey);
    mirrorLinkedFreeformSeatsFromGrid(cellKey);
    const group = getGroup(payload.id);
    clearMobileCarryItem();
    renderAll();
    setLiveStatusMessage(`Reserved this Freeform seat for group "${group ? group.name : 'Group'}".`);
    return true;
  }
  return false;
}

function ensureMobileCarryGhost() {
  let ghost = document.getElementById('mobileCarryGhost');
  if (!ghost) {
    ghost = document.createElement('div');
    ghost.id = 'mobileCarryGhost';
    ghost.className = 'mobile-carry-ghost no-print';
    document.body.appendChild(ghost);
  }
  return ghost;
}

function installMobileCarrySupport() {
  if (document.body.dataset.mobileCarryInstalled === 'true') return;
  document.body.dataset.mobileCarryInstalled = 'true';
  let pending = null;
  let dragActive = false;

  const resetDragVisuals = () => {
    ensureMobileCarryGhost().classList.remove('show');
    document.querySelectorAll('.mobile-carry-target').forEach(item => item.classList.remove('mobile-carry-target'));
    dragActive = false;
  };

  document.addEventListener('pointerdown', event => {
    if (!isMobileViewport() || uiState.pageLocked) return;
    const payload = mobileCarryPayloadFromTarget(event.target);
    if (!payload) return;
    pending = { payload, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY };
  }, { passive: true });

  document.addEventListener('pointermove', event => {
    if (!pending || pending.pointerId !== event.pointerId || !isMobileViewport()) return;
    const distance = Math.hypot(event.clientX - pending.startX, event.clientY - pending.startY);
    if (!dragActive && distance < 14) return;
    if (!dragActive) {
      dragActive = true;
      setMobileCarryItem(pending.payload);
    }
    event.preventDefault();
    const ghost = ensureMobileCarryGhost();
    ghost.textContent = mobileCarryLabel(uiState.mobileCarryItem || pending.payload);
    ghost.style.left = `${event.clientX}px`;
    ghost.style.top = `${event.clientY}px`;
    ghost.classList.add('show');

    document.querySelectorAll('.mobile-carry-target').forEach(item => item.classList.remove('mobile-carry-target'));
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const navButton = under?.closest?.('[data-mobile-panel]');
    if (navButton?.dataset.mobilePanel === 'layout') {
      navButton.classList.add('mobile-carry-target');
      if (uiState.mobileActivePanel !== 'layout') setMobilePanel('layout');
      return;
    }
    const cell = under?.closest?.('.cell[data-cell-key]');
    if (cell && state.cells[cell.dataset.cellKey]?.type === 'seat') cell.classList.add('mobile-carry-target');
  }, { passive: false });

  document.addEventListener('pointerup', event => {
    if (!pending || pending.pointerId !== event.pointerId) return;
    const wasDragging = dragActive;
    const payload = pending.payload;
    pending = null;
    resetDragVisuals();
    if (!isMobileViewport()) return;
    if (!wasDragging) return;

    event.preventDefault();
    if (!uiState.mobileCarryItem) setMobileCarryItem(payload);
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const navButton = under?.closest?.('[data-mobile-panel]');
    const cell = under?.closest?.('.cell[data-cell-key]');
    const groupDrop = under?.closest?.('.group-card[data-group-id], .group-manager-group[data-group-id]');

    if (navButton?.dataset.mobilePanel) {
      setMobilePanel(navButton.dataset.mobilePanel);
      updateMobileCarryUi();
      return;
    }
    if (cell?.dataset?.cellKey) {
      applyMobileCarryToCell(cell.dataset.cellKey);
      return;
    }
    if (groupDrop?.dataset?.groupId && (uiState.mobileCarryItem || payload).type === 'student') {
      addStudentToGroup(groupDrop.dataset.groupId, (uiState.mobileCarryItem || payload).id, true);
      clearMobileCarryItem();
      return;
    }
    updateMobileCarryUi();
  }, { passive: false });

  document.addEventListener('pointercancel', () => {
    pending = null;
    resetDragVisuals();
  }, { passive: true });
}

