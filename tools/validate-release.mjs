import fs from 'node:fs';
import { createRelease, outputs } from './release.mjs';

// CI must detect stale or missing copies without silently rebuilding them.
const expected = createRelease();
const stale = outputs.filter(file => !fs.existsSync(file)
  || fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n') !== expected);
if (stale.length) {
  throw new Error('Missing or outdated: ' + stale.join(', ') + '. Run npm run build and commit both HTML files.');
}
console.log('Release checks passed. Both HTML files match the source.');
