function svgEscapeText(value) {
  return escapeHtml(String(value ?? ''));
}

function svgCommandMarkup(command, pageIndex, commandIndex) {
  const stroke = command.stroke && command.stroke !== 'none' ? ` stroke="${svgEscapeText(command.stroke)}" stroke-width="${Number(command.lineWidth || 1)}"` : ' stroke="none"';
  const fill = command.fill && command.fill !== 'none' ? svgEscapeText(command.fill) : 'none';
  const dash = Array.isArray(command.dash) ? ` stroke-dasharray="${command.dash.join(' ')}"` : '';
  const opacity = Number.isFinite(Number(command.opacity)) ? ` opacity="${Number(command.opacity)}"` : '';
  const rotation = Number(command.rotation || 0);
  const transform = rotation ? ` transform="rotate(${rotation} ${Number(command.rotationCenterX ?? command.x ?? 0)} ${Number(command.rotationCenterY ?? command.y ?? 0)})"` : '';
  if (command.type === 'clipStart') return `<defs><clipPath id="printClip-${pageIndex}-${commandIndex}"><rect x="${command.x}" y="${command.y}" width="${command.width}" height="${command.height}"/></clipPath></defs><g clip-path="url(#printClip-${pageIndex}-${commandIndex})">`;
  if (command.type === 'clipEnd') return '</g>';
  if (command.type === 'rect') return `<rect x="${command.x}" y="${command.y}" width="${command.width}" height="${command.height}" rx="${Number(command.radius || 0)}" fill="${fill}"${stroke}${dash}${opacity}${transform}/>`;
  if (command.type === 'line') return `<line x1="${command.x1}" y1="${command.y1}" x2="${command.x2}" y2="${command.y2}" stroke="${svgEscapeText(command.stroke || '#000000')}" stroke-width="${Number(command.lineWidth || 1)}"${dash}${opacity}${transform}/>`;
  if (command.type === 'text') {
    const anchor = command.align === 'center' ? 'middle' : command.align === 'right' ? 'end' : 'start';
    return `<text x="${command.x}" y="${command.y}" fill="${svgEscapeText(command.color || '#172033')}" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="${Number(command.size || 10)}" font-weight="${Number(command.weight || 500)}" text-anchor="${anchor}"${opacity}${transform}>${svgEscapeText(command.text)}</text>`;
  }
  return '';
}

function buildPrintSvgDocument(options = currentPrintOptions(), pages = buildPrintVectorPages(options)) {
  const gap = 24;
  const outer = 18;
  const maxWidth = Math.max(...pages.map(page => page.width), 1);
  const totalHeight = pages.reduce((sum, page) => sum + page.height, 0) + gap * Math.max(0, pages.length - 1) + outer * 2;
  const width = maxWidth + outer * 2;
  let y = outer;
  const markup = pages.map((page, pageIndex) => {
    const commands = page.commands.map((command, commandIndex) => svgCommandMarkup(command, pageIndex, commandIndex)).join('');
    const result = `<g transform="translate(${outer + (maxWidth - page.width) / 2} ${y})"><rect x="-1" y="-1" width="${page.width + 2}" height="${page.height + 2}" rx="4" fill="#ffffff" stroke="#cbd5e1"/>${commands}</g>`;
    y += page.height + gap;
    return result;
  }).join('');
  const title = printChartMetaLine(options) || 'Seating Chart';
  return `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}" role="img" aria-label="${svgEscapeText(title)}"><rect width="100%" height="100%" fill="#eef2f7"/>${markup}</svg>`;
}

