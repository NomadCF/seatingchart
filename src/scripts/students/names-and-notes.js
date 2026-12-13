function studentFullName(student) {
  if (!student) return '';
  return `${student.firstName || ''} ${student.lastName || ''}`.trim();
}

function studentDisplay(student) {
  if (!student) return 'Unknown Student';
  const nick = String(student.nickName || student.nickname || student.nick || '').trim();
  return nick || studentFullName(student) || student.id || 'Unnamed Student';
}

function studentMetaText(student) {
  if (!student) return '';
  const details = [];
  const full = studentFullName(student);
  if (student.nickName && full && full !== student.nickName) details.push(`Name: ${full}`);
  details.push(`Grade: ${student.grade || '-'}`);
  details.push(`ID: ${student.schoolId || student.id || '-'}`);
  return details.join(' · ');
}

function studentNoteValue(student, category) {
  if (!student) return '';
  const buckets = student.noteCategories && typeof student.noteCategories === 'object' ? student.noteCategories : {};
  if (category === 'private') return String(student.notesPrivate || buckets.private || student.notes || '').trim();
  if (category === 'substitute') return String(student.notesSubstitute || buckets.substitute || '').trim();
  if (category === 'public') return String(student.notesPublic || buckets.public || '').trim();
  return '';
}

function studentHasAnyNotes(student) {
  return ['private', 'substitute', 'public'].some(category => studentNoteValue(student, category));
}

function studentHasSensitiveNotes(student) {
  return ['private', 'substitute'].some(category => studentNoteValue(student, category));
}

function studentNoteFlags(student) {
  if (!studentHasAnyNotes(student)) return '';
  const flags = [];
  if (studentNoteValue(student, 'private')) flags.push('<span class="student-note-flag private" title="Private notes exist. Hidden from substitute and student-facing views.">Private</span>');
  if (studentNoteValue(student, 'substitute')) flags.push('<span class="student-note-flag substitute" title="Substitute notes exist. Safe for substitute-facing use.">Sub</span>');
  if (studentNoteValue(student, 'public')) flags.push('<span class="student-note-flag public" title="Public notes exist. Safe for public/student-facing use.">Public</span>');
  return `<span class="student-note-flags">${flags.join('')}</span>`;
}

const NOTE_CATEGORY_META = {
  private: { label: 'Private', className: 'private', description: 'Private notes are confidential and hidden from substitute/student-facing print views.' },
  substitute: { label: 'Substitute', className: 'substitute', description: 'Substitute notes are shown only in Substitute print mode.' },
  public: { label: 'Public', className: 'public', description: 'Public notes may be included on printouts when the Public notes option is selected.' }
};

function splitNoteLines(value) {
  return String(value || '')
    .split(/\r?\n+/)
    .map(item => item.trim())
    .filter(Boolean);
}

function joinNoteLines(lines) {
  return (Array.isArray(lines) ? lines : [])
    .map(item => String(item || '').trim())
    .filter(Boolean)
    .join('\n');
}

function noteDraftFromValues(values = {}) {
  return {
    private: splitNoteLines(values.private),
    substitute: splitNoteLines(values.substitute),
    public: splitNoteLines(values.public)
  };
}

function noteDraftFromStudent(student) {
  return noteDraftFromValues({
    private: studentNoteValue(student, 'private'),
    substitute: studentNoteValue(student, 'substitute'),
    public: studentNoteValue(student, 'public')
  });
}

function noteDraftFromFields(prefix) {
  return noteDraftFromValues({
    private: el(`${prefix}Private`)?.value || '',
    substitute: el(`${prefix}Substitute`)?.value || '',
    public: el(`${prefix}Public`)?.value || ''
  });
}

function writeNoteDraftToFields(prefix, draft) {
  const next = draft || { private: [], substitute: [], public: [] };
  if (el(`${prefix}Private`)) el(`${prefix}Private`).value = joinNoteLines(next.private);
  if (el(`${prefix}Substitute`)) el(`${prefix}Substitute`).value = joinNoteLines(next.substitute);
  if (el(`${prefix}Public`)) el(`${prefix}Public`).value = joinNoteLines(next.public);
}

function noteDraftToStudentPatch(draft) {
  const next = draft || { private: [], substitute: [], public: [] };
  const notesPrivate = joinNoteLines(next.private);
  const notesSubstitute = joinNoteLines(next.substitute);
  const notesPublic = joinNoteLines(next.public);
  return {
    notesPrivate,
    notesSubstitute,
    notesPublic,
    noteCategories: { private: notesPrivate, substitute: notesSubstitute, public: notesPublic }
  };
}

function noteDraftCount(draft) {
  const next = draft || { private: [], substitute: [], public: [] };
  return ['private', 'substitute', 'public'].reduce((sum, category) => sum + (Array.isArray(next[category]) ? next[category].length : 0), 0);
}

function noteDraftSummaryText(draft) {
  const next = draft || { private: [], substitute: [], public: [] };
  const parts = ['private', 'substitute', 'public']
    .filter(category => Array.isArray(next[category]) && next[category].length)
    .map(category => `${next[category].length} ${NOTE_CATEGORY_META[category].label}`);
  return parts.length ? parts.join(' · ') : 'No notes defined.';
}

function refreshStudentNotesSummary(fieldPrefix, countId, summaryId) {
  const draft = noteDraftFromFields(fieldPrefix);
  const countNode = el(countId);
  const summaryNode = el(summaryId);
  if (countNode) countNode.textContent = noteDraftCount(draft);
  if (summaryNode) summaryNode.textContent = noteDraftSummaryText(draft);
}

function refreshAddStudentNotesSummary() {
  refreshStudentNotesSummary('studentNotes', 'addStudentNotesCount', 'addStudentNotesSummary');
}

function refreshEditStudentNotesSummary() {
  refreshStudentNotesSummary('editStudentNotes', 'editStudentNotesCount', 'editStudentNotesSummary');
}

function renderNotesEditor() {
  const draft = uiState.noteEditorDraft || { private: [], substitute: [], public: [] };
  const list = el('notesEditorList');
  if (!list) return;
  const rows = [];
  ['private', 'substitute', 'public'].forEach(category => {
    const meta = NOTE_CATEGORY_META[category];
    (draft[category] || []).forEach((note, index) => {
      const noteKey = `${category}-${index}`;
      const sensitive = category !== 'public';
      const revealed = !sensitive || !!uiState.noteEditorRevealed?.[noteKey];
      const noteTextHtml = revealed
        ? escapeHtml(note)
        : `Hidden ${escapeHtml(meta.label)} note. Click Reveal to view this note.`;
      rows.push(`
            <div class="note-editor-row ${sensitive && !revealed ? 'sensitive-note-hidden' : ''}">
              <span class="note-category-pill ${meta.className}" title="${escapeHtml(meta.description)}">${escapeHtml(meta.label)}</span>
              <div class="note-editor-text ${sensitive && !revealed ? 'hidden-sensitive-note' : ''}">${noteTextHtml}</div>
              <span class="card-actions">
                ${sensitive && !revealed ? `<button class="tiny secondary note-reveal-button" type="button" data-reveal-note-key="${escapeHtml(noteKey)}" title="Reveal this ${escapeHtml(meta.label)} note only.">Reveal</button>` : ''}
                <button class="tiny danger icon-button" type="button" data-delete-note-category="${escapeHtml(category)}" data-delete-note-index="${index}" aria-label="Delete note" title="Remove this note from the current notes editor draft.">🗑</button>
              </span>
            </div>
          `);
    });
  });
  list.innerHTML = rows.length ? rows.join('') : '<div class="hint">No notes defined for this student yet.</div>';
}

function openStudentNotesModal(context) {
  uiState.noteEditorRevealed = {};
  uiState.noteEditorContext = context || { mode: 'add' };
  if (uiState.noteEditorContext.mode === 'edit') {
    uiState.noteEditorDraft = noteDraftFromFields('editStudentNotes');
    const studentId = el('editStudentOriginalId')?.value;
    const student = getStudent(studentId);
    el('studentNotesTitle').textContent = student ? `Notes for ${studentDisplay(student)}` : 'Edit Student Notes';
    el('notesEditorContextHint').textContent = 'Editing notes for the current student. Save Notes returns the changes to the Edit Student form.';
  } else if (uiState.noteEditorContext.mode === 'student') {
    const student = getStudent(uiState.noteEditorContext.studentId);
    if (!student) return;
    uiState.noteEditorDraft = noteDraftFromStudent(student);
    el('studentNotesTitle').textContent = `Notes for ${studentDisplay(student)}`;
    el('notesEditorContextHint').textContent = 'Editing notes directly for this student. Private notes remain hidden from substitute and student-facing print modes.';
  } else {
    uiState.noteEditorDraft = noteDraftFromFields('studentNotes');
    el('studentNotesTitle').textContent = 'Notes for New Student';
    el('notesEditorContextHint').textContent = 'Add notes before creating the student. Choose Private, Substitute, or Public for each note.';
  }
  el('noteEditorCategory').value = 'private';
  el('noteEditorText').value = '';
  renderNotesEditor();
  el('studentNotesModal').classList.add('show');
  setTimeout(() => el('noteEditorText')?.focus(), 50);
}

function closeStudentNotesModalCore() {
  el('studentNotesModal')?.classList.remove('show');
  uiState.noteEditorContext = null;
  uiState.noteEditorDraft = null;
  uiState.noteEditorRevealed = {};
}

function recentlyCompletedWelcomeSecuritySetup() {
  return !!uiState.welcomeSecurityJustCompleted || (Number(uiState.suppressEncryptionPromptUntil || 0) > Date.now());
}

function welcomeEncryptionSetupRecorded() {
  try {
    return safeStorageGet('localStorage', WELCOME_SETUP_STORAGE_KEY) === 'true';
  } catch (err) {
    return false;
  }
}

function noteEncryptionSessionIsConfigured() {
  return !!currentSessionEncryptionKey() || !!uiState.encryptionEnabled || recentlyCompletedWelcomeSecuritySetup() || welcomeEncryptionSetupRecorded();
}

function activeEncryptionKeyIsReady() {
  return noteEncryptionSessionIsConfigured();
}

function sensitiveNotesNeedEncryptionWarning(draft = null) {
  const source = draft || uiState.noteEditorDraft || { private: [], substitute: [] };
  const hasSensitive = (Array.isArray(source.private) && source.private.some(Boolean)) || (Array.isArray(source.substitute) && source.substitute.some(Boolean));
  return hasSensitive && !noteEncryptionSessionIsConfigured();
}

function welcomeSecurityModalIsActive() {
  return document.body.classList.contains('welcome-security-active') || !!el('welcomeSecurityModal')?.classList.contains('show');
}

function warnSensitiveNotesNeedEncryption(draft = null) {
  if (noteEncryptionSessionIsConfigured() || welcomeSecurityModalIsActive()) return;
  const hasSensitiveDraft = draft ? sensitiveNotesNeedEncryptionWarning(draft) : hasSensitiveStudentNotes();
  if (!hasSensitiveDraft) return;
  showInAppConfirm('Private and Substitute notes can contain sensitive student information. Set an encryption key before saving so local autosaves, linked saves, and downloads are encrypted. Use a phrase you can remember but others cannot guess. There is no recovery if the key is lost.', () => {
    openSettingsToEncryptionKey();
  }, {
    title: 'Encryption Recommended for Notes',
    confirmText: 'Set Encryption Key',
    cancelText: 'Continue Without Key'
  });
}

function addNoteLineToEditor() {
  const category = el('noteEditorCategory')?.value || 'private';
  const text = String(el('noteEditorText')?.value || '').trim();
  if (!text) {
    setLiveStatusMessage('Enter a note before adding it.');
    return;
  }
  uiState.noteEditorDraft = uiState.noteEditorDraft || { private: [], substitute: [], public: [] };
  uiState.noteEditorDraft[category] = Array.isArray(uiState.noteEditorDraft[category]) ? uiState.noteEditorDraft[category] : [];
  uiState.noteEditorDraft[category].push(text);
  if ((category === 'private' || category === 'substitute') && !activeEncryptionKeyIsReady() && !recentlyCompletedWelcomeSecuritySetup()) warnSensitiveNotesNeedEncryption(uiState.noteEditorDraft);
  el('noteEditorText').value = '';
  renderNotesEditor();
}

function revealNoteLineInEditorCore(noteKey) {
  uiState.noteEditorRevealed = uiState.noteEditorRevealed || {};
  uiState.noteEditorRevealed[String(noteKey || '')] = true;
  renderNotesEditor();
}

function deleteNoteLineFromEditor(category, index) {
  const draft = uiState.noteEditorDraft;
  if (!draft || !Array.isArray(draft[category])) return;
  draft[category].splice(Number(index), 1);
  renderNotesEditor();
}

function saveStudentNotesModal() {
  const context = uiState.noteEditorContext || { mode: 'add' };
  const draft = uiState.noteEditorDraft || { private: [], substitute: [], public: [] };
  if (sensitiveNotesNeedEncryptionWarning(draft)) warnSensitiveNotesNeedEncryption(draft);
  if (context.mode === 'edit') {
    writeNoteDraftToFields('editStudentNotes', draft);
    refreshEditStudentNotesSummary();
    setLiveStatusMessage('Student notes updated in the edit form. Save the student to keep the changes.');
  } else if (context.mode === 'student') {
    const student = getStudent(context.studentId);
    if (student) {
      Object.assign(student, noteDraftToStudentPatch(draft));
      delete student.notes;
      delete student.note;
      renderAll();
      setLiveStatusMessage(`Updated notes for ${studentDisplay(student)}.`);
    }
  } else {
    writeNoteDraftToFields('studentNotes', draft);
    refreshAddStudentNotesSummary();
    setLiveStatusMessage('Notes added to the new-student form.');
  }
  closeStudentNotesModal();
}

