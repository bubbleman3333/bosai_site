'use strict';
// 保存データ（komado.json）の形を最新にそろえる。壊れた項目や知らない値は既定値に戻し、
// 未来の版で増えた項目は消さずに残す。
// schemaVersion 1 … v0.1.0
const { PROJECT_COLORS } = require('./core');
const { idleTimer, DEFAULT_TIMER_SETTINGS } = require('./timer');

const CURRENT_SCHEMA = 1;

const DEFAULT_SETTINGS = Object.freeze({
  ...DEFAULT_TIMER_SETTINGS,
  customMin: 50,
  goalMin: 240, // 1 日の目標（分）
  theme: 'system', // 'system' | 'light' | 'dark'
  openAtLogin: false,
  shortcutToggle: 'CommandOrControl+Alt+Space',
  shortcutMini: 'CommandOrControl+Alt+M',
  miniVisible: true,
  miniSize: 150, // 小窓の直径（px）
  miniOpacity: 0.95,
  miniOnTop: true,
  miniX: -1, // -1 = 未設定（右下の隅に出す）
  miniY: -1,
  notifyBreak: true,
  notifyFocus: true,
  stretch: true,
  dimOnBreak: false,
  dimLevel: 0.35,
  showOnBreak: false, // 休憩になったらメイン画面（ストレッチの提案）を出す
  sound: 'none', // 'none' | 'rain' | 'cafe' | 'white' | 'brown'
  soundVolume: 0.4,
  soundOnlyFocus: true,
  currency: '円',
  onboarded: false,
});

const ENUMS = { theme: ['system', 'light', 'dark'], sound: ['none', 'rain', 'cafe', 'white', 'brown'] };
const RANGES = {
  focusMin: [1, 180], shortMin: [1, 60], longMin: [1, 120], longEvery: [1, 12], customMin: [1, 600], goalMin: [0, 1440],
  miniSize: [90, 300], miniOpacity: [0.3, 1], dimLevel: [0.05, 0.8], soundVolume: [0, 1],
};

const DEFAULT_LICENSE = Object.freeze({ key: '', status: 'none', lastOkAt: 0, lastCheckAt: 0, email: '', message: '' });

function defaults() {
  return {
    schemaVersion: CURRENT_SCHEMA,
    projects: [{ id: 'p-default', name: 'いつもの作業', color: PROJECT_COLORS[0], rate: 0, archived: false }],
    tasks: [],
    sessions: [],
    currentTaskId: '',
    timer: idleTimer(),
    settings: { ...DEFAULT_SETTINGS },
    license: { ...DEFAULT_LICENSE },
  };
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const str = (v, d = '') => (typeof v === 'string' ? v : d);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function migrateProject(p, i) {
  if (!isObj(p) || typeof p.id !== 'string' || !p.id) return null;
  return {
    ...p, id: p.id, name: str(p.name).trim() || `プロジェクト${i + 1}`,
    color: COLOR_RE.test(p.color) ? p.color : PROJECT_COLORS[i % PROJECT_COLORS.length],
    rate: Math.max(0, num(p.rate)), archived: !!p.archived,
  };
}

function migrateTask(t) {
  if (!isObj(t) || typeof t.id !== 'string' || !t.id) return null;
  return {
    ...t, id: t.id, title: str(t.title).trim() || '（名前なし）', projectId: str(t.projectId), estimateMin: Math.max(0, num(t.estimateMin)),
    notes: str(t.notes), done: !!t.done, doneAt: num(t.doneAt), createdAt: num(t.createdAt), order: num(t.order),
  };
}

function migrateSession(s) {
  if (!isObj(s) || !Number.isFinite(s.end) || !Number.isFinite(s.durationMs) || s.durationMs <= 0) return null;
  const out = { ...s, id: str(s.id) || `s${s.end.toString(36)}`, taskId: str(s.taskId), start: num(s.start, s.end - s.durationMs), end: s.end, durationMs: s.durationMs, mode: ['pomodoro', 'free', 'stopwatch'].includes(s.mode) ? s.mode : 'pomodoro', completed: !!s.completed };
  if (typeof s.projectId === 'string') out.projectId = s.projectId;
  return out;
}

function migrateTimer(t, settings) {
  const base = idleTimer({ customMin: settings.customMin, durationMs: settings.focusMin * 60_000 });
  if (!isObj(t)) return base;
  const ok = ['idle', 'running', 'paused'].includes(t.status) && ['pomodoro', 'free', 'stopwatch'].includes(t.mode) && ['focus', 'short', 'long'].includes(t.phase);
  if (!ok) return base;
  return {
    ...base, status: t.status, mode: t.mode, phase: t.phase, durationMs: Math.max(0, num(t.durationMs)), elapsedBefore: Math.max(0, num(t.elapsedBefore)),
    runStartedAt: num(t.runStartedAt), startedAt: num(t.startedAt), cycle: Math.max(0, Math.floor(num(t.cycle))), taskId: str(t.taskId), customMin: clamp(num(t.customMin, 50), RANGES.customMin),
  };
}

function migrateSettings(s) {
  const out = { ...DEFAULT_SETTINGS };
  if (!isObj(s)) return out;
  for (const [k, d] of Object.entries(DEFAULT_SETTINGS)) {
    if (typeof s[k] === typeof d && (typeof d !== 'number' || Number.isFinite(s[k]))) out[k] = s[k];
  }
  for (const [k, vals] of Object.entries(ENUMS)) if (!vals.includes(out[k])) out[k] = DEFAULT_SETTINGS[k];
  for (const [k, r] of Object.entries(RANGES)) out[k] = clamp(out[k], r);
  for (const k of ['focusMin', 'shortMin', 'longMin', 'longEvery', 'customMin', 'goalMin']) out[k] = Math.round(out[k]);
  return out;
}

/** どの版のデータでも最新の形にして返す。元のオブジェクトは変更しない。 */
function migrate(raw) {
  const base = defaults();
  if (!isObj(raw)) return base;
  const from = Number.isInteger(raw.schemaVersion) ? raw.schemaVersion : 0;
  const out = { ...base };
  out.settings = migrateSettings(raw.settings);
  if (Array.isArray(raw.projects)) {
    const seen = new Set();
    out.projects = raw.projects.map(migrateProject).filter((p) => p && !seen.has(p.id) && seen.add(p.id));
  }
  out.tasks = Array.isArray(raw.tasks) ? raw.tasks.map(migrateTask).filter(Boolean) : [];
  out.sessions = Array.isArray(raw.sessions) ? raw.sessions.map(migrateSession).filter(Boolean).sort((a, b) => a.end - b.end) : [];
  out.currentTaskId = out.tasks.some((t) => t.id === raw.currentTaskId) ? raw.currentTaskId : '';
  out.timer = migrateTimer(raw.timer, out.settings);
  const lic = isObj(raw.license) ? raw.license : {};
  out.license = {
    ...DEFAULT_LICENSE,
    key: str(lic.key), status: ['active', 'invalid', 'none'].includes(lic.status) ? lic.status : 'none',
    lastOkAt: num(lic.lastOkAt), lastCheckAt: num(lic.lastCheckAt), email: str(lic.email), message: str(lic.message),
  };
  // 知らない項目（未来の版のもの）は残しておく
  for (const [k, v] of Object.entries(raw)) if (!(k in out)) out[k] = v;
  out.schemaVersion = Math.max(CURRENT_SCHEMA, from);
  return out;
}

function needsMigration(raw) {
  return !isObj(raw) || raw.schemaVersion !== CURRENT_SCHEMA;
}

/** バックアップ（JSON）として読み込めるものか。Komado の形でなければ理由を返す。 */
function validateBackup(raw) {
  if (!isObj(raw)) return 'JSON の形が違います';
  if (raw.app !== 'komado' && !('sessions' in raw && 'tasks' in raw)) return 'Komado のバックアップではありません';
  const data = isObj(raw.data) ? raw.data : raw;
  if (!Array.isArray(data.sessions) || !Array.isArray(data.tasks)) return '記録かタスクが見つかりません';
  return '';
}

module.exports = { CURRENT_SCHEMA, DEFAULT_SETTINGS, DEFAULT_LICENSE, RANGES, defaults, migrate, migrateSettings, needsMigration, validateBackup };
