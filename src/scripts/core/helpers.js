const keyOf = (row, col) => `${row}-${col}`;
function secureRandomToken(byteLength = 16) {
  const size = Math.max(8, Math.min(64, Number(byteLength) || 16));
  if (!window.crypto?.getRandomValues) throw new Error('Secure random-number generation is required by this browser.');
  const bytes = window.crypto.getRandomValues(new Uint8Array(size));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}
const uid = (prefix) => `${prefix}-${window.crypto?.randomUUID?.() || secureRandomToken(16)}`;
const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#039;', '"':'&quot;' }[ch]));
const cssEscape = (value) => (window.CSS && typeof window.CSS.escape === 'function') ? window.CSS.escape(String(value)) : String(value ?? '').replace(/[^a-zA-Z0-9_-]/g, '\\$&');
const GROUP_COLORS = ['#2f6fed', '#e11d48', '#16a34a', '#f59e0b', '#7c3aed', '#0891b2', '#db2777', '#65a30d', '#ea580c', '#475569'];
const THEME_OPTIONS = ['default'];
const defaultGroupColor = (index = 0) => GROUP_COLORS[Math.abs(index) % GROUP_COLORS.length];
const safeColor = (value, fallback = '#2f6fed') => /^#[0-9a-fA-F]{6}$/.test(String(value || '')) ? String(value) : fallback;
const clampNumber = (value, min, max) => { const numeric = Number(value); return Math.max(min, Math.min(max, Number.isFinite(numeric) ? numeric : min)); };
