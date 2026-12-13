  function startCandidateGeneration(mode = 'generate', options = {}) {
    if (eyeModeBlocksSeatEditing()) return blockEyeModeAction('seat');
    const anotherBatch = Boolean(options.anotherBatch);
    const usingFreeform = state.layoutMode === 'freeform';
    if (usingFreeform) {
      if (!prepareGridMirrorFromFreeformSeats()) {
        setLiveStatusMessage('Add at least one Freeform seat before generating seating options.');
        return false;
      }
    } else {
      ensureGrid();
    }
    const seats = buildGeneratorSeats();
    uiState.generatedFor=seatingInputSignature();
    uiState.seatingGeneratorSeats = deepClone(seats);
    if (!seatingStudents().length || !seats.length) { setLiveStatusMessage('Add students and usable seats first.'); return false; }

    const previousCandidates = anotherBatch ? deepClone(uiState.seatingCandidates || []) : [];
    const currentSignatures = anotherBatch
      ? previousCandidates.map(candidateAssignmentSignature).filter(Boolean)
      : [];
    if (anotherBatch) {
      uiState.seatingCandidateExcludedSignatures = [...new Set([
        ...(uiState.seatingCandidateExcludedSignatures || []),
        ...currentSignatures
      ])];
      uiState.seatingCandidateBatch = Math.max(0, Number(uiState.seatingCandidateBatch || 0)) + 1;
    } else {
      uiState.seatingCandidateBatch = 0;
      uiState.seatingCandidateExcludedSignatures = [];
    }

    stopSeatingWorker();
    uiState.seatingCandidateMode = mode;
    uiState.seatingCandidates = [];
    selectedCandidateIndex = -1;
    const seedInput = String(el('generatorSeedInput')?.value || pageSettings().generatorSeed || '').trim();
    const initialSeed = seedInput || `${activeClassName()}-${new Date().toISOString().slice(0,10)}-${mode}`;
    const baseSeed = anotherBatch && uiState.seatingCandidateSeed ? uiState.seatingCandidateSeed : initialSeed;
    const batchSeed = `${baseSeed}|batch:${uiState.seatingCandidateBatch}`;
    uiState.seatingCandidateSeed = baseSeed;
    uiState.pageSettings.generatorSeed = seedInput;
    uiState.pageSettings.generatorCandidateCount = clampNumber(el('generatorCandidateCount')?.value || pageSettings().generatorCandidateCount,1,5);
    uiState.pageSettings.generatorAttempts = clampNumber(el('generatorAttemptsInput')?.value || pageSettings().generatorAttempts,20,1200);
    schedulePageSettingsPersistence('generator-settings');
    el('cancelSeatingWorkerBtn').hidden = false;
    el('seatingCandidateModal').classList.add('show');
    el('seatingCandidateModal').querySelector('.modal-body').scrollTop = 0;
    DialogManager.synchronize();
    if (el('seatingCandidateTitle')) el('seatingCandidateTitle').textContent = mode === 'randomize' ? 'Randomized Seating Options' : 'Generated Seating Options';
    if (el('seatingCandidateIntro')) el('seatingCandidateIntro').textContent = anotherBatch
      ? 'A new batch is being generated. Previously shown arrangements are excluded so the options genuinely change.'
      : 'Your current chart is unchanged. Compare rule matches, student moves, and the room preview before choosing an option.';
    if (el('seatingProgressFill')) el('seatingProgressFill').style.width = '0%';
    if (el('seatingProgressText')) el('seatingProgressText').textContent = anotherBatch ? `Starting new option batch ${uiState.seatingCandidateBatch + 1}…` : 'Starting background generator…';
    const moreButton = el('generateMoreCandidatesBtn');
    if (moreButton) { moreButton.disabled = true; moreButton.setAttribute('aria-busy', 'true'); }
    renderCandidateCards();
    if (typeof Worker !== 'function') {
      if (el('seatingProgressText')) el('seatingProgressText').textContent = 'This browser does not support background workers. Use Generate from a browser that supports background workers.';
      if (anotherBatch) {
        uiState.seatingCandidates = previousCandidates;
        selectedCandidateIndex = previousCandidates.length ? 0 : -1;
        renderCandidateCards();
      }
      stopSeatingWorker();
      return false;
    }
    uiState.seatingWorkerUrl = URL.createObjectURL(new Blob([generatorWorkerSource()], { type: 'text/javascript' }));
    const worker = new Worker(uiState.seatingWorkerUrl);
    uiState.seatingWorker = worker;
    const runId = ++uiState.seatingWorkerRunId;
    worker.onmessage = event => {
      const message = event.data || {};
      if (message.runId && message.runId !== runId) return;
      if (message.type === 'progress') {
        const pct = Math.round((Number(message.completed || 0) / Math.max(1,Number(message.total || 1))) * 100);
        if (el('seatingProgressFill')) el('seatingProgressFill').style.width = `${pct}%`;
        if (el('seatingProgressText')) el('seatingProgressText').textContent = `Evaluated ${message.completed} of ${message.total} possible charts.`;
      }
      if (message.type === 'result') {
        const candidates = Array.isArray(message.candidates) ? message.candidates : [];
        if (anotherBatch && !candidates.length) {
          uiState.seatingCandidates = previousCandidates;
          selectedCandidateIndex = previousCandidates.length ? 0 : -1;
          if (el('seatingProgressText')) el('seatingProgressText').textContent = 'No additional unique options were found. Increase generation attempts or adjust the seed and try again.';
          setLiveStatusMessage('No additional unique seating options were found. The previous options remain available.');
        } else {
          uiState.seatingCandidates = candidates;
          selectedCandidateIndex = candidates.length ? 0 : -1;
          if (el('seatingProgressFill')) el('seatingProgressFill').style.width = '100%';
          if (el('seatingProgressText')) el('seatingProgressText').textContent = anotherBatch
            ? `Finished a new batch after ${pageSettings().generatorAttempts} attempts. Previously shown arrangements were excluded.`
            : `Finished ${pageSettings().generatorAttempts} attempts. The current chart is still unchanged.`;
        }
        renderCandidateCards();
        stopSeatingWorker();
      }
      if (message.type === 'error') {
        if (anotherBatch) {
          uiState.seatingCandidates = previousCandidates;
          selectedCandidateIndex = previousCandidates.length ? 0 : -1;
          renderCandidateCards();
        }
        if (el('seatingProgressText')) el('seatingProgressText').textContent = `Generator failed: ${message.message}`;
        stopSeatingWorker();
      }
    };
    worker.onerror = error => {
      if (anotherBatch) {
        uiState.seatingCandidates = previousCandidates;
        selectedCandidateIndex = previousCandidates.length ? 0 : -1;
        renderCandidateCards();
      }
      if (el('seatingProgressText')) el('seatingProgressText').textContent = `Generator failed: ${error.message}`;
      stopSeatingWorker();
    };
    worker.postMessage({ runId, payload: {
      students: deepClone(studentsWithEffectiveRuleRequirements()),
      groups: deepClone(state.groups),
      seats,
      rows: state.rows,
      cols: state.cols,
      attempts: pageSettings().generatorAttempts,
      candidateCount: pageSettings().generatorCandidateCount,
      seed: batchSeed,
      mode,
      currentAssignments: currentAssignmentMap(),
      excludedSignatures: [...(uiState.seatingCandidateExcludedSignatures || [])]
    } });
    return true;
  }

  function applySelectedCandidate() {
    const candidate = uiState.seatingCandidates[selectedCandidateIndex];
    if (!candidate) return;
    if(uiState.generatedFor!==seatingInputSignature()){
      showInAppConfirm('Attendance, room or rules changed. Generate new options?',()=>startCandidateGeneration());return;
    }
    const trial=buildGeneratorSeats().map(s=>s.manual?s:{...s,assignedStudentId:candidate.assignment[s.key]||null});
    const errors=evaluateCurrentRuleViolations({seats:trial,includeUnseated:false}).filter(f=>f.severity==='bad');
    if(errors.length){showInAppConfirm('This plan cannot be applied. '+errors.slice(0,3).map(f=>f.message).join(' ')+' Review seating instead?',()=>{el('seatingCandidateModal').classList.remove('show');SeatReview.open();});return;}
    try{
      const copy=ClassroomEngine.fresh();
      for(const o of ClassroomEngine.seats(copy))if(!o.manual&&!o.locked)o.assignedStudentId=candidate.assignment[o.cellKey]||null;
      ClassroomTeam.checkItems(copy);
    }catch(e){setLiveStatusMessage(e.message);return;}
    pushUndoSnapshot('Before applying seating option');
    Object.values(state.cells).forEach(cell => {
      if (cell.type !== 'seat' || cell.manual) return;
      cell.assignedStudentId = null;
    });
    Object.entries(candidate.assignment || {}).forEach(([key, studentId]) => {
      const cell = state.cells[key];
      if (!cell || cell.type !== 'seat' || cell.manual) return;
      cell.assignedStudentId = studentId || null;
      cell.manual = false;
    });
    if (state.layoutMode === 'freeform') syncGridAssignmentsToFreeformByPosition();
    renderAll();
    el('seatingCandidateModal')?.classList.remove('show');
    if (document.body.classList.contains('cp-live')) window.Classroom.dailyAction('nav-chart',`Option ${selectedCandidateIndex+1} applied. Use Undo to go back.`);
    setLiveStatusMessage(`Applied Option ${selectedCandidateIndex + 1}: ${candidate.metrics.fit}/100 fit, ${candidate.metrics.groupRules.met}/${candidate.metrics.groupRules.total || 0} group rules met, and ${candidate.metrics.requirements.met}/${candidate.metrics.requirements.total || 0} individual needs met.`);
  }
