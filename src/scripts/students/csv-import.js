function csvRejectedRowSource(headers, row) {
  return Object.fromEntries((headers || []).slice(0, 40).map((header, column) => [
    String(header || `Column ${column + 1}`).slice(0, 80),
    String(row?.[column] || '').slice(0, 500)
  ]));
}

function parseCsvMatrix(text) {
  const sourceText = String(text || '');
  assertImportTextWithinLimits(sourceText, 'CSV roster', IMPORT_LIMITS.csvBytes);
  const rows = [];
  let current = [];
  let value = '';
  let inQuotes = false;
  for (let i = 0; i < sourceText.length; i++) {
    const ch = sourceText[i];
    const next = sourceText[i + 1];
    if (ch === '"' && inQuotes && next === '"') { value += '"'; i++; }
    else if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) {
      if (value.length > IMPORT_LIMITS.maxCsvCellLength) throw new Error(`A CSV cell exceeds the ${IMPORT_LIMITS.maxCsvCellLength.toLocaleString()} character safety limit.`);
      current.push(value.trim()); value = '';
      if (current.length > IMPORT_LIMITS.maxCsvColumns) throw new Error(`The CSV contains more than ${IMPORT_LIMITS.maxCsvColumns} columns.`);
    }
    else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      if (value.length > IMPORT_LIMITS.maxCsvCellLength) throw new Error(`A CSV cell exceeds the ${IMPORT_LIMITS.maxCsvCellLength.toLocaleString()} character safety limit.`);
      current.push(value.trim());
      if (current.length > IMPORT_LIMITS.maxCsvColumns) throw new Error(`The CSV contains more than ${IMPORT_LIMITS.maxCsvColumns} columns.`);
      if (current.some(v => v !== '')) rows.push(current);
      if (rows.length > IMPORT_LIMITS.maxCsvRows) throw new Error(`The CSV contains more than ${IMPORT_LIMITS.maxCsvRows.toLocaleString()} rows.`);
      current = []; value = '';
    }
    else {
      value += ch;
      if (value.length > IMPORT_LIMITS.maxCsvCellLength) throw new Error(`A CSV cell exceeds the ${IMPORT_LIMITS.maxCsvCellLength.toLocaleString()} character safety limit.`);
    }
  }
  current.push(value.trim());
  if (current.length > IMPORT_LIMITS.maxCsvColumns) throw new Error(`The CSV contains more than ${IMPORT_LIMITS.maxCsvColumns} columns.`);
  if (current.some(v => v !== '')) rows.push(current);
  if (rows.length > IMPORT_LIMITS.maxCsvRows) throw new Error(`The CSV contains more than ${IMPORT_LIMITS.maxCsvRows.toLocaleString()} rows.`);
  return rows;
}

function guessCsvColumn(headers, names) {
  const lower = headers.map(h => String(h || '').trim().toLowerCase());
  for (const name of names) {
    const index = lower.findIndex(header => header === name || header.includes(name));
    if (index >= 0) return String(index);
  }
  return '';
}

function openCsvMappingWizard(text) {
  const matrix = parseCsvMatrix(text);
  if (matrix.length < 2) throw new Error('CSV import needs a header row and at least one student row.');
  const headers = matrix[0];
  uiState.csvImportDraft = { headers, rows: matrix.slice(1) };
  renderCsvMappingWizard();
  el('csvMapModal')?.classList.add('show');
}

function renderCsvMappingWizardCore() {
  const draft = uiState.csvImportDraft;
  if (!draft) return;
  const fields = [
    ['firstName','First Name',['first','firstname','first name']],
    ['lastName','Last Name',['last','lastname','last name']],
    ['nickName','Nickname',['nick','nickname','nickname','preferred']],
    ['grade','Grade',['grade','level']],
    ['id','Student ID',['id','student id','student number','studentid']],
    ['notesPrivate','Private Notes',['private notes','confidential notes','notes','note','student notes']],
    ['notesSubstitute','Substitute Notes',['substitute notes','sub notes','substitute']],
    ['notesPublic','Public Notes',['public notes','student-facing notes','public']]
  ];
  const optionHtml = '<option value="">Do not import</option>' + draft.headers.map((header, index) => `<option value="${index}">${escapeHtml(header || `Column ${index + 1}`)}</option>`).join('');
  el('csvMappingFields').innerHTML = fields.map(([key,label]) => `<div class="field"><label for="csvMap_${key}">${label}</label><select id="csvMap_${key}" data-csv-map-field="${key}">${optionHtml}</select></div>`).join('');
  fields.forEach(([key,,aliases]) => { const select = el(`csvMap_${key}`); if (select) select.value = guessCsvColumn(draft.headers, aliases); });
  renderCsvPreview();
}

function mappedCsvValues(row) {
  const get = key => {
    const select = el(`csvMap_${key}`);
    const index = select && select.value !== '' ? Number(select.value) : -1;
    return index >= 0 ? String(row[index] || '').trim() : '';
  };
  return { firstName:get('firstName'), lastName:get('lastName'), nickName:get('nickName'), grade:get('grade'), id:get('id'), notesPrivate:get('notesPrivate'), notesSubstitute:get('notesSubstitute'), notesPublic:get('notesPublic') };
}

function mappedStudentFromCsvRow(row) {
  return normalizeStudent(mappedCsvValues(row));
}

function renderCsvPreview() {
  const draft = uiState.csvImportDraft;
  if (!draft) return;
  const rows = draft.rows.slice(0, 6).map(mappedStudentFromCsvRow);
  const warning = el('csvDuplicateWarning');
  if (warning) {
    const duplicates = rows.filter(row => state.students.some(existing => String(existing.id) === String(row.id) || (studentFullName(existing).toLowerCase() && studentFullName(existing).toLowerCase() === studentFullName(row).toLowerCase())));
    warning.style.display = duplicates.length ? 'block' : 'none';
    warning.textContent = duplicates.length ? `${duplicates.length} preview row(s) may match existing students. Existing matching IDs will update instead of creating a duplicate.` : '';
  }
  const headers = ['First','Last','Nick','Grade','ID','Private','Substitute','Public'];
  el('csvPreviewTable').innerHTML = `<table><thead><tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td>${escapeHtml(r.firstName)}</td><td>${escapeHtml(r.lastName)}</td><td>${escapeHtml(r.nickName)}</td><td>${escapeHtml(r.grade)}</td><td>${escapeHtml(r.id)}</td><td>${escapeHtml(studentNoteValue(r, 'private') ? 'Yes' : '')}</td><td>${escapeHtml(studentNoteValue(r, 'substitute') ? 'Yes' : '')}</td><td>${escapeHtml(studentNoteValue(r, 'public') ? 'Yes' : '')}</td></tr>`).join('')}</tbody></table>`;
}


const PRINT_PAPER_SPECS = Object.freeze({
  letter: Object.freeze([612, 792]),
  legal: Object.freeze([612, 1008]),
  a4: Object.freeze([595.28, 841.89])
});

