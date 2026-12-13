  function lessonById(id) {
    return LESSONS.find(lesson => lesson.id === id) || LESSONS[0];
  }

  function activeLesson() {
    return lessonById(learningState.lessonId);
  }

  function activeStep() {
    const lesson = activeLesson();
    return lesson.steps[Math.max(0, Math.min(lesson.steps.length - 1, learningState.stepIndex))];
  }

  function defaultProgress() {
    return {
      version: PROGRESS_VERSION,
      completedLessons: [],
      completedSteps: {},
      resume: null,
      practiceClasses: {}
    };
  }

  function loadProgress() {
    try {
      const parsed = JSON.parse(safeStorageGet('localStorage', STORAGE_KEY) || 'null');
      if (!parsed || parsed.version !== PROGRESS_VERSION) return defaultProgress();
      return {
        ...defaultProgress(),
        ...parsed,
        completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
        completedSteps: parsed.completedSteps && typeof parsed.completedSteps === 'object' ? parsed.completedSteps : {},
        practiceClasses: parsed.practiceClasses && typeof parsed.practiceClasses === 'object' ? parsed.practiceClasses : {}
      };
    } catch {
      return defaultProgress();
    }
  }

  function saveProgress(progress) {
    safeStorageSet('localStorage', STORAGE_KEY, JSON.stringify(progress));
  }

  function currentResumeRecord() {
    if (!learningState.lessonId) return null;
    return {
      lessonId: learningState.lessonId,
      mode: learningState.mode,
      stepIndex: learningState.stepIndex,
      practiceClassId: learningState.practiceClassId || '',
      updatedAt: new Date().toISOString()
    };
  }

  function updateResumeProgress(resume = learningState.active ? currentResumeRecord() : null) {
    const progress = loadProgress();
    progress.resume = resume;
    saveProgress(progress);
    renderHelpProgress();
    updateResumeButtons(progress);
  }

  function updateResumeButtons(progress = loadProgress()) {
    const resume = progress.resume;
    const helpButton = el('helpGuideResumeLessonBtn');
    if (helpButton) {
      helpButton.hidden = !resume?.lessonId;
      helpButton.textContent = resume?.lessonId ? `Resume ${lessonById(resume.lessonId).title}` : 'Resume lesson';
    }
    const settingsButton = el('settingsResumeLessonBtn');
    if (settingsButton) {
      settingsButton.disabled = !resume?.lessonId;
      settingsButton.textContent = resume?.lessonId ? 'Resume last lesson' : 'No lesson to resume';
    }
  }

  function markStepComplete(lessonId, stepId) {
    const progress = loadProgress();
    const completed = new Set(progress.completedSteps[lessonId] || []);
    completed.add(stepId);
    progress.completedSteps[lessonId] = [...completed];
    saveProgress(progress);
  }

  function markLessonComplete(lessonId) {
    const progress = loadProgress();
    const completed = new Set(progress.completedLessons || []);
    completed.add(lessonId);
    progress.completedLessons = [...completed];
    progress.resume = null;
    saveProgress(progress);
  }
