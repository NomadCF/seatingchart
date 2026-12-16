  function cellAt(row, col) {
    return state.cells[keyOf(row, col)] || null;
  }

  function isAisleSeat(cell) {
    if (!cell) return false;
    if (Number(cell.col) === 1 || Number(cell.col) === Number(state.cols) || Number(cell.row) === 1 || Number(cell.row) === Number(state.rows)) return true;
    return [[-1,0],[1,0],[0,-1],[0,1]].some(([dr,dc]) => ['walkway','empty'].includes(cellAt(Number(cell.row)+dr, Number(cell.col)+dc)?.type));
  }

  function requirementScore(studentId, cell, details = null) {
    const student = getStudent(studentId);
    if (!student || !cell) return 0;
    const seats = currentRuleSeatDescriptors();
    const cellKey = Object.keys(state.cells).find(key=>state.cells[key]===cell);
    const seat = seats.find(item => item.key === cellKey);
    if (!seat) return 0;
    const seatsByStudent = new Map(seats.filter(s => s.assignedStudentId).map(s => [s.assignedStudentId,s]));
    const r = effectiveStudentRequirements(student);
    const context = {requirements:r, seatsByStudent};
    const order = NeedPriority.order();
    const active = new Set(NeedPriority.misses(student, null, context));
    const missed = new Set(NeedPriority.misses(student, seat, context));
    const labels = new Map(NeedPriority.options);
    labels.set('side', r.side === 'left' ? 'Left side' : 'Right side');
    let score = 0;
    const add = (value, text, kind) => {
      score += value;
      if (details) details.push({value, text, kind});
    };
    // For this single-seat display, one bit per preference keeps the numeric
    // score in priority order. Required placements always outweigh all bits.
    const required = (ok, label) => add(ok ? 0 : 2 ** order.length,
      label + (ok ? ' requirement met.' : ' requirement unmet.'), ok ? 'good' : 'bad');
    if (r.front === 'require') required(seat.frontRatio <= .42, 'Front area');
    if (r.surface && r.surface !== 'any') required(seat.surface === r.surface, 'Desk height');
    if (r.ada) required(seat.nearAda, 'Accessible seating');
    if (r.excludedZoneIds.length) required(!r.excludedZoneIds.some(id => seat.zoneIds.includes(id)), 'Excluded zone');
    for (const id of r.minDistanceStudentIds) {
      const other = seatsByStudent.get(id);
      if (!other) continue;
      required(ruleSeatDistance(seat,other) >= 3 && !(seat.tableRef && seat.tableRef === other.tableRef),
        'Separation from ' + studentDisplay(getStudent(id)));
    }
    order.forEach((key, index) => {
      if (!active.has(key)) return;
      const label = 'Priority ' + (index + 1) + ' · ' + labels.get(key);
      const unmet = missed.has(key);
      const distance = {nearTeacher:seat.teacherDistance,awayDoor:seat.doorDistance,awayWindow:seat.windowDistance}[key];
      const unknown = distance === 999 || key === 'preferredStudentIds' && !r.preferredStudentIds.some(id => seatsByStudent.has(id));
      const outcome = unknown ? 'cannot be checked' : unmet ? 'unmet' : 'met';
      const proximity=key==='nearTeacher'&&!unknown?' · '+NeedPriority.teacherLabel(seat,seats):'';
      add(unmet ? 2 ** (order.length - index - 1) : 0, label + ' · ' + outcome + proximity, unmet || unknown ? 'warn' : 'good');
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
      // Preserve the chart's seat numbers in warnings even when the matching
      // algorithm visits the desks in a different physical order.
      const chartSeats=ClassroomEngine.seats(layout);
      const numbers=new Map(chartSeats.map((seat,i)=>[seat.id,i+1]));
      const seatObjects = freeformObjectsSorted(chartSeats);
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
          id: obj.id, key: String(obj.cellKey || `freeform-seat-${index + 1}`),
          label: String(obj.label || `Seat ${numbers.get(obj.id)}`),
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
          manual: ClassroomEngine.fixed(layout,obj),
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
