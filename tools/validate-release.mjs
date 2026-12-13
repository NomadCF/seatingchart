import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const normalize = s => s.replace(/\r\n/g, '\n');
const deployed = normalize(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));

for (const name of ['planner-v13', 'envelope-v3', 'roster-import-v1', 'planner-pack-v1']) {
  JSON.parse(fs.readFileSync(`schemas/${name}.schema.json`, 'utf8'));
}
const webManifest = JSON.parse(fs.readFileSync('manifest.webmanifest', 'utf8'));
for (const { src } of webManifest.icons) {
  if (!fs.existsSync(src)) throw new Error(`Missing install icon: ${src}`);
}
const serviceWorker = fs.readFileSync('service-worker.js', 'utf8');
execFileSync(process.execPath, ['--check', 'service-worker.js'], { stdio: 'inherit' });

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src', 'manifest.json'), 'utf8'));
const template = fs.readFileSync('src/index.template.html', 'utf8');
const styleFiles = [...template.matchAll(/@source:(style-\d{3}\.css)/g)].map(match => match[1]);
const { scriptFiles } = manifest;

function checkSources(dir, extension, files) {
  if (!Array.isArray(files) || !files.length) throw new Error(`Missing build inputs for ${dir}`);
  if (new Set(files).size !== files.length) throw new Error(`Duplicate build input in ${dir}`);
  for (const file of fs.readdirSync(dir)) {
    if (file.endsWith(extension) && !files.includes(file)) throw new Error(`Unbundled source: ${dir}/${file}`);
  }
}

checkSources('src/styles', '.css', styleFiles);
checkSources('src/scripts', '.js', scriptFiles);
for (const file of scriptFiles) {
  const fullPath = path.join(root, 'src', 'scripts', file);
  if (!fs.existsSync(fullPath)) throw new Error(`Missing modular script source: src/scripts/${file}`);
  execFileSync(process.execPath, ['--check', fullPath], { cwd: root, stdio: 'inherit' });
}

execFileSync(process.execPath, ['tools/build-single-file.mjs'], { cwd: root, stdio: 'inherit' });
const built = normalize(fs.readFileSync(path.join(root, 'dist', 'Classroom-Seating-Planner.html'), 'utf8'));

// Follow local Markdown links from the README, including screenshots in linked guides.
const documents = new Set(['README.md']);
const linked = new Set();
for (const file of documents) {
  const markdown = fs.readFileSync(file, 'utf8');
  for (const [, target] of markdown.matchAll(/\[[^\]\n]*\]\(([^)\s]+)\)/g)) {
    if (/^(?:[a-z]+:|#|\/\/)/i.test(target)) continue;
    const relative = decodeURIComponent(target.split(/[?#]/)[0]);
    const dest = path.join(path.dirname(file), relative);
    if (!fs.existsSync(dest)) throw new Error(`Broken link in ${file}: ${target}`);
    linked.add(dest);
    if (dest.endsWith('.md')) documents.add(dest);
  }
}
for (const file of fs.readdirSync('docs', { recursive: true })) {
  if (path.basename(file).startsWith('.')) continue;
  const dest = path.join('docs', file);
  if (fs.statSync(dest).isFile() && !linked.has(dest)) throw new Error(`Unlinked documentation: ${dest}`);
}

const required = [
  ['doctype', /^\s*<!doctype html>/i.test(built)],
  ['app version metadata', built.includes(`name="app-version" content="${version}"`)],
  ['runtime version', /const APP_CONFIG = Object\.freeze\(\{[^}]*?version: '([^']+)'/.exec(built)?.[1] === version],
  ['offline cache version', serviceWorker.includes(`'classroom-seating-planner-v${version}'`)],
  ['README version', fs.readFileSync('README.md', 'utf8').includes(`**Classroom edition ${version}**`)],
  ['current changelog entry', fs.readFileSync('CHANGELOG.md', 'utf8').startsWith(`## ${version} - `)],
  ['all build inputs resolved', !/\/\* @(source|bundle):/.test(built)],
  ['manifest link', /rel=["']manifest["']/i.test(built)],
  ['service worker registration', /serviceWorker\.register\(/.test(built)],
  ['analytics consent default remains granted', /analytics_storage\s*:\s*['"]granted['"]/.test(built)],
  ['Google Drive OAuth client configured', /googleDriveClientId\s*:\s*['"][^'"]+['"]/.test(built)],
  ['Google Picker project number configured', /googlePickerAppId\s*:\s*['"][^'"]+['"]/.test(built)],
  ['collaboration presence retained', /presence, changeLedger/.test(built)],
  ['collaboration activity UI present', /driveCollaborationLedger/.test(built)],
  ['V6.8 Classroom Intelligence module present', /ClassroomIntelligenceV68/.test(built)],
  ['V6.8 smallest-change repair UI present', /previewIntelligenceRepairBtn/.test(built)],
  ['V6.8.1 grouped seating visual system present', /GroupedSeatingVisualsV681/.test(built)],
  ['V6.8.1 grouped pod renderer present', /v681-pod-halo/.test(built)],
  ['V6.8.1 print-safe grouped seating styles present', /@media print[\s\S]*v681-pod-halo/.test(built)],
  ['V6.8.2 physical table renderer present', /PhysicalTablePodsV682/.test(built)],
  ['V6.9 interoperability engine present', /InteroperabilityV69/.test(built)],
  ['V6.9 OneRoster adapter present', /parseOneRosterPackage/.test(built)],
  ['V6.9 Microsoft Education adapter present', /parseMicrosoftPackage/.test(built)],
  ['V6.9 Classroom group sync present', /loadGoogleClassroomGroups/.test(built)],
  ['V6.9 public roster package present', /classroom-seating-planner-roster-import-v1/.test(built)],
  ['V6.8.2 chair cues present', /v682-chair-cue/.test(built)],
  ['V6.8.2 print-safe physical furniture present', /@media print[\s\S]*v682-chair-cue/.test(built)],
  ['V7.0 Digital Twin engine present', /ClassroomDigitalTwinV700/.test(built)],
  ['V7.0 physical room normalization present', /normalizePhysicalRoomRecord/.test(built)],
  ['V7.0 floor plan renderer present', /v700-floor-plan/.test(built)],
  ['V7.0 scaled rulers present', /v700-rulers/.test(built)],
  ['V7.0 distance measurement tool present', /physicalDistance/.test(built)],
  ['V7.0 fixed furniture object types present', /Shelf \/ Bookcase/.test(built) && /Lab Station/.test(built) && /Activity Station/.test(built)],
  ['V7.0.1 Activity Layouts engine present', /ActivityLayoutsV701/.test(built)],
  ['V7.0.1 Activity Layouts persistence present', /activityLayouts: source\.activityLayouts/.test(built)],
  ['V7.0.1 classroom arrangement starters present', /Direct Instruction/.test(built) && /Group Work/.test(built) && /Discussion Circle/.test(built) && /Testing/.test(built)],
  ['V7.0.1 arrangement comparison present', /openComparison/.test(built) && /v701-compare-grid/.test(built)],
  ['V7.0.2 Station Rotations engine present', /StationRotationsV702/.test(built)],
  ['V7.0.2 station rotation persistence present', /stationRotations: source\.stationRotations/.test(built)],
  ['V7.0.2 rotation round engine present', /roundAssignments/.test(built) && /startTransition/.test(built)],
  ['V7.0.2 station overlay present', /v702-station-overlay/.test(built)],
  ['V7.0.2 Today Mode roster integration present', /typeof seatingStudents === 'function'/.test(built)],
  ['V7.0.3 Testing Mode engine present', /TestingModeV703/.test(built)],
  ['V7.0.3 Testing Mode persistence present', /testingMode: source\.testingMode/.test(built)],
  ['V7.0.3 spacing feasibility engine present', /minimumSpacing/.test(built) && /spacingConflicts/.test(built)],
  ['V7.0.3 transition-plan engine present', /transitionSteps/.test(built) && /Return to source layout/.test(built)],
  ['V7.0.3 non-interactive preview overlay present', /v703-testing-preview/.test(built)],
  ['V7.2 Planner Packs engine present', /PlannerPacksV720/.test(built)],
  ['V7.2 public Planner Pack contract present', /classroom-seating-planner-pack-v1/.test(built)],
  ['V7.2 personal-data import guard present', /FORBIDDEN_PERSONAL_KEYS/.test(built) && /studentDataIncluded/.test(built)],
  ['V7.2 floor-plan image opt-in present', /plannerPacksV720IncludeImages/.test(built)],
  ['V7.2 Activity Layout seat-count guard present', /Seat counts must match so student assignments are not silently changed/.test(built)],
  ['V7.2 rotation station identity matching present', /matchRotationStations/.test(built)]
];

for (const [name, ok] of required) {
  if (!ok) throw new Error(`Validation failed: ${name}`);
}

if (deployed !== built) {
  const a = crypto.createHash('sha256').update(deployed).digest('hex');
  const b = crypto.createHash('sha256').update(built).digest('hex');
  throw new Error(`Committed modular source does not rebuild index.html: index=${a} built=${b}`);
}

console.log(`Release validation passed. ${scriptFiles.length} JavaScript source module(s) rebuild index.html exactly after newline normalization.`);
