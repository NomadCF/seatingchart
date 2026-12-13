const GuidedLearning = (() => {
  const STORAGE_KEY = 'classroom-seating-planner-guided-learning-v6';
  const PRACTICE_CLASS_PREFIX = '[Practice]';
  const PROGRESS_VERSION = 1;
  const EVALUATION_INTERVAL_MS = 450;

  const learningState = {
    installed: false,
    active: false,
    lessonId: '',
    mode: 'explain',
    stepIndex: 0,
    stepComplete: false,
    skippedSteps: new Set(),
    signals: new Set(),
    baseline: null,
    target: null,
    renderToken: 0,
    evaluationTimer: null,
    returnClassId: '',
    practiceClassId: '',
    helpView: 'lessons',
    layerHandle: null,
    contextReady: false,
    contextDescriptor: null,
    lastContextTarget: null
  };

  function lessonStep(config) {
    return Object.freeze({
      id: config.id,
      title: config.title,
      body: config.body,
      task: config.task || 'Review the highlighted area.',
      selector: config.selector || '',
      fallback: config.fallback || '',
      workflow: config.workflow || '',
      classSetupSection: config.classSetupSection || '',
      panel: config.panel || '',
      sideTab: config.sideTab || '',
      expandLayoutTools: Boolean(config.expandLayoutTools),
      requiredInPractice: config.requiredInPractice !== false,
      requiredInExplain: Boolean(config.requiredInExplain),
      check: config.check || (() => true),
      contextCheck: config.contextCheck || null,
      prepare: config.prepare || null,
      openContext: config.openContext || null,
      contextLabel: config.contextLabel || '',
      contextHelp: config.contextHelp || '',
      important: Boolean(config.important),
      actionLabel: config.actionLabel || ''
    });
  }

  function simpleStep(id, title, body, task, selector, options = {}) {
    return lessonStep({ id, title, body, task, selector, ...options });
  }

  // @include:interface/lessons/checks.js

  // @include:interface/lessons/content.js

  // @include:interface/lessons/progress.js

  // @include:interface/lessons/practice-class.js

  // @include:interface/lessons/targets.js

  // @include:interface/lessons/spotlight.js

  // @include:interface/lessons/navigation.js

  // @include:interface/lessons/controls.js

  function install() {
    if (learningState.installed) return;
    learningState.installed = true;
    document.body.classList.add('guided-learning-ready');
    installEvents();
    installHelpObserver();
    installContextButtons();
    renderLessonCatalog();
    renderHelpProgress();
    updateResumeButtons();
    window.GuidedLearning = Object.freeze({
      openHelp,
      startLesson,
      resumeLesson,
      closeLesson,
      lessons: LESSONS,
      state: () => ({ ...learningState, signals: [...learningState.signals], skippedSteps: [...learningState.skippedSteps] }),
      clearForFactoryReset: () => safeStorageRemove('localStorage', STORAGE_KEY),
      storageKey: STORAGE_KEY
    });
  }

  return Object.freeze({ install, openHelp, startLesson, resumeLesson, closeLesson, lessons: LESSONS, storageKey: STORAGE_KEY });
})();

window.GuidedLearningInstaller = GuidedLearning;

