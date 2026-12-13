  function signalFromEvent(event) {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const button = target.closest('button, input, select, textarea, [data-candidate-index], .candidate-card, .freeform-object');
    if (!button) return;
    if (button.id) learningState.signals.add(button.id);
    if (button.matches('[data-candidate-index], .candidate-card')) learningState.signals.add('candidate-card');
    if (button.closest('#seatingCandidateDetail')) learningState.signals.add('candidate-detail');
    if (button.matches('[data-freeform-inline-arrange], [data-freeform-arrange]')) learningState.signals.add('freeform-arranged');
    if (button.matches('.freeform-object')) learningState.signals.add('freeform-object-interaction');
    if (button.closest('#todayAttendanceList')) learningState.signals.add('today-attendance-changed');
    evaluateStep();
    setTimeout(installContextButtons, 0);
  }

  function handlePointerSignal(event) {
    if (!learningState.active) return;
    const target = event.target instanceof Element ? event.target.closest('.freeform-object') : null;
    if (!target) return;
    const before = freeformGeometrySignature();
    setTimeout(() => {
      if (!learningState.active) return;
      if (freeformGeometrySignature() !== before) learningState.signals.add('freeform-moved');
      evaluateStep();
    }, 80);
  }

  function isTextEntryTarget(target) {
    return target instanceof Element && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
  }

  function handleKeyboard(event) {
    if (!learningState.active || event.defaultPrevented || event.isComposing || event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeLesson();
      return;
    }
    if (isTextEntryTarget(event.target)) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      previousStep();
      return;
    }
    if (event.key === 'Enter' || event.key === 'ArrowRight' || event.key === ' ' || event.key === 'Spacebar' || event.code === 'Space') {
      event.preventDefault();
      event.stopPropagation();
      nextStep();
    }
  }

  function lessonCardHtml(lesson, progress) {
    const completed = progress.completedLessons.includes(lesson.id);
    const completedSteps = new Set(progress.completedSteps[lesson.id] || []);
    const percent = Math.round((completedSteps.size / Math.max(1, lesson.steps.length)) * 100);
    return `
      <article class="guided-lesson-card ${completed ? 'complete' : ''}" data-lesson-id="${escapeHtml(lesson.id)}">
        <div class="guided-lesson-card-heading">
          <div><span>${escapeHtml(lesson.category)}</span><h3>${escapeHtml(lesson.title)}</h3></div>
          <span class="guided-lesson-completion">${completed ? 'Completed' : `${percent}%`}</span>
        </div>
        <p>${escapeHtml(lesson.summary)}</p>
        <div class="guided-lesson-meta"><span>${escapeHtml(lesson.duration)}</span><span>${escapeHtml(lesson.difficulty)}</span><span>${lesson.steps.length} steps</span></div>
        <div class="guided-lesson-progress-bar" aria-label="${percent}% complete"><span style="--lesson-progress:${percent}%"></span></div>
        <div class="guided-lesson-card-actions">
          <button type="button" data-guided-start="${escapeHtml(lesson.id)}" data-guided-mode="explain">Explain it</button>
          ${lesson.practiceSupported ? `<button type="button" class="secondary" data-guided-start="${escapeHtml(lesson.id)}" data-guided-mode="practice">Practice it</button>` : ''}
        </div>
      </article>`;
  }

  function renderLessonCatalog() {
    const catalog = el('guidedLessonCatalog');
    if (!catalog) return;
    const progress = loadProgress();
    catalog.innerHTML = LESSONS.map(lesson => lessonCardHtml(lesson, progress)).join('');
    updateResumeButtons(progress);
  }

  function renderHelpProgress() {
    const container = el('guidedLearningProgressList');
    if (!container) return;
    const progress = loadProgress();
    container.innerHTML = LESSONS.map(lesson => {
      const completedSteps = new Set(progress.completedSteps[lesson.id] || []);
      const complete = progress.completedLessons.includes(lesson.id);
      return `
        <article class="guided-progress-row ${complete ? 'complete' : ''}">
          <span class="guided-progress-icon" aria-hidden="true">${complete ? '✓' : completedSteps.size}</span>
          <div><strong>${escapeHtml(lesson.title)}</strong><span>${completedSteps.size} of ${lesson.steps.length} steps completed</span></div>
          <button type="button" class="secondary" data-guided-start="${escapeHtml(lesson.id)}" data-guided-mode="${lesson.practiceSupported ? 'practice' : 'explain'}">${complete ? 'Review' : 'Continue'}</button>
        </article>`;
    }).join('');
  }

  function setHelpView(view) {
    const next = ['lessons', 'reference', 'progress'].includes(view) ? view : 'lessons';
    learningState.helpView = next;
    document.querySelectorAll('[data-help-view]').forEach(button => {
      const active = button.dataset.helpView === next;
      button.classList.toggle('active', active);
      button.classList.toggle('secondary', !active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    document.querySelectorAll('.help-guide-view').forEach(panel => {
      const active = panel.id === `helpGuide${next[0].toUpperCase()}${next.slice(1)}View`;
      panel.hidden = !active;
      panel.classList.toggle('active', active);
    });
    if (next === 'lessons') renderLessonCatalog();
    if (next === 'progress') renderHelpProgress();
    if (next === 'reference') renderHelpGuide();
  }

  function openHelp(view = 'lessons') {
    if (learningState.active) closeLesson();
    openHelpGuideModal();
    setHelpView(view);
  }

  function installContextButtons(){ /* Global Guided Help replaces repeated contextual Guide me buttons. */ }

  function resetProgress() {
    showInAppConfirm('Reset guided-learning progress on this browser? Practice classes are not deleted.', () => {
      safeStorageRemove('localStorage', STORAGE_KEY);
      renderLessonCatalog();
      renderHelpProgress();
      setLiveStatusMessage('Guided-learning progress reset.');
    }, {
      title: 'Reset Guided Learning?',
      confirmText: 'Reset Progress',
      cancelText: 'Cancel'
    });
  }

  function handleClick(event) {
    const completeButton = event.target.closest('[data-guided-complete-action]');
    if (completeButton) {
      completeAction(completeButton.dataset.guidedCompleteAction);
      return;
    }
    const start = event.target.closest('[data-guided-start]');
    if (start) {
      startLesson(start.dataset.guidedStart, start.dataset.guidedMode || 'explain');
      return;
    }
    if (event.target.closest('#guidedLearningBtn')) openHelp('lessons');
    if (event.target.closest('#helpGuideQuickStartBtn')) startLesson('quick-start', 'explain');
    if (event.target.closest('#helpGuideResumeLessonBtn, #settingsResumeLessonBtn')) resumeLesson();
    if (event.target.closest('#settingsQuickStartBtn')) {
      closeSettingsModal();
      startLesson('quick-start', 'explain');
    }
  }

  function installEvents() {
    document.addEventListener('click', event => {
      handleClick(event);
      signalFromEvent(event);
    }, true);
    document.addEventListener('change', signalFromEvent, true);
    document.addEventListener('input', signalFromEvent, true);
    document.addEventListener('pointerup', handlePointerSignal, true);
    document.addEventListener('keydown', handleKeyboard, true);
    window.addEventListener('resize', () => {
      if (learningState.active) renderSpotlight(activeStep());
    });
    el('guidedLessonExitBtn')?.addEventListener('click', () => closeLesson());
    el('guidedLessonHelpBtn')?.addEventListener('click', () => openHelp('lessons'));
    el('guidedLessonSkipBtn')?.addEventListener('click', skipStep);
    el('guidedLessonOpenContextBtn')?.addEventListener('click', () => void openCurrentStepContext());
    el('guidedLessonRetryContextBtn')?.addEventListener('click', retryCurrentStepContext);
    el('guidedLessonBackBtn')?.addEventListener('click', previousStep);
    el('guidedLessonNextBtn')?.addEventListener('click', nextStep);
    el('resetGuidedLearningProgressBtn')?.addEventListener('click', resetProgress);
    document.querySelectorAll('[data-help-view]').forEach(button => {
      button.addEventListener('click', () => setHelpView(button.dataset.helpView));
    });
  }

  function installHelpObserver() {
    const modal = el('helpGuideModal');
    if (!modal) return;
    new MutationObserver(() => {
      if (!modal.classList.contains('show')) return;
      setHelpView(learningState.helpView || 'lessons');
      installContextButtons();
    }).observe(modal, { attributes: true, attributeFilter: ['class'] });
  }
