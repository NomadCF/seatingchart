function helpGuideSearchText(section) {
  return [section.category, section.title, section.keywords, section.intro]
    .concat((section.items || []).flatMap(item => [item.title, item.text].concat(item.bullets || [])))
    .concat(section.tips || [], section.examples || [], section.warnings || [])
    .join(' ')
    .toLowerCase();
}

function helpGuideMatches(section, query) {
  const terms = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const text = helpGuideSearchText(section);
  return terms.every(term => text.includes(term));
}

function helpGuideCardHtml(item) {
  const bullets = (item.bullets || []).map(bullet => `<li>${escapeHtml(bullet)}</li>`).join('');
  return `<div class="help-guide-card"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.text || '')}</span>${bullets ? `<ul>${bullets}</ul>` : ''}</div>`;
}

function helpGuideSectionHtml(section) {
  const items = (section.items || []).map(helpGuideCardHtml).join('');
  const tips = (section.tips || []).map(tip => `<div class="help-guide-tip"><strong>Tip:</strong> ${escapeHtml(tip)}</div>`).join('');
  const examples = (section.examples || []).map(example => `<div class="help-guide-example"><strong>Example:</strong> ${escapeHtml(example)}</div>`).join('');
  const warnings = (section.warnings || []).map(warning => `<div class="help-guide-warning"><strong>Important:</strong> ${escapeHtml(warning)}</div>`).join('');
  return `
        <section id="help-section-${escapeHtml(section.id)}" class="help-guide-section" data-help-section="${escapeHtml(section.id)}">
          <h3>${escapeHtml(section.title)} <span>${escapeHtml(section.category || 'Help')}</span></h3>
          <p>${escapeHtml(section.intro || '')}</p>
          <div class="help-guide-card-grid">${items}</div>
          ${tips}${examples}${warnings}
        </section>`;
}

function renderHelpGuide() {
  const query = el('helpGuideSearch')?.value || '';
  const sections = HELP_GUIDE_SECTIONS.filter(section => helpGuideMatches(section, query));
  const nav = el('helpGuideNav');
  const content = el('helpGuideContent');
  const summary = el('helpGuideSummary');
  if (summary) {
    summary.textContent = query.trim()
      ? `${sections.length} help topic${sections.length === 1 ? '' : 's'} matching “${query.trim()}”.`
      : `${HELP_GUIDE_SECTIONS.length} help topics covering the application.`;
  }
  if (nav) {
    nav.innerHTML = sections.map(section => `<button type="button" data-help-nav="${escapeHtml(section.id)}">${escapeHtml(section.title)}</button>`).join('') || '<div class="help-guide-empty">No topics</div>';
  }
  if (content) {
    content.innerHTML = sections.map(helpGuideSectionHtml).join('') || '<div class="help-guide-empty">No help topics match that search. Try “room designer”, “today attendance”, “CSV mapping”, “recovery backup”, “mobile seating”, “print”, or “settings”.</div>';
  }
  applyTooltips(el('helpGuideModal') || document);
}

function openHelpGuideModal(search = '', view = search ? 'reference' : 'lessons') {
  const modal = el('helpGuideModal');
  const input = el('helpGuideSearch');
  if (!modal) return;
  if (input && search !== undefined) input.value = String(search || '');
  if (window.GuidedLearning) window.GuidedLearning.setHelpView(view);
  else renderHelpGuide();
  modal.classList.add('show');
  modal.querySelector('.modal-body').scrollTop=0;
  requestAnimationFrame(()=>{
    if(!modal.classList.contains('show'))return;
    (view==='reference'?input:modal.querySelector('[aria-selected="true"]'))?.focus({preventScroll:true});
  });
}

function closeHelpGuideModal() {
  el('helpGuideModal')?.classList.remove('show');
}

function installHelpGuideSupport() {
  el('helpGuideBtn')?.addEventListener('click', () => window.GuidedLearning?.openHelp?.('lessons') || openHelpGuideModal());
  el('closeHelpGuideBtn')?.addEventListener('click', closeHelpGuideModal);
  el('helpGuideModal')?.addEventListener('click', event => {
    if (event.target.id === 'helpGuideModal') closeHelpGuideModal();
    const navBtn = event.target.closest?.('[data-help-nav]');
    if (navBtn) {
      const target = document.getElementById(`help-section-${navBtn.dataset.helpNav}`);
      target?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      el('helpGuideNav')?.querySelectorAll('button').forEach(btn => btn.classList.toggle('active', btn === navBtn));
    }
  });
  el('helpGuideSearch')?.addEventListener('input', renderHelpGuide);
  el('clearHelpGuideSearchBtn')?.addEventListener('click', () => {
    const input = el('helpGuideSearch');
    if (input) input.value = '';
    renderHelpGuide();
    input?.focus?.();
  });
  el('helpGuideOpenSettingsBtn')?.addEventListener('click', () => {
    closeHelpGuideModal();
    requestOpenSettingsModal();
  });
  el('helpGuideOpenPrintBtn')?.addEventListener('click', () => {
    closeHelpGuideModal();
    openPrintOptionsModal();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && el('helpGuideModal')?.classList.contains('show')) closeHelpGuideModal();
  });
}

