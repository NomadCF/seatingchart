  function renderChangeLog() {
    const target = el('changeLogList');
    if (!target) return;
    target.innerHTML = RELEASE_HISTORY.map(entry => `
          <article class="change-log-entry${entry.current ? ' current-release' : ''}">
            <div class="change-log-heading">
              <div>
                <strong>${escapeHtml(entry.title)}</strong>
                <span class="change-log-version">${entry.current ? 'Current release' : 'Milestone'} · ${escapeHtml(entry.version)} · ${escapeHtml(entry.date)}</span>
              </div>
              ${entry.current ? '<span class="pill">Current</span>' : ''}
            </div>
            <ul>${entry.changes.map(change => `<li>${escapeHtml(change)}</li>`).join('')}</ul>
          </article>
        `).join('');
  }

  function settingsSearchFilter() {
    const input = el('settingsSearchInput');
    const q = String(input?.value || '').trim().toLowerCase();
    const buttons = Array.from(document.querySelectorAll('[data-settings-nav]'));
    let visible = 0;
    buttons.forEach(button => {
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      const labels = panel?.querySelectorAll('label,legend,h3,h4') || [];
      const text = [button.textContent, ...Array.from(labels, label => label.textContent)].join(' ').toLowerCase();
      const match = !q || text.includes(q);
      button.classList.toggle('settings-search-hidden', !match);
      if (match) visible++;
    });
    const summary = el('settingsSearchSummary');
    if (summary) summary.textContent = q ? `${visible} Settings section(s) match "${q}".` : 'Type to filter Settings sections.';
    const first = buttons.find(button => !button.classList.contains('settings-search-hidden'));
    if (first && !buttons.some(button => button.dataset.settingsNav === uiState.activeSettingsPage && !button.classList.contains('settings-search-hidden'))) {
      setSettingsPage(first.dataset.settingsNav);
    }
    refreshSettingsMobilePageSelect();
  }

  function openSnapshotTimeline() { openSnapshotModal(); }

  function openSettingsModal() {
    installWorkflowDom();
    openSettingsModalCore();
    updateAddonSettingsForm();
    if (el('settingsSearchInput')) el('settingsSearchInput').value = '';
    settingsSearchFilter();
  }
  function closeSettingsModal() {
    closeSettingsModalCore();
  }

  function openWelcomeSecurityModal() { installWorkflowDom(); openWelcomeSecurityModalCore(); }
  function closeWelcomeSecurityModal() { closeWelcomeSecurityModalCore(); }
  async function completeWelcomeSecuritySetup() { await completeWelcomeSecuritySetupCore(); }
