  function prepareStep(step) {
    document.querySelectorAll('.v4-popover.show, .context-menu.show').forEach(node => node.classList.remove('show'));
    if (typeof WorkspaceLayoutV41 !== 'undefined') {
      WorkspaceLayoutV41.toggleFocusMode(false);
      WorkspaceLayoutV41.toggleWorkflow(false);
    }
    if (step.workflow && typeof ProductExperience !== 'undefined') {
      ProductExperience.setWorkflow(step.workflow, { silent: true, guided: true });
    }
    if (step.classSetupSection && typeof ClassSetupWorkspaceV54 !== 'undefined') {
      ClassSetupWorkspaceV54.setSection(step.classSetupSection, { silent: true });
    }
    if (step.panel && typeof WorkspaceLayoutV41 !== 'undefined') {
      WorkspaceLayoutV41.togglePanel(step.panel, false);
    }
    if (step.sideTab && typeof setSideTab === 'function') setSideTab(step.sideTab);
    if (step.expandLayoutTools) {
      document.body.classList.remove('layout-tools-collapsed');
      if (typeof refreshLayoutToolsToggle === 'function') refreshLayoutToolsToggle();
    }
    if (typeof step.prepare === 'function') step.prepare();
  }

  function visibleTarget(selector) {
    if (!selector) return null;
    const target = document.querySelector(selector);
    if (!(target instanceof Element)) return null;
    const style = getComputedStyle(target);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return null;
    const rect = target.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return null;
    return target;
  }

  function clearTarget() {
    learningState.target?.classList.remove('guided-learning-target');
    learningState.target = null;
  }

  function nearestScrollContainer(target) {
    let current = target?.parentElement || null;
    while (current && current !== document.body && current !== document.documentElement) {
      const style = getComputedStyle(current);
      const scrollableY = /(auto|scroll)/.test(style.overflowY || '') && current.scrollHeight > current.clientHeight + 2;
      const scrollableX = /(auto|scroll)/.test(style.overflowX || '') && current.scrollWidth > current.clientWidth + 2;
      if (scrollableY || scrollableX) return current;
      current = current.parentElement;
    }
    return null;
  }

  function scrollTargetIntoPanel(target) {
    const container = nearestScrollContainer(target);
    if (!container || !target) {
      target?.focus?.({ preventScroll: true });
      return;
    }
    const targetRect = target.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    if (targetRect.top < containerRect.top) container.scrollTop -= containerRect.top - targetRect.top + 10;
    else if (targetRect.bottom > containerRect.bottom) container.scrollTop += targetRect.bottom - containerRect.bottom + 10;
    if (targetRect.left < containerRect.left) container.scrollLeft -= containerRect.left - targetRect.left + 10;
    else if (targetRect.right > containerRect.right) container.scrollLeft += targetRect.right - containerRect.right + 10;
  }

  function targetRect(target) {
    if (!target) return null;
    const rect = target.getBoundingClientRect();
    if (!rect || rect.width < 2 || rect.height < 2) return null;
    const left = Math.max(6, rect.left - 7);
    const top = Math.max(6, rect.top - 7);
    const right = Math.min(window.innerWidth - 6, rect.right + 7);
    const bottom = Math.min(window.innerHeight - 6, rect.bottom + 7);
    if (right <= left || bottom <= top) return null;
    return { left, top, width: right - left, height: bottom - top };
  }

  function positionPopover(rect) {
    const popover = el('guidedLessonPopover');
    if (!popover) return;
    const margin = 12;
    const width = Math.min(420, window.innerWidth - 24);
    popover.style.width = `${width}px`;
    const height = Math.min(Math.max(popover.scrollHeight || 280, 220), window.innerHeight - 24);
    const box = rect || { left: margin, top: margin, width: 120, height: 44 };
    const candidates = [
      { left: box.left + box.width / 2 - width / 2, top: box.top + box.height + margin },
      { left: box.left + box.width / 2 - width / 2, top: box.top - height - margin },
      { left: box.left + box.width + margin, top: box.top + box.height / 2 - height / 2 },
      { left: box.left - width - margin, top: box.top + box.height / 2 - height / 2 }
    ];
    const fit = candidates.find(position => position.left >= margin && position.top >= margin && position.left + width <= window.innerWidth - margin && position.top + height <= window.innerHeight - margin) || candidates[0];
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    popover.style.left = `${Math.round(clamp(fit.left, margin, Math.max(margin, window.innerWidth - width - margin)))}px`;
    popover.style.top = `${Math.round(clamp(fit.top, margin, Math.max(margin, window.innerHeight - height - margin)))}px`;
  }

  function renderSpotlight(step) {
    const token = ++learningState.renderToken;
    const spotlight = el('guidedLessonSpotlight');
    requestAnimationFrame(() => setTimeout(() => {
      if (!learningState.active || token !== learningState.renderToken) return;
      let target = visibleTarget(step.selector) || visibleTarget(step.fallback);
      if (!target) {
        if (spotlight) spotlight.hidden = true;
        positionPopover(null);
        return;
      }
      target.classList.add('guided-learning-target');
      learningState.target = target;
      scrollTargetIntoPanel(target);
      requestAnimationFrame(() => {
        if (!learningState.active || token !== learningState.renderToken) return;
        target = visibleTarget(step.selector) || visibleTarget(step.fallback);
        const rect = targetRect(target);
        if (!target || !rect) {
          if (spotlight) spotlight.hidden = true;
          positionPopover(null);
          return;
        }
        target.classList.add('guided-learning-target');
        learningState.target = target;
        if (spotlight) {
          spotlight.hidden = false;
          spotlight.style.left = `${Math.round(rect.left)}px`;
          spotlight.style.top = `${Math.round(rect.top)}px`;
          spotlight.style.width = `${Math.round(rect.width)}px`;
          spotlight.style.height = `${Math.round(rect.height)}px`;
        }
        positionPopover(rect);
      });
    }, 100));
  }
