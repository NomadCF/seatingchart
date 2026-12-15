window.SeatGuidanceV66 = (() => {
  let activeStudentId = '';
  let pinned = false;
  let installed = false;
  let observer = null;
  let results = [];
  let renderTimer = null;

  function studentName(studentId) {
    return studentDisplay(getStudent(studentId) || { id: studentId });
  }

  function resultKeyForElement(element) {
    if (!element) return '';
    if (state.layoutMode === 'freeform') return String(element.dataset.objectId || '');
    return String(element.dataset.cellKey || '');
  }

  function seatElements() {
    const grid = el('seatGrid');
    if (!grid) return [];
    return state.layoutMode === 'freeform'
      ? [...grid.querySelectorAll('.freeform-object.seat[data-object-id]')]
      : [...grid.querySelectorAll('.cell.seat[data-cell-key]')];
  }

  // Score copies of the same descriptors used for generation. No live seat, lock
  // or legacy cell link should change while the teacher previews alternatives.
  function calculate(studentId, { allowSwap = false } = {}) {
    const students = seatingStudents();
    const byId = new Map(students.map(student => [student.id, student]));
    const student = byId.get(studentId);
    if (!student) return [];
    const seats = currentRuleSeatDescriptors();
    const freeform = state.layoutMode === 'freeform';
    const targets = freeform
      ? freeformSeatObjectsSorted()
      : seats.map(seat => ({...state.cells[seat.key], key: seat.key}));
    const source = seats.findIndex(seat => seat.assignedStudentId === studentId);
    const fixed = i => seats[i].manual || freeform && ClassroomEngine.fixed(state.freeformLayout, targets[i]);
    const sourceFixed = source >= 0 && fixed(source);
    const order = NeedPriority.order();
    const options = seats.map((seat, i) => {
      const target = {...targets[i]};
      const key = freeform ? target.id : seat.key;
      const occupant = seat.assignedStudentId;
      const swap = occupant && occupant !== studentId;
      const blocked = message => ({ key, target, status:'blocked', score:10000, messages:[message] });
      if (sourceFixed) return blocked('Unlock the current seat before moving this student.');
      if (fixed(i)) return blocked('This seat is locked.');
      if (swap && (!allowSwap || source < 0 || !byId.has(occupant))) return blocked('This seat is occupied.');
      const trial = seats.slice();
      if (source >= 0) trial[source] = {...seats[source], assignedStudentId:occupant || null};
      trial[i] = {...seat, assignedStudentId:studentId};
      const affected = evaluateCurrentRuleViolations({ seats:trial, students, includeUnseated:false })
        .filter(item => item.studentIds.some(id => id === studentId || swap && id === occupant)
          || item.id === 'room-object:near-teacher' && student.requirements?.nearTeacher
          || item.id === 'room-object:away-door' && student.requirements?.awayDoor
          || item.id === 'room-object:away-window' && student.requirements?.awayWindow);
      const bad = affected.filter(item => item.severity === 'bad');
      if (!bad.length && (!ClassroomEngine.eligible(student,seat) || swap && !ClassroomEngine.eligible(byId.get(occupant),seats[source]))) {
        return blocked('This seat conflicts with a required placement or group reservation.');
      }
      return {
        key, target,
        status: bad.length ? 'invalid' : affected.length ? 'caution' : 'valid',
        ...NeedPriority.chartScore(students, trial),
        score: bad.length * 100 + affected.length * 10 + (swap ? 3 : source === i ? 0 : 1),
        proximity: student.requirements.nearTeacher ? NeedPriority.teacherLabel(seat, seats) : '',
        messages: (bad.length ? bad : affected).map(item => item.message)
      };
    });
    const rank = {valid:0, caution:0, invalid:1, blocked:2};
    return options.sort((a,b) => rank[a.status] - rank[b.status]
      || (a.status === 'blocked' ? 0 : NeedPriority.compareChart(a, b, order))
      || a.score - b.score || a.key.localeCompare(b.key));
  }

  function statusText(result) {
    if (!result) return '';
    if (result.status === 'valid') return result.proximity || 'Meets the configured rules and needs.';
    if (result.status === 'caution') return [result.messages[0] || 'This seat breaks a preference.', result.proximity].filter(Boolean).join(' ');
    if (result.status === 'invalid') return result.messages[0] || 'This seat breaks a required rule.';
    return result.messages[0] || 'This seat is unavailable.';
  }

  function ensureBanner() {
    let banner = el('seatGuidanceBanner');
    if (banner) return banner;
    banner = document.createElement('section');
    banner.id = 'seatGuidanceBanner';
    banner.className = 'seat-guidance-banner no-print';
    banner.hidden = true;
    banner.innerHTML = `
      <div class="seat-guidance-copy">
        <strong id="seatGuidanceTitle">Seat guidance</strong>
        <span id="seatGuidanceMessage">Choose a student to preview valid seats.</span>
      </div>
      <div class="button-row">
        <button id="seatGuidanceBestBtn" type="button">Place in best seat</button>
        <button id="seatGuidanceClearBtn" class="secondary" type="button">Clear</button>
      </div>`;
    document.body.appendChild(banner);
    el('seatGuidanceBestBtn')?.addEventListener('click', () => placeBestSeat(activeStudentId));
    el('seatGuidanceClearBtn')?.addEventListener('click', clear);
    return banner;
  }

  function applyVisuals() {
    const banner = ensureBanner();
    const byKey = new Map(results.map(item => [item.key, item]));
    seatElements().forEach(node => {
      const result = byKey.get(resultKeyForElement(node));
      node.classList.remove('seat-validity-valid', 'seat-validity-caution', 'seat-validity-invalid', 'seat-validity-blocked');
      node.removeAttribute('data-seat-validity-message');
      if (!result) return;
      node.classList.add(`seat-validity-${result.status}`);
      node.dataset.seatValidityMessage = statusText(result);
      node.setAttribute('aria-description', statusText(result));
    });
    if (!activeStudentId) {
      banner.hidden = true;
      return;
    }
    const valid = results.filter(item => item.status === 'valid').length;
    const caution = results.filter(item => item.status === 'caution').length;
    const invalid = results.length - valid - caution;
    banner.hidden = false;
    el('seatGuidanceTitle').textContent = `Valid seats for ${studentName(activeStudentId)}`;
    el('seatGuidanceMessage').textContent = `${valid} valid · ${caution} possible with a preference warning · ${invalid} unavailable or conflicting. Green is best, yellow needs review, and red should be avoided.`;
    const bestButton = el('seatGuidanceBestBtn');
    if (bestButton) bestButton.disabled = !results.some(item => item.status === 'valid' || item.status === 'caution');
  }

  function refreshVisualsSoon() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => {
      if (!activeStudentId) return;
      results = calculate(activeStudentId);
      applyVisuals();
    }, 20);
  }

  function show(studentId, options = {}) {
    if (!getStudent(studentId)) return false;
    activeStudentId = String(studentId);
    pinned = options.pinned !== false;
    results = calculate(activeStudentId);
    applyVisuals();
    setLiveStatusMessage(`Showing valid seats for ${studentName(activeStudentId)}. Green seats meet current rules; yellow seats need review; red seats conflict or are unavailable.`);
    return true;
  }

  function clear(options = {}) {
    activeStudentId = '';
    pinned = false;
    results = [];
    seatElements().forEach(node => {
      node.classList.remove('seat-validity-valid', 'seat-validity-caution', 'seat-validity-invalid', 'seat-validity-blocked');
      node.removeAttribute('data-seat-validity-message');
      node.removeAttribute('aria-description');
    });
    const banner = el('seatGuidanceBanner');
    if (banner) banner.hidden = true;
    if (options.announce !== false) setLiveStatusMessage('Seat guidance cleared.');
  }

  function bestSeatForStudent(studentId) {
    return calculate(studentId).find(item => item.status === 'valid' || item.status === 'caution') || null;
  }

  function placeBestSeat(studentId) {
    const best = bestSeatForStudent(studentId);
    if (!best) {
      setLiveStatusMessage(`No available seat satisfies the configured requirements for ${studentName(studentId)}.`);
      return false;
    }
    if (best.target.assignedStudentId === studentId) {
      setLiveStatusMessage(`${studentName(studentId)} is already in the best available seat.`);
      return true;
    }
    const placed = success => {
      if (!success) return;
      clear({ announce: false });
      setLiveStatusMessage(`${studentName(studentId)} was placed in the best currently available seat.`);
    };
    const assign = state.layoutMode === 'freeform' ? assignStudentToFreeformObject : assignStudentToCell;
    return assign(studentId, best.key, true, true, {onComplete:placed});
  }

  function ignoreFinding(findingId, reason = 'Teacher override') {
    const id = String(findingId || '');
    if(!id||!evaluateCurrentRuleViolations().some(f=>f.id===id&&f.severity!=='bad'))return false;
    try{ClassroomState.assertCurrent(ClassroomState.stamp(),'seating');}
    catch(error){setLiveStatusMessage(error.message);return false;}
    state.ruleOverrides = Array.isArray(state.ruleOverrides) ? state.ruleOverrides : [];
    if (!state.ruleOverrides.some(item => String(item.id) === id)) {
      pushUndoSnapshot('Dismiss preference warning');
      state.ruleOverrides.push(normalizeRuleOverride({ id, reason, createdAt: new Date().toISOString() }));
      persistActiveClass();
      scheduleLinkedAutoSave('rule-override');
      renderTargeted(['rules', 'status'], { reason: 'rule-override' });
    }
    return true;
  }

  function injectStudentButtons(root = document) {
    const cards = [];
    if (root?.matches?.('.student-card[data-student-id]')) cards.push(root);
    root?.querySelectorAll?.('.student-card[data-student-id]').forEach(card => cards.push(card));
    cards.forEach(card => {
      if (card.closest('#groupManagerModal') || card.querySelector('[data-show-valid-seats]')) return;
      const actions = card.querySelector('.card-actions') || card;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tiny secondary';
      button.dataset.showValidSeats = card.dataset.studentId;
      button.textContent = 'Valid seats';
      button.title = 'Highlight seats that satisfy this student’s configured rules and needs.';
      actions.appendChild(button);
    });
  }



  function installEvents() {
    document.addEventListener('click', event => {
      const button = event.target.closest?.('[data-show-valid-seats]');
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      show(button.dataset.showValidSeats, { pinned: true });
    });
    document.addEventListener('dragstart', event => {
      const card = event.target.closest?.('.student-card[data-student-id]');
      if (!card || card.closest('#groupManagerModal')) return;
      show(card.dataset.studentId, { pinned: false });
    }, true);
    const clearTransientGuidance = () => {
      if (!pinned) clear({ announce: false });
    };
    document.addEventListener('dragend', clearTransientGuidance, true);
    document.addEventListener('drop', clearTransientGuidance, true);
    document.addEventListener('pointerover', event => {
      if (!activeStudentId) return;
      const seat = event.target.closest?.('.cell.seat[data-seat-validity-message], .freeform-object.seat[data-seat-validity-message]');
      if (!seat) return;
      const message = el('seatGuidanceMessage');
      if (message) message.textContent = seat.dataset.seatValidityMessage;
    });
    document.addEventListener('pointerout', event => {
      if (!activeStudentId || !event.target.closest?.('[data-seat-validity-message]')) return;
      const message = el('seatGuidanceMessage');
      if (message) message.textContent = 'Green seats meet current rules, yellow seats need review, and red seats conflict or are unavailable.';
    });
  }

  function install() {
    if (installed) return;
    installed = true;
    ensureBanner();
    installEvents();
    const grid = el('seatGrid');
    if (grid) {
      observer = new MutationObserver(() => {
        if (activeStudentId) refreshVisualsSoon();
      });
      observer.observe(grid, { childList: true, subtree: true });
    }
  }

  function afterReady() {
    injectStudentButtons();
  }

  return Object.freeze({
    install,
    afterReady,
    show,
    clear,
    calculate,
    bestSeatForStudent,
    placeBestSeat,
    ignoreFinding,
    enhanceStudentCards: injectStudentButtons,
    refresh: refreshVisualsSoon,
    activeStudentId: () => activeStudentId,
    results: () => results.map(item => ({ ...item, target: undefined }))
  });
})();

'use strict';

