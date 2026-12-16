import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { assemblePlanner } from '../tools/assemble.mjs';

function tempFolder(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'planner-build-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function fixture(t) {
  const root = tempFolder(t);
  function write(file, content) {
    const dest = path.join(root, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content);
  }
  const manifest = {
    scriptFiles: ['core/welcome.js', 'core/start.js'],
    styleBundles: { base: ['reset.css', 'base/dialog.css'] }
  };
  write('manifest.json', JSON.stringify(manifest));
  write('index.template.html', [
    '<style>@layer base{/* @layer:base */}</style>',
    '  <!-- @include:dialogs/welcome.html -->',
    '<script>/* @bundle:application */</script>'
  ].join('\r\n'));
  write('html/dialogs/welcome.html', '<dialog>Hello</dialog>\r\n');
  write('styles/reset.css', '*{margin:0}\n');
  write('styles/base/dialog.css', 'dialog{margin:auto}\n');
  write('scripts/core/welcome.js', 'function welcome() {\n  // @include:interface/text.js\n  return message;\n}\n');
  write('scripts/interface/text.js', '  const message = "$&";\r\n');
  write('scripts/core/start.js', 'welcome();\n');
  return { write, build: () => assemblePlanner(root), manifest };
}

test('preserve order, private scope and literal text while normalizing line endings', t => {
  const { build } = fixture(t);
  const expected = [
    '<style>@layer base{*{margin:0}dialog{margin:auto}\n}</style>',
    '<dialog>Hello</dialog>',
    '<script>function welcome() {\n  const message = "$&";\n  return message;\n}\nwelcome();\n</script>'
  ].join('\n');
  assert.equal(build(), expected);
  assert.equal(build(), expected);
});

test('detect sources omitted from nested folders', t => {
  const { build, write } = fixture(t);
  write('html/dialogs/other.html', '<dialog></dialog>');
  write('styles/base/other.css', 'main{}');
  write('scripts/core/other.js', 'const n = 5;');
  assert.throws(build, error => ['other.html', 'other.css', 'other.js'].every(file => error.message.includes(file)));
});

test('reject duplicates across private includes and the manifest', t => {
  const { build, write, manifest } = fixture(t);
  manifest.scriptFiles.push('interface/text.js');
  write('manifest.json', JSON.stringify(manifest));
  assert.throws(build, /Duplicate source: src\/scripts\/interface\/text.js/);
});

test('reject missing and out-of-tree inputs', t => {
  const { build, write, manifest } = fixture(t);
  for (const name of ['missing.css', '../../outside.css']) {
    manifest.styleBundles.base[0] = name;
    write('manifest.json', JSON.stringify(manifest));
    assert.throws(build, /Missing or invalid source/);
  }
});

test('fail on unresolved or repeated template markers', t => {
  const { build, write } = fixture(t);
  write('html/dialogs/welcome.html', '<!-- @include:dialogs/missing.html -->');
  assert.throws(build, /Unresolved or nested/);
  write('index.template.html', '/* @bundle:application */ /* @bundle:application */');
  assert.throws(build, /exactly one application marker/);
});

test('check syntax in the combined script and reject premature closing tags', t => {
  const { build, write } = fixture(t);
  write('scripts/core/start.js', 'const welcome = 2;');
  assert.throws(build, /already been declared/);
  write('scripts/core/start.js', 'const content = "</script>";');
  assert.throws(build, /closing script tag/);
});

// Run both commands in an isolated checkout without either generated file.
test('rebuild both copies, report stale outputs without fixing them, and validate before writing', t => {
  const root = tempFolder(t);
  for (const name of ['src', 'tools', 'docs', 'schemas', 'tests', '.github', 'LICENSE', 'package.json',
    'manifest.webmanifest', 'service-worker.js', ...fs.readdirSync('.').filter(n => /\.md$|^app-icon/.test(n))]) {
    fs.cpSync(name, path.join(root, name), { recursive: true });
  }
  const run = tool => spawnSync(process.execPath, ['tools/' + tool + '.mjs'], { cwd: root, encoding: 'utf8' });
  const build = () => run('build-single-file');
  const check = () => run('validate-release');
  const hosted = path.join(root, 'index.html');
  const portable = path.join(root, 'dist/Classroom-Seating-Planner.html');
  const first = build();
  assert.equal(first.status, 0, first.stderr);
  const html = fs.readFileSync(hosted, 'utf8');
  assert.equal(fs.readFileSync(portable, 'utf8'), html);
  assert.equal(check().status, 0);
  fs.writeFileSync(portable, 'stale');
  const stale = check();
  assert.equal(stale.status, 1);
  assert.match(stale.stderr, /outdated: dist\/Classroom-Seating-Planner.html/);
  assert.equal(fs.readFileSync(portable, 'utf8'), 'stale');
  const fragment = path.join(root, 'src/html/workspace/header.html');
  fs.appendFileSync(fragment, '<!-- temporary classroom edit -->\n');
  const update = build();
  assert.equal(update.status, 0, update.stderr);
  const updated = fs.readFileSync(hosted, 'utf8');
  assert.match(updated, /temporary classroom edit/);
  assert.equal(fs.readFileSync(portable, 'utf8'), updated);

  fs.writeFileSync(hosted, 'old');
  fs.appendFileSync(path.join(root, 'src/scripts/core/config.js'), '\nconst invalid = ;');
  const invalid = build();
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /SyntaxError/);
  assert.equal(fs.readFileSync(hosted, 'utf8'), 'old');
  assert.equal(fs.readFileSync(portable, 'utf8'), updated);
});

test('planner globals and static control IDs are unique across the source modules', () => {
  const source = new URL('../src/',import.meta.url);
  const names=new Map();
  for (const name of fs.readdirSync(source,{recursive:true})) {
    if (!name.endsWith('.js')&&!name.endsWith('.html'))continue;
    const text=fs.readFileSync(new URL(name,source),'utf8');
    const pattern=name.endsWith('.js')?/^(?:async\s+)?function\s+([\w$]+)\s*\(/gm:/\sid="([a-zA-Z][\w-]*)"/g;
    for (const [,key] of text.matchAll(pattern)) {
      const identifier=(name.endsWith('.js')?'function ':'id ')+key;
      assert.ok(!names.has(identifier),identifier+' repeated in '+name+' and '+names.get(identifier));
      names.set(identifier,name);
    }
  }
  assert.ok(names.size>100);
});

test('permanent classroom requirements and release regression coverage',()=>{
  const read=file=>fs.readFileSync(file,'utf8');
  const rules=read('AGENTS.md');
  for(const phrase of ['authoritative classroom','affected features','recovery for destructive','permitted export fields','integration tests','current student requirements and locks','shared validation and permission','Disclose consequences','backward compatibility','permanent automated regression test'])assert.ok(rules.includes(phrase),phrase);
  const gate=read('.github/workflows/release.yml');
  assert.ok(gate.includes('npm run test:browser')&&gate.indexOf('npm run test:browser')<gate.indexOf('Assemble release directory'));
  assert.equal(read('.github/pull_request_template.md').split('- [ ]').length,11);
  const tests=read('tests/browser/release-twelve.spec.mjs');
  for(const entry of ['ClassroomState.change','ClassroomWorkflowV53.openTodayMode','Recycle.recover','DesignLibrary.pack','LessonPlans.apply'])assert.ok(tests.includes(entry),entry);
});

test('portable policy accepts only the exact embedded application script',async()=>{
  const {createHash}=await import('node:crypto');
  const html=assemblePlanner('src');
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const policy=html.match(/script-src ([^;]+)/)[1];
  const digest=body=>createHash('sha256').update(body).digest('base64');
  assert.ok(policy.includes(digest(script)));
  assert.ok(!policy.includes(digest(script+' ')));
  assert.ok(!policy.includes('unsafe-inline'));
});

test('release keeps defect regressions, offline migration and cross-browser coverage',()=>{
  const read=file=>fs.readFileSync('tests/browser/'+file,'utf8');
  const checks=read('change-review.spec.mjs');
  for(const text of ["'locked','needs'",'stale lesson','duplicate offers','12.0.2','12.1.0'])assert.ok(checks.includes(text),text);
  assert.ok(read('drive-thirteen.spec.mjs').includes('excludes identifiers'));
  const migration=read('release-thirteen.spec.mjs');
  assert.ok(migration.includes("execFileSync('git',['show'")&&migration.includes('oldPage.evaluate'));
  for(const file of ['release','full-browser-regression'])assert.ok(fs.readFileSync('.github/workflows/'+file+'.yml','utf8').includes('fetch-depth: 0'));
  const matrix=fs.readFileSync('.github/workflows/ci.yml','utf8');
  for(const engine of ['firefox','webkit-tablet','edge'])assert.ok(matrix.includes('project: '+engine));
  assert.ok(matrix.includes('playwright.compat.mjs'));
});

test('About build metadata uses only the release date in both copies',()=>{
  for (const file of ['index.html','dist/Classroom-Seating-Planner.html']) {
    const html=fs.readFileSync(file,'utf8');
    const date=html.match(/releaseDate: '(\d{4}-\d{2}-\d{2})'/)?.[1];
    assert.ok(date);
    assert.equal(html.match(/buildDate: '([^']+)'/)?.[1],date);
  }
});
