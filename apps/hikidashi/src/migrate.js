'use strict';
// 保存データ（hikidashi.json）の形を最新にそろえる。古い形のデータも壊さずに引き継ぐ。
// schemaVersion 1 … v0.1.x（履歴は文字だけ、settings.pro）
// schemaVersion 2 … v0.2.0（画像の履歴・ピン留めのフォルダ・定型文のフォルダと使用回数・ライセンス・各種設定）
const { DEFAULT_TEMPLATES } = require('./core');

const CURRENT_SCHEMA = 2;

const DEFAULT_SETTINGS = Object.freeze({
  shortcut: 'CommandOrControl+Shift+V',
  halfWidthOnCopy: false,
  paused: false,
  autoPaste: false,
  numberKeys: true,
  showPreview: true,
  windowPosition: 'cursor', // 'cursor' | 'center'
  theme: 'system', // 'system' | 'light' | 'dark'
  openAtLogin: false,
  recordImages: true,
  retentionDays: 0, // 0 = 無期限
  skipConcealed: true, // パスワード管理アプリが「記録しないで」と印を付けたもの
  skipCardNumbers: true,
  skipPasswordLike: false,
  excludePatterns: '',
  excludeApps: '',
  templateSort: 'manual', // 'manual' | 'frequent'
  onboarded: false,
  launched: false,
});

const DEFAULT_LICENSE = Object.freeze({ key: '', status: 'none', lastOkAt: 0, lastCheckAt: 0, email: '', message: '' });

function defaults() {
  return {
    schemaVersion: CURRENT_SCHEMA,
    history: [],
    templates: structuredClone(DEFAULT_TEMPLATES).map((t) => ({ ...t, uses: 0, lastUsed: 0, counter: 0 })),
    settings: { ...DEFAULT_SETTINGS },
    license: { ...DEFAULT_LICENSE },
  };
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const str = (v, d = '') => (typeof v === 'string' ? v : d);
const num = (v, d = 0) => (Number.isFinite(v) ? v : d);

function migrateHistoryItem(h) {
  if (!isObj(h)) return null;
  if (h.type === 'image') {
    if (typeof h.file !== 'string' || typeof h.hash !== 'string') return null;
    return { id: str(h.id) || makeLegacyId(h), type: 'image', text: '', at: num(h.at), pinned: !!h.pinned, folder: str(h.folder), hash: h.hash, width: num(h.width), height: num(h.height), file: h.file, thumb: str(h.thumb) };
  }
  if (typeof h.text !== 'string') return null;
  return { ...h, id: str(h.id) || makeLegacyId(h), type: 'text', text: h.text, at: num(h.at), pinned: !!h.pinned, folder: h.pinned ? str(h.folder) : '' };
}

function migrateTemplate(t) {
  if (!isObj(t) || typeof t.body !== 'string') return null;
  return { ...t, id: str(t.id) || makeLegacyId(t), name: str(t.name, '（名前なし）') || '（名前なし）', body: t.body, folder: str(t.folder), uses: num(t.uses), lastUsed: num(t.lastUsed), counter: num(t.counter) };
}

let legacySeq = 0;
function makeLegacyId(x) {
  return `m${(x.at || Date.now()).toString(36)}${(legacySeq++).toString(36)}`;
}

/**
 * どの版のデータでも最新の形にして返す。元のオブジェクトは変更しない。
 * 新しすぎる版（未来のアプリで保存したもの）も、分かる項目だけ読み込む。
 */
function migrate(raw) {
  const base = defaults();
  if (!isObj(raw)) return base;
  const from = Number.isInteger(raw.schemaVersion) ? raw.schemaVersion : 1;
  const out = { ...base };
  out.history = Array.isArray(raw.history) ? raw.history.map(migrateHistoryItem).filter(Boolean) : [];
  out.templates = Array.isArray(raw.templates) ? raw.templates.map(migrateTemplate).filter(Boolean) : base.templates;

  const s = isObj(raw.settings) ? raw.settings : {};
  const settings = { ...DEFAULT_SETTINGS };
  for (const [k, d] of Object.entries(DEFAULT_SETTINGS)) {
    if (typeof s[k] === typeof d) settings[k] = s[k];
  }
  if (!['cursor', 'center'].includes(settings.windowPosition)) settings.windowPosition = DEFAULT_SETTINGS.windowPosition;
  if (!['system', 'light', 'dark'].includes(settings.theme)) settings.theme = 'system';
  if (!['manual', 'frequent'].includes(settings.templateSort)) settings.templateSort = 'manual';
  if (!settings.shortcut.trim()) settings.shortcut = DEFAULT_SETTINGS.shortcut;
  out.settings = settings;

  const lic = isObj(raw.license) ? raw.license : {};
  out.license = {
    ...DEFAULT_LICENSE,
    key: str(lic.key), status: ['active', 'invalid', 'none'].includes(lic.status) ? lic.status : 'none',
    lastOkAt: num(lic.lastOkAt), lastCheckAt: num(lic.lastCheckAt), email: str(lic.email), message: str(lic.message),
  };
  // v1 の settings.pro は画面から変えられない内部フラグだったので引き継がない（ライセンスで判定する）

  // 知らない項目（未来の版のもの）は残しておく
  for (const [k, v] of Object.entries(raw)) if (!(k in out)) out[k] = v;
  out.schemaVersion = Math.max(CURRENT_SCHEMA, from);
  return out;
}

function needsMigration(raw) {
  return !isObj(raw) || raw.schemaVersion !== CURRENT_SCHEMA;
}

module.exports = { CURRENT_SCHEMA, DEFAULT_SETTINGS, DEFAULT_LICENSE, defaults, migrate, needsMigration };
