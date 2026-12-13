// Activity layouts, station rotations and testing watch the same classroom.
function savedActivityName(id) {
  const store = window.ActivityLayoutsV701?.ensureStore?.({reconcileActive:false});
  return String(store?.layouts?.find(entry => String(entry.id) === String(id || ''))?.name || '');
}

const observeClassroom = (() => {
  const subscribers = new Set();
  let canvas;
  const observer = new MutationObserver(mutations => {
    if (roomContentsChanged(mutations)) subscribers.forEach(refresh => refresh());
  });
  return refresh => {
    subscribers.add(refresh);
    const next = el('seatGrid');
    if (!next || canvas === next) return;
    observer.disconnect();
    canvas = next;
    observer.observe(canvas,{childList:true});
  };
})();

function createRoomTool({installStyles, ensureModal, installToolbar, installEvents, ensureStore, refreshUi}) {
  function install() {
    installStyles();
    ensureModal();
    installToolbar();
    observeClassroom(refreshUi);
    installEvents();
  }
  function afterReady() {
    ensureStore();
    installToolbar();
    observeClassroom(refreshUi);
    refreshUi();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install, {once:true});
  else install();
  return {install, afterReady};
}
