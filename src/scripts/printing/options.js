function defaultPrintOptions() {
  return {
    mode: 'seen',
    details: { firstName: true, lastName: true, nickName: false, grade: false, id: false },
    chartDetails: { title: true, className: true, date: true, period: true, room: true, teacher: true },
    notes: { private: false, substitute: false, public: false },
    sections: { groups: false, zones: false },
    framing: { cropToContent: false },
    groupConfig: { rule: true, priority: true, zone: true, members: true, reservedSeats: true, color: true },
    zoneConfig: { color: true, students: true, groups: true, seats: true }
  };
}

function currentPrintOptions() {
  const defaults = defaultPrintOptions();
  uiState.printOptions = uiState.printOptions || defaults;
  uiState.printOptions.details = { ...defaults.details, ...(uiState.printOptions.details || {}) };
  uiState.printOptions.chartDetails = { ...defaults.chartDetails, ...(uiState.printOptions.chartDetails || {}) };
  uiState.printOptions.notes = { ...defaults.notes, ...(uiState.printOptions.notes || {}) };
  uiState.printOptions.sections = { ...defaults.sections, ...(uiState.printOptions.sections || {}) };
  uiState.printOptions.framing = { ...defaults.framing, ...(uiState.printOptions.framing || {}) };
  uiState.printOptions.groupConfig = { ...defaults.groupConfig, ...(uiState.printOptions.groupConfig || {}) };
  uiState.printOptions.zoneConfig = { ...defaults.zoneConfig, ...(uiState.printOptions.zoneConfig || {}) };
  return uiState.printOptions;
}

function noteCategoryLabel(category) {
  if (category === 'private') return 'Private';
  if (category === 'substitute') return 'Substitute';
  if (category === 'public') return 'Public';
  return category;
}

function noteCategoryTitle(categories) {
  const labels = categories.map(noteCategoryLabel);
  if (!labels.length) return 'Student Notes';
  if (labels.length === 1) return `${labels[0]} Notes`;
  if (labels.length === 2) return `${labels[0]} & ${labels[1]} Notes`;
  return `${labels.slice(0, -1).join(', ')} & ${labels.at(-1)} Notes`;
}

function setPrintOptionDefaultsForMode(mode) {
  const options = currentPrintOptions();
  options.mode = mode || 'seen';
  options.details = { firstName: true, lastName: true, nickName: false, grade: false, id: false };
  options.chartDetails = { ...defaultPrintOptions().chartDetails };
  options.notes = { private: false, substitute: false, public: false };
  options.sections = { groups: false, zones: false };
  options.framing = { cropToContent: false };
  options.groupConfig = { ...defaultPrintOptions().groupConfig };
  options.zoneConfig = { ...defaultPrintOptions().zoneConfig };
  if (options.mode === 'substitute') options.notes = { private: false, substitute: true, public: true };
  writePrintOptionsToModal();
}

function writePrintOptionsToModal() {
  const options = currentPrintOptions();
  if (el('printOptionMode')) el('printOptionMode').value = options.mode;
  document.querySelectorAll('[data-print-detail]').forEach(input => {
    input.checked = !!options.details[input.dataset.printDetail];
  });
  document.querySelectorAll('[data-print-note-category]').forEach(input => {
    input.checked = !!options.notes[input.dataset.printNoteCategory];
  });
  document.querySelectorAll('[data-print-chart-detail]').forEach(input => {
    input.checked = !!options.chartDetails[input.dataset.printChartDetail];
  });
  document.querySelectorAll('[data-print-side-section]').forEach(input => {
    input.checked = !!options.sections[input.dataset.printSideSection];
  });
  document.querySelectorAll('[data-print-group-detail]').forEach(input => {
    input.checked = !!options.groupConfig[input.dataset.printGroupDetail];
  });
  document.querySelectorAll('[data-print-zone-detail]').forEach(input => {
    input.checked = !!options.zoneConfig[input.dataset.printZoneDetail];
  });
  if (el('printCropToContentToggle')) el('printCropToContentToggle').checked = !!options.framing?.cropToContent;
}

function readPrintOptionsFromModal() {
  const options = defaultPrintOptions();
  options.mode = el('printOptionMode')?.value || 'seen';
  document.querySelectorAll('[data-print-detail]').forEach(input => {
    options.details[input.dataset.printDetail] = !!input.checked;
  });
  document.querySelectorAll('[data-print-note-category]').forEach(input => {
    options.notes[input.dataset.printNoteCategory] = !!input.checked;
  });
  document.querySelectorAll('[data-print-chart-detail]').forEach(input => {
    options.chartDetails[input.dataset.printChartDetail] = !!input.checked;
  });
  document.querySelectorAll('[data-print-side-section]').forEach(input => {
    options.sections[input.dataset.printSideSection] = !!input.checked;
  });
  document.querySelectorAll('[data-print-group-detail]').forEach(input => {
    options.groupConfig[input.dataset.printGroupDetail] = !!input.checked;
  });
  document.querySelectorAll('[data-print-zone-detail]').forEach(input => {
    options.zoneConfig[input.dataset.printZoneDetail] = !!input.checked;
  });
  options.framing.cropToContent = !!el('printCropToContentToggle')?.checked;
  if (!Object.values(options.details).some(Boolean)) {
    options.details.firstName = true;
    options.details.lastName = true;
  }
  uiState.printOptions = options;
  writePrintOptionsToModal();
  return options;
}

function openPrintOptionsModal() {
  if(!APP_CONFIG.district.rosterPrint||SharedDriveCollaborationV64.currentInterfaceMode('printing')==='none')return setLiveStatusMessage('Printing disabled.');
  writePrintOptionsToModal();
  el('printOptionsModal')?.classList.add('show');
}

function closePrintOptionsModal() {
  el('printOptionsModal')?.classList.remove('show');
}

function startPrintPreviewFromOptionsCore(options = readPrintOptionsFromModal()) {
  if(!APP_CONFIG.district.rosterPrint||SharedDriveCollaborationV64.currentInterfaceMode('printing')==='none')return setLiveStatusMessage('Printing disabled.');
  closePrintOptionsModal();
  const cleanMode = options.mode === 'clean' || options.mode === 'substitute';
  document.body.classList.toggle('print-clean', cleanMode);
  document.body.classList.toggle('print-substitute', options.mode === 'substitute');
  document.body.classList.add('print-preview-active');
  document.body.classList.remove('freeform-print-fit','freeform-print-actual','freeform-print-tile');
  if (state.layoutMode === 'freeform') {
    const printMode = state.freeformLayout?.canvas?.printScaleMode || 'tile';
    document.body.classList.add(`freeform-print-${printMode}`);
    if (printMode === 'fit') {
      const sizes = { letter:[8.5,11], legal:[8.5,14], a4:[8.27,11.69] };
      const canvas = state.freeformLayout?.canvas || {};
      let [pageW,pageH] = sizes[canvas.printPageSize] || sizes.letter;
      if (canvas.printOrientation === 'landscape') [pageW,pageH] = [pageH,pageW];
      const margin = Number(canvas.printMargin) || 0;
      const usableW = Math.max(96,(pageW-margin*2)*96);
      const usableH = Math.max(96,(pageH-margin*2)*96);
      const scale = Math.min(1, usableW/Math.max(1,canvas.width||2800), usableH/Math.max(1,canvas.height||1800));
      document.body.style.setProperty('--freeform-print-fit-scale', String(scale));
    }
  }
  renderGrid();
  renderPrintNotesPanel();
  setLiveStatusMessage('Print page opened with the selected options. Use the browser print command, Ctrl+P on Windows/ChromeOS or Cmd+P on Mac, then exit preview when done.');
}

function closePrintPreview() {
  document.body.classList.remove('print-preview-active', 'print-clean', 'print-substitute', 'print-has-notes', 'freeform-print-fit', 'freeform-print-actual', 'freeform-print-tile');
  document.body.style.removeProperty('--freeform-print-fit-scale');
  const panel = el('printNotesPanel');
  if (panel) panel.innerHTML = '';
  renderGrid();
  setLiveStatusMessage('Print preview closed.');
}

