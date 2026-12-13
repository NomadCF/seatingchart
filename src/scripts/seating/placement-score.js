  function nearestObjectDistance(cell, type) {
    const targets = Object.values(state.cells || {}).filter(item => item.type === type);
    if (!targets.length) return 999;
    return Math.min(...targets.map(target => distance(cell, target)));
  }

  function cellAt(row, col) {
    return state.cells[keyOf(row, col)] || null;
  }

  function isAisleSeat(cell) {
    if (!cell) return false;
    if (Number(cell.col) === 1 || Number(cell.col) === Number(state.cols) || Number(cell.row) === 1 || Number(cell.row) === Number(state.rows)) return true;
    return [[-1,0],[1,0],[0,-1],[0,1]].some(([dr,dc]) => ['walkway','empty'].includes(cellAt(Number(cell.row)+dr, Number(cell.col)+dc)?.type));
  }

  function nearAda(cell) {
    return !!cell.accessible || nearestObjectDistance(cell, 'ada') <= 1.5 || (cell.zoneIds || []).some(id => /ada|access/i.test(zoneById(id)?.name || ''));
  }

  function requirementScore(studentId, cell, details = null) {
    const student = getStudent(studentId);
    if (!student || !cell) return 0;
    const r = normalizeStudent(student).requirements;
    const rowRatio = (Number(cell.row) - 1) / Math.max(1, Number(state.rows) - 1);
    const colRatio = (Number(cell.col) - 1) / Math.max(1, Number(state.cols) - 1);
    let score = 0;
    const add = (value, text, kind = 'neutral') => { score += value; if (details) details.push({ value, text, kind }); };
    if (r.front === 'prefer') add(rowRatio * 180, rowRatio <= .35 ? 'Matches the preferred front area.' : 'Farther from the front than preferred.', rowRatio <= .35 ? 'good' : 'warn');
    if (r.front === 'require') add(rowRatio <= .42 ? -220 : 6000, rowRatio <= .42 ? 'Meets the required front-area placement.' : 'Does not meet the required front-area placement.', rowRatio <= .42 ? 'good' : 'bad');
    if (r.side === 'left') add(colRatio * 90, colRatio <= .45 ? 'Matches the preferred left side.' : 'Farther right than preferred.', colRatio <= .45 ? 'good' : 'warn');
    if (r.side === 'right') add((1 - colRatio) * 90, colRatio >= .55 ? 'Matches the preferred right side.' : 'Farther left than preferred.', colRatio >= .55 ? 'good' : 'warn');
    if (r.nearTeacher) {
      const d = nearestObjectDistance(cell, 'teacher');
      add(d * 85, d <= 2 ? 'Near the teacher area.' : 'Not especially close to the teacher area.', d <= 2 ? 'good' : 'warn');
    }
    if (r.aisle) add(isAisleSeat(cell) ? -120 : 180, isAisleSeat(cell) ? 'Located on an aisle or room edge.' : 'Not located on an aisle or room edge.', isAisleSeat(cell) ? 'good' : 'warn');
    if (r.surface && r.surface!=='any') add((cell.surface||'standard')===r.surface?-260:7000, 'Desk height '+((cell.surface||'standard')===r.surface?'matches':'does not match')+' the requirement.',(cell.surface||'standard')===r.surface?'good':'bad');
    if (r.ada) add(nearAda(cell) ? -260 : 7000, nearAda(cell) ? 'Meets the ADA/accessibility area requirement.' : 'Does not meet the ADA/accessibility area requirement.', nearAda(cell) ? 'good' : 'bad');
    if (r.awayDoor) {
      const d = nearestObjectDistance(cell, 'door');
      add(d < 3 ? (3 - d) * 180 : -40, d >= 3 ? 'Away from the door as requested.' : 'Closer to the door than requested.', d >= 3 ? 'good' : 'warn');
    }
    if (r.awayWindow) {
      const d = nearestObjectDistance(cell, 'window');
      add(d < 3 ? (3 - d) * 150 : -30, d >= 3 ? 'Away from windows as requested.' : 'Closer to a window than requested.', d >= 3 ? 'good' : 'warn');
    }
    const zoneIds = new Set((cell.zoneIds || []).map(String));
    if (r.preferredZoneIds.length) {
      const matched = r.preferredZoneIds.some(id => zoneIds.has(String(id)));
      add(matched ? -180 : 220, matched ? 'Inside a preferred zone.' : 'Outside the preferred zones.', matched ? 'good' : 'warn');
    }
    if (r.excludedZoneIds.length) {
      const excluded = r.excludedZoneIds.some(id => zoneIds.has(String(id)));
      add(excluded ? 6500 : -80, excluded ? 'Inside an excluded zone.' : 'Outside all excluded zones.', excluded ? 'bad' : 'good');
    }
    r.minDistanceStudentIds.forEach(otherId => {
      const otherSeat = assignedSeatForStudent(otherId);
      if (!otherSeat) return;
      const d = distance(cell, otherSeat);
      add(d < 3 ? (3 - d) * 1800 : -60, d >= 3 ? `Maintains distance from ${studentDisplay(getStudent(otherId))}.` : `Too close to ${studentDisplay(getStudent(otherId))}.`, d >= 3 ? 'good' : 'bad');
    });
    return score;
  }

  function buildGeneratorSeats(preview = null) {
    const median = values => {
      const sorted = values.filter(Number.isFinite).sort((a,b) => a-b);
      if (!sorted.length) return 1;
      const middle = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    };
    const pointDistance = (a, b, scale = 1) => Math.hypot(Number(a.x || 0) - Number(b.x || 0), Number(a.y || 0) - Number(b.y || 0)) / Math.max(1, scale);

    if (preview || state.layoutMode === 'freeform') {
      if (!preview) ensureFreeformLayout();
      const layout = preview || state.freeformLayout;
      const canvas = layout.canvas || {};
      const seatObjects = freeformObjectsSorted(layout.objects.filter(obj => obj.type === 'seat'));
      const referenceScale = Math.max(60, median(seatObjects.map(obj => ((Number(obj.width) || DEFAULT_FREEFORM_SEAT_WIDTH) + (Number(obj.height) || DEFAULT_FREEFORM_SEAT_HEIGHT)) / 2)));
      const roomObjects = (layout.objects || []).filter(obj => obj.type !== 'seat').map(obj => ({
        ...obj,
        center: freeformSeatCenter(obj)
      }));
      const distanceToType = (center, type) => {
        const targets = roomObjects.filter(obj => obj.type === type);
        return targets.length ? Math.min(...targets.map(target => pointDistance(center, target.center, referenceScale))) : 999;
      };
      const frontSide = canvas.frontSide || 'top';
      const accessibleZoneIds = new Set((preview?.zones || state.zones || []).filter(zone => /\b(ada|access|accessible|mobility)\b/i.test(String(zone.name || ''))).map(zone => String(zone.id)));
      const width = Math.max(1, Number(canvas.width) || 2800);
      const height = Math.max(1, Number(canvas.height) || 1800);
      return seatObjects.map((obj, index) => {
        const center = freeformSeatCenter(obj);
        const xRatio = Math.max(0, Math.min(1, center.x / width));
        const yRatio = Math.max(0, Math.min(1, center.y / height));
        let frontRatio = yRatio;
        let sideRatio = xRatio;
        if (frontSide === 'bottom') frontRatio = 1 - yRatio;
        if (frontSide === 'left') { frontRatio = xRatio; sideRatio = yRatio; }
        if (frontSide === 'right') { frontRatio = 1 - xRatio; sideRatio = yRatio; }
        const walkwayDistance = distanceToType(center, 'walkway');
        return {
          key: String(obj.cellKey || `freeform-seat-${index + 1}`),
          label: String(obj.label || `Seat ${index + 1}`),
          row: Number(obj.cellKey && state.cells[obj.cellKey]?.row) || index + 1,
          col: Number(obj.cellKey && state.cells[obj.cellKey]?.col) || 1,
          ruleX: center.x / referenceScale,
          ruleY: center.y / referenceScale,
          previewX: xRatio,
          previewY: yRatio,
          frontRatio,
          sideRatio,
          zoneIds: [...(obj.zoneIds || [])],
          anchorGroupIds: [...(obj.anchorGroupIds || [])],
          assignedStudentId: obj.assignedStudentId || null,
          manual: Boolean(obj.manual || obj.locked),
          edge: sideRatio <= .12 || sideRatio >= .88 || frontRatio <= .12 || frontRatio >= .88 || walkwayDistance <= 1.5,
          teacherDistance: distanceToType(center, 'teacher'),
          boardDistance: Math.min(distanceToType(center, 'board'), distanceToType(center, 'projector')),
          doorDistance: distanceToType(center, 'door'),
          windowDistance: distanceToType(center, 'window'),
          surface:obj.surface||'standard',nearAda: !!obj.accessible || distanceToType(center, 'ada') <= 1.5 || (obj.zoneIds || []).some(id => accessibleZoneIds.has(String(id))),
          tableRef:obj.tableRef||'',freeform: true
        };
      });
    }

    const teacherCells = Object.values(state.cells || {}).filter(cell => cell.type === 'teacher');
    const boardCells = Object.values(state.cells || {}).filter(cell => ['board','projector'].includes(cell.type));
    const doorCells = Object.values(state.cells || {}).filter(cell => cell.type === 'door');
    const windowCells = Object.values(state.cells || {}).filter(cell => cell.type === 'window');
    const adaCells = Object.values(state.cells || {}).filter(cell => cell.type === 'ada');
    const accessibleZoneIds = new Set((state.zones || []).filter(zone => /\b(ada|access|accessible|mobility)\b/i.test(String(zone.name || ''))).map(zone => String(zone.id)));
    return Object.entries(state.cells || {}).filter(([,cell]) => cell.type === 'seat').map(([key, cell]) => ({
      key,
      label: `Seat ${cell.row},${cell.col}`,
      row: Number(cell.row) || 1,
      col: Number(cell.col) || 1,
      ruleX: Number(cell.col) || 1,
      ruleY: Number(cell.row) || 1,
      previewX: (Number(cell.col) - .5) / Math.max(1, Number(state.cols)),
      previewY: (Number(cell.row) - .5) / Math.max(1, Number(state.rows)),
      frontRatio: (Number(cell.row) - 1) / Math.max(1, Number(state.rows) - 1),
      sideRatio: (Number(cell.col) - 1) / Math.max(1, Number(state.cols) - 1),
      zoneIds: [...(cell.zoneIds || [])],
      anchorGroupIds: [...(cell.anchorGroupIds || [])],
      assignedStudentId: cell.assignedStudentId || null,
      manual: Boolean(cell.manual),
      edge: Number(cell.row) === 1 || Number(cell.col) === 1 || Number(cell.row) === Number(state.rows) || Number(cell.col) === Number(state.cols) || isAisleSeat(cell),
      teacherDistance: teacherCells.length ? Math.min(...teacherCells.map(target => distance(cell, target))) : 999,
      boardDistance: boardCells.length ? Math.min(...boardCells.map(target => distance(cell, target))) : 999,
      doorDistance: doorCells.length ? Math.min(...doorCells.map(target => distance(cell, target))) : 999,
      windowDistance: windowCells.length ? Math.min(...windowCells.map(target => distance(cell, target))) : 999,
      surface:cell.surface||"standard",nearAda: !!cell.accessible || (adaCells.length ? Math.min(...adaCells.map(target => distance(cell, target))) <= 1.5 : false) || (cell.zoneIds || []).some(id => accessibleZoneIds.has(String(id))),
      freeform: false
    }));
  }
