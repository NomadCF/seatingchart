import fs from 'node:fs';
import path from 'node:path';
import { createRelease, outputs } from './release.mjs';

const html = createRelease();
for (const file of outputs) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html, 'utf8');
}
console.log(`Validated and built ${outputs.join(' and ')} (${Buffer.byteLength(html)} bytes each).`);
