function loadDismissedHintKeys() {
  try {
    const parsed = JSON.parse(safeStorageGet('localStorage', HINT_DISMISS_STORAGE_KEY) || '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : []);
  } catch (err) {
    return new Set();
  }
}

function saveDismissedHintKeys(keys) {
  safeStorageSet('localStorage', HINT_DISMISS_STORAGE_KEY, JSON.stringify(Array.from(keys || [])));
}

function hintText(node) {
  if (!node) return '';
  return Array.from(node.childNodes)
    .filter(child => !(child.nodeType === Node.ELEMENT_NODE && child.classList?.contains('hint-close')))
    .map(child => child.textContent || '')
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hintKey(node) {
  if (!node) return '';
  if (node.id) return `hint-id-${node.id}`;
  const parentId = node.closest?.('[id]')?.id || 'document';
  return `hint-${hashString(`${parentId}|${hintText(node)}`)}`;
}

function enhanceHints(root = document) {
  const dismissed = loadDismissedHintKeys();
  const hints = Array.from((root || document).querySelectorAll?.('.hint') || []);
  hints.forEach(hint => {
    const text = hintText(hint);
    if (!text) return;
    const key = hintKey(hint);
    hint.dataset.hintKey = key;
    hint.classList.add('dismissible-hint');
    hint.classList.toggle('hint-dismissed', dismissed.has(key));
    const hasButton = Array.from(hint.children).some(child => child.classList?.contains('hint-close'));
    if (!hasButton) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'hint-close icon-button';
      button.setAttribute('aria-label', 'Close hint');
      button.setAttribute('title', 'Close this hint');
      button.textContent = '×';
      hint.appendChild(button);
    }
  });
}

let hintEnhanceQueued = false;
function queueEnhanceHints(root = document) {
  if (hintEnhanceQueued) return;
  hintEnhanceQueued = true;
  requestAnimationFrame(() => {
    hintEnhanceQueued = false;
    enhanceHints(root);
  });
}

function dismissHint(node) {
  const hint = node?.closest?.('.hint');
  if (!hint) return;
  const key = hint.dataset.hintKey || hintKey(hint);
  const dismissed = loadDismissedHintKeys();
  dismissed.add(key);
  saveDismissedHintKeys(dismissed);
  hint.classList.add('hint-dismissed');
}

function resetDismissedHints() {
  safeStorageRemove('localStorage', HINT_DISMISS_STORAGE_KEY);
  document.querySelectorAll('.hint.hint-dismissed').forEach(hint => hint.classList.remove('hint-dismissed'));
  queueEnhanceHints();
  setLiveStatusMessage('Closed text hints reset. Tiny educational popups are once again permitted to exist.');
}

function installHintDismissalSupport() {
  document.body.addEventListener('click', event => {
    const closeButton = event.target.closest?.('.hint-close');
    if (!closeButton) return;
    event.preventDefault();
    event.stopPropagation();
    dismissHint(closeButton);
  });
  const observer = new MutationObserver(records => {
    const hintChanged = records.some(record => {
      const targetElement = record.target instanceof Element ? record.target : record.target?.parentElement;
      if (targetElement?.closest?.('.hint')) return true;
      return Array.from(record.addedNodes || []).some(node =>
        node instanceof Element && (node.matches('.hint') || Boolean(node.querySelector('.hint')))
      );
    });
    if (hintChanged) queueEnhanceHints();
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  enhanceHints(document);
}

