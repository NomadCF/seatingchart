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

  function refreshSettingsMobilePageSelect() {
    const select = el('settingsMobilePageSelect');
    if (!select) return;
    const current = uiState.activeSettingsPage || select.value || 'chart';
    const options = Array.from(document.querySelectorAll('[data-settings-nav]')).map(button => {
      const title = button.querySelector('.settings-page-title')?.textContent?.trim() || button.textContent.trim();
      return { value: button.dataset.settingsNav, title };
    });
    select.innerHTML = options.map(option => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.title)}</option>`).join('');
    select.value = options.some(option => option.value === current) ? current : (options[0]?.value || 'chart');
  }

  function settingsSearchFilter() {
    const input = el('settingsSearchInput');
    const q = String(input?.value || '').trim().toLowerCase();
    const buttons = Array.from(document.querySelectorAll('[data-settings-nav]'));
    let visible = 0;
    buttons.forEach(button => {
      const text = button.textContent.toLowerCase();
      const match = !q || text.includes(q);
      button.classList.toggle('settings-search-hidden', !match);
      if (match) visible++;
    });
    const summary = el('settingsSearchSummary');
    if (summary) summary.textContent = q ? `${visible} Settings section(s) match "${q}".` : 'Type to filter Settings sections.';
    refreshSettingsMobilePageSelect();
  }

  function openSnapshotTimeline() { openSnapshotModal(); }

  function openSettingsModal() {
    installWorkflowDom();
    openSettingsModalCore();
    updateAddonSettingsForm();
  }
  function closeSettingsModal() {
    closeSettingsModalCore();
  }

  function openWelcomeSecurityModal() { installWorkflowDom(); openWelcomeSecurityModalCore(); }
  function closeWelcomeSecurityModal() { closeWelcomeSecurityModalCore(); }
  async function completeWelcomeSecuritySetup() { await completeWelcomeSecuritySetupCore(); }
