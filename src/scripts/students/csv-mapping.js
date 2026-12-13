  function csvDuplicateModeForCurrentImport() {
    return el('csvImportDuplicateMode')?.value || pageSettings().csvDuplicateMode || 'update';
  }

  function renderCsvMappingWizard() {
    renderCsvMappingWizardCore();
    installCsvWizardExtras();
    setControlValue('csvImportDuplicateMode', pageSettings().csvDuplicateMode || 'update');
    setControlChecked('csvImportSnapshotBefore', pageSettings().csvSnapshotBeforeImport);
    const stage = el('csvWizardStage');
    if (stage) stage.textContent = 'Step 2 of 4: Confirm mapped fields and duplicate behavior. Preview updates as mappings change.';
  }

  async function importMappedCsvStudents() {
    const draft = uiState.csvImportDraft;
    if (!draft) return;
    const mode = csvDuplicateModeForCurrentImport();
    const makeSnapshot = !!el('csvImportSnapshotBefore')?.checked;
    const previousStudents = deepClone(state.students);
    let added = 0;
    let updated = 0;
    let skipped = 0;
    const rejectedRows = [];
    try {
      if (makeSnapshot) await createAppSnapshotWithName(`Before CSV import - ${new Date().toLocaleString()}`, { silent: true, reason: 'before-import' });
      pushUndoSnapshot('Before CSV import');
      draft.rows.forEach((row, index) => {
        const values = mappedCsvValues(row);
        if (!(values.firstName || values.lastName || values.id)) {
          const source = csvRejectedRowSource(draft.headers, row);
          rejectedRows.push({ rowNumber: index + 2, reason: 'No mapped first name, last name, or student ID.', ...source });
          return;
        }
        const student = normalizeStudent(values);
        const incomingName = studentFullName(student).trim().toLowerCase();
        const match = state.students.find(existing => (values.id && String(existing.schoolId ?? existing.id) === String(values.id)) || (!values.id && incomingName && studentFullName(existing).trim().toLowerCase() === incomingName));
        if (match && mode === 'skip') { skipped++; return; }
        if (match && mode === 'update') { updateStudentRecord(match.id, { ...match, ...student, id: match.schoolId??match.id }); updated++; return; }
        if (match && mode === 'create') student.schoolId = student.id = uid('student');
        addStudent(student);
        added++;
      });
      uiState.csvImportDraft = null;
      el('csvMapModal')?.classList.remove('show');
      renderAll();
      const summary = `CSV import complete: ${added} added, ${updated} updated, ${skipped} skipped${rejectedRows.length ? `, ${rejectedRows.length} rejected` : ''}.`;
      setLiveStatusMessage(summary);
      if (rejectedRows.length) {
        WorkflowRecoveryV62.reportFailure({
          operation: 'CSV Roster Import Completed With Rejected Rows',
          source: 'mapped CSV roster',
          error: new Error(`${rejectedRows.length} row${rejectedRows.length === 1 ? '' : 's'} did not contain a mapped name or student ID and were not imported.`),
          dataChanged: added + updated > 0,
          snapshotCreated: makeSnapshot,
          rejectedRows,
          remedy: 'Download the rejected-row report, correct the source data or column mapping, and import only the corrected rows.'
        });
      }
    } catch (err) {
      state.students = previousStudents.map(normalizeStudent);
      renderAll();
      WorkflowRecoveryV62.reportFailure({
        operation: 'Apply CSV Roster Import',
        source: 'mapped CSV roster',
        error: err,
        dataChanged: false,
        snapshotCreated: makeSnapshot,
        rejectedRows,
        remedy: 'The roster was restored to its pre-import state. Review the mapping, source rows, and encryption snapshot settings before retrying.'
      });
    }
  }
