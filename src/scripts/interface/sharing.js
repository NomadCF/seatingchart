// All destinations are declared in one place. Features bind their own handlers by ID.
const SharingWorkspace = (() => {
  const groups = [
    ['Protect your work', [
      ['save', 'Editable planner', 'Keep an encrypted copy in this browser, a linked file or Google Drive.', 'Save options', 'data-v4-action="save"'],
      ['snapshot', 'Restore point', 'Capture the current roster, room and plan before making changes.', 'Take snapshot', 'data-v4-action="snapshot"']
    ]],
    ['Make a copy for others', [
      ['shield', 'Audience presets', 'Review the names, notes and fields visible to each audience.', 'Safe sharing presets', 'data-v4-action="safe-share"'],
      ['print', 'Printed chart or PDF', 'Choose a view, paper size and page layout.', 'Print options', 'data-v4-action="print"'],
      ['room', 'Files and images', 'Export assignments, findings, a chart, a blank room or a support bundle.', 'Export tools', 'data-open-export-support', 'exportSupportShareCard']
    ]],
    ['Work together in Google Drive', [
      ['save', 'Drive classrooms', 'Open your own classrooms or a file shared with you.', 'Open Drive classrooms', 'id="driveClassroomsBtn"'],
      ['share', 'People and permissions', 'Choose collaborators, assign Drive roles and set editing permissions.', 'Choose people and access', 'id="openSharedDriveManagerBtn"'],
      ['review', 'Shared file updates', 'See active editors, follow saved edits and review conflicting changes.', 'Configure Drive checks', 'data-open-drive-polling', 'drivePollingShareCard']
    ]]
  ];

  function mount(panel, icon) {
    const card = ([symbol, title, description, label, attributes, id]) => `
      <article class="v4-share-card" ${id ? 'id="' + id + '"' : ''}>
        <div class="v4-share-icon">${icon(symbol)}</div>
        <h3>${title}</h3><p>${description}</p>
        <button type="button" class="${symbol === 'save' ? '' : 'secondary'}" ${attributes}>${label}</button>
      </article>`;
    panel.innerHTML = `
      <div class="v4-dashboard-header">
        <div><h2>Save &amp; share</h2><p>Keep your editable planner separate from the copies you distribute.</p></div>
        <div class="v4-security-badge">${icon('shield')}<span><strong>Before sharing</strong><small>Check names and notes</small></span></div>
      </div>
      <div class="v4-share-summary" id="v4ShareSummary">
        <strong id="v4ShareClassName"></strong><span id="v4ShareCounts"></span><span id="v4ShareSaveState"></span>
      </div>
      <div class="v4-share-grid">${groups.map(([title, cards]) => `
        <section class="delivery-group"><h3>${title}</h3>${cards.map(card).join('')}</section>`).join('')}
      </div>
      <section class="v4-privacy-checklist">
        <div><h3>Privacy check</h3></div>
        <ul><li>Encrypt the full editable file.</li><li>Keep private and substitute notes out of student copies.</li>
          <li>Verify recipients and included fields.</li><li>Take a snapshot before replacing a shared or linked file.</li></ul>
        <button type="button" class="ghost" data-v4-action="diagnostics">Storage diagnostics</button>
      </section>`;
  }
  return Object.freeze({ mount });
})();
