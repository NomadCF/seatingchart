  function collectPrintSecurityConcerns(options) {
    const concerns = [];
    if (!pageSettings().printSecurityWarnings) return concerns;
    if (options.notes?.private) concerns.push('private notes');
    if (options.notes?.substitute) concerns.push('substitute notes');
    if (options.details?.id) concerns.push('student IDs');
    if (options.details?.grade) concerns.push('grades');
    if (options.sections?.groups) concerns.push('group configuration');
    if (options.sections?.zones) concerns.push('zone configuration');
    return concerns;
  }

  function confirmSensitiveOutput(kind, concerns, proceed) {
    if (!concerns.length) { proceed(); return; }
    showInAppConfirm(`${kind} includes ${concerns.join(', ')}. Continue only if this output is appropriate for the audience and district workflow.`, proceed, { title: `${kind} Security Check`, confirmText: 'Continue', cancelText: 'Cancel' });
  }

  function startPrintPreviewFromOptions() {
    const options = readPrintOptionsFromModal();
    confirmSensitiveOutput('Print preview', collectPrintSecurityConcerns(options), () => startPrintPreviewFromOptionsCore(options));
  }
  function exportChartPdf() {
    const options = readPrintOptionsFromModal();
    confirmSensitiveOutput('PDF export', collectPrintSecurityConcerns(options), () => exportChartPdfCore(options));
  }
  function exportChartSvg() {
    const options = readPrintOptionsFromModal();
    confirmSensitiveOutput('SVG export', collectPrintSecurityConcerns(options), () => exportChartSvgCore(options));
  }

  function exportConcernsForScope(scope) {
    if (!pageSettings().exportSecurityWarnings) return [];
    const concerns = ['encrypted student data'];
    if (hasSensitiveStudentNotes()) concerns.push('private/substitute notes');
    if (scope === 'all') concerns.push('all classes and snapshots');
    return concerns;
  }

   
  function exportAndDownload(scope = 'all') { confirmSensitiveOutput('JSON export', exportConcernsForScope(scope), () => exportAndDownloadCore(scope)); }
  function downloadSavePackage() { confirmSensitiveOutput('Backup package download', exportConcernsForScope('all'), () => downloadSavePackageCore()); }
  function downloadStudentDataJson() { confirmSensitiveOutput('Student data export', exportConcernsForScope('current'), () => downloadStudentDataJsonCore()); }
  function downloadGroupConfigJson() { confirmSensitiveOutput('Group/zone export', exportConcernsForScope('current'), () => downloadGroupConfigJsonCore()); }
  function downloadRoomLayoutJson() { confirmSensitiveOutput('Room layout export', ['room metadata'], () => downloadRoomLayoutJsonCore()); }
