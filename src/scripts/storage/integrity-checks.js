  function collectSaveHealthFindings() {
    const findings = [];
    persistActiveClass();
    const localRaw = safeStorageGet('localStorage', STORAGE_KEY);
    if (uiState.browserStorageStatus === 'unsupported-format') {
      findings.push({ kind: 'bad', text: 'Unsupported browser-save data was found and is blocked. Schemas below 12 are unsupported and are not converted.' });
    } else if (!localRaw) {
      findings.push({ kind: 'bad', text: 'No current browser-save marker or fallback payload was found.' });
    } else {
      try {
        const local = JSON.parse(localRaw);
        const currentMarker = isSupportedBrowserStorageMarker(local, APP_PRIMARY_SAVE_KEY);
        if (currentMarker) {
          const missingRecord = uiState.browserStorageStatus === 'missing-record';
          const unavailable = uiState.browserStorageStatus === 'storage-unavailable';
          findings.push({
            kind: missingRecord || unavailable ? 'bad' : 'good',
            text: missingRecord
              ? 'The current browser-save marker exists, but its IndexedDB record and recovery backup are missing.'
              : unavailable
                    ? 'The current browser-save marker exists, but IndexedDB is unavailable.'
                    : 'The browser save uses a schema-compatible generation-6 IndexedDB marker.'
          });
        } else if (local?.encrypted) {
          assertSupportedEncryptedEnvelope(local, 'browser save');
          findings.push({ kind: 'good', text: 'The local browser fallback is an encrypted, schema-compatible generation-6 payload.' });
        } else {
          assertSupportedSaveDocument(local, 'browser save');
          findings.push({ kind: 'bad', text: 'The local browser fallback is current but is not encrypted.' });
        }
      } catch (err) {
        findings.push({ kind: 'bad', text: `The local browser save is not a schema-compatible payload: ${err.message || err}` });
      }
    }
    try {
      const raw = safeStorageGet('localStorage', LOCAL_AUTOSAVE_SNAPSHOT_KEY);
      if (!raw) {
        findings.push({ kind: 'good', text: 'Snapshot index is empty.' });
      } else {
        const snapshots = JSON.parse(raw);
        const currentMarker = isSupportedBrowserStorageMarker(snapshots, APP_SNAPSHOT_INDEX_KEY);
        if (currentMarker) {
          findings.push({ kind: snapshots?.snapshotIndexEncrypted ? 'good' : 'bad', text: snapshots?.snapshotIndexEncrypted ? 'Snapshot index uses the current encrypted IndexedDB marker.' : 'The current snapshot marker does not confirm encrypted snapshot storage.' });
        } else if (snapshots?.encrypted) {
          assertSupportedEncryptedEnvelope(snapshots, 'snapshot index', 'snapshot-index');
          findings.push({ kind: 'good', text: 'Snapshot index is an encrypted, schema-compatible generation-6 payload.' });
        } else {
          assertSupportedSnapshotIndex(snapshots, 'snapshot index');
          findings.push({ kind: 'bad', text: 'Snapshot index is current but is not encrypted.' });
        }
      }
    } catch (err) {
      findings.push({ kind: 'bad', text: `Snapshot index is not a schema-compatible payload: ${err.message || err}` });
    }
    const classes = state.classes || [];
    findings.push({ kind: classes.length ? 'good' : 'bad', text: `${classes.length} class record(s) found.` });
    classes.forEach(cls => {
      const students = cls.students || [];
      const ids = new Set(students.map(s => String(s.id || '')));
      const names = new Set();
      const duplicateIds = students.map(s => String(s.schoolId || s.id || '')).filter((id, idx, arr) => id && arr.indexOf(id) !== idx);
      if (duplicateIds.length) findings.push({ kind:'warn', text:`${cls.name || 'Class'} has duplicate student IDs: ${Array.from(new Set(duplicateIds)).join(', ')}.` });
      students.forEach(s => { const name = studentFullName(s).trim().toLowerCase(); if (name && names.has(name)) findings.push({ kind:'warn', text:`${cls.name || 'Class'} may have duplicate student name: ${studentFullName(s)}.` }); names.add(name); });
      Object.entries(cls.cells || {}).forEach(([key, cell]) => { if (cell.assignedStudentId && !ids.has(String(cell.assignedStudentId))) findings.push({ kind:'bad', text:`${cls.name || 'Class'} seat ${key} references a missing student (${cell.assignedStudentId}).` }); });
      const groupIds = new Set((cls.groups || []).map(b => String(b.id)));
      const zoneIds = new Set((cls.zones || []).map(z => String(z.id)));
      (cls.groups || []).forEach(b => { (b.studentIds || []).forEach(id => { if (!ids.has(String(id))) findings.push({ kind:'bad', text:`Group ${b.name || b.id} references missing student ${id}.` }); }); (b.anchorSeats || []).forEach(key => { if (!cls.cells?.[key]) findings.push({ kind:'bad', text:`Group ${b.name || b.id} references missing seat ${key}.` }); }); if (b.zoneId && !zoneIds.has(String(b.zoneId))) findings.push({ kind:'bad', text:`Group ${b.name || b.id} references missing zone ${b.zoneId}.` }); });
      (cls.zones || []).forEach(z => { (z.studentIds || []).forEach(id => { if (!ids.has(String(id))) findings.push({ kind:'bad', text:`Zone ${z.name || z.id} references missing student ${id}.` }); }); (z.groupIds || []).forEach(id => { if (!groupIds.has(String(id))) findings.push({ kind:'bad', text:`Zone ${z.name || z.id} references missing group ${id}.` }); }); });
    });
    if (!findings.some(f => f.kind === 'bad' || f.kind === 'warn')) findings.push({ kind:'good', text:'No data integrity issues found in the current loaded state.' });
    return findings;
  }

  function renderSaveHealthReport(run = true) {
    const node = el('saveHealthReport');
    if (!node) return;
    if (!run) return;
    const findings = collectSaveHealthFindings();
    node.innerHTML = findings.map(f => `<div class="health-finding ${escapeHtml(f.kind)}">${escapeHtml(f.text)}</div>`).join('');
  }

  function repairClassRecordSafe(cls) {
    const c = normalizeClassRecord(cls);
    const studentIds = new Set((c.students || []).map(student => String(student.id || '')));
    const groupIds = new Set((c.groups || []).map(group => String(group.id || '')));
    const zoneIds = new Set((c.zones || []).map(zone => String(zone.id || '')));
    const validSeatKeys = new Set(Object.entries(c.cells || {}).filter(([, cell]) => cell && cell.type === 'seat').map(([key]) => String(key)));
    Object.values(c.cells || {}).forEach(cell => {
      if (!cell) return;
      cell.zoneIds = Array.from(new Set((cell.zoneIds || []).map(String).filter(id => zoneIds.has(id))));
      if (cell.type !== 'seat') {
        cell.assignedStudentId = null;
        cell.manual = false;
        cell.anchorGroupIds = [];
        return;
      }
      if (cell.assignedStudentId && !studentIds.has(String(cell.assignedStudentId))) {
        cell.assignedStudentId = null;
        cell.manual = false;
      }
      cell.anchorGroupIds = Array.from(new Set((cell.anchorGroupIds || []).map(String).filter(id => groupIds.has(id))));
    });
    c.groups = (c.groups || []).map((group, index) => {
      const b = normalizeGroupRecord(group, index);
      b.studentIds = Array.from(new Set((b.studentIds || []).map(String).filter(id => studentIds.has(id))));
      b.anchorSeats = Array.from(new Set((b.anchorSeats || []).map(String).filter(key => validSeatKeys.has(key))));
      if (b.zoneId && !zoneIds.has(String(b.zoneId))) b.zoneId = '';
      b.anchorSeats.forEach(key => {
        const cell = c.cells[key];
        if (cell && cell.type === 'seat') {
          cell.anchorGroupIds = Array.from(new Set([...(cell.anchorGroupIds || []).map(String), String(b.id)]));
        }
      });
      return b;
    });
    const repairedGroupIds = new Set((c.groups || []).map(group => String(group.id || '')));
    c.zones = (c.zones || []).map((zone, index) => {
      const z = normalizeZoneRecord(zone, index);
      z.studentIds = Array.from(new Set((z.studentIds || []).map(String).filter(id => studentIds.has(id))));
      z.groupIds = Array.from(new Set((z.groupIds || []).map(String).filter(id => repairedGroupIds.has(id))));
      c.groups.filter(group => String(group.zoneId || '') === String(z.id)).forEach(group => {
        if (!z.groupIds.includes(String(group.id))) z.groupIds.push(String(group.id));
      });
      return z;
    });
    return normalizeClassRecord(c);
  }

  function repairDataIntegrity() {
    showInAppConfirm('Repair safe data integrity issues? This removes orphaned seat assignments, stale group/zone/student references, invalid anchors, and normalizes class records. A snapshot/undo point is created first.', () => {
      pushUndoSnapshot('Before data integrity repair');
      persistActiveClass();
      state.classes = (state.classes || []).map(repairClassRecordSafe).filter(Boolean);
      if (!state.classes.length) state.classes = [createClassRecord('Class 1')];
      if (!state.activeClassId || !state.classes.some(cls => cls.id === state.activeClassId)) state.activeClassId = state.classes[0].id;
      applyClassToState(state.activeClassId);
      renderAll();
      renderSaveHealthReport(true);
      setLiveStatusMessage('Safe data repair complete. Review the save health report.');
    }, { title:'Repair Data Integrity?', confirmText:'Repair Safe Issues', cancelText:'Cancel' });
  }
