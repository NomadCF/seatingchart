  function currentAssignmentMap() {
    return Object.fromEntries((uiState.seatingGeneratorSeats||[])
      .filter(seat=>seat.assignedStudentId).map(seat=>[seat.key,seat.assignedStudentId]));
  }

  function stopSeatingWorker(message = '') {
    if (el('cancelSeatingWorkerBtn')) el('cancelSeatingWorkerBtn').hidden = true;
    if (uiState.seatingWorker) uiState.seatingWorker.terminate();
    uiState.seatingWorker = null;
    if (uiState.seatingWorkerUrl) {
      URL.revokeObjectURL(uiState.seatingWorkerUrl);
      uiState.seatingWorkerUrl = '';
    }
    const moreButton = el('generateMoreCandidatesBtn');
    if (moreButton) { moreButton.disabled = false; moreButton.removeAttribute('aria-busy'); }
    if (message) {
      if (!uiState.seatingCandidates.length) el('seatingCandidateGrid').innerHTML = '';
      const text = el('seatingProgressText');
      if (text) text.textContent = message;
    }
  }

  function candidateAssignmentSignature(candidate) {
    return Object.entries(candidate?.assignment || {})
      .filter(([, studentId]) => studentId)
      .sort(([seatA], [seatB]) => String(seatA).localeCompare(String(seatB)))
      .map(([seatKey, studentId]) => `${String(seatKey)}:${String(studentId)}`)
      .join('|');
  }

  function candidateAssignmentByStudent(candidate) {
    const map = new Map();
    Object.entries(candidate?.assignment || {}).forEach(([key, studentId]) => { if (studentId) map.set(String(studentId), String(key)); });
    return map;
  }

  function candidateMovedStudents(candidate) {
    const current = new Map(Object.entries(currentAssignmentMap()).map(([key, id]) => [String(id), String(key)]));
    const next = candidateAssignmentByStudent(candidate);
    return state.students.map(student => {
      const from = current.get(String(student.id)) || '';
      const to = next.get(String(student.id)) || '';
      return from === to ? null : { student, from, to };
    }).filter(Boolean);
  }

  function candidateDifferenceCount(candidate, reference) {
    if (!reference) return 0;
    const a = candidateAssignmentByStudent(candidate);
    const b = candidateAssignmentByStudent(reference);
    return state.students.reduce((count, student) => count + (a.get(String(student.id)) !== b.get(String(student.id)) ? 1 : 0), 0);
  }

  function candidateSeatLabel(key) {
    if (!key) return 'Unassigned';
    const seat = (uiState.seatingGeneratorSeats || []).find(item => String(item.key) === String(key));
    return seat?.label || String(key);
  }

  function candidateBadges(candidate, index) {
    const candidates = uiState.seatingCandidates || [];
    const badges = [];
    if (index === 0) badges.push('Best overall');
    const minMoved = Math.min(...candidates.map(item => Number(item.metrics?.moved ?? Infinity)));
    const maxGroup = Math.max(...candidates.map(item => Number(item.metrics?.groupRules?.met || 0)));
    const maxNeeds = Math.max(...candidates.map(item => Number(item.metrics?.requirements?.met || 0)));
    if (candidate.metrics.moved === minMoved) badges.push('Fewest changes');
    if (candidate.metrics.groupRules.met === maxGroup && candidate.metrics.groupRules.total) badges.push('Best group match');
    if (candidate.metrics.requirements.met === maxNeeds && candidate.metrics.requirements.total) badges.push('Best needs match');
    if (!candidate.metrics.hard) badges.push('No required conflicts');
    return [...new Set(badges)].slice(0, 3);
  }

  function candidateInitials(studentId) {
    const student = getStudent(studentId);
    if (!student) return '';
    return `${String(student.firstName || '').charAt(0)}${String(student.lastName || '').charAt(0)}`.toUpperCase() || '?';
  }

  function renderCandidateRoomPreview(candidate) {
    const seats = uiState.seatingGeneratorSeats || [];
    const current = new Map(Object.entries(currentAssignmentMap()).map(([key, id]) => [String(id), String(key)]));
    return `<div class="candidate-room-preview" role="img" aria-label="Visual preview of this seating option">${seats.map(seat => {
          const studentId = candidate.assignment?.[seat.key] || '';
          const moved = studentId && current.get(String(studentId)) !== String(seat.key);
          const left = Math.max(2, Math.min(96, Number(seat.previewX || 0) * 100));
          const top = Math.max(3, Math.min(94, Number(seat.previewY || 0) * 100));
          const title = studentId ? `${studentDisplay(getStudent(studentId))} · ${seat.label}` : `${seat.label} · empty`;
          return `<span class="candidate-preview-seat${moved ? ' moved' : ''}${seat.manual ? ' locked' : ''}" style="left:${left}%;top:${top}%" title="${escapeHtml(title)}"><b>${escapeHtml(candidateInitials(studentId))}</b></span>`;
        }).join('')}</div>`;
  }

  function renderCandidateDetail() {
    const detail = el('seatingCandidateDetail');
    const candidate = uiState.seatingCandidates?.[selectedCandidateIndex];
    if (!detail) return;
    if (!candidate) { detail.innerHTML = ''; return; }
    const metrics = candidate.metrics;
    const moved = candidateMovedStudents(candidate);
    const assigned=candidateAssignmentByStudent(candidate);
    const waiting=seatingStudents().filter(s=>!assigned.has(s.id)).map(s=>escapeHtml(studentDisplay(s)));
    const spacing=FillOrder.spaced()?'Skipped desks stay open. Change Fill order or add more desks to fit more students. ':'';
    const groupDetails = metrics.groupRules?.details || [];
    const failedNeeds = metrics.requirements?.issues || [];
    const seats=uiState.seatingGeneratorSeats||[];
    const near=seatingStudents().filter(student=>student.requirements.nearTeacher);
    const proximity=near.map(student=>{
      const seat=seats.find(d=>candidate.assignment[d.key]===student.id);
      const label=NeedPriority.teacherLabel(seat,seats);
      return '<li>'+escapeHtml(studentDisplay(student)+' · '+label)+'</li>';
    }).join('');
    const differenceFromBest = selectedCandidateIndex ? candidateDifferenceCount(candidate, uiState.seatingCandidates[0]) : 0;
    detail.innerHTML = `
          <section class="candidate-detail-summary">
            <div><span class="candidate-option-kicker">Option ${selectedCandidateIndex + 1}</span><h3>${escapeHtml(candidateBadges(candidate, selectedCandidateIndex)[0] || 'Seating option')}</h3><p>${metrics.hard ? `${metrics.hard} required conflict${metrics.hard === 1 ? '' : 's'} need attention.` : 'No required conflicts were found.'} ${differenceFromBest ? `${differenceFromBest} student placement${differenceFromBest === 1 ? '' : 's'} differ from Option 1.` : ''}</p></div>
            <div class="candidate-fit"><strong>${metrics.fit}</strong><span>Fit out of 100</span></div>
          </section>
          ${waiting.length?'<p class="notice" role="status"><strong>'+waiting.length+' waiting after applying this option</strong> · '+waiting.join(', ')+'. '+spacing+'Undo restores the current seats.</p>':''}
          <div class="candidate-detail-grid">
            <section><h4>Visual room preview</h4>${renderCandidateRoomPreview(candidate)}<div class="candidate-preview-legend"><span><i class="moved"></i>Changed from current chart</span><span><i class="locked"></i>Locked seat</span></div></section>
            <section><h4>What changes</h4>${moved.length ? `<ul class="candidate-change-list">${moved.slice(0, 10).map(item => `<li><strong>${escapeHtml(studentDisplay(item.student))}</strong><span>${escapeHtml(candidateSeatLabel(item.from))} → ${escapeHtml(candidateSeatLabel(item.to))}</span></li>`).join('')}</ul>${moved.length > 10 ? `<p class="muted">And ${moved.length - 10} more student changes.</p>` : ''}` : '<div class="successbox">This option keeps every current student placement.</div>'}</section>
          </div>
          ${proximity?'<details><summary>Distance to the teacher</summary><p>Nearby means within 2.5 seat widths. The planner favors closer desks when the same priorities are met.</p><ul>'+proximity+'</ul></details>':''}
          <div class="candidate-rule-columns">
            <section><h4>Group rules <span>${metrics.groupRules.met}/${metrics.groupRules.total || 0} met</span></h4>${groupDetails.length ? `<ul class="candidate-rule-list">${groupDetails.map(rule => `<li class="${rule.met ? 'met' : 'missed'}"><b>${rule.met ? '✓' : '!'}</b><div><strong>${escapeHtml(rule.name)}</strong><span>${escapeHtml(rule.summary)}</span></div></li>`).join('')}</ul>` : '<div class="hint">No applicable group rules are configured.</div>'}</section>
            <section><h4>Individual needs <span>${metrics.requirements.met}/${metrics.requirements.total || 0} met</span></h4>${!metrics.requirements.total ? '<div class="hint">No individual seating requirements are configured.</div>' : failedNeeds.length ? `<ul class="candidate-rule-list">${failedNeeds.slice(0, 12).map(issue => `<li class="${issue.hard ? 'missed hard' : 'missed'}"><b>!</b><div><strong>${escapeHtml(issue.studentName)}</strong><span>${escapeHtml(issue.label)}</span></div></li>`).join('')}</ul>` : '<div class="successbox">Every configured individual requirement is met.</div>'}</section>
          </div>`;
  }

  function renderCandidateCards() {
    const grid = el('seatingCandidateGrid');
    if (!grid) return;
    if (!uiState.seatingCandidates.length) {
      el('acceptSeatingCandidateBtn').disabled = true;
      el('acceptSeatingCandidateBtn').textContent = 'Use this option';
      grid.innerHTML = '<div class="hint">Seating options are being evaluated. Your current chart remains unchanged.</div>';
      renderCandidateDetail();
      return;
    }
    const best = uiState.seatingCandidates[0];
    grid.innerHTML = uiState.seatingCandidates.map((candidate,index) => {
      const metrics = candidate.metrics;
      const badges = candidateBadges(candidate, index);
      const difference = index ? candidateDifferenceCount(candidate, best) : 0;
      const issueText = metrics.hard
        ? `${metrics.hard} required conflict${metrics.hard === 1 ? '' : 's'}`
        : (metrics.warnings ? `${metrics.warnings} preference${metrics.warnings === 1 ? '' : 's'} not fully met` : 'All evaluated rules are met');
      return `
            <article class="candidate-card ${selectedCandidateIndex === index ? 'selected' : ''}" data-candidate-index="${index}">
              <div class="candidate-card-head"><div><span class="candidate-option-kicker">Option ${index + 1}</span><h3>${escapeHtml(badges[0] || 'Alternative layout')}</h3></div><div class="candidate-fit compact"><strong>${metrics.fit}</strong><span>Fit</span></div></div>
              <div class="candidate-badges">${badges.map(badge => `<span>${escapeHtml(badge)}</span>`).join('')}</div>
              <div class="candidate-metrics">
                <div class="candidate-metric"><strong>${metrics.groupRules.total ? `${metrics.groupRules.met}/${metrics.groupRules.total}` : '—'}</strong><span>Group rules</span></div>
                <div class="candidate-metric"><strong>${metrics.requirements.total ? `${metrics.requirements.met}/${metrics.requirements.total}` : '—'}</strong><span>Needs met</span></div>
                <div class="candidate-metric"><strong>${metrics.moved}</strong><span>Students moved</span></div>
              </div>
              <p class="candidate-issue-summary ${metrics.hard ? 'bad' : ''}">${escapeHtml(issueText)}${difference ? ` · ${difference} placements differ from Option 1` : ''}</p>
              <button type="button" class="${selectedCandidateIndex === index ? '' : 'secondary'}" data-select-candidate="${index}">${selectedCandidateIndex === index ? 'Selected' : 'Preview this option'}</button>
            </article>`;
    }).join('');
    const useButton = el('acceptSeatingCandidateBtn');
    useButton.disabled = selectedCandidateIndex < 0;
    useButton.textContent = selectedCandidateIndex < 0 ? 'Use this option' : `Use option ${selectedCandidateIndex+1}`;
    renderCandidateDetail();
  }
