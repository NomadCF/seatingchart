  function parseReconcileCsv(text) {
    const matrix = parseCsvMatrix(text);
    if (!matrix.length || matrix.length < 2) throw new Error('The CSV does not contain a header row and student records.');
    const headers = matrix[0].map(value => String(value || '').trim());
    const index = {
      firstName: optionalColumnIndex(guessCsvColumn(headers,['first name','firstname','first'])),
      lastName: optionalColumnIndex(guessCsvColumn(headers,['last name','lastname','last'])),
      nickName: optionalColumnIndex(guessCsvColumn(headers,['nickname','nick name','preferred name'])),
      grade: optionalColumnIndex(guessCsvColumn(headers,['grade','level'])),
      id: optionalColumnIndex(guessCsvColumn(headers,['student id','studentid','id']))
    };
    if (index.firstName < 0 && index.lastName < 0 && index.id < 0) throw new Error('No recognized first-name or last-name column, or student-ID column, was found.');
    const value = (row,key) => index[key] >= 0 ? String(row[index[key]] || '').trim() : '';
    const incoming = [];
    const rejectedRows = [];
    matrix.slice(1).forEach((row, rowIndex) => {
      if (!row.some(cell => String(cell || '').trim())) return;
      const values = { firstName:value(row,'firstName'), lastName:value(row,'lastName'), nickName:value(row,'nickName'), grade:value(row,'grade'), id:value(row,'id') };
      if (!(values.firstName || values.lastName || values.id)) {
        const source = csvRejectedRowSource(headers, row);
        rejectedRows.push({ rowNumber: rowIndex + 2, reason: 'No recognized name or student ID.', ...source });
        return;
      }
      incoming.push(normalizeStudent({ ...values, id: values.id || undefined }));
    });
    if (!incoming.length) throw new Error('No usable student rows were found after validation.');
    const existingById = new Map(state.students.map(student => [String(student.id),student]));
    const nameKey = student => `${String(student.firstName||'').trim().toLowerCase()}|${String(student.lastName||'').trim().toLowerCase()}`;
    const existingByName = new Map(state.students.map(student => [nameKey(student),student]));
    const seenIncoming = new Set(); const matched=[]; const added=[]; const duplicates=[];
    incoming.forEach(item => {
      const key = item.id && existingById.has(String(item.id)) ? `id:${item.id}` : `name:${nameKey(item)}`;
      if (seenIncoming.has(key)) { duplicates.push(item); return; }
      seenIncoming.add(key);
      const existing = existingById.get(String(item.id)) || existingByName.get(nameKey(item));
      if (existing) matched.push({ existing, incoming:item, changed: ['firstName','lastName','nickName','grade'].some(field => String(existing[field]||'') !== String(item[field]||'')) });
      else added.push(item);
    });
    duplicates.forEach((student, indexValue) => rejectedRows.push({ rowNumber: '', reason: 'Duplicate incoming student record.', firstName: student.firstName, lastName: student.lastName, studentId: student.id, duplicateNumber: indexValue + 1 }));
    const matchedIds = new Set(matched.map(item => String(item.existing.id)));
    const missing = state.students.filter(student => !matchedIds.has(String(student.id)));
    return { headers, incoming, matched, added, missing, duplicates, rejectedRows };
  }

  function renderReconcileDraft() {
    if (!reconcileDraft) return;
    const cards = [
      ['Matched',reconcileDraft.matched.length],['New',reconcileDraft.added.length],['Missing',reconcileDraft.missing.length],['Duplicates',reconcileDraft.duplicates.length],['Rejected',reconcileDraft.rejectedRows?.length || 0],['Changed names/details',reconcileDraft.matched.filter(item=>item.changed).length]
    ];
    if (el('reconcileSummary')) el('reconcileSummary').innerHTML = cards.map(([label,count]) => `<div class="workflow-card"><strong>${count}</strong><span>${escapeHtml(label)}</span></div>`).join('');
    const rows = [
      ...reconcileDraft.matched.map(item => ['Matched',studentDisplay(item.existing),studentDisplay(item.incoming)]),
      ...reconcileDraft.added.map(item => ['New','',studentDisplay(item)]),
      ...reconcileDraft.missing.map(item => ['Missing',studentDisplay(item),'']),
      ...reconcileDraft.duplicates.map(item => ['Duplicate','',studentDisplay(item)])
    ].slice(0,150);
    if (el('reconcilePreview')) el('reconcilePreview').innerHTML = `<table><thead><tr><th>Status</th><th>Current</th><th>CSV</th></tr></thead><tbody>${rows.map(row=>`<tr><td>${escapeHtml(row[0])}</td><td>${escapeHtml(row[1])}</td><td>${escapeHtml(row[2])}</td></tr>`).join('')}</tbody></table>`;
  }

  async function openRosterReconcileFile(file) {
    if (!file) return;
    try {
      reconcileDraft = parseReconcileCsv(await readTextFileWithinLimits(file, 'roster reconciliation CSV', IMPORT_LIMITS.csvBytes));
      renderReconcileDraft();
      el('rosterReconcileModal')?.classList.add('show');
      if (reconcileDraft.rejectedRows?.length) {
        WorkflowRecoveryV62.reportFailure({
          operation: 'Roster Reconciliation Loaded With Rejected Rows',
          source: file.name,
          error: new Error(`${reconcileDraft.rejectedRows.length} row${reconcileDraft.rejectedRows.length === 1 ? '' : 's'} need review before the roster is applied.`),
          dataChanged: false,
          snapshotCreated: false,
          rejectedRows: reconcileDraft.rejectedRows,
          remedy: 'Download the rejected-row report. You may continue reconciling the valid rows, then correct and re-import only the rejected records.'
        });
      }
    } catch (err) {
      WorkflowRecoveryV62.reportFailure({
        operation: 'Open Roster Reconciliation File',
        source: file.name,
        error: err,
        dataChanged: false,
        snapshotCreated: false,
        remedy: 'Confirm the file is a valid CSV with a recognized name or student-ID column.',
        retry: async () => { reconcileDraft = parseReconcileCsv(await readTextFileWithinLimits(file, 'roster reconciliation CSV', IMPORT_LIMITS.csvBytes)); renderReconcileDraft(); el('rosterReconcileModal')?.classList.add('show'); }
      });
    }
  }

  function cleanupStudentReferences(studentId) {
    const id = String(studentId);
    state.groups.forEach(group => group.studentIds = (group.studentIds || []).filter(value => String(value) !== id));
    state.zones.forEach(zone => zone.studentIds = (zone.studentIds || []).filter(value => String(value) !== id));
    Object.values(state.cells || {}).forEach(cell => { if (String(cell.assignedStudentId || '') === id) { cell.assignedStudentId = null; cell.manual = false; } });
    (state.freeformLayout?.objects || []).forEach(obj => { if (String(obj.assignedStudentId || '') === id) { obj.assignedStudentId = null; obj.manual = false; obj.locked = false; } });
  }

  function applyRosterReconcile() {
    if (!reconcileDraft) return;
    pushUndoSnapshot('Before roster reconciliation');
    const preserveNotes = Boolean(el('reconcilePreserveNotes')?.checked);
    if (el('reconcileUpdateMatched')?.checked) {
      reconcileDraft.matched.forEach(({existing,incoming}) => {
        const requirements = existing.requirements;
        const notes = { notesPrivate:existing.notesPrivate,notesSubstitute:existing.notesSubstitute,notesPublic:existing.notesPublic,noteCategories:existing.noteCategories };
        Object.assign(existing, incoming, { id: existing.id });
        if (preserveNotes) Object.assign(existing, notes, { requirements });
      });
    }
    if (el('reconcileAddNew')?.checked) state.students.push(...reconcileDraft.added.map(normalizeStudent));
    if (el('reconcileArchiveMissing')?.checked) {
      const missingIds = new Set(reconcileDraft.missing.map(item => String(item.id)));
      state.rosterArchive = [...(state.rosterArchive || []), ...reconcileDraft.missing.map(item => ({ ...deepClone(item), archived: true }))];
      reconcileDraft.missing.forEach(item => cleanupStudentReferences(item.id));
      state.students = state.students.filter(item => !missingIds.has(String(item.id)));
    }
    cleanupInvalidAssignmentsAndAnchors(); renderAll(); el('rosterReconcileModal')?.classList.remove('show'); setLiveStatusMessage(`Roster reconciled: ${reconcileDraft.matched.length} matched, ${reconcileDraft.added.length} new, ${el('reconcileArchiveMissing')?.checked ? reconcileDraft.missing.length : 0} archived.`); reconcileDraft = null;
  }
