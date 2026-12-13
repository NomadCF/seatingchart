function backupFilename(kind = 'backup', extension = 'json') {
  const stamp = new Date().toISOString().replace(/[:]/g, '-').slice(0, 19);
  return `seating-chart-${kind}-${stamp}.${extension}`;
}

function triggerBlobDownload(filename, blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
   
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}


function utf8Bytes(value) {
  return new TextEncoder().encode(String(value ?? ''));
}

function concatBytes(parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  parts.forEach(part => { out.set(part, offset); offset += part.length; });
  return out;
}

function le16(value) {
  const out = new Uint8Array(2);
  new DataView(out.buffer).setUint16(0, value & 0xffff, true);
  return out;
}

function le32(value) {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, value >>> 0, true);
  return out;
}

