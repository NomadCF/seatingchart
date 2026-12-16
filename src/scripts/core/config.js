'use strict';

const APP_CONFIG = Object.freeze({
  name: 'Classroom Seating Planner',
  shortName: 'Seating Planner',
  version: '13.4.2',
  copyrightHolder: 'Chris L. Franklin',
  copyrightYear: '2026',
  releaseDate: '2026-12-15',
  releaseDateDisplay: 'December 15, 2026',
  buildDate: '2026-12-16T03:53:00Z',
  district: DISTRICT_DEFAULTS,
  commit: 'local',
  environment: 'production',
  dataSchemaVersion: 13,
  minimumSupportedDataSchemaVersion: 13,
  encryptionEnvelopeVersion: 3,
  googleDriveClientId: '288395515246-7u19cjdqqqfmlp8bjs92c9tl6jvd8usk.apps.googleusercontent.com',
  googleDriveFolderName: 'Classroom Seating Planner Saves',
  googleDriveAppProperty: 'classroom-seating-planner',
  googlePickerApiKey: "AIzaSyBxFZJA9y5ELqkl-2BAGZsVEO_5Aiz-ZQE",
  googlePickerAppId: '288395515246',
  supportUrl: 'https://github.com/NomadCF/seatingchart/issues',
  repositoryUrl: 'https://github.com/NomadCF/seatingchart'
});

const PAYPAL_DONATION_CONFIG = Object.freeze({
  sdkUrl: 'https://www.paypalobjects.com/donate/sdk/donate-sdk.js',
  hostedButtonId: '9QMGWW9NAVE4W',
  image: Object.freeze({
    src: 'https://www.paypalobjects.com/en_US/i/btn/btn_donate_SM.gif',
    alt: 'Donate with PayPal button',
    title: 'PayPal - The safer, easier way to pay online!'
  })
});

const STORAGE_KEY = 'classroom-seating-planner-v6-primary';
const STORAGE_BACKUP_KEY = `${STORAGE_KEY}-backup`;
const STORAGE_PENDING_KEY = `${STORAGE_KEY}-pending`;
const LINKED_SAVE_DB_NAME = 'classroom-seating-planner-linked-save-v6';
const LINKED_SAVE_STORE_NAME = 'handles';
const LINKED_SAVE_HANDLE_KEY = 'primary-save-file';
const SAVE_META_STORAGE_KEY = 'classroom-seating-planner-save-meta-v6';
const SAVE_SETUP_STORAGE_KEY = 'classroom-seating-planner-save-setup-v6';
const LOCAL_DURABLE_SAVE_PROMPT_SESSION_KEY = 'classroom-seating-planner-durable-save-prompt-v6';
const LOCAL_DURABLE_SAVE_PROMPT_MIN_MS = 60000;
const LOCAL_AUTOSAVE_SNAPSHOT_KEY = 'classroom-seating-planner-snapshots-v6';
const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GOOGLE_DRIVE_USER_SESSION_KEY = 'classroom-seating-planner-google-drive-user-v6';
const COLLABORATION_ACCESS_VERSION = 1;
const COLLABORATION_AREAS = Object.freeze(['setup', 'room', 'seating', 'review', 'save', 'share', 'settings', 'classes', 'attendance', 'printing', 'protected', 'invitations', 'recovery']);
const COLLABORATION_AREA_LABELS = Object.freeze({
  attendance:'Attendance and guests',
  printing:'Print and PDF tools',
  protected:'Separately protected notes',
  invitations:'Manage invitations and permissions',
  recovery:'Restore deleted records',
  setup: 'Class setup, roster, rules, and ordinary notes',
  room: 'Room design and objects',
  seating: 'Seat placement and generation',
  review: 'Review, analysis, print, PDF, and SVG',
  save: 'Save changes to the master Drive file',
  share: 'Export and sharing tools',
  settings: 'Settings and administrative tools',
  classes: 'Class switching and class management'
});
const COLLABORATION_PRESETS = Object.freeze({
  full: Object.freeze({ setup: 'edit', room: 'edit', seating: 'edit', review: 'edit', save: 'edit', share: 'edit', settings: 'edit', classes: 'edit' }),
  coteacher: Object.freeze({setup:'edit',room:'edit',seating:'edit',review:'edit',save:'edit',share:'view',settings:'view',classes:'view'}),
  aide: Object.freeze({setup:'view',room:'view',seating:'edit',review:'edit',save:'edit',share:'none',settings:'none',classes:'view'}),
  substitute: Object.freeze({setup:'none',room:'view',seating:'view',review:'edit',save:'edit',share:'none',settings:'none',classes:'none'}),
  seating: Object.freeze({ setup: 'view', room: 'view', seating: 'edit', review: 'view', save: 'edit', share: 'none', settings: 'none', classes: 'view' }),
  room: Object.freeze({ setup: 'view', room: 'edit', seating: 'view', review: 'view', save: 'edit', share: 'none', settings: 'none', classes: 'view' }),
  roster: Object.freeze({ setup: 'edit', room: 'view', seating: 'view', review: 'view', save: 'edit', share: 'none', settings: 'none', classes: 'view' }),
  reviewer: Object.freeze({ setup: 'view', room: 'view', seating: 'view', review: 'view', save: 'none', share: 'view', settings: 'none', classes: 'view' })
});
const GOOGLE_CLASSROOM_SCOPES = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.rosters.readonly'
].join(' ');
const PBKDF2_MIN_ITERATIONS = 150000;
const PBKDF2_MAX_ITERATIONS = 2000000;
const NETWORK_TIMEOUT_MS = 60000;
const MAX_API_PAGES = 200;
const MIN_PASSWORD_LENGTH = 8;
const PASSWORD_GUIDANCE = `Use at least ${MIN_PASSWORD_LENGTH} characters. A longer password is recommended.`;
const MIN_LOCAL_CREDENTIAL_LENGTH = 6; // Numeric lock and presentation PINs only.
const MAX_LOCAL_CREDENTIAL_LENGTH = 256;
const GOOGLE_ANALYTICS_MEASUREMENT_ID = 'G-NMRMNM7ZCD';
const GOOGLE_ANALYTICS_DISABLED_STORAGE_KEY = 'classroom-seating-planner-google-analytics-disabled-v6';

const IMPORT_LIMITS = Object.freeze({
  saveBytes: 64 * 1024 * 1024,
  csvBytes: 10 * 1024 * 1024,
  maxDepth: 72,
  maxNodes: 500000,
  maxStringLength: 2 * 1024 * 1024,
  maxClasses: 500,
  maxStudentsPerClass: 10000,
  maxCellsPerClass: 100000,
  maxFreeformObjectsPerClass: 100000,
  maxSnapshots: 500,
  maxCsvRows: 50000,
  maxCsvColumns: 150,
  maxCsvCellLength: 32768
});
const OBJECT_TYPE_COLORS = Object.freeze({
  seat: '#dbeafe',
  teacher: '#fff3d6',
  table: '#e8f7ec',
  door: '#fce8ee',
  wall: '#d9dee8',
  walkway: '#ffffff',
  window: '#e0f2fe',
  projector: '#eef2ff',
  board: '#dcfce7',
  carpet: '#f5e8d3',
  ada: '#ecfeff',
  shelf: '#f1e8dc',
  cabinet: '#e8e5df',
  lab: '#e5edf5',
  sink: '#dff3f5',
  station: '#eee7f7',
  blocked: '#313846',
  empty: '#fbfcff'
});
const BUILT_IN_OBJECT_LABELS = Object.freeze({
  empty: 'Empty',
  blocked: 'Blocked',
  teacher: 'Teacher Desk',
  table: 'Table',
  door: 'Door',
  wall: 'Wall',
  walkway: 'Walkway',
  window: 'Window',
  projector: 'Projector',
  board: 'Board',
  carpet: 'Carpet',
  ada: 'ADA Space',
  shelf: 'Shelf / Bookcase',
  cabinet: 'Cabinet / Storage',
  lab: 'Lab Station',
  sink: 'Sink / Utility',
  station: 'Activity Station',
  seat: 'Seat'
});
const GROUP_TYPE_LABELS = Object.freeze({
  together: 'Seat together / nearby',
  avoid: 'Avoid seating together',
  special: 'Reserved seats',
  front: 'Prefer front',
  back: 'Prefer back',
  nearBoard: 'Near board/projector',
  nearTeacher: 'Near teacher desk',
  awayDoor: 'Away from door',
  awayWindow: 'Away from window',
  spread: 'Spread apart',
  zone: 'Prefer seat zone'
});
const GROUP_TYPE_DESCRIPTIONS = Object.freeze({
  together: 'Members should be within 4 seat widths of one another. At importance 8 or higher this is required.',
  avoid: 'Members must be at least 2 seat widths apart and at different tables. The planner aims for 3 seat widths.',
  special: 'Reserves specific seats for group members. Add a nearby rule separately if they also need to sit together.',
  front: 'Favors seats near the selected front side of the room.',
  back: 'Favors seats farther from the selected front side of the room.',
  nearBoard: 'Favors seats near a board or projector room object.',
  nearTeacher: 'Favors seats near the teacher desk.',
  awayDoor: 'Favors seats farther from door room objects.',
  awayWindow: 'Favors seats farther from window room objects.',
  spread: 'Members must be at least 2 seat widths apart. The planner aims for 3 seat widths.',
  zone: 'Favors seats assigned to the selected named room zone.'
});


 
 
const LEGACY_SCHEMA_12_GROUP_FIELDS = Object.freeze({
  collection: 'bubbles',
  anchorIds: 'anchorBubbleIds',
  zoneIds: 'bubbleIds',
  componentKind: 'seating-chart-bubbles-config',
  sideTab: 'bubbles',
  hideDetails: 'hideBubbleDetails',
  disableEditing: 'disableBubbleEditing'
});
const LEGACY_GROUP_SCHEMA_VERSION = 12;

const APP_NAME = APP_CONFIG.name;
const GOOGLE_DRIVE_CLIENT_ID = APP_CONFIG.googleDriveClientId;
const GOOGLE_DRIVE_APP_PROPERTY = APP_CONFIG.googleDriveAppProperty;
const deploymentConfigValue = value => {
  const text = String(value || '').trim();
  return /^__GOOGLE_[A-Z0-9_]+__$/.test(text) ? '' : text;
};
const GOOGLE_PICKER_API_KEY = deploymentConfigValue(APP_CONFIG.googlePickerApiKey);
const GOOGLE_PICKER_APP_ID = deploymentConfigValue(APP_CONFIG.googlePickerAppId);

const PAGE_LOCK_CREDENTIAL_KEY = 'classroom-seating-planner-lock-v6';
const PAGE_LOCK_SESSION_KEY = 'classroom-seating-planner-locked-session-v6';
const PAGE_LOCK_DATA_SESSION_KEY = 'classroom-seating-planner-locked-data-v6';
const PAGE_LOCK_WRAPPED_KEY_SESSION_KEY = 'classroom-seating-planner-lock-wrapped-key-v6';
const VISIBILITY_WRAPPED_KEY_SESSION_KEY = 'classroom-seating-planner-visibility-wrapped-key-v6';
const SAME_TAB_RELOAD_WRAPPED_KEY_SESSION_KEY = 'classroom-seating-planner-reload-wrapped-key-v6';
const SAME_TAB_RELOAD_SECRET_SESSION_KEY = 'classroom-seating-planner-reload-secret-v6';
const FREEFORM_GEOMETRY_SESSION_KEY = 'classroom-seating-planner-freeform-geometry-v6';
const GOOGLE_DRIVE_TOKEN_SESSION_KEY = 'classroom-seating-planner-google-drive-token-v6';
const DEFAULT_FREEFORM_SEAT_WIDTH = 176;
const DEFAULT_FREEFORM_SEAT_HEIGHT = 112;
const MIN_FREEFORM_SEAT_WIDTH = 160;
const MIN_FREEFORM_SEAT_HEIGHT = 100;
const DEFAULT_FREEFORM_GRID_CELL_WIDTH = 204;
const DEFAULT_FREEFORM_GRID_CELL_HEIGHT = 136;
const DEFAULT_FREEFORM_GRID_GAP = 24;
const VISIBILITY_DATA_SESSION_KEY = 'classroom-seating-planner-visibility-data-v6';
const WELCOME_SETUP_STORAGE_KEY = 'classroom-seating-planner-secure-welcome-v6';
const VISIBILITY_CREDENTIAL_KEY = 'classroom-seating-planner-visibility-v6';
const HINT_DISMISS_STORAGE_KEY = 'classroom-seating-planner-dismissed-hints-v6';
const APP_REVISION = APP_CONFIG.version;
const DATA_SCHEMA_VERSION = APP_CONFIG.dataSchemaVersion;
const MIN_SUPPORTED_DATA_SCHEMA_VERSION = APP_CONFIG.minimumSupportedDataSchemaVersion;
const ENCRYPTION_ENVELOPE_VERSION = APP_CONFIG.encryptionEnvelopeVersion;
const SAVE_DOCUMENT_FORMAT = 'classroom-seating-planner-save-v6';
const COMPONENT_EXPORT_FORMAT = 'classroom-seating-planner-component-export-v6';
const SAFE_SHARE_FORMAT = 'classroom-seating-planner-safe-share-v6';
const ENCRYPTED_ENVELOPE_FORMAT = 'classroom-seating-planner-encrypted-envelope-v6';
const SNAPSHOT_DOCUMENT_FORMAT = 'classroom-seating-planner-snapshot-v6';
const SNAPSHOT_RECORD_FORMAT = 'classroom-seating-planner-snapshot-record-v6';
const SNAPSHOT_INDEX_FORMAT = 'classroom-seating-planner-snapshot-index-v6';
const CLASS_SNAPSHOT_FORMAT = 'classroom-seating-planner-class-snapshot-v6';
const BROWSER_STORAGE_MARKER_FORMAT = 'classroom-seating-planner-browser-marker-v6';
const APP_DATABASE_NAME = 'classroom-seating-planner-v6';
const APP_DATABASE_VERSION = 1;
const APP_DATABASE_STORE = 'records';
const APP_PRIMARY_SAVE_KEY = 'primary-save';
const APP_PRIMARY_SAVE_BACKUP_KEY = 'primary-save-backup';
const APP_SNAPSHOT_INDEX_KEY = 'snapshot-index';
const APP_DEVICE_ID_KEY = 'classroom-seating-planner-device-id-v6';
const APP_LAST_UPDATED = APP_CONFIG.releaseDateDisplay;
const APP_TAB_LEASE_KEY = 'classroom-seating-planner-active-tab-v6';
const APP_TAB_CHANNEL_NAME = 'classroom-seating-planner-tab-sync-v6';
const TAB_TAKEOVER_BACKUP_SESSION_KEY = 'classroom-seating-planner-tab-takeover-backup-v6';
const APP_TAB_LEASE_TIMEOUT_MS = 45000;
const APP_TAB_HEARTBEAT_MS = 15000;

