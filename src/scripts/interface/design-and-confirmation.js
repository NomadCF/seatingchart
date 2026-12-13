function applyDesignModeUi() {
  document.body.classList.toggle('design-mode', !!uiState.designMode);
  document.body.style.setProperty('--design-cell-width', `${designCellWidth()}px`);
  document.body.style.setProperty('--design-cell-height', `${designCellHeight()}px`);
  const designBtn = el('designModeBtn');
  if (designBtn) {
    designBtn.setAttribute('aria-pressed', uiState.designMode ? 'true' : 'false');
    designBtn.textContent = uiState.designMode ? 'Design Mode: On' : 'Design Mode';
  }
  const sizeSlider = el('designSizeSlider');
  if (sizeSlider && Number(sizeSlider.value) !== designCellWidth()) sizeSlider.value = String(designCellWidth());
  const sizeValue = el('designSizeValue');
  if (sizeValue) sizeValue.textContent = `${designCellWidth()}px`;
}

function ensureDesignModeTooltip() {
  let node = document.getElementById('designModeTooltip');
  if (!node) {
    node = document.createElement('div');
    node.id = 'designModeTooltip';
    node.className = 'design-mode-tooltip';
    document.body.appendChild(node);
  }
  return node;
}

function moveDesignModeTooltip(event) {
  const node = document.getElementById('designModeTooltip');
  if (!node || node.style.display === 'none') return;
  const pad = 10;
  const gap = 14;
  const rect = node.getBoundingClientRect();
  let left = event.clientX - rect.width / 2;
  left = Math.max(pad, Math.min(left, window.innerWidth - rect.width - pad));
  let top = event.clientY - rect.height - gap;
  let placement = 'above';
  if (top < pad) {
    top = event.clientY + gap;
    placement = 'below';
  }
  if (top + rect.height > window.innerHeight - pad) top = Math.max(pad, window.innerHeight - rect.height - pad);
  node.classList.toggle('above', placement === 'above');
  node.classList.toggle('below', placement === 'below');
  node.style.left = `${Math.round(left)}px`;
  node.style.top = `${Math.round(top)}px`;
}

function showDesignModeTooltip(cellEl, event) {
  if (!uiState.designMode || !cellEl?.dataset?.designTooltip) return;
  const node = ensureDesignModeTooltip();
  node.textContent = cellEl.dataset.designTooltip;
  node.style.display = 'block';
  node.classList.add('above');
  moveDesignModeTooltip(event);
}

function hideDesignModeTooltip() {
  const node = document.getElementById('designModeTooltip');
  if (node) node.style.display = 'none';
}


function showInAppConfirm(message, onConfirm, options = {}) {
  const modal = el('confirmModal');
  const title = el('confirmModalTitle');
  const messageBox = el('confirmModalMessage');
  const confirmBtn = el('confirmContinueBtn');
  const cancelBtn = el('confirmCancelBtn');
  const topCancelBtn = el('confirmCancelTopBtn');
  if (!modal || !messageBox || !confirmBtn || !cancelBtn) {
    const approved = typeof window.confirm === 'function' && window.confirm(String(message || 'Continue?'));
    if (approved) {
      if (typeof onConfirm === 'function') onConfirm();
    } else if (typeof options.onCancel === 'function') options.onCancel();
    return;
  }
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  title.textContent = options.title || 'Please Confirm';
  messageBox.textContent = String(message || 'Continue?');
  const confirmText = options.confirmText || 'Continue';
  const isDestructiveAction = /delete|clear|reset|factory|erase|remove/i.test(confirmText);
  confirmBtn.textContent = confirmText;
  confirmBtn.classList.remove('icon-button');
  confirmBtn.classList.toggle('danger', isDestructiveAction);
  confirmBtn.setAttribute('aria-label', confirmText);
  confirmBtn.setAttribute('title', confirmText);
  cancelBtn.textContent = options.cancelText || 'Cancel';
  const handleKeydown = event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    cancel();
  };
  const close = () => {
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden', 'true');
    confirmBtn.onclick = null;
    cancelBtn.onclick = null;
    if (topCancelBtn) topCancelBtn.onclick = null;
    modal.onclick = null;
    document.removeEventListener('keydown', handleKeydown, true);
    if (previousFocus?.isConnected) setTimeout(() => previousFocus.focus({ preventScroll: true }), 0);
  };
  confirmBtn.onclick = () => {
    close();
    if (typeof onConfirm === 'function') onConfirm();
  };
  const cancel = () => {
    close();
    if (typeof options.onCancel === 'function') options.onCancel();
  };
  cancelBtn.onclick = cancel;
  if (topCancelBtn) topCancelBtn.onclick = cancel;
  modal.onclick = event => {
    if (event.target === modal) cancel();
  };
  modal.removeAttribute('aria-hidden');
  modal.classList.add('show');
  document.addEventListener('keydown', handleKeydown, true);
  setTimeout(() => (isDestructiveAction ? cancelBtn : confirmBtn).focus({ preventScroll: true }), 0);
}


