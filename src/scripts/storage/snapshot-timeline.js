  function trimSnapshotsToRetention() {
    if (!Array.isArray(uiState.appSnapshotsCache)) return;
    const limit = snapshotRetentionStorageLimit();
    if (uiState.appSnapshotsCache.length > limit) {
      uiState.appSnapshotsCache = uiState.appSnapshotsCache.slice(0, limit);
      uiState.appSnapshotsLoaded = true;
      void persistAppSnapshotsIndexEncrypted();
    }
  }

  function saveAppSnapshots(items) {
    const limit = snapshotRetentionStorageLimit();
    uiState.appSnapshotsCache = (items || []).map(normalizeAppSnapshotRecord).filter(Boolean).slice(0, limit);
    uiState.appSnapshotsLoaded = true;
    void persistAppSnapshotsIndexEncrypted();
  }

  function renderSnapshotList() {
    const list = el('snapshotList');
    if (!list) return;
    const items = appSnapshots();
    if (!items.length) {
      list.innerHTML = '<div class="hint">No full-app snapshots saved yet.</div>';
      return;
    }
    list.classList.add('timeline-list');
    list.innerHTML = items.map(item => {
      const kind = item.reason === 'before-restore' ? 'return-point' : item.automatic ? 'auto' : '';
      const reason = item.reason ? ` · ${item.reason.replace(/-/g, ' ')}` : '';
      return `<div class="snapshot-timeline-row ${kind}"><div class="snapshot-timeline-dot" aria-hidden="true"></div><div class="settings-list-main"><strong>${escapeHtml(item.name)}</strong><div class="muted">${escapeHtml(new Date(item.createdAt).toLocaleString())}${item.automatic ? ' · automatic' : ''}${escapeHtml(reason)}</div><div class="muted">${escapeHtml(item.signature || '').slice(0, 10)}</div></div><div class="button-row"><button class="tiny secondary" data-preview-snapshot="${escapeHtml(item.id)}" type="button">Preview</button><button class="tiny secondary" data-restore-snapshot="${escapeHtml(item.id)}" type="button">Restore</button><button class="tiny danger icon-button" data-delete-snapshot="${escapeHtml(item.id)}" type="button" aria-label="Delete snapshot" title="Delete this snapshot">🗑</button></div></div>`;
    }).join('');
  }

  async function previewSnapshot(snapshotId) {
    await ensureAppSnapshotsLoaded();
    const snap = appSnapshots().find(item => item.id === snapshotId);
    if (!snap) return;
    const body = el('snapshotPreviewBody');
    if (!body) return;
    body.innerHTML = '<div class="hint">Decrypting snapshot preview...</div>';
    el('snapshotPreviewModal')?.classList.add('show');
    try {
      const text = await snapshotDataForRestore(snap.data);
      const parsed = JSON.parse(text);
      const classes = Array.isArray(parsed.classes) ? parsed.classes : [];
      const active = classes.find(cls => cls.id === parsed.activeClassId) || classes[0] || {};
      const studentCount = classes.reduce((sum, cls) => sum + (cls.students || []).length, 0);
      const groupCount = classes.reduce((sum, cls) => sum + (cls.groups || []).length, 0);
      const zoneCount = classes.reduce((sum, cls) => sum + (cls.zones || []).length, 0);
      const assignedCount = classes.reduce((sum, cls) => sum + Object.values(cls.cells || {}).filter(cell => cell.assignedStudentId).length, 0);
      body.innerHTML = `<h3>${escapeHtml(snap.name)}</h3><div class="muted">Created ${escapeHtml(new Date(snap.createdAt).toLocaleString())}</div><div class="snapshot-summary-grid"><div><strong>Classes</strong><br>${classes.length}</div><div><strong>Students</strong><br>${studentCount}</div><div><strong>Groups</strong><br>${groupCount}</div><div><strong>Zones</strong><br>${zoneCount}</div><div><strong>Assigned seats</strong><br>${assignedCount}</div><div><strong>Active class</strong><br>${escapeHtml(active.name || 'Unknown')}</div></div><div class="warningbox">Preview only. Restoring will first save a return-point snapshot of the current state.</div><div class="button-row"><button type="button" data-restore-snapshot="${escapeHtml(snap.id)}">Restore This Snapshot</button></div>`;
    } catch (err) {
      body.innerHTML = `<div class="warningbox">Could not preview this snapshot: ${escapeHtml(err.message || err)}</div>`;
    }
  }
