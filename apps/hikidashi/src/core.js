'use strict';
// DOM にも Electron にも依存しない純粋ロジック（単体テストの対象）。

const FREE_HISTORY_LIMIT = 50;
const PRO_HISTORY_LIMIT = 1000;
const FREE_TEMPLATE_LIMIT = 5;
const MAX_TEXT_LENGTH = 100_000;

/** 履歴の先頭に text を足す。同じ文字列は先頭に移すだけ。ピン留めは上限で消さない。 */
function addToHistory(history, text, { limit = FREE_HISTORY_LIMIT, now = Date.now() } = {}) {
  if (typeof text !== 'string') return history;
  if (text.trim() === '' || text.length > MAX_TEXT_LENGTH) return history;
  const existing = history.find((h) => h.text === text);
  const rest = history.filter((h) => h.text !== text);
  const item = existing ? { ...existing, at: now } : { id: makeId(now), text, at: now, pinned: false };
  const next = [item, ...rest];
  return trimHistory(next, limit);
}

/** ピン留めを残しつつ、ピン留め以外を新しい順に limit 件まで残す。 */
function trimHistory(history, limit) {
  let unpinned = 0;
  return history.filter((h) => h.pinned || ++unpinned <= limit);
}

function togglePin(history, id) {
  return history.map((h) => (h.id === id ? { ...h, pinned: !h.pinned } : h));
}

function removeItem(list, id) {
  return list.filter((h) => h.id !== id);
}

/** 空白区切りの全語を含むものだけ。全角・半角、大文字・小文字の違いは無視する。 */
function search(items, query, field = 'text') {
  const words = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  return items.filter((it) => {
    const hay = normalizeForSearch([it[field], it.name].filter(Boolean).join(' '));
    return words.every((w) => hay.includes(w));
  });
}

function normalizeForSearch(s) {
  return toHalfWidth(String(s ?? '')).toLowerCase();
}

/** 全角英数字・記号・スペースを半角にする（カタカナはそのまま）。 */
function toHalfWidth(s) {
  return String(s)
    .replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/　/g, ' ');
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
const pad = (n) => String(n).padStart(2, '0');

/** テンプレート中の {入力:ラベル} を出てきた順に重複なしで返す。 */
function templateInputs(body) {
  const labels = [];
  for (const m of String(body).matchAll(/\{入力[:：]([^{}]+)\}/g)) {
    const label = m[1].trim();
    if (label && !labels.includes(label)) labels.push(label);
  }
  return labels;
}

/**
 * 変数を展開する。
 * {日付} 2026/12/01 ・ {時刻} 09:05 ・ {曜日} 火 ・ {年} {月} {日}
 * {クリップボード} 直前にコピーした文字 ・ {入力:相手の名前} 使うときに入力
 * 知らない {…} はそのまま残す。
 */
function expandTemplate(body, { now = new Date(), clipboard = '', inputs = {} } = {}) {
  const vars = {
    日付: `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())}`,
    時刻: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    曜日: WEEKDAYS[now.getDay()],
    年: String(now.getFullYear()),
    月: String(now.getMonth() + 1),
    日: String(now.getDate()),
    クリップボード: clipboard,
  };
  return String(body).replace(/\{([^{}]+)\}/g, (all, key) => {
    const k = key.trim();
    const input = k.match(/^入力[:：](.+)$/);
    if (input) return inputs[input[1].trim()] ?? '';
    return Object.prototype.hasOwnProperty.call(vars, k) ? vars[k] : all;
  });
}

function makeId(now = Date.now()) {
  return now.toString(36) + Math.random().toString(36).slice(2, 8);
}

function canAddTemplate(templates, pro) {
  return pro || templates.length < FREE_TEMPLATE_LIMIT;
}

function historyLimit(pro) {
  return pro ? PRO_HISTORY_LIMIT : FREE_HISTORY_LIMIT;
}

const DEFAULT_TEMPLATES = [
  { id: 'tpl-thanks', name: 'お礼（メール）', body: '{入力:相手の名前} 様\n\nお世話になっております。\n本日はありがとうございました。\n引き続きよろしくお願いいたします。' },
  { id: 'tpl-date', name: '今日の日付', body: '{日付}（{曜日}）' },
  { id: 'tpl-receipt', name: '受付しました', body: '{入力:相手の名前} 様\n\nお問い合わせありがとうございます。{日付} {時刻} に受け付けました。\n担当より改めてご連絡いたします。' },
];

const api = {
  FREE_HISTORY_LIMIT, PRO_HISTORY_LIMIT, FREE_TEMPLATE_LIMIT, MAX_TEXT_LENGTH, DEFAULT_TEMPLATES,
  addToHistory, trimHistory, togglePin, removeItem, search, toHalfWidth, normalizeForSearch,
  templateInputs, expandTemplate, makeId, canAddTemplate, historyLimit,
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
else globalThis.HikidashiCore = api;
