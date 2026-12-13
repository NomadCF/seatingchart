  function canAdvance() {
    const step = activeStep();
    if (learningState.skippedSteps.has(step.id)) return true;
    if (!learningState.contextReady) return false;
    if (!stepRequiresAction(step)) return true;
    return learningState.stepComplete;
  }

  function evaluateStep() {
    if (!learningState.active) return;
    const step = activeStep();
    const descriptor = inspectStepContext(step);
    const contextWasReady = learningState.contextReady;
    const targetChanged = learningState.lastContextTarget !== descriptor.target;
    learningState.contextReady = descriptor.ready;
    learningState.contextDescriptor = descriptor;
    learningState.lastContextTarget = descriptor.target;
    updateContextActions(descriptor);

    const skipButton = el('guidedLessonSkipBtn');
    if (skipButton) {
      skipButton.hidden = descriptor.ready && !(stepRequiresAction(step) && !learningState.stepComplete);
    }

    if (!descriptor.ready) {
      clearTarget();
      if (el('guidedLessonSpotlight')) el('guidedLessonSpotlight').hidden = true;
      learningState.stepComplete = false;
      const status = el('guidedLessonStatus');
      if (status) {
        status.className = 'guided-learning-status missing';
        status.textContent = descriptor.reason;
      }
      el('guidedLessonNextBtn').disabled = true;
      positionPopover(null);
      return;
    }

    if (descriptor.target && (!contextWasReady || targetChanged || !learningState.target)) renderSpotlight(step);
    if (!descriptor.target && el('guidedLessonSpotlight')) {
      clearTarget();
      el('guidedLessonSpotlight').hidden = true;
      positionPopover(null);
    }

    const actionRequired = stepRequiresAction(step);
    let complete = !actionRequired;
    if (actionRequired) {
      try {
        complete = Boolean(step.check());
      } catch {
        complete = false;
      }
    }

    if (complete && !learningState.stepComplete) {
      learningState.stepComplete = true;
      markStepComplete(learningState.lessonId, step.id);
      const status = el('guidedLessonStatus');
      if (status) {
        status.className = 'guided-learning-status complete';
        status.textContent = actionRequired
          ? 'Step complete. Continue when you are ready.'
          : 'The correct area is open. Continue when you are ready.';
      }
      el('guidedLessonNextBtn').disabled = false;
      renderHelpProgress();
    } else if (!complete) {
      learningState.stepComplete = false;
      const status = el('guidedLessonStatus');
      if (status) {
        status.className = 'guided-learning-status waiting';
        status.textContent = learningState.mode === 'explain'
          ? 'Complete the requested action so the lesson can verify that the next step will be in the correct window. You can also skip this step.'
          : 'Waiting for the requested action. You can skip this step without affecting the planner.';
      }
      el('guidedLessonNextBtn').disabled = true;
    } else {
      el('guidedLessonNextBtn').disabled = !canAdvance();
    }
  }

  function releaseOverlayLayer() {
    learningState.layerHandle?.unregister?.();
    learningState.layerHandle = null;
  }

  function synchronizeOverlayLayer() {
    const overlay = el('guidedLessonOverlay');
    const popover = el('guidedLessonPopover');
    if (!overlay || !popover || overlay.getAttribute('aria-hidden') === 'true') {
      releaseOverlayLayer();
      return;
    }
    DialogManager.synchronize();
    const options = {
      anchorDepth: DialogManager.stack().length,
      hideWhenCovered: true,
      focusTarget: popover
    };
    if (!learningState.layerHandle) {
      learningState.layerHandle = DialogManager.registerAuxiliarySurface(overlay, options);
    } else {
      learningState.layerHandle.update(options);
    }
  }

  function renderStep() {
    if (!learningState.active) return;
    const lesson = activeLesson();
    const step = activeStep();
    clearTarget();
    prepareStep(step);
    learningState.signals.clear();
    learningState.baseline = snapshotMetrics();
    learningState.stepComplete = false;
    learningState.contextReady = false;
    learningState.contextDescriptor = null;
    learningState.lastContextTarget = null;

    const overlay = el('guidedLessonOverlay');
    const popover = el('guidedLessonPopover');
    if (!overlay || !popover) return;
    overlay.setAttribute('aria-hidden', 'false');
    synchronizeOverlayLayer();
    el('guidedLessonSection').textContent = `${lesson.title} · ${learningState.mode === 'practice' ? 'Practice' : 'Explain'}`;
    el('guidedLessonProgress').textContent = `${learningState.stepIndex + 1} / ${lesson.steps.length}`;
    el('guidedLessonTitle').textContent = step.title;
    el('guidedLessonBody').textContent = step.body;
    el('guidedLessonTask').textContent = step.task;
    popover.classList.toggle('important', step.important);
    el('guidedLessonBackBtn').disabled = learningState.stepIndex === 0;
    el('guidedLessonSkipBtn').hidden = true;
    const next = el('guidedLessonNextBtn');
    next.textContent = learningState.stepIndex === lesson.steps.length - 1 ? 'Finish lesson' : 'Next';
    next.disabled = true;
    const status = el('guidedLessonStatus');
    status.className = 'guided-learning-status waiting';
    status.textContent = 'Preparing the correct area for this step…';
    updateContextActions({ ready: true });
    updateResumeProgress();
    if (el('guidedLessonSpotlight')) el('guidedLessonSpotlight').hidden = true;
    positionPopover(null);
    popover.focus({ preventScroll: true });
    setTimeout(evaluateStep, 120);
  }

  function startLesson(lessonId, mode = 'explain', options = {}) {
    const lesson = lessonById(lessonId);
    const requestedMode = mode === 'practice' && lesson.practiceSupported ? 'practice' : 'explain';
    if (!learningState.active) {
      const currentClass = state.classes?.find(classRecord => classRecord.id === state.activeClassId);
      learningState.returnClassId = currentClass?.guidedPractice
        ? (state.classes.find(classRecord => !classRecord.guidedPractice)?.id || '')
        : (state.activeClassId || '');
    }
    learningState.lessonId = lesson.id;
    learningState.mode = requestedMode;
    learningState.stepIndex = Math.max(0, Math.min(lesson.steps.length - 1, Number(options.stepIndex) || 0));
    learningState.active = true;
    learningState.skippedSteps = new Set();
    if (requestedMode === 'practice') ensurePracticeClass(lesson.id);
    closeHelpGuideModal();
    document.body.classList.add('guided-learning-active');
    if (learningState.evaluationTimer) clearInterval(learningState.evaluationTimer);
    learningState.evaluationTimer = setInterval(evaluateStep, EVALUATION_INTERVAL_MS);
    renderStep();
    setLiveStatusMessage(`${lesson.title} started in ${requestedMode} mode.`);
  }

  function resumeLesson() {
    const resume = loadProgress().resume;
    if (!resume?.lessonId) {
      openHelp('lessons');
      return false;
    }
    if (resume.practiceClassId && state.classes?.some(classRecord => classRecord.id === resume.practiceClassId)) {
      learningState.practiceClassId = resume.practiceClassId;
    }
    startLesson(resume.lessonId, resume.mode, { stepIndex: resume.stepIndex });
    return true;
  }

  function closeLesson({ preserveResume = true } = {}) {
    if (!learningState.active) return;
    const resume = preserveResume ? currentResumeRecord() : null;
    learningState.renderToken += 1;
    clearTarget();
    learningState.active = false;
    document.body.classList.remove('guided-learning-active');
    el('guidedLessonOverlay')?.setAttribute('aria-hidden', 'true');
    updateContextActions({ ready: true });
    releaseOverlayLayer();
    if (el('guidedLessonSpotlight')) el('guidedLessonSpotlight').hidden = true;
    if (learningState.evaluationTimer) clearInterval(learningState.evaluationTimer);
    learningState.evaluationTimer = null;
    updateResumeProgress(resume);
    setLiveStatusMessage(preserveResume ? 'Guided lesson closed. Your place was saved.' : 'Guided lesson closed.');
  }

  function finishLesson() {
    const lesson = activeLesson();
    markLessonComplete(lesson.id);
    learningState.active = false;
    document.body.classList.remove('guided-learning-active');
    clearTarget();
    if (el('guidedLessonSpotlight')) el('guidedLessonSpotlight').hidden = true;
    if (learningState.evaluationTimer) clearInterval(learningState.evaluationTimer);
    learningState.evaluationTimer = null;

    const popover = el('guidedLessonPopover');
    const overlay = el('guidedLessonOverlay');
    if (!popover || !overlay) return;
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('guided-learning-active');
    synchronizeOverlayLayer();
    el('guidedLessonSection').textContent = 'Lesson complete';
    el('guidedLessonProgress').textContent = '✓';
    el('guidedLessonTitle').textContent = `${lesson.title} complete`;
    el('guidedLessonBody').textContent = 'You can return to the lesson list, restart this lesson, or keep practicing without the overlay.';
    el('guidedLessonTask').textContent = learningState.practiceClassId
      ? 'This lesson used a clearly labeled practice class. Keep it for more practice or delete it and return to your previous class.'
      : 'Your learning progress has been saved on this browser.';
    const status = el('guidedLessonStatus');
    status.className = 'guided-learning-status complete guided-learning-completion';
    updateContextActions({ ready: true });
    status.innerHTML = `
      <div class="guided-learning-completion-actions">
        <button type="button" data-guided-complete-action="lessons">Lesson list</button>
        <button type="button" class="secondary" data-guided-complete-action="restart">Restart lesson</button>
        ${learningState.practiceClassId ? '<button type="button" class="secondary" data-guided-complete-action="keep">Keep practice class</button><button type="button" class="danger" data-guided-complete-action="delete">Delete practice class</button>' : '<button type="button" class="secondary" data-guided-complete-action="close">Close</button>'}
      </div>`;
    ['guidedLessonBackBtn', 'guidedLessonNextBtn', 'guidedLessonSkipBtn'].forEach(id => { if (el(id)) el(id).hidden = true; });
    el('guidedLessonExitBtn').hidden = true;
    el('guidedLessonHelpBtn').hidden = true;
    positionPopover(null);
    popover.focus({ preventScroll: true });
    renderHelpProgress();
  }

  function completeAction(action) {
    const lessonId = learningState.lessonId;
    const mode = learningState.mode;
    const practiceClassId = learningState.practiceClassId;
    const returnClassId = learningState.returnClassId;
    document.body.classList.remove('guided-learning-active');
    el('guidedLessonOverlay')?.setAttribute('aria-hidden', 'true');
    updateContextActions({ ready: true });
    releaseOverlayLayer();
    ['guidedLessonBackBtn', 'guidedLessonNextBtn', 'guidedLessonSkipBtn', 'guidedLessonExitBtn', 'guidedLessonHelpBtn'].forEach(id => { if (el(id)) el(id).hidden = false; });
    if (action === 'restart') {
      startLesson(lessonId, mode, { stepIndex: 0 });
      return;
    }
    if (action === 'delete' && practiceClassId) deletePracticeClass(practiceClassId, returnClassId);
    if (action === 'keep' && returnClassId && state.classes.some(classRecord => classRecord.id === returnClassId)) {
      persistActiveClass();
      state.activeClassId = returnClassId;
      applyClassToState(returnClassId);
      renderAll();
    }
    learningState.practiceClassId = '';
    if (action === 'lessons') openHelp('lessons');
    else setLiveStatusMessage(action === 'delete' ? 'Practice class deleted.' : 'Lesson complete.');
  }

  function nextStep() {
    if (!learningState.active) return;
    if (!canAdvance()) {
      const status = el('guidedLessonStatus');
      if (status) {
        status.textContent = learningState.contextReady
          ? 'Complete the requested action or choose Skip step before continuing.'
          : (learningState.contextDescriptor?.reason || 'Open the requested area, use Open it for me, or choose Skip step before continuing.');
      }
      return;
    }
    const lesson = activeLesson();
    markStepComplete(lesson.id, activeStep().id);
    if (learningState.stepIndex >= lesson.steps.length - 1) {
      finishLesson();
      return;
    }
    learningState.stepIndex += 1;
    renderStep();
  }

  function previousStep() {
    if (!learningState.active) return;
    learningState.stepIndex = Math.max(0, learningState.stepIndex - 1);
    renderStep();
  }

  function skipStep() {
    if (!learningState.active) return;
    const step = activeStep();
    learningState.skippedSteps.add(step.id);
    learningState.stepComplete = true;
    markStepComplete(learningState.lessonId, step.id);
    nextStep();
  }
