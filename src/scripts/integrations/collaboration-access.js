// Existing custom policies inherit each new permission from the closest old one.
function inheritedCapability(source,area){
  const parent={attendance:'setup',printing:'review',protected:'setup',invitations:'share',recovery:'classes'}[area];
  return source?.[area]??source?.[parent];
}

function normalizeCollaborationMode(value, fallback = 'none') {
  const mode = String(value || '').toLowerCase();
  return ['none', 'view', 'edit'].includes(mode) ? mode : fallback;
}

function collaborationPresetCapabilities(preset = 'full', driveRole = 'writer') {
  const source = COLLABORATION_PRESETS[preset] || COLLABORATION_PRESETS.full;
  const capabilities = {};
  COLLABORATION_AREAS.forEach(area => {
    let mode=normalizeCollaborationMode(inheritedCapability(source,area),'none');
    if(area==='attendance'&&['aide','substitute'].includes(preset))mode='edit';
    if(['protected','invitations','recovery'].includes(area)&&['aide','substitute','room','seating','reviewer'].includes(preset))mode='none';
    capabilities[area] = driveRole === 'reader' && mode === 'edit' ? 'view' : mode;
  });
  return capabilities;
}

function collaborationPresetForCapabilities(capabilities = {}, driveRole = 'writer') {
  const normalized = {};
  COLLABORATION_AREAS.forEach(area => { normalized[area] = normalizeCollaborationMode(capabilities[area], 'none'); });
  for (const preset of Object.keys(COLLABORATION_PRESETS)) {
    const expected = collaborationPresetCapabilities(preset, driveRole);
    if (COLLABORATION_AREAS.every(area => expected[area] === normalized[area])) return preset;
  }
  return 'custom';
}

function normalizeCollaborationPolicy(policy = {}, fallback = {}) {
  const roleValue = fallback.driveRole || policy.driveRole || 'writer';
  const driveRole = roleValue === 'reader' ? 'reader' : 'writer';
  const requestedPreset = String(policy.preset || fallback.preset || 'full');
  const sourceCapabilities = policy.capabilities && typeof policy.capabilities === 'object'
    ? policy.capabilities
    : collaborationPresetCapabilities(requestedPreset, driveRole);
  const capabilities = {};
  COLLABORATION_AREAS.forEach(area => {
    let mode = normalizeCollaborationMode(inheritedCapability(sourceCapabilities,area), 'none');
    if (driveRole === 'reader' && mode === 'edit') mode = 'view';
    capabilities[area] = mode;
  });
  return {
    permissionId: String(policy.permissionId || fallback.permissionId || ''),
    email: String(policy.email || fallback.email || '').trim().toLowerCase(),
    displayName: String(policy.displayName || fallback.displayName || ''),
    driveRole,
    preset: collaborationPresetForCapabilities(capabilities, driveRole),
    capabilities,
    updatedAt: String(policy.updatedAt || fallback.updatedAt || '')
  };
}

function normalizeCollaborationAccess(value = null) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const policies = {};
  const rawPolicies = source.policies && typeof source.policies === 'object' && !Array.isArray(source.policies) ? source.policies : {};
  Object.entries(rawPolicies).forEach(([permissionId, policy]) => {
    const normalized = normalizeCollaborationPolicy(policy, { permissionId });
    if (normalized.permissionId) policies[normalized.permissionId] = normalized;
  });
  const rawPresence = source.presence && typeof source.presence === 'object' && !Array.isArray(source.presence) ? source.presence : {};
  const presence = Object.keys(rawPresence).length ? {
    deviceId: String(rawPresence.deviceId || '').slice(0, 160),
    email: String(rawPresence.email || '').slice(0, 200),
    displayName: String(rawPresence.displayName || '').slice(0, 120),
    workflow: String(rawPresence.workflow || '').slice(0, 40),
    activeClassId: String(rawPresence.activeClassId || '').slice(0, 160),
    updatedAt: String(rawPresence.updatedAt || '').slice(0, 40)
  } : null;
  const changeLedger = (Array.isArray(source.changeLedger) ? source.changeLedger : []).slice(-80).map(entry => ({
    id: String(entry?.id || uid('collab-log')).slice(0, 180),
    type: String(entry?.type || 'activity').slice(0, 60),
    summary: String(entry?.summary || '').slice(0, 500),
    deviceId: String(entry?.deviceId || '').slice(0, 160),
    email: String(entry?.email || '').slice(0, 200),
    displayName: String(entry?.displayName || '').slice(0, 120),
    workflow: String(entry?.workflow || '').slice(0, 40),
    activeClassId: String(entry?.activeClassId || '').slice(0, 160),
    createdAt: String(entry?.createdAt || '').slice(0, 40)
  }));
  return { version: COLLABORATION_ACCESS_VERSION, updatedAt: String(source.updatedAt || ''), policies, presence, changeLedger };
}

function collaborationAccessDocument() {
  state.collaborationAccess = normalizeCollaborationAccess(state.collaborationAccess);
  return cloneJsonValue(state.collaborationAccess);
}

