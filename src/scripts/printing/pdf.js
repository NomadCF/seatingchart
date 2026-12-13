function pdfNumber(value) {
  const number = Number(value || 0);
  return Number.isInteger(number) ? String(number) : number.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

function pdfColorOperators(color, stroke = false) {
  const value = String(color || '#000000').trim();
  const match = value.match(/^#([0-9a-f]{6})$/i);
  if (!match) return stroke ? '0 0 0 RG' : '0 0 0 rg';
  const hex = match[1];
  const values = [0, 2, 4].map(index => parseInt(hex.slice(index, index + 2), 16) / 255).map(pdfNumber);
  return `${values.join(' ')} ${stroke ? 'RG' : 'rg'}`;
}

function pdfSafeText(value) {
  return String(value ?? '')
    .replace(/×/g, 'x')
    .replace(/[·•]/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, '?')
    .replace(/[\\()]/g, '\\$&');
}

function pdfRotationMatrix(command) {
  const angle = Number(command.rotation || 0) * Math.PI / 180;
  if (!angle) return '';
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const cx = Number(command.rotationCenterX ?? command.x ?? 0);
  const cy = Number(command.rotationCenterY ?? command.y ?? 0);
  const e = cx - cos * cx + sin * cy;
  const f = cy - sin * cx - cos * cy;
  return `${pdfNumber(cos)} ${pdfNumber(sin)} ${pdfNumber(-sin)} ${pdfNumber(cos)} ${pdfNumber(e)} ${pdfNumber(f)} cm`;
}

function pdfCommandStream(command) {
  if (command.type === 'clipStart') return `q ${pdfNumber(command.x)} ${pdfNumber(command.y)} ${pdfNumber(command.width)} ${pdfNumber(command.height)} re W n\n`;
  if (command.type === 'clipEnd') return 'Q\n';
  const rotation = pdfRotationMatrix(command);
  const start = rotation ? `q ${rotation}\n` : '';
  const end = rotation ? 'Q\n' : '';
  if (command.type === 'rect') {
    const fill = command.fill && command.fill !== 'none';
    const stroke = command.stroke && command.stroke !== 'none';
    const paint = fill && stroke ? 'B' : fill ? 'f' : stroke ? 'S' : 'n';
    const dash = Array.isArray(command.dash) ? `[${command.dash.map(pdfNumber).join(' ')}] 0 d` : '[] 0 d';
    return `${start}${fill ? `${pdfColorOperators(command.fill)}\n` : ''}${stroke ? `${pdfColorOperators(command.stroke, true)} ${pdfNumber(command.lineWidth || 1)} w ${dash}\n` : ''}${pdfNumber(command.x)} ${pdfNumber(command.y)} ${pdfNumber(command.width)} ${pdfNumber(command.height)} re ${paint}\n${end}`;
  }
  if (command.type === 'line') return `${start}${pdfColorOperators(command.stroke || '#000000', true)} ${pdfNumber(command.lineWidth || 1)} w ${pdfNumber(command.x1)} ${pdfNumber(command.y1)} m ${pdfNumber(command.x2)} ${pdfNumber(command.y2)} l S\n${end}`;
  if (command.type === 'text') {
    const font = Number(command.weight || 500) >= 650 ? '/F2' : '/F1';
    const size = Number(command.size || 10);
    let x = Number(command.x || 0);
    if (command.align === 'center') x -= printTextWidth(command.text, size, font === '/F2') / 2;
    else if (command.align === 'right') x -= printTextWidth(command.text, size, font === '/F2');
    return `${start}BT ${font} ${pdfNumber(size)} Tf ${pdfColorOperators(command.color || '#172033')} 1 0 0 -1 ${pdfNumber(x)} ${pdfNumber(command.y)} Tm (${pdfSafeText(command.text)}) Tj ET\n${end}`;
  }
  return '';
}

function buildPrintPdfDocument(options = currentPrintOptions(), pages = buildPrintVectorPages(options, { forceFreeformFit: true })) {
  const objects = new Map();
  const setObject = (id, body) => objects.set(id, body);
  const pageObjectIds = [];
  let nextId = 5;
  pages.forEach(page => {
    const pageId = nextId++;
    const contentId = nextId++;
    pageObjectIds.push(pageId);
    const stream = `q 1 0 0 -1 0 ${pdfNumber(page.height)} cm\n${page.commands.map(pdfCommandStream).join('')}Q\n`;
    setObject(contentId, `<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
    setObject(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pdfNumber(page.width)} ${pdfNumber(page.height)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`);
  });
  setObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
  setObject(2, `<< /Type /Pages /Kids [${pageObjectIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>`);
  setObject(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  setObject(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const maxId = Math.max(...objects.keys());
  let pdf = '%PDF-1.4\n% CSP vector print export\n';
  const offsets = Array(maxId + 1).fill(0);
  for (let id = 1; id <= maxId; id += 1) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects.get(id)}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${maxId + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= maxId; id += 1) pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return pdf;
}

