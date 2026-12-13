async function downloadSavePackageCore() {
  try {
    const payload = await exportPayload('all');
    const encrypted = payload.includes('"encrypted": true');
    const meta = {
      app: APP_NAME,
      revision: APP_REVISION,
      createdAt: new Date().toISOString(),
      activeClassId: state.activeClassId,
      classCount: state.classes.length,
      encrypted
    };
    const readme = [
      'Seating Chart Save Package',
      '',
      'classes.json contains the editable seating chart data.',
      'backup-info.json describes when and how this package was created.',
      'Open Classroom Seating Planner, then use Upload Classes File to restore classes.json.',
      '',
      'This package is encrypted. You need the same encryption password to upload it.'
    ].join('\n');
    const zip = createZipBlob([
      { name: 'classes.json', content: payload },
      { name: 'backup-info.json', content: JSON.stringify(meta, null, 2) },
      { name: 'README.txt', content: readme }
    ]);
    triggerBlobDownload(backupFilename('encrypted-package', 'zip'), zip);
    await ModernizationSuite.recordBackupVerification(payload, 'Complete encrypted backup package');
    updateSaveMeta({ lastPackageAt: new Date().toISOString(), lastBackupAt: new Date().toISOString() });
    updateSaveSetupDismissed(true);
    updateSaveHealthPanel();
    setLiveStatusMessage('Save package downloaded. Keep the ZIP somewhere safe.');
  } catch (err) {
    setLiveStatusMessage(`Could not download save package: ${err.message}`);
  }
}

function buildStudentDataPayload() {
  const seatByStudent = new Map();
  Object.entries(state.cells || {}).forEach(([key, cell]) => {
    if (cell.assignedStudentId) seatByStudent.set(String(cell.assignedStudentId), key);
  });
  const groupNamesByStudent = new Map();
  (state.groups || []).forEach(group => {
    (group.studentIds || []).forEach(id => {
      const key = String(id);
      if (!groupNamesByStudent.has(key)) groupNamesByStudent.set(key, []);
      groupNamesByStudent.get(key).push(group.name || group.id);
    });
  });
  return {
    format: COMPONENT_EXPORT_FORMAT,
    app: APP_NAME,
    kind: 'seating-chart-student-data',
    version: APP_REVISION,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    minimumReaderSchemaVersion: MIN_SUPPORTED_DATA_SCHEMA_VERSION,
    encryptionEnvelopeVersion: ENCRYPTION_ENVELOPE_VERSION,
    className: activeClassRecord()?.name || '',
    exportedAt: new Date().toISOString(),
    students: (state.students || []).map(student => ({
      ...deepClone(student),
      assignedSeat: seatByStudent.get(String(student.id)) || '',
      groupNames: groupNamesByStudent.get(String(student.id)) || []
    }))
  };
}

async function downloadStudentDataJsonCore() {
  try {
    if (!currentSessionEncryptionKey()) throw new Error('A session encryption password is required before exporting student data.');
    const payload = await addBackupManifest(JSON.stringify(buildStudentDataPayload(), null, 2), 'student-data');
    const encrypted = await encryptTextWithSecret(payload, currentSessionEncryptionKey(), 'student-data', { payloadKind: 'component-export' });
    downloadText(`student-data-encrypted-${new Date().toISOString().slice(0,10)}.json`, encrypted, 'application/json');
    setLiveStatusMessage('Encrypted student data downloaded.');
  } catch (err) {
    setLiveStatusMessage(`Could not export student data securely: ${err.message}`);
  }
}

async function downloadGroupConfigJsonCore() {
  const studentNameById = new Map((state.students || []).map(s => [s.id, studentDisplay(s)]));
  const payload = {
    format: COMPONENT_EXPORT_FORMAT,
    app: APP_NAME,
    version: APP_REVISION,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    minimumReaderSchemaVersion: MIN_SUPPORTED_DATA_SCHEMA_VERSION,
    encryptionEnvelopeVersion: ENCRYPTION_ENVELOPE_VERSION,
    kind: 'seating-chart-groups-config',
    className: activeClassRecord()?.name || '',
    exportedAt: new Date().toISOString(),
    groups: (state.groups || []).map(group => ({
      id: group.id,
      name: group.name,
      type: group.type,
      priority: group.priority,
      color: group.color,
      zoneId: group.zoneId || '',
      studentIds: [...(group.studentIds || [])],
      studentNames: (group.studentIds || []).map(id => studentNameById.get(id) || id),
      anchorSeats: [...(group.anchorSeats || [])]
    })),
    zones: deepClone(state.zones || [])
  };
  try {
    if (!currentSessionEncryptionKey()) throw new Error('A session encryption password is required before exporting group and zone data.');
    const manifested = await addBackupManifest(JSON.stringify(payload, null, 2), 'group-config');
    const encrypted = await encryptTextWithSecret(manifested, currentSessionEncryptionKey(), 'group-config', { payloadKind: 'component-export' });
    downloadText(`group-config-encrypted-${new Date().toISOString().slice(0,10)}.json`, encrypted, 'application/json');
    setLiveStatusMessage('Encrypted group and zone configuration downloaded.');
  } catch (err) {
    setLiveStatusMessage(`Could not export group and zone data securely: ${err.message}`);
  }
}

async function downloadRoomLayoutJsonCore() {
  const cleanedCells = {};
  Object.entries(state.cells || {}).forEach(([key, cell]) => {
    cleanedCells[key] = {
      row: cell.row,
      col: cell.col,
      type: cell.type,
      anchorGroupIds: [...(cell.anchorGroupIds || [])],
      zoneIds: [...(cell.zoneIds || [])]
    };
  });
  const payload = {
    format: COMPONENT_EXPORT_FORMAT,
    app: APP_NAME,
    version: APP_REVISION,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    minimumReaderSchemaVersion: MIN_SUPPORTED_DATA_SCHEMA_VERSION,
    encryptionEnvelopeVersion: ENCRYPTION_ENVELOPE_VERSION,
    kind: 'seating-chart-room-layouts',
    className: activeClassRecord()?.name || '',
    exportedAt: new Date().toISOString(),
    currentRoom: {
      rows: state.rows,
      cols: state.cols,
      cells: cleanedCells,
      layoutMode: state.layoutMode === 'freeform' ? 'freeform' : 'grid',
      freeformLayout: roomOnlyFreeformLayout(state.freeformLayout),
      zones: deepClone(state.zones || []),
      customObjects: deepClone(state.customObjects || [])
    },
    roomTemplates: deepClone(state.roomTemplates || [])
  };
  try {
    if (!currentSessionEncryptionKey()) throw new Error('A session encryption password is required before exporting room layout data.');
    const manifested = await addBackupManifest(JSON.stringify(payload, null, 2), 'room-layouts');
    const encrypted = await encryptTextWithSecret(manifested, currentSessionEncryptionKey(), 'room-layouts', { payloadKind: 'component-export' });
    downloadText(`room-layouts-encrypted-${new Date().toISOString().slice(0,10)}.json`, encrypted, 'application/json');
    setLiveStatusMessage('Encrypted room layout and room templates downloaded.');
  } catch (err) {
    setLiveStatusMessage(`Could not export room layout data securely: ${err.message}`);
  }
}

function exportFilename(scope = 'all', encrypted = false) {
  const scopeLabel = scope === 'current' ? 'class' : 'classes';
  const date = new Date().toISOString().slice(0, 10);
  return `seating-chart-${scopeLabel}${encrypted ? '-encrypted' : ''}-${date}.json`;
}

async function exportAndDownloadCore(scope = 'all') {
  try {
    const payload = await exportPayload(scope);
    const encrypted = payload.includes('"encrypted": true');
    downloadText(exportFilename(scope, encrypted), payload, 'application/json');
    await ModernizationSuite.recordBackupVerification(payload, scope === 'current' ? 'Current-class export' : 'All-classes export');
    updateSaveSetupDismissed(true);
    updateSaveHealthPanel();
    setLiveStatusMessage(scope === 'current'
      ? `${encrypted ? 'Encrypted current class' : 'Current class'} downloaded.`
      : `${encrypted ? 'Encrypted all current classes' : 'All current classes'} downloaded.`);
  } catch (err) {
    setLiveStatusMessage(`Could not export: ${err.message}`);
  }
}

