function deepClone(value) {
  return JSON.parse(JSON.stringify(value ?? null));
}

function moveLegacyArrayField(record, currentKey, legacyKey) {
  if (!record || typeof record !== 'object') return record;
  if (!Array.isArray(record[currentKey]) && Array.isArray(record[legacyKey])) record[currentKey] = record[legacyKey];
  if (Object.prototype.hasOwnProperty.call(record, legacyKey)) delete record[legacyKey];
  return record;
}

function migrateLegacyCellGroupFields(cell) {
  if (!cell || typeof cell !== 'object') return cell;
  moveLegacyArrayField(cell, 'anchorGroupIds', LEGACY_SCHEMA_12_GROUP_FIELDS.anchorIds);
  return cell;
}

function migrateLegacyZoneGroupFields(zone) {
  if (!zone || typeof zone !== 'object') return zone;
  moveLegacyArrayField(zone, 'groupIds', LEGACY_SCHEMA_12_GROUP_FIELDS.zoneIds);
  return zone;
}

function migrateLegacyPageSettingsGroupFields(settings) {
  if (!settings || typeof settings !== 'object') return settings;
  const visibility = settings.visibility && typeof settings.visibility === 'object' ? settings.visibility : null;
  if (visibility) {
    if (visibility.hideGroupDetails === undefined && visibility[LEGACY_SCHEMA_12_GROUP_FIELDS.hideDetails] !== undefined) {
      visibility.hideGroupDetails = visibility[LEGACY_SCHEMA_12_GROUP_FIELDS.hideDetails];
    }
    if (visibility.disableGroupEditing === undefined && visibility[LEGACY_SCHEMA_12_GROUP_FIELDS.disableEditing] !== undefined) {
      visibility.disableGroupEditing = visibility[LEGACY_SCHEMA_12_GROUP_FIELDS.disableEditing];
    }
    delete visibility[LEGACY_SCHEMA_12_GROUP_FIELDS.hideDetails];
    delete visibility[LEGACY_SCHEMA_12_GROUP_FIELDS.disableEditing];
  }
  return settings;
}

function migrateLegacyClassGroupFields(record) {
  if (!record || typeof record !== 'object') return record;
  moveLegacyArrayField(record, 'groups', LEGACY_SCHEMA_12_GROUP_FIELDS.collection);
  Object.values(record.cells || {}).forEach(migrateLegacyCellGroupFields);
  (record.zones || []).forEach(migrateLegacyZoneGroupFields);
  (record.seatingPlans || []).forEach(plan => Object.values(plan?.cells || {}).forEach(migrateLegacyCellGroupFields));
  (record.snapshots || []).forEach(snapshot => {
    if (snapshot?.data && typeof snapshot.data === 'object') migrateLegacyClassGroupFields(snapshot.data);
  });
  return record;
}

function migrateLegacyRoomGroupFields(room) {
  if (!room || typeof room !== 'object') return room;
  Object.values(room.cells || {}).forEach(migrateLegacyCellGroupFields);
  (room.zones || []).forEach(migrateLegacyZoneGroupFields);
  return room;
}

function migrateLegacyGroupTerminologyDocument(document) {
  if (!document || typeof document !== 'object') return document;
  if (document.kind === LEGACY_SCHEMA_12_GROUP_FIELDS.componentKind) document.kind = 'seating-chart-groups-config';
  moveLegacyArrayField(document, 'groups', LEGACY_SCHEMA_12_GROUP_FIELDS.collection);
  (document.classes || []).forEach(migrateLegacyClassGroupFields);
  if (document.class && typeof document.class === 'object') migrateLegacyClassGroupFields(document.class);
  (document.roomTemplates || []).forEach(migrateLegacyRoomGroupFields);
  if (document.currentRoom) migrateLegacyRoomGroupFields(document.currentRoom);
  migrateLegacyPageSettingsGroupFields(document.pageSettings);
  if (document.ui?.activeSideTab === LEGACY_SCHEMA_12_GROUP_FIELDS.sideTab) document.ui.activeSideTab = 'groups';
  (document.appSnapshots || document.snapshots || []).forEach(snapshot => {
    if (!snapshot || typeof snapshot.data !== 'string') return;
    try {
      const parsed = JSON.parse(snapshot.data);
      if (!parsed?.encrypted) {
        migrateLegacyGroupTerminologyDocument(parsed);
        snapshot.data = JSON.stringify(parsed);
      }
    } catch {
       
    }
  });
  return document;
}

function normalizeGroupRecord(b, index = 0) {
  return {
    id: b?.id || uid('group'),
    name: b?.name || 'Group',
    type: ['together', 'avoid', 'special', 'front', 'back', 'nearBoard', 'nearTeacher', 'awayDoor', 'awayWindow', 'spread', 'zone'].includes(b?.type) ? b.type : 'together',
    priority: Number(b?.priority) || 6,
    color: safeColor(b?.color, defaultGroupColor(index)),
    studentIds: Array.isArray(b?.studentIds) ? Array.from(new Set(b.studentIds.map(String))) : [],
    anchorSeats: Array.isArray(b?.anchorSeats) ? Array.from(new Set(b.anchorSeats.map(String))) : [],
    zoneId: b?.zoneId ? String(b.zoneId) : '',
    sourceSystem: String(b?.sourceSystem || '').slice(0, 80),
    sourceCourseId: String(b?.sourceCourseId || '').slice(0, 160),
    sourceGroupId: String(b?.sourceGroupId || '').slice(0, 240)
  };
}

function normalizeCellsRecord(cells) {
  const source = cells && typeof cells === 'object' ? cells : {};
  const normalized = {};
  Object.entries(source).forEach(([key, cell]) => {
    if (!cell || typeof cell !== 'object') return;
    normalized[key] = {
      row: Number(cell.row) || 1,
      col: Number(cell.col) || 1,
      type: cell.type || 'seat',
      accessible: cell.accessible===true, surface: cell.surface==='high'?'high':'standard',
      assignedStudentId: cell.assignedStudentId ? String(cell.assignedStudentId) : null,
      manual: Boolean(cell.manual),
      anchorGroupIds: Array.from(new Set((Array.isArray(cell.anchorGroupIds) ? cell.anchorGroupIds : Array.isArray(cell[LEGACY_SCHEMA_12_GROUP_FIELDS.anchorIds]) ? cell[LEGACY_SCHEMA_12_GROUP_FIELDS.anchorIds] : []).map(String))),
      zoneIds: Array.isArray(cell.zoneIds) ? Array.from(new Set(cell.zoneIds.map(String))) : [],
      comment: String(cell.comment || '').trim().slice(0, 1200)
    };
  });
  return normalized;
}


function normalizeZoneRecord(zone, index = 0) {
  const source = zone && typeof zone === 'object' ? zone : {};
  const label = String(source.name || source.label || `Zone ${index + 1}`).trim().slice(0, 32) || `Zone ${index + 1}`;
  return {
    id: source.id || uid('zone'),
    name: label,
    color: safeColor(source.color, defaultGroupColor(index + 3)),
    studentIds: Array.isArray(source.studentIds) ? Array.from(new Set(source.studentIds.map(String))) : [],
    groupIds: Array.from(new Set((Array.isArray(source.groupIds) ? source.groupIds : Array.isArray(source[LEGACY_SCHEMA_12_GROUP_FIELDS.zoneIds]) ? source[LEGACY_SCHEMA_12_GROUP_FIELDS.zoneIds] : []).map(String))),
    comment: String(source.comment || '').trim().slice(0, 1200)
  };
}

function normalizeRoomTemplateRecord(template, index = 0) {
  const source = template && typeof template === 'object' ? template : {};
  return {
    id: source.id || uid('room-template'),
    roomRevision:Math.max(0,Number(source.roomRevision)||0),
    roomVersions:(Array.isArray(source.roomVersions)?source.roomVersions:[]).slice(-3).filter(v=>v?.layout?.objects).map(v=>({
      time:Number(v.time)||0,revision:Number(v.revision)||0,layout:roomOnlyFreeformLayout(v.layout)})),
    name: String(source.name || `Room Template ${index + 1}`).trim().slice(0, 60) || `Room Template ${index + 1}`,
    rows: Math.max(1, Math.min(30, Number(source.rows) || 5)),
    cols: Math.max(1, Math.min(30, Number(source.cols) || 6)),
    cells: normalizeCellsRecord(source.cells),
    layoutMode: ['grid','freeform'].includes(source.layoutMode) ? source.layoutMode : 'grid',
    freeformLayout: normalizeFreeformLayout(source.freeformLayout),
    zones: Array.isArray(source.zones) ? source.zones.map(normalizeZoneRecord) : [],
    customObjects: Array.isArray(source.customObjects) ? source.customObjects.map(normalizeCustomObject).filter(Boolean) : [],
    description: String(source.description || '').trim().slice(0, 500),
    librarySource: String(source.librarySource || '').trim().slice(0, 160),
    shared: Boolean(source.shared),
    createdAt: source.createdAt || new Date().toISOString()
  };
}

function normalizeSnapshotRecord(snapshot, index = 0) {
  const source = snapshot && typeof snapshot === 'object' ? snapshot : {};
  return {
    format: CLASS_SNAPSHOT_FORMAT,
    app: APP_NAME,
    version: APP_REVISION,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    minimumReaderSchemaVersion: MIN_SUPPORTED_DATA_SCHEMA_VERSION,
    encryptionEnvelopeVersion: ENCRYPTION_ENVELOPE_VERSION,
    id: source.id || uid('snapshot'),
    name: String(source.name || `Snapshot ${index + 1}`).trim().slice(0, 60) || `Snapshot ${index + 1}`,
    createdAt: source.createdAt || new Date().toISOString(),
    data: source.data && typeof source.data === 'object' ? source.data : {}
  };
}

function normalizeChartMeta(value) {
  const source = value && typeof value === 'object' ? value : {};
  return {
    title: String(source.title || '').slice(0, 120),
    date: String(source.date || '').slice(0, 30),
    period: String(source.period || '').slice(0, 60),
    room: String(source.room || '').slice(0, 60),
    teacher: String(source.teacher || '').slice(0, 80)
  };
}

