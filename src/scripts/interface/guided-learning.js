const GuidedLearning = (() => {
  const STORAGE_KEY = 'classroom-seating-planner-guided-learning-v6';
  const PRACTICE_CLASS_PREFIX = '[Practice]';
  const PROGRESS_VERSION = 2;
  const learningState = {
    active:false, mode:'explain', lessonId:'', stepIndex:0, helpView:'lessons',
    practiceClassId:'', returnClassId:'', layerHandle:null, returnPage:'', frame:0
  };

  // @include:interface/lessons/content.js

  // @include:interface/lessons/progress.js

  // @include:interface/lessons/practice-class.js

  // @include:interface/lessons/spotlight.js

  // @include:interface/lessons/navigation.js

  // @include:interface/lessons/controls.js

  function install() {
    if (window.GuidedLearning) return;
    window.GuidedLearning = GuidedLearning;
    document.body.classList.add('guided-learning-ready');
    installEvents();
    installReference();
    renderLessonCatalog();
  }

  function forPage(page) {
    const id = page==='chart' && document.querySelector('#classroom .cp-welcome')
      ? 'quick-start' : pageLessons[page];
    startLesson(id);
  }

  return Object.freeze({
    install, openHelp, forPage, setHelpView, startLesson, resumeLesson, closeLesson,
    clearForFactoryReset(){ closeLesson(); safeStorageRemove('localStorage',STORAGE_KEY); },
    lessons:LESSONS, storageKey:STORAGE_KEY,
    state:()=>({active:learningState.active,lessonId:learningState.lessonId,
      stepIndex:learningState.stepIndex,mode:learningState.mode,practiceClassId:learningState.practiceClassId})
  });
})();
window.GuidedLearningInstaller = GuidedLearning;
