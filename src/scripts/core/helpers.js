const keyOf = (row, col) => `${row}-${col}`;
function secureRandomToken(byteLength = 16) {
  const size = Math.max(8, Math.min(64, Number(byteLength) || 16));
  if (!window.crypto?.getRandomValues) throw new Error('Secure random-number generation is required by this browser.');
  const bytes = window.crypto.getRandomValues(new Uint8Array(size));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}
const uid = (prefix) => `${prefix}-${window.crypto?.randomUUID?.() || secureRandomToken(16)}`;
// Non-security record identifiers retain their legacy fallback when secure IDs are unavailable.
function makeRecordId(prefix) {
  try { return uid(prefix); } catch (_) {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  }
}
const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#039;', '"':'&quot;' }[ch]));
const cssEscape = (value) => (window.CSS && typeof window.CSS.escape === 'function') ? window.CSS.escape(String(value)) : String(value ?? '').replace(/[^a-zA-Z0-9_-]/g, '\\$&');
const GROUP_COLORS = ['#2f6fed', '#e11d48', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#db2777', '#65a30d', '#ea580c', '#475569'];
const THEME_OPTIONS = ['default'];
const defaultGroupColor = (index = 0) => GROUP_COLORS[Math.abs(index) % GROUP_COLORS.length];
const safeColor = (value, fallback = '#2f6fed') => /^#[0-9a-fA-F]{6}$/.test(String(value || '')) ? String(value) : fallback;
const finiteNumber = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const clampNumber = (value, min, max, fallback = min) => Math.max(min, Math.min(max, finiteNumber(value, fallback)));
const asArray = value => Array.isArray(value) ? value : [];
const isoTimestamp = () => new Date().toISOString();
const showPlannerDialog = id => el(id)?.classList.add('show');
const hidePlannerDialog = id => el(id)?.classList.remove('show');
const currentRoomLayout = () => state.freeformLayout && typeof state.freeformLayout === 'object' ? state.freeformLayout : null;
const roomObjectCenter = object => ({
  x:finiteNumber(object?.x) + finiteNumber(object?.width,1) / 2,
  y:finiteNumber(object?.y) + finiteNumber(object?.height,1) / 2
});

function onNextFrame(callback) {
  let frame = 0;
  return () => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; callback(); });
  };
}

// A room may also carry a cell mirror for older saves. Resolve each student once.
function planAssignmentMap(plan, useKeys=false) {
  const result=new Map();
  for(const [key,cell] of Object.entries(plan?.cells || {})){
    if(cell?.assignedStudentId && (!useKeys || cell.type==='seat'))
      result.set(String(cell.assignedStudentId),useKeys?'grid:'+key:'Desk '+key);
  }
  if(plan?.layoutMode!=='grid'){
    for(const item of asArray(plan?.freeformLayout?.objects)){
      if(item.type==='seat' && item.assignedStudentId)
        result.set(String(item.assignedStudentId),useKeys?'freeform:'+item.id:'Seat '+item.id);
    }
  }
  return result;
}

function onClassChange(refresh, beforeChange) {
  document.addEventListener('change',event=>{
    if(!event.target?.matches?.('#cpClass,#classSelect,[data-class-id]'))return;
    beforeChange?.();
    setTimeout(refresh,0);
  },true);
}
