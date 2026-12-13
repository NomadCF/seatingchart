// Derive the overview from the current room, never from hidden counters or a stale grid mirror.
const PlannerWorkspace = (() => {
  function snapshot() {
    const freeform = state.layoutMode === 'freeform';
    const objects = freeform ? state.freeformLayout?.objects || [] : Object.values(state.cells || {});
    const seats = objects.filter(item => item.type === 'seat').map(item => {
      if (!freeform || item.assignedStudentId) return item;
      return { ...item, assignedStudentId: freeformSeatFallbackCell(item)?.assignedStudentId };
    });
    const active = seatingStudents();
    const assigned = new Set(seats.map(item => String(item.assignedStudentId || '')).filter(Boolean));
    const placedCount = active.filter(student => assigned.has(String(student.id))).length;
    const studentCount = state.students.length;
    const required = active.length;
    const seatCount = seats.length;
    const groupCount = state.groups.length;
    const rules = groupCount + state.students.filter(hasSeatingNeeds).length;
    const setupReady = studentCount > 0;
    const roomReady = setupReady && seatCount > 0 && seatCount >= required;
    const seatingReady = required > 0 && placedCount === required && roomReady;
    const reviewReady = seatingReady && !document.querySelector('#ruleReport .violation, #ruleReport .warningbox');
    const percent = 25 * [setupReady, roomReady, seatingReady, reviewReady].filter(Boolean).length;
    return { studentCount, seatCount, placedCount, required, groupCount, zoneCount: state.zones.length,
      rules, setupReady, roomReady, seatingReady, reviewReady, percent, freeform, seats };
  }

  function recommendation(data) {
    if (!data.studentCount) return ['Start with your roster', 'Add a student or bring in a class list. You can change the room at any time.', 'Add student', 'setup'];
    if (!data.required) return ['No students to seat today', 'Check attendance or return to the regular class list.', 'Open seating', 'seating'];
    if (!data.roomReady) {
      const missing = data.required - data.seatCount;
      return ['Make room for your class', 'Add ' + missing + ' more seat' + (missing === 1 ? '' : 's') + ' for the active roster.', 'Design room', 'room'];
    }
    if (!data.seatingReady) return ['Arrange your class', data.placedCount + ' of ' + data.required + (data.required === 1 ? ' student seated.' : ' active students seated.') + ' Place students yourself or generate a plan.', 'Seat students', 'seating'];
    if (!data.reviewReady) return ['Check your seating plan', 'Review the flagged items before you share the chart.', 'Review chart', 'review'];
    return ['Everyone has a seat', 'Check the chart, then choose which details to print or share.', 'Review chart', 'review'];
  }

  // A nameless seating map. Draw only numeric geometry so roster and note text never enter the preview.
  function drawRoom(canvas, data) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const desks = data.seats.map(seat => data.freeform
      ? [seat.x, seat.y, seat.w ?? seat.width ?? 70, seat.h ?? seat.height ?? 60, !!seat.assignedStudentId, seat.rotation]
      : [seat.col - 1, seat.row - 1, 1, 1, !!seat.assignedStudentId]);
    const room = state.freeformLayout?.canvas;
    const width = data.freeform ? Number(room?.width) || 1 : state.cols;
    const height = data.freeform ? Number(room?.height) || 1 : state.rows;
    const scale = Math.min(560 / width, 316 / height);
    ctx.save();
    ctx.translate((canvas.width - width * scale) / 2, (canvas.height - height * scale) / 2);
    ctx.scale(scale, scale);
    if (data.freeform) {
      // No labels, names, notes or photos are copied to the dashboard.
      const colors={carpet:'#9cd8c8',board:'#42686b',table:'#f1ca90',teacher:'#ceb281',station:'#398f96',wall:'#6f839e'};
      for(const o of state.freeformLayout.objects){
        if(o.type==='seat'||o.type==='empty')continue;
        ctx.save();
        ctx.translate(o.x+o.width/2,o.y+o.height/2);
        ctx.rotate(o.rotation*Math.PI/180);
        ctx.fillStyle=colors[o.type]||'#b2c5dc';
        ctx.beginPath();ctx.roundRect(-o.width/2,-o.height/2,o.width,o.height,10);ctx.fill();
        ctx.restore();
      }
    }
    for (const [x, y, w, h, taken, turn] of desks) {
      if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) continue;
      ctx.save();
      ctx.translate(x+w/2,y+h/2);
      ctx.rotate((turn||0)*Math.PI/180);
      ctx.translate(-x-w/2,-y-h/2);
      const radius = Math.min(w, h) * .11;
      ctx.fillStyle = taken ? '#0c9d89' : '#9fb5e0';
      ctx.beginPath();
      ctx.roundRect(x+w*.28, y+h*.54, w*.44, h*.36, radius);
      ctx.fill();
      ctx.fillStyle = taken ? '#36ceb1' : '#fff';
      ctx.strokeStyle = taken ? '#087c72' : '#91aada';
      ctx.lineWidth = 1.8 / scale;
      ctx.beginPath();
      ctx.roundRect(x+w*.11, y+h*.08, w*.78, h*.57, radius);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function mount(panel, icon, navigate) {
    const actions = [
      ['review', 'Groups & rules', 'Keep students together or apart', 'rules'],
      ['setup', 'Student needs', 'Set individual seating preferences', 'requirements'],
      ['room', 'Room zones', 'Define areas such as the front row', 'zones'],
      ['share', 'Reuse a class', 'Bring forward a roster, room or rules', 'rollover']
    ];
    panel.innerHTML = `
      <div class="v4-dashboard-header studio-summary">
        <div class="studio-intro">
          <span class="studio-label" id="studioStep"></span>
          <h2 id="studioTitle"></h2><p id="studioHint"></p>
          <div class="studio-buttons">
            <button type="button" id="studioNext"></button>
            <button type="button" class="secondary" data-studio-section="import">${icon('save')} Import roster</button>
          </div>
        </div>
        <button type="button" class="studio-map" id="studioRoom" aria-label="Open Room Design">
          <span><b id="studioRoomType"></b>${icon('arrow')}</span>
          <canvas id="studioDesks" width="600" height="348" aria-hidden="true"></canvas>
          <span id="studioCapacity"></span>
        </button>
      </div>
      <div class="studio-metrics">
        ${[['Students','Students','students'], ['Seats','Seats','room'], ['Rules','Groups & needs','rules'], ['Zones','Zones','zones']].map(([id,title,target]) =>
          `<button type="button" data-studio-section="${target}"><strong id="v4Setup${id}">0</strong><span>${title}</span>${icon('chevron')}</button>`).join('')}
      </div>
      <div class="studio-links"><h3 class="studio-subtitle">Customize your plan</h3>
        <button type="button" class="secondary" id="studioTeams">Split into groups</button>
        <button type="button" id="studioDesign">Room studio ${icon('arrow')}</button>
      </div>
      <div class="studio-tools">${actions.map(([symbol,name,detail,target]) =>
        `<button type="button" data-studio-section="${target}"><i>${icon(symbol)}</i><span><b>${name}</b><small>${detail}</small></span>${icon('chevron')}</button>`).join('')}
      </div>`;
    panel.querySelector('#studioTeams').onclick = TeamBuilder.open;
    panel.querySelector('#studioDesign').onclick = RoomStudio.open;
    panel.querySelector('#studioRoom').onclick = () => navigate('room');
    panel.querySelector('#studioNext').onclick = () => {
      const target = recommendation(snapshot())[3];
      if (target === 'setup') ProductExperience.runAction('focus-add-student');
      else navigate(target);
    };
    panel.addEventListener('click', event => {
      const section = event.target.closest('[data-studio-section]')?.dataset.studioSection;
      if (!section) return;
      if (section === 'room') return navigate('room');
      if (section === 'rollover') return ProductExperience.runAction('class-tools');
      ClassSetupWorkspaceV54.setSection(section);
      document.getElementById('classSetupTitle')?.focus({ preventScroll: true });
    });
  }

  function update(data) {
    const panel = document.getElementById('v4SetupDashboard');
    if (!panel) return;
    const [title, hint, action] = recommendation(data);
    const fields = {
      studioTitle: title, studioHint: hint, studioNext: action,
      studioStep: 'Plan progress · ' + data.percent + '%',
      studioRoomType: data.freeform ? 'Freeform seating' : state.rows + ' × ' + state.cols + ' grid',
      studioCapacity: data.seatCount + (data.seatCount === 1 ? ' seat  ·  ' : ' seats  ·  ') + data.placedCount + ' seated',
      v4SetupStudents: data.studentCount, v4SetupSeats: data.seatCount, v4SetupRules: data.rules, v4SetupZones: data.zoneCount
    };
    for (const [key,value] of Object.entries(fields)) {
      const field = document.getElementById(key);
      if (field && field.textContent !== String(value)) field.textContent = value;
    }
    const canvas = panel.querySelector('canvas');
    if (uiState.pageLocked || document.body.dataset.collabRoom === 'none') {
      canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
      canvas.parentNode.hidden = true;
    } else {
      canvas.parentNode.hidden = false;
      drawRoom(canvas, data);
    }
  }
  return Object.freeze({ snapshot, mount, update });
})();
