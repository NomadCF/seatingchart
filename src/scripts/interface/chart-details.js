function loadChartDetailsIntoSettings() {
  const meta = normalizeChartMeta(state.chartMeta);
  if (el('chartTitleInput')) el('chartTitleInput').value = meta.title || '';
  if (el('chartDateInput')) el('chartDateInput').value = meta.date || '';
  if (el('chartPeriodInput')) el('chartPeriodInput').value = meta.period || '';
  if (el('chartRoomInput')) el('chartRoomInput').value = meta.room || '';
  if (el('chartTeacherInput')) el('chartTeacherInput').value = meta.teacher || '';
}

function saveChartDetailsFromSettings() {
  state.chartMeta = normalizeChartMeta({
    title: el('chartTitleInput')?.value || '',
    date: el('chartDateInput')?.value || '',
    period: el('chartPeriodInput')?.value || '',
    room: el('chartRoomInput')?.value || '',
    teacher: el('chartTeacherInput')?.value || ''
  });
  persistActiveClass();
  renderGrid();
  setLiveStatusMessage('Seating chart details saved.');
}

