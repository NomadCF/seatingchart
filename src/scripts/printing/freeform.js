function printFreeformObjectBounds(object) {
  const width = Math.max(1, Number(object.width) || (object.type === 'seat' ? DEFAULT_FREEFORM_SEAT_WIDTH : 160));
  const height = Math.max(1, Number(object.height) || (object.type === 'seat' ? DEFAULT_FREEFORM_SEAT_HEIGHT : 96));
  const angle = Math.abs((Number(object.rotation) || 0) * Math.PI / 180);
  const rotatedWidth = Math.abs(width * Math.cos(angle)) + Math.abs(height * Math.sin(angle));
  const rotatedHeight = Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle));
  const centerX = (Number(object.x) || 0) + width / 2;
  const centerY = (Number(object.y) || 0) + height / 2;
  return { left: centerX - rotatedWidth / 2, top: centerY - rotatedHeight / 2, right: centerX + rotatedWidth / 2, bottom: centerY + rotatedHeight / 2 };
}

function freeformObjectIntersectsTile(object, tile) {
  const bounds = printFreeformObjectBounds(object);
  return bounds.right >= tile.x && bounds.left <= tile.x + tile.width && bounds.bottom >= tile.y && bounds.top <= tile.y + tile.height;
}

function printFreeformContentBounds(canvas, objects = [], cropToContent = false) {
  const canvasWidth = Math.max(1, Number(canvas?.width) || 1200);
  const canvasHeight = Math.max(1, Number(canvas?.height) || 760);
  const full = { x: 0, y: 0, width: canvasWidth, height: canvasHeight, cropped: false };
  if (!cropToContent || !objects.length) return full;
  const bounds = objects.map(printFreeformObjectBounds);
  const padding = Math.max(16, Number(canvas?.gridSize) || 20);
  const left = Math.max(0, Math.min(...bounds.map(item => item.left)) - padding);
  const top = Math.max(0, Math.min(...bounds.map(item => item.top)) - padding);
  const right = Math.min(canvasWidth, Math.max(...bounds.map(item => item.right)) + padding);
  const bottom = Math.min(canvasHeight, Math.max(...bounds.map(item => item.bottom)) + padding);
  if (!(right > left && bottom > top)) return full;
  return { x: left, y: top, width: right - left, height: bottom - top, cropped: true };
}

function addFreeformFrontMarker(page, canvas, tile, transform, roomBounds = null) {
  const side = ['top', 'right', 'bottom', 'left'].includes(String(canvas.frontSide || '').toLowerCase()) ? String(canvas.frontSide).toLowerCase() : 'top';
  const bounds = roomBounds || { x: 0, y: 0, width: canvas.width, height: canvas.height };
  const inset = Math.min(12, Math.max(4, Math.min(bounds.width, bounds.height) * 0.04));
  const source = side === 'top' ? { x: bounds.x + bounds.width / 2, y: bounds.y + inset, rotation: 0 }
    : side === 'bottom' ? { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height - inset, rotation: 0 }
      : side === 'left' ? { x: bounds.x + inset, y: bounds.y + bounds.height / 2, rotation: -90 }
        : { x: bounds.x + bounds.width - inset, y: bounds.y + bounds.height / 2, rotation: 90 };
  if (source.x < tile.x || source.x > tile.x + tile.width || source.y < tile.y || source.y > tile.y + tile.height) return;
  const x = transform.x + (source.x - tile.x) * transform.scale;
  const y = transform.y + (source.y - tile.y) * transform.scale;
  page.commands.push({ type: 'rect', x: x - 42, y: y - 9, width: 84, height: 18, radius: 9, fill: '#ffffff', stroke: '#93c5fd', lineWidth: 0.8, rotation: source.rotation, rotationCenterX: x, rotationCenterY: y });
  page.commands.push({ type: 'text', x, y: y + 3, text: 'FRONT OF ROOM', size: 7.5, weight: 700, color: '#1d4ed8', align: 'center', rotation: source.rotation, rotationCenterX: x, rotationCenterY: y });
}

function addFreeformGrid(page, canvas, tile, transform, options) {
  const x = transform.x;
  const y = transform.y;
  const width = tile.width * transform.scale;
  const height = tile.height * transform.scale;
  page.commands.push({ type: 'rect', x, y, width, height, fill: options.mode === 'seen' ? '#f8fafc' : '#ffffff', stroke: '#94a3b8', lineWidth: 0.9 });
  if (options.mode !== 'seen') return;
  const grid = Math.max(5, Number(canvas.gridSize) || 20);
  const firstX = Math.ceil(tile.x / grid) * grid;
  const firstY = Math.ceil(tile.y / grid) * grid;
  let lines = 0;
  for (let sourceX = firstX; sourceX < tile.x + tile.width && lines < 220; sourceX += grid, lines += 1) {
    const px = x + (sourceX - tile.x) * transform.scale;
    page.commands.push({ type: 'line', x1: px, y1: y, x2: px, y2: y + height, stroke: '#dbe3ef', lineWidth: 0.35 });
  }
  for (let sourceY = firstY; sourceY < tile.y + tile.height && lines < 440; sourceY += grid, lines += 1) {
    const py = y + (sourceY - tile.y) * transform.scale;
    page.commands.push({ type: 'line', x1: x, y1: py, x2: x + width, y2: py, stroke: '#dbe3ef', lineWidth: 0.35 });
  }
}

function addFreeformObjectToPage(page, object, tile, transform, options) {
  const type = String(object.type || 'custom');
  const student = seatingStudents().find(s=>s.id===object.assignedStudentId);
  const sourceWidth = Math.max(1, Number(object.width) || (type === 'seat' ? DEFAULT_FREEFORM_SEAT_WIDTH : 160));
  const sourceHeight = Math.max(1, Number(object.height) || (type === 'seat' ? DEFAULT_FREEFORM_SEAT_HEIGHT : 96));
  const width = sourceWidth * transform.scale;
  const height = sourceHeight * transform.scale;
  const x = transform.x + ((Number(object.x) || 0) - tile.x) * transform.scale;
  const y = transform.y + ((Number(object.y) || 0) - tile.y) * transform.scale;
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  const rotation = Number(object.rotation) || 0;
  const palette = printPaletteForType(type, options.mode, options.mode === 'seen' ? object.color : '');
  const groupColors = printGroupColorsForSeat(student?.id, object.anchorGroupIds);
  const borderColor = options.mode === 'seen' && groupColors.length ? groupColors[0] : palette.stroke;
  page.commands.push({
    type: 'rect', x, y, width, height, radius: Math.min(12, 16 * transform.scale), fill: palette.fill, stroke: borderColor,
    lineWidth: Math.max(0.8, groupColors.length ? 2.2 : 1), dash: object.locked ? [4, 3] : null,
    rotation, rotationCenterX: centerX, rotationCenterY: centerY
  });
  const lines = student
    ? printStudentTextLines(student, options)
    : [type === 'seat' ? 'Unassigned' : String(object.label || objectLabel(type))];
  const labelSpace = type === 'seat' ? height - 24 * transform.scale : height - 18 * transform.scale;
  addPrintTextBlock(page, lines, { x: x + 8 * transform.scale, y: y + 6 * transform.scale, width: width - 16 * transform.scale, height: Math.max(18, labelSpace) }, {
    fontSize: Math.max(6.5, Math.min(12, 11 * transform.scale)), color: palette.text, rotation, rotationCenterX: centerX, rotationCenterY: centerY
  });
  const objectMeta = type === 'seat' ? (String(object.label || '').trim() && !/^seat$/i.test(object.label) ? object.label : 'Seat') : objectLabel(type);
  page.commands.push({ type: 'text', x: centerX, y: y + height - Math.max(5, 8 * transform.scale), text: objectMeta, size: Math.max(5.3, Math.min(8, 7 * transform.scale)), weight: 600, color: palette.text, align: 'center', rotation, rotationCenterX: centerX, rotationCenterY: centerY });
}

function buildFreeformPrintPages(options, spec, renderOptions = {}) {
  const canvas = state.freeformLayout?.canvas || {};
  const objects = [...(state.freeformLayout?.objects || [])]
    .sort((a, b) => Number(a.zIndex || 1) - Number(b.zIndex || 1));
  const cropToContent = Boolean(options.framing?.cropToContent);
  const roomBounds = printFreeformContentBounds(canvas, objects, cropToContent);
  const canvasWidth = roomBounds.width;
  const canvasHeight = roomBounds.height;
  const top = spec.margin + 52;
  const footer = 18;
  const contentWidth = spec.width - spec.margin * 2;
  const contentHeight = spec.height - top - spec.margin - footer;
  const mode = renderOptions.forceFreeformFit || cropToContent ? 'fit' : (canvas.printScaleMode || 'tile');
  const actualScale = 72 / 96;
  let sourcePerPageWidth = contentWidth / actualScale;
  let sourcePerPageHeight = contentHeight / actualScale;
  let columns = Math.max(1, Math.ceil(canvasWidth / sourcePerPageWidth));
  let rows = Math.max(1, Math.ceil(canvasHeight / sourcePerPageHeight));
  let fit = mode === 'fit';
  if (!fit && columns * rows > 64) fit = true;
  if (fit) {
    columns = 1;
    rows = 1;
    sourcePerPageWidth = canvasWidth;
    sourcePerPageHeight = canvasHeight;
  }
  const pages = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const tile = {
        x: roomBounds.x + col * sourcePerPageWidth,
        y: roomBounds.y + row * sourcePerPageHeight,
        width: Math.min(sourcePerPageWidth, canvasWidth - col * sourcePerPageWidth),
        height: Math.min(sourcePerPageHeight, canvasHeight - row * sourcePerPageHeight)
      };
      const title = printChartMetaLine(options) || 'Seating Chart';
      const tileText = rows * columns > 1 ? ` · Page ${row + 1}.${col + 1} of ${rows}.${columns}` : '';
      const cropText = roomBounds.cropped ? ` · cropped from ${Math.round(Number(canvas.width) || 1200)} × ${Math.round(Number(canvas.height) || 760)} px` : '';
      const subtitle = `room ${Math.round(canvasWidth)} × ${Math.round(canvasHeight)} px${cropText}${tileText}`;
      const page = createPrintVectorPage(spec, title, subtitle);
      const scale = fit
        ? Math.min(contentWidth / canvasWidth, contentHeight / canvasHeight)
        : actualScale;
      const roomWidth = tile.width * scale;
      const roomHeight = tile.height * scale;
      const transform = {
        scale,
        x: spec.margin + (contentWidth - roomWidth) / 2,
        y: top + (contentHeight - roomHeight) / 2
      };
      page.commands.push({ type: 'clipStart', x: transform.x, y: transform.y, width: roomWidth, height: roomHeight });
      addFreeformGrid(page, canvas, tile, transform, options);
      addFreeformFrontMarker(page, { ...canvas, width: Number(canvas.width) || 1200, height: Number(canvas.height) || 760 }, tile, transform, roomBounds);
      objects
        .filter(object => freeformObjectIntersectsTile(object, tile))
        .forEach(object => addFreeformObjectToPage(page, object, tile, transform, options));
      page.commands.push({ type: 'clipEnd' });
      const footerText = roomBounds.cropped
        ? 'Cropped to occupied content · fit to page'
        : fit ? 'Fit to page' : `${mode === 'actual' ? 'Actual size' : 'Tiled'} · ${row + 1}.${col + 1}`;
      page.commands.push({ type: 'text', x: spec.width - spec.margin, y: spec.height - 10, text: footerText, size: 7, color: '#94a3b8', align: 'right' });
      pages.push(page);
    }
  }
  return pages;
}

