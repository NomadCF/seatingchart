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
        <div class="guided-lesson-meta"><span>${lesson.steps.length} steps</span></div>
        <div class="guided-lesson-progress-bar" aria-label="${percent}% complete"><span style="--lesson-progress:${percent}%"></span></div>
        <div class="guided-lesson-card-actions">
          <button type="button" data-guided-start="${escapeHtml(lesson.id)}" data-guided-mode="explain">Explain it</button>
          ${lesson.practiceSupported ? `<button type="button" class="secondary" data-guided-start="${escapeHtml(lesson.id)}" data-guided-mode="practice" title="Use a separate class with fictional students">Practice class</button>` : ''}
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
          <button type="button" class="secondary" data-guided-start="${escapeHtml(lesson.id)}" data-guided-mode="explain">${complete ? 'Review' : 'Continue'}</button>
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
    openHelpGuideModal('',view);
    return true;
  }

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


  function installEvents(){
    document.addEventListener('click',handleClick,true);
    window.addEventListener('keydown',handleKeyboard,true);
    window.addEventListener('resize',queuePosition);
    document.addEventListener('scroll',queuePosition,true);
    new MutationObserver(queuePosition).observe(el('classroom'),{childList:true,subtree:true});
    el('guidedLessonExitBtn').onclick=()=>closeLesson();
    el('guidedLessonHelpBtn').onclick=()=>openHelp();
    el('guidedLessonBackBtn').onclick=()=>advance(-1);
    el('guidedLessonNextBtn').onclick=()=>advance(1);
    el('resetGuidedLearningProgressBtn').onclick=resetProgress;
    document.querySelectorAll('[data-help-view]').forEach(button=>{
      button.addEventListener('click',()=>setHelpView(button.dataset.helpView));
    });
  }

  function installReference(){
    const topics=LESSONS.map(lesson=>({
      id:'learn-'+lesson.id,category:lesson.category,title:lesson.title,intro:lesson.summary,
      keywords:'guide me tutorial '+lesson.id.replaceAll('-',' '),
      items:lesson.steps.map(({title,body})=>({title,text:body}))
    }));
    for (const [category,actions] of Classroom.tools()) {
      topics.push({id:'directory-'+topics.length,category:'Teaching tools', title:category+' directory',
        intro:'Open Teaching tools, then choose '+category+' or search for an action below.',
        keywords:actions.map(a=>a[4]).join(' '),
        items:actions.map(([,title,text])=>({title,text}))});
    }
    HELP_GUIDE_SECTIONS.unshift(...topics);
  }
