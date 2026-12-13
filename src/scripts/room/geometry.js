function freeformObjectPolygon(obj, candidate = null, padding = 0) {
  const source = candidate ? { ...obj, ...candidate } : obj;
  if (!source) return [];
  const x = Number(source.x) || 0;
  const y = Number(source.y) || 0;
  const width = Math.max(1, Number(source.width) || (source.type === 'seat' ? DEFAULT_FREEFORM_SEAT_WIDTH : 160)) + Math.max(0, Number(padding) || 0) * 2;
  const height = Math.max(1, Number(source.height) || (source.type === 'seat' ? DEFAULT_FREEFORM_SEAT_HEIGHT : 96)) + Math.max(0, Number(padding) || 0) * 2;
  const centerX = x + (Number(source.width) || width) / 2;
  const centerY = y + (Number(source.height) || height) / 2;
  const radians = (Number(source.rotation) || 0) * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const halfW = width / 2;
  const halfH = height / 2;
  return [[-halfW,-halfH],[halfW,-halfH],[halfW,halfH],[-halfW,halfH]].map(([dx,dy]) => ({
    x: centerX + dx * cos - dy * sin,
    y: centerY + dx * sin + dy * cos
  }));
}

// Convex faces used for exact overlap checks, route planning and sightlines.
// Keep rectangular handles for selection and drag bounds, including mirrored doors.
function freeformFootprint(o) {
  const corners=freeformObjectPolygon(o),[a,b,,d]=corners;
  const at=(x,y)=>({x:a.x+(b.x-a.x)*x+(d.x-a.x)*y,y:a.y+(b.y-a.y)*x+(d.y-a.y)*y});
  if(o.type==='door'){
    const right=o.doorHinge==='right';
    return [at(right?1:0,0),...Array.from({length:13},(_,i)=>{
      const angle=i*Math.PI/24;
      return at(right?1-Math.cos(angle):Math.cos(angle),Math.sin(angle));
    })];
  }
  if(o.footprint?.length>=3)return o.footprint.map(([x,y])=>at(x/100,y/100));
  if(o.shape==='round')return Array.from({length:32},(_,i)=>at(.5+.5*Math.cos(i*Math.PI/16),.5+.5*Math.sin(i*Math.PI/16)));
  return corners;
}

function freeformPolygonAxes(points) {
  return (points || []).map((point, index) => {
    const next = points[(index + 1) % points.length];
    const edgeX = next.x - point.x;
    const edgeY = next.y - point.y;
    const length = Math.hypot(edgeX, edgeY) || 1;
    return { x: -edgeY / length, y: edgeX / length };
  });
}

function freeformProjection(points, axis) {
  const values = (points || []).map(point => point.x * axis.x + point.y * axis.y);
  return { min: Math.min(...values), max: Math.max(...values) };
}

function freeformPolygonsOverlap(aPoints, bPoints) {
  if (!aPoints?.length || !bPoints?.length) return false;
  const axes = [...freeformPolygonAxes(aPoints), ...freeformPolygonAxes(bPoints)];
  return axes.every(axis => {
    const a = freeformProjection(aPoints, axis);
    const b = freeformProjection(bPoints, axis);
    return a.max > b.min && b.max > a.min;
  });
}

function freeformRectOverlaps(a, b, { padding = 8 } = {}) {
  if (!a || !b) return false;
  if(!padding)return freeformPolygonsOverlap(freeformFootprint(a),freeformFootprint(b));
  return freeformPolygonsOverlap(freeformObjectPolygon(a, null, padding / 2), freeformObjectPolygon(b, null, padding / 2));
}

function freeformObjectBounds(obj) {
  const points = freeformObjectPolygon(obj);
  if (!points.length) return { x:0, y:0, width:1, height:1 };
  const xs = points.map(point => point.x);
  const ys = points.map(point => point.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(1, Math.max(...xs) - x), height: Math.max(1, Math.max(...ys) - y) };
}

function freeformSeatCenter(obj) {
  return { x: (Number(obj?.x) || 0) + (Number(obj?.width) || 0) / 2, y: (Number(obj?.y) || 0) + (Number(obj?.height) || 0) / 2 };
}

function findFreeformOverlap(obj, candidate = null, objects = state.freeformLayout?.objects || [], options = {}) {
  const test = candidate ? { ...obj, ...candidate } : obj;
  if (!test) return null;
  const canvas = state.freeformLayout?.canvas || {};
  const phase = options.phase || 'drop';
  const excluded = options.excludeIds instanceof Set ? options.excludeIds : new Set(options.excludeIds || []);
  return (objects || []).find(other => {
    if (!other || other.id === obj.id || excluded.has(other.id)) return false;
    const seatPair = test.type === 'seat' && other.type === 'seat';
    const seatPassThrough = seatPair && !options.forceSeatCollision && phase === 'drag' && Boolean(canvas.allowSeatPassThrough);
    const seatOverlapAllowed = seatPair && !options.forceSeatCollision && phase !== 'drag' && Boolean(canvas.allowSeatOverlapOnDrop);
    if (seatPassThrough || seatOverlapAllowed) return false;
    return freeformRectOverlaps(test, other, { padding: options.padding ?? 8 });
  }) || null;
}

function positionFreeformObjectWithoutOverlap(obj, { startX = null, startY = null, maxAttempts = 240, forceSeatCollision = false, objects = null } = {}) {
  if (!obj) return obj;
  const layout = state.freeformLayout?.canvas || {};
  const stepX = Math.max(DEFAULT_FREEFORM_GRID_GAP, Number(layout.gridSize) || DEFAULT_FREEFORM_GRID_GAP, Math.round((Number(obj.width) || DEFAULT_FREEFORM_SEAT_WIDTH) * 0.32));
  const stepY = Math.max(DEFAULT_FREEFORM_GRID_GAP, Number(layout.gridSize) || DEFAULT_FREEFORM_GRID_GAP, Math.round((Number(obj.height) || DEFAULT_FREEFORM_SEAT_HEIGHT) * 0.32));
  let x = freeformSnap(startX ?? obj.x ?? 80);
  let y = freeformSnap(startY ?? obj.y ?? 80);
  const maxX = Math.max(0, (Number(layout.width) || 2800) - (Number(obj.width) || DEFAULT_FREEFORM_SEAT_WIDTH));
  const maxY = Math.max(0, (Number(layout.height) || 1800) - (Number(obj.height) || DEFAULT_FREEFORM_SEAT_HEIGHT));
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidate = { x: clampNumber(x, 0, maxX), y: clampNumber(y, 0, maxY) };
    if (!findFreeformOverlap(obj, candidate, objects || state.freeformLayout?.objects || [], { phase: 'drop', forceSeatCollision })) {
      obj.x = candidate.x;
      obj.y = candidate.y;
      return obj;
    }
    x += stepX;
    if (x > maxX) {
      x = 80;
      y += stepY;
    }
    if (y > maxY) {
      x = 80 + (attempt % 7) * stepX;
      y = 80 + Math.floor(attempt / 7) * stepY;
    }
  }
  return obj;
}

