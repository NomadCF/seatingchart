import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Script } from 'node:vm';

// Read only files actually present below src, using the same "/" paths on every OS.
// The inventory also catches forgotten files, including those in nested folders.
export function assemblePlanner(srcDir) {
  const files = new Set(fs.readdirSync(srcDir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && /\.(?:js|css|html)$/.test(entry.name))
    .map(entry => path.relative(srcDir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')));
  const used = new Set();

  function read(file) {
    if (!files.has(file)) throw new Error('Missing or invalid source: src/' + file);
    if (used.has(file)) throw new Error('Duplicate source: src/' + file);
    used.add(file);
    return fs.readFileSync(path.join(srcDir, file), 'utf8').replaceAll('\r\n', '\n');
  }

  const { scriptFiles, styleBundles } = JSON.parse(fs.readFileSync(path.join(srcDir, 'manifest.json'), 'utf8'));
  const template = read('index.template.html');

  function ordered(list, extension, label) {
    if (!Array.isArray(list) || !list.length || !list.every(file => typeof file === 'string' && file.endsWith(extension))) {
      throw new Error('Expected an ordered list of ' + extension + ' files for ' + label);
    }
    return list;
  }

  // Include private functions inside the original closure. Check syntax both in
  // the individual files and in the browser's shared classic-script scope.
  function script(file) {
    const source = read('scripts/' + file);
    new Script(source, { filename: 'src/scripts/' + file });
    return source;
  }
  const application = ordered(scriptFiles, '.js', 'scriptFiles').map(file =>
    script(file).replace(/^[ \t]*\/\/ @include:(\S+\.js)[ \t]*$/gm,
      (_, part) => script(part).replace(/\n$/, ''))
  ).join('');
  new Script(application, { filename: 'assembled-application.js' });
  if (/<\/script\b/i.test(application)) throw new Error('Unescaped closing script tag in application');

  const bundles = new Map(Object.entries(styleBundles));
  function styles(_, kind, name) {
    if (!bundles.has(name)) throw new Error('Unknown or repeated style bundle: ' + name);
    const parts = ordered(bundles.get(name), '.css', name);
    bundles.delete(name);
    // The original cascade layers use adjacent rules. Standalone sheets have
    // a blank line between components. Preserve both forms in the portable file.
    const css = parts.map(file => read('styles/' + file).replace(/\n$/, ''))
      .join(kind === 'layer' ? '' : '\n\n') + '\n';
    if (/<\/style\b/i.test(css)) throw new Error('Unescaped closing style tag in ' + name);
    return css;
  }

  const marker = '/* @bundle:application */';
  if (template.split(marker).length !== 2) throw new Error('Expected exactly one application marker');
  const digest=createHash('sha256').update(application).digest('base64');
  const html = template.replace('__PLANNER_SCRIPT_SHA256__',digest)
    .replace(/\/\* @(layer|styles):([\w-]+) \*\//g, styles)
    .replace(/^[ \t]*<!-- @include:(\S+\.html) -->[ \t]*$/gm,
      (_, file) => read('html/' + file).replace(/\n$/, ''))
    .replace(marker, () => application);

  if (bundles.size) throw new Error('Unused style bundle: ' + [...bundles.keys()].join(', '));
  if (/(?:<!--|\/\*|\/\/)\s*@(include|bundle|source|styles|layer)\b/.test(html)) {
    throw new Error('Unresolved or nested source directive in assembled HTML');
  }
  const unused = [...files].filter(file => !used.has(file));
  if (unused.length) throw new Error('Unbundled source: ' + unused.join(', '));
  return html;
}
