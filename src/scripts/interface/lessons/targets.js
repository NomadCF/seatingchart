  function openSettingsPageForLearning(page) {
    uiState.activeSettingsPage = page;
    requestOpenSettingsModal();
    setTimeout(() => {
      if (el('settingsModal')?.classList.contains('show')) setSettingsPage(page);
    }, 80);
  }

  function modalContextLabel(modal) {
    if (!(modal instanceof Element)) return 'the required window';
    const labelledBy = modal.getAttribute('aria-labelledby');
    const labelledNode = labelledBy ? document.getElementById(labelledBy) : null;
    const text = labelledNode?.textContent?.trim() || modal.querySelector('.panel-header h2, .panel-header h3, h2, h3')?.textContent?.trim();
    return text || modal.id.replace(/Modal$/, '').replace(/([a-z])([A-Z])/g, '$1 $2') || 'the required window';
  }

  function clickLearningControl(id) {
    const control = el(id);
    if (!control || control.disabled) return false;
    control.click();
    return true;
  }

  function modalContextOpener(modal) {
    const modalId = modal?.id || '';
    const openers = {
      settingsModal: () => {
        requestOpenSettingsModal();
        return true;
      },
      todayModeModal: () => clickLearningControl('todayModeBtn'),
      printOptionsModal: () => {
        openPrintOptionsModal();
        return true;
      },
      snapshotModal: () => {
        openSnapshotModal();
        return true;
      },
      seatingPlansModal: () => clickLearningControl('openSeatingPlansBtn'),
      roomTemplateModal: () => {
        openRoomTemplateModal();
        return true;
      },
      saveSetupModal: () => {
        openSaveSetupModal();
        return true;
      },
      safeShareModal: () => {
        ModernizationSuite.openSafeShare();
        return true;
      },
      studentEditModal: () => {
        const studentId = state.students?.[0]?.id;
        if (!studentId) return false;
        openStudentEditModal(studentId);
        return true;
      },
      seatingCandidateModal: () => clickLearningControl('generateBtn'),
      driveManagerModal: () => {
        void DistrictIntegrationsV57.openDriveManager();
        return true;
      },
      sharedDriveModal: () => {
        SharedDriveCollaborationV64.openManager();
        return true;
      },
      securitySetupWizardModal: () => clickLearningControl('securitySetupWizardOpenBtn'),
      helpGuideModal: () => {
        openHelpGuideModal();
        return true;
      }
    };
    return openers[modalId] || null;
  }

  function closeModalForLearning(modal) {
    if (!(modal instanceof Element)) return false;
    const closeButton = modal.querySelector([
      'button[id^="close"]',
      'button[id^="cancel"]',
      'button[id$="CancelBtn"]',
      'button[data-modal-close]'
    ].join(', '));
    if (closeButton && !closeButton.disabled) {
      closeButton.click();
    } else {
      modal.classList.remove('show');
    }
    DialogManager.synchronize();
    return true;
  }

  function rawStepTarget(step) {
    for (const selector of [step.selector, step.fallback]) {
      if (!selector) continue;
      const target = document.querySelector(selector);
      if (target instanceof Element) return target;
    }
    return null;
  }

  function elementIsContextVisible(target) {
    if (!(target instanceof Element) || !target.isConnected) return false;
    let current = target;
    while (current && current !== document.documentElement) {
      if (current.hidden || current.getAttribute('aria-hidden') === 'true') return false;
      const style = getComputedStyle(current);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
      current = current.parentElement;
    }
    return true;
  }

  function contextTarget(step) {
    for (const selector of [step.selector, step.fallback]) {
      if (!selector) continue;
      const target = document.querySelector(selector);
      if (elementIsContextVisible(target)) return target;
    }
    return null;
  }

  function stepRequiresAction(step) {
    return learningState.mode === 'practice' ? step.requiredInPractice : step.requiredInExplain;
  }

  function inspectStepContext(step) {
    let rawTarget = rawStepTarget(step);
    if (stepRequiresAction(step)) {
      try {
        if (step.check()) {
          return { ready: true, target: null, reason: '', action: null, actionLabel: '', actionComplete: true };
        }
      } catch {
         
      }
    }
    let explicitContextReady = true;
    if (typeof step.contextCheck === 'function') {
      try {
        explicitContextReady = Boolean(step.contextCheck());
      } catch {
        explicitContextReady = false;
      }
    }

    if (!rawTarget) {
      return {
        ready: false,
        target: null,
        reason: step.contextHelp || 'The control for this step is not available in the current interface state.',
        action: typeof step.openContext === 'function' ? step.openContext : null,
        actionLabel: step.actionLabel || 'Open it for me'
      };
    }

    DialogManager.synchronize();
    const targetModal = rawTarget.closest('.modal-backdrop');
    const topModal = DialogManager.top();

    if (targetModal && !targetModal.classList.contains('show')) {
      const opener = typeof step.openContext === 'function' ? step.openContext : modalContextOpener(targetModal);
      const label = step.contextLabel || modalContextLabel(targetModal);
      return {
        ready: false,
        target: rawTarget,
        reason: step.contextHelp || `${label} is not open. Open it before continuing so the lesson can point to the correct controls.`,
        action: opener,
        actionLabel: step.actionLabel || `Open ${label}`
      };
    }

    if (topModal && topModal !== targetModal) {
      const label = modalContextLabel(topModal);
      return {
        ready: false,
        target: rawTarget,
        reason: `${label} is covering the controls for this step. Close it before continuing.`,
        action: () => closeModalForLearning(topModal),
        actionLabel: `Close ${label}`
      };
    }

    if (document.body.classList.contains('print-preview-active') && !rawTarget.closest('#printPreviewBanner')) {
      return {
        ready: false,
        target: rawTarget,
        reason: 'Print Preview is still active and is hiding the normal workspace.',
        action: () => clickLearningControl('exitPrintPreviewBtn'),
        actionLabel: 'Exit Print Preview'
      };
    }

    const target = contextTarget(step);
    if (!target || !explicitContextReady) {
      return {
        ready: false,
        target: rawTarget,
        reason: step.contextHelp || 'The expected panel or control is not ready yet. Open the requested area, then try again.',
        action: typeof step.openContext === 'function' ? step.openContext : () => {
          prepareStep(step);
          return true;
        },
        actionLabel: step.actionLabel || 'Open this area'
      };
    }

    return { ready: true, target, reason: '', action: null, actionLabel: '' };
  }

  function updateContextActions(descriptor) {
    const actions = el('guidedLessonContextActions');
    const openButton = el('guidedLessonOpenContextBtn');
    const retryButton = el('guidedLessonRetryContextBtn');
    if (!actions || !openButton || !retryButton) return;
    actions.hidden = descriptor.ready;
    openButton.hidden = descriptor.ready || typeof descriptor.action !== 'function';
    openButton.textContent = descriptor.actionLabel || 'Open it for me';
    retryButton.hidden = descriptor.ready;
  }

  async function openCurrentStepContext() {
    if (!learningState.active) return;
    const descriptor = learningState.contextDescriptor || inspectStepContext(activeStep());
    if (typeof descriptor.action !== 'function') return;
    const openButton = el('guidedLessonOpenContextBtn');
    if (openButton) {
      openButton.disabled = true;
      openButton.setAttribute('aria-busy', 'true');
    }
    const status = el('guidedLessonStatus');
    if (status) {
      status.className = 'guided-learning-status waiting';
      status.textContent = 'Opening the required area…';
    }
    try {
      await descriptor.action();
    } catch (error) {
      if (status) status.textContent = `The required area could not be opened: ${error?.message || 'Unknown error'}`;
    } finally {
      if (openButton) {
        openButton.disabled = false;
        openButton.removeAttribute('aria-busy');
      }
      setTimeout(() => {
        if (!learningState.active) return;
        evaluateStep();
      }, 140);
    }
  }

  function retryCurrentStepContext() {
    if (!learningState.active) return;
    prepareStep(activeStep());
    const status = el('guidedLessonStatus');
    if (status) {
      status.className = 'guided-learning-status waiting';
      status.textContent = 'Checking the requested area again…';
    }
    setTimeout(evaluateStep, 120);
  }
