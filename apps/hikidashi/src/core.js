'use strict';
// DOM にも Electron にも依存しない純粋ロジック（単体テストの対象）。
// main プロセスでは require し、画面では <script> で読み込んで globalThis.HikidashiCore として使う。

const FREE_HISTORY_LIMIT = 50;
const PRO_HISTORY_LIMIT = 1000;
const FREE_IMAGE_LIMIT = 5;
const PRO_IMAGE_LIMIT = 100;
const FREE_TEMPLATE_LIMIT = 5;
const MAX_TEXT_LENGTH = 100_000;
const DAY_MS = 86_400_000;
const LICENSE_RECHECK_MS = DAY_MS; // 1 日に 1 回確認し直す
const LICENSE_GRACE_MS = 14 * DAY_MS; // 通信できなくても最後の確認から 14 日は Pro のまま

// ---------------------------------------------------------------- 履歴

/** 履歴の先頭に text を足す。同じ文字列は先頭に移すだけ。ピン留めは上限で消さない。 */
function addToHistory(history, text, { limit = FREE_HISTORY_LIMIT, now = Date.now(), source } = {}) {
  if (typeof text !== 'string') return history;
  if (text.trim() === '' || text.length > MAX_TEXT_LENGTH) return history;
  const existing = history.find((h) => h.type !== 'image' && h.text === text);
  const rest = history.filter((h) => h !== existing);
  const item = existing
    ? { ...existing, at: now }
    : { id: makeId(now), type: 'text', text, at: now, pinned: false, folder: '', ...(source ? { source } : {}) };
  return trimHistory([item, ...rest], limit);
}

/**
 * 画像を履歴に足す。image = { hash, width, height, file, thumb }。
 * 同じ画像（hash が同じ）は先頭へ移す。戻り値の removed は消えた画像（ファイルの後片付け用）。
 */
function addImageToHistory(history, image, { limit = FREE_HISTORY_LIMIT, imageLimit = FREE_IMAGE_LIMIT, now = Date.now() } = {}) {
  if (!image || !image.hash) return { history, removed: [] };
  const existing = history.find((h) => h.type === 'image' && h.hash === image.hash);
  const rest = history.filter((h) => h !== existing);
  const item = existing
    ? { ...existing, at: now }
    : { id: image.id || makeId(now), type: 'image', text: '', at: now, pinned: false, folder: '', hash: image.hash, width: image.width, height: image.height, file: image.file, thumb: image.thumb };
  const next = trimHistory([item, ...rest], limit, imageLimit);
  return { history: next, removed: [item, ...rest].filter((h) => !next.includes(h)), item };
}

/** ピン留めを残しつつ、ピン留め以外を新しい順に limit 件まで残す（画像は imageLimit 件まで）。 */
function trimHistory(history, limit, imageLimit = Infinity) {
  let unpinned = 0;
  let images = 0;
  return history.filter((h) => {
    if (h.pinned) return true;
    if (h.type === 'image' && ++images > imageLimit) return false;
    return ++unpinned <= limit;
  });
}

/** 保存期間（日）を過ぎたピン留め以外を消す。days が 0 以下なら無期限。 */
function pruneByAge(history, days, now = Date.now()) {
  if (!days || days <= 0) return history;
  const border = now - days * DAY_MS;
  const next = history.filter((h) => h.pinned || (h.at ?? 0) >= border);
  return next.length === history.length ? history : next;
}

function togglePin(history, id) {
  return history.map((h) => (h.id === id ? { ...h, pinned: !h.pinned, folder: h.pinned ? '' : h.folder || '' } : h));
}

/** ピン留めの項目をフォルダに入れる（ピン留めしていなければピン留めもする）。folder '' でフォルダから出す。 */
function setPinFolder(history, id, folder) {
  const f = cleanFolderName(folder);
  return history.map((h) => (h.id === id ? { ...h, pinned: true, folder: f } : h));
}

function cleanFolderName(name) {
  return String(name ?? '').replace(/[\r\n\t]/g, ' ').trim().slice(0, 40);
}

/** 項目に使われているフォルダ名を、出てきた順に重複なしで返す。 */
function folderNames(items) {
  const out = [];
  for (const it of items) if (it.folder && !out.includes(it.folder)) out.push(it.folder);
  return out;
}

function removeItem(list, id) {
  return list.filter((h) => h.id !== id);
}

/** 履歴の表示: ピン留めを上に。filter は 'all' | 'pinned' | 'images' | 'folder:名前'。 */
function filterHistory(history, filter = 'all') {
  let items = history;
  if (filter === 'pinned') items = history.filter((h) => h.pinned);
  else if (filter === 'images') items = history.filter((h) => h.type === 'image');
  else if (filter === 'text') items = history.filter((h) => h.type !== 'image');
  else if (typeof filter === 'string' && filter.startsWith('folder:')) {
    const f = filter.slice(7);
    items = history.filter((h) => h.pinned && h.folder === f);
  }
  return [...items.filter((h) => h.pinned), ...items.filter((h) => !h.pinned)];
}

// ---------------------------------------------------------------- 検索

/** 空白区切りの全語を含むものだけ。全角・半角、大文字・小文字の違いは無視する。 */
function search(items, query, field = 'text') {
  const words = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  return items.filter((it) => {
    const parts = [it[field], it.name, it.folder];
    if (it.type === 'image') parts.push('画像 image', `${it.width}x${it.height}`);
    const hay = normalizeForSearch(parts.filter(Boolean).join(' '));
    return words.every((w) => hay.includes(w));
  });
}

function normalizeForSearch(s) {
  return toHalfWidth(String(s ?? '')).toLowerCase();
}

// ---------------------------------------------------------------- 文字の変換

/** 全角英数字・記号・スペースを半角にする（カタカナはそのまま）。 */
function toHalfWidth(s) {
  return String(s)
    .replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/　/g, ' ');
}

/** 半角英数字・記号・スペースと半角カタカナを全角にする。 */
function toFullWidth(s) {
  return String(s)
    .replace(/[｡-ﾟ]+/g, (m) => m.normalize('NFKC'))
    .replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0))
    .replace(/ /g, '　');
}

function toKatakana(s) {
  return String(s).replace(/[ぁ-ゖゝゞ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

function toHiragana(s) {
  return String(s).replace(/[ァ-ヶヽヾ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

const CJK = /[　-ヿ㐀-鿿豈-﫿！-｠]/;

/** 改行を取って 1 行にする。日本語どうしの間は詰め、英語などの間は空白 1 つでつなぐ。 */
function joinLines(s) {
  const lines = String(s).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let out = '';
  for (const l of lines) {
    if (!out) out = l;
    else out += CJK.test(out.at(-1)) && CJK.test(l[0]) ? l : ' ' + l;
  }
  return out;
}

const TRANSFORMS = [
  { id: 'half', label: '半角にする（英数字・記号）', fn: toHalfWidth },
  { id: 'full', label: '全角にする（英数字・記号・半角カナ）', fn: toFullWidth },
  { id: 'upper', label: '大文字にする', fn: (s) => s.toUpperCase() },
  { id: 'lower', label: '小文字にする', fn: (s) => s.toLowerCase() },
  { id: 'oneline', label: '改行を削除して 1 行にする', fn: joinLines },
  { id: 'trim', label: '前後の空白を削除', fn: (s) => s.split(/\r?\n/).map((l) => l.trim()).join('\n').trim() },
  { id: 'blank', label: '空行を削除', fn: (s) => s.split(/\r?\n/).filter((l) => l.trim() !== '').join('\n') },
  { id: 'dquote', label: '"…" で囲む', fn: (s) => `"${s}"` },
  { id: 'kagi', label: '「…」で囲む', fn: (s) => `「${s}」` },
  { id: 'mailquote', label: '行頭に「> 」を付ける（メールの引用）', fn: (s) => s.split(/\r?\n/).map((l) => `> ${l}`).join('\n') },
  { id: 'katakana', label: 'カタカナにする', fn: toKatakana },
  { id: 'hiragana', label: 'ひらがなにする', fn: toHiragana },
];

function transformText(text, id) {
  const t = TRANSFORMS.find((x) => x.id === id);
  if (!t) throw new Error(`unknown transform: ${id}`);
  return t.fn(String(text));
}

// ---------------------------------------------------------------- 記録しないもの

function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

/** クレジットカード番号らしい（13〜19 桁、空白・ハイフン区切り可、チェックディジットが合う）。 */
function looksLikeCardNumber(s) {
  const t = toHalfWidth(String(s)).trim();
  if (!/^\d[\d -]{11,22}\d$/.test(t)) return false;
  const digits = t.replace(/[ -]/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  if (/^(\d)\1+$/.test(digits)) return false;
  return luhn(digits);
}

/** パスワードらしい（空白なし 8〜64 文字で、大文字・小文字・数字か記号が混ざる。URL・メール・UUID などは除く）。 */
function looksLikePassword(s) {
  const t = String(s);
  if (t.length < 8 || t.length > 64 || /\s/.test(t)) return false;
  if (/[^\x21-\x7e]/.test(t)) return false; // 日本語などが混ざるものは対象外
  if (/:\/\/|^www\./i.test(t)) return false;
  if (/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(t)) return false;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) return false;
  if (/^[A-Za-z]:\\|^[~.]?\//.test(t)) return false; // パス
  const upper = /[A-Z]/.test(t);
  const lower = /[a-z]/.test(t);
  const digit = /\d/.test(t);
  const symbol = /[^A-Za-z0-9]/.test(t);
  return upper && lower && (digit || symbol);
}

/**
 * 除外パターン（1 行に 1 つ）。/正規表現/フラグ の形は正規表現、それ以外は含んでいたら除外。
 * 書き方の誤った正規表現は無視する。
 */
function compileExcludePatterns(text) {
  const out = [];
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^\/(.+)\/([a-z]*)$/);
    if (m) {
      try { out.push(new RegExp(m[1], m[2].replace(/[gy]/g, ''))); } catch { /* 無視 */ }
    } else {
      const needle = normalizeForSearch(line);
      out.push({ test: (s) => normalizeForSearch(s).includes(needle) });
    }
  }
  return out;
}

/** 記録しない理由を返す（記録してよければ null）。 */
function skipReason(text, settings = {}) {
  if (settings.skipCardNumbers && looksLikeCardNumber(text)) return 'card';
  if (settings.skipPasswordLike && looksLikePassword(text)) return 'password';
  const patterns = compileExcludePatterns(settings.excludePatterns);
  if (patterns.some((p) => p.test(text))) return 'pattern';
  return null;
}

/** 前面のアプリ名が除外リスト（1 行に 1 つ、部分一致・大小文字無視）に入っているか。 */
function isExcludedApp(appName, listText) {
  if (!appName) return false;
  const name = normalizeForSearch(appName);
  return String(listText ?? '').split(/\r?\n/).map((l) => normalizeForSearch(l.trim())).filter(Boolean).some((l) => name.includes(l));
}

// ---------------------------------------------------------------- 定型文

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
const pad = (n, w = 2) => String(n).padStart(w, '0');

/** テンプレート中の {入力:ラベル} を出てきた順に重複なしで返す。 */
function templateInputs(body) {
  return templateFields(body).filter((f) => f.kind === 'input').map((f) => f.label);
}

/** 使うときに聞く欄: {入力:ラベル} と {選択:A|B|C}。出てきた順に重複なし。 */
function templateFields(body) {
  const fields = [];
  for (const m of String(body).matchAll(/\{(入力|選択)[:：]([^{}]+)\}/g)) {
    const label = m[2].trim();
    if (!label || fields.some((f) => f.key === `${m[1]}:${label}`)) continue;
    if (m[1] === '入力') fields.push({ kind: 'input', key: `入力:${label}`, label });
    else {
      const options = label.split(/[|｜]/).map((o) => o.trim()).filter(Boolean);
      if (options.length) fields.push({ kind: 'choice', key: `選択:${label}`, label: options.join(' / '), options });
    }
  }
  return fields;
}

function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function addMonths(d, n) {
  const x = new Date(d.getFullYear(), d.getMonth() + n, 1, d.getHours(), d.getMinutes(), d.getSeconds());
  const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
  x.setDate(Math.min(d.getDate(), last));
  return x;
}

/** 書式: YYYY YY MM M DD D HH H mm 曜。例: "M月D日(曜)" → 12月1日(火) */
function formatDate(d, fmt) {
  return fmt.replace(/YYYY|YY|MM|M|DD|D|HH|H|mm|曜/g, (t) => ({
    YYYY: String(d.getFullYear()), YY: pad(d.getFullYear() % 100), MM: pad(d.getMonth() + 1), M: String(d.getMonth() + 1),
    DD: pad(d.getDate()), D: String(d.getDate()), HH: pad(d.getHours()), H: String(d.getHours()), mm: pad(d.getMinutes()),
    曜: WEEKDAYS[d.getDay()],
  })[t]);
}

const UNIT_ALIASES = { 日: 'day', 週: 'week', 週間: 'week', か月: 'month', ヶ月: 'month', ヵ月: 'month', カ月: 'month', ケ月: 'month', 箇月: 'month', 年: 'year' };

/** 日付の式を Date にする（分からなければ null）。週は月曜はじまり。 */
function resolveDate(expr, now) {
  const today = new Date(now);
  const simple = { 今日: 0, 本日: 0, 明日: 1, あした: 1, 明後日: 2, あさって: 2, 昨日: -1, きのう: -1, 一昨日: -2, おととい: -2 };
  if (expr === '日付') return today;
  if (Object.prototype.hasOwnProperty.call(simple, expr)) return addDays(today, simple[expr]);
  let m = expr.match(/^日付\s*([+\-＋－])\s*(\d+)\s*(日|週間|週|か月|ヶ月|ヵ月|カ月|ケ月|箇月|年)?$/);
  if (m) {
    const n = Number(m[2]) * (m[1] === '-' || m[1] === '－' ? -1 : 1);
    const unit = UNIT_ALIASES[m[3] || '日'];
    if (unit === 'day') return addDays(today, n);
    if (unit === 'week') return addDays(today, n * 7);
    if (unit === 'month') return addMonths(today, n);
    return addMonths(today, n * 12);
  }
  m = expr.match(/^(今週|来週|再来週|先週)の?([日月火水木金土])(曜日?)?$/);
  if (m) {
    const weeks = { 先週: -1, 今週: 0, 来週: 1, 再来週: 2 }[m[1]];
    const mondayOffset = (today.getDay() + 6) % 7;
    const target = (WEEKDAYS.indexOf(m[2]) + 6) % 7; // 月=0 … 日=6
    return addDays(today, -mondayOffset + weeks * 7 + target);
  }
  m = expr.match(/^次の([日月火水木金土])(曜日?)?$/);
  if (m) {
    let diff = (WEEKDAYS.indexOf(m[1]) - today.getDay() + 7) % 7;
    if (diff === 0) diff = 7;
    return addDays(today, diff);
  }
  m = expr.match(/^(先|今|来|再来)?月(末|初)$/);
  if (m) {
    const months = { 先: -1, 今: 0, 来: 1, 再来: 2 }[m[1] || '今'];
    const base = new Date(today.getFullYear(), today.getMonth() + months, 1, today.getHours(), today.getMinutes());
    return m[2] === '初' ? base : new Date(base.getFullYear(), base.getMonth() + 1, 0, base.getHours(), base.getMinutes());
  }
  return null;
}

/** 時刻の式を Date にする（分からなければ null）。 */
function resolveTime(expr, now) {
  if (expr === '時刻' || expr === '今') return new Date(now);
  const m = expr.match(/^時刻\s*([+\-＋－])\s*(\d+)\s*(時間|分)$/);
  if (!m) return null;
  const n = Number(m[2]) * (m[1] === '-' || m[1] === '－' ? -1 : 1);
  return new Date(now.getTime() + n * (m[3] === '時間' ? 3_600_000 : 60_000));
}

/**
 * 変数を展開する。
 * {日付} {時刻} {曜日} {年} {月} {日} {クリップボード}
 * {明日} {明後日} {昨日} {来週の月曜} {今週の金曜} {次の水曜} {月末} {来月初}
 * {日付+3日} {日付-1週} {日付+1か月} {時刻+1時間} {時刻+30分}
 * 書式つき: {明日:M月D日(曜)} {日付:YYYY-MM-DD} {時刻+1時間:H時mm分}
 * {連番} {連番:3}（001）… 使うたびに 1 ずつ増える
 * {入力:相手の名前} {選択:午前|午後} … 使うときに入力・選択
 * 知らない {…} はそのまま残す。
 */
function expandTemplate(body, { now = new Date(), clipboard = '', inputs = {}, counter = 1 } = {}) {
  const vars = {
    曜日: WEEKDAYS[now.getDay()],
    年: String(now.getFullYear()),
    月: String(now.getMonth() + 1),
    日: String(now.getDate()),
    クリップボード: clipboard,
  };
  return String(body).replace(/\{([^{}]+)\}/g, (all, key) => {
    const k = key.trim();
    const field = k.match(/^(入力|選択)[:：](.+)$/);
    if (field) {
      const label = field[2].trim();
      const direct = inputs[`${field[1]}:${label}`];
      if (direct !== undefined) return direct;
      if (field[1] === '入力') return inputs[label] ?? '';
      return label.split(/[|｜]/)[0].trim();
    }
    if (Object.prototype.hasOwnProperty.call(vars, k)) return vars[k];
    const [expr, fmt] = splitFormat(k);
    const seq = expr.match(/^連番$/);
    if (seq) return fmt && /^\d+$/.test(fmt) ? pad(counter, Number(fmt)) : String(counter);
    const t = resolveTime(expr, now);
    if (t) return formatDate(t, fmt || 'HH:mm');
    const d = resolveDate(expr, now);
    if (d) return formatDate(d, fmt || 'YYYY/MM/DD');
    return all;
  });
}

function splitFormat(k) {
  const i = k.search(/[:：]/);
  return i < 0 ? [k, ''] : [k.slice(0, i).trim(), k.slice(i + 1)];
}

/** 変数の一覧（エディタの説明とボタン用）。 */
const TEMPLATE_VARIABLES = [
  { token: '{日付}', note: '2026/12/01' },
  { token: '{時刻}', note: '09:05' },
  { token: '{曜日}', note: '火' },
  { token: '{明日}', note: '翌日の日付' },
  { token: '{来週の月曜}', note: '来週の月曜日' },
  { token: '{次の金曜}', note: '次に来る金曜日' },
  { token: '{月末}', note: '今月の末日' },
  { token: '{日付+3日}', note: '日・週・か月・年' },
  { token: '{時刻+1時間}', note: '時間・分' },
  { token: '{明日:M月D日(曜)}', note: '書式つき' },
  { token: '{連番}', note: '使うたびに +1' },
  { token: '{クリップボード}', note: 'いまコピー中の文字' },
  { token: '{入力:相手の名前}', note: '使うときに入力' },
  { token: '{選択:午前|午後}', note: '使うときに選ぶ' },
];

function templateUsesCounter(body) {
  return /\{\s*連番\s*([:：][^{}]*)?\}/.test(String(body));
}

/** 定型文の並び。sort は 'manual'（並べ替えた順）か 'frequent'（よく使う順）。folder '' はすべて。 */
function sortTemplates(templates, { sort = 'manual', folder = '' } = {}) {
  const list = folder ? templates.filter((t) => (t.folder || '') === folder) : templates.slice();
  if (sort === 'frequent') {
    return list
      .map((t, i) => ({ t, i }))
      .sort((a, b) => (b.t.uses || 0) - (a.t.uses || 0) || (b.t.lastUsed || 0) - (a.t.lastUsed || 0) || a.i - b.i)
      .map((x) => x.t);
  }
  return list;
}

/** fromId の項目を toId の位置へ動かす（ドラッグでの並べ替え）。 */
function moveItem(list, fromId, toId) {
  const from = list.findIndex((x) => x.id === fromId);
  const to = list.findIndex((x) => x.id === toId);
  if (from < 0 || to < 0 || from === to) return list;
  const next = list.slice();
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
}

/** id の項目を delta（-1 で上、+1 で下）だけ動かす（キーボードでの並べ替え）。 */
function moveBy(list, id, delta) {
  const i = list.findIndex((x) => x.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= list.length) return list;
  return moveItem(list, id, list[j].id);
}

function markTemplateUsed(templates, id, now = Date.now()) {
  return templates.map((t) => (t.id === id
    ? { ...t, uses: (t.uses || 0) + 1, lastUsed: now, ...(templateUsesCounter(t.body) ? { counter: (t.counter || 0) + 1 } : {}) }
    : t));
}

/** 書き出し用の JSON（id や使用回数は含めない）。 */
function exportTemplates(templates, { now = new Date() } = {}) {
  return {
    app: 'hikidashi',
    kind: 'templates',
    version: 1,
    exportedAt: now.toISOString(),
    templates: templates.map((t) => ({ name: t.name, body: t.body, folder: t.folder || '' })),
  };
}

/**
 * 読み込んだ JSON を今の定型文に足す。名前と本文が同じものは飛ばす。
 * maxTotal を超える分は入れない（無料版の上限）。
 */
function importTemplates(current, json, { maxTotal = Infinity, now = Date.now() } = {}) {
  const list = Array.isArray(json) ? json : json && Array.isArray(json.templates) ? json.templates : null;
  if (!list) return { ok: false, error: 'Hikidashi の定型文ファイルではありません' };
  const next = current.slice();
  let added = 0, duplicate = 0, overLimit = 0, invalid = 0;
  for (const raw of list) {
    const name = String(raw?.name ?? '').trim().slice(0, 80);
    const body = typeof raw?.body === 'string' ? raw.body.slice(0, MAX_TEXT_LENGTH) : '';
    if (!name || !body.trim()) { invalid++; continue; }
    if (next.some((t) => t.name === name && t.body === body)) { duplicate++; continue; }
    if (next.length >= maxTotal) { overLimit++; continue; }
    next.push({ id: makeId(now + added), name, body, folder: cleanFolderName(raw.folder), uses: 0, lastUsed: 0, counter: 0 });
    added++;
  }
  return { ok: true, templates: next, added, duplicate, overLimit, invalid };
}

// ---------------------------------------------------------------- ライセンス・上限

function makeId(now = Date.now()) {
  return now.toString(36) + Math.random().toString(36).slice(2, 8);
}

function canAddTemplate(templates, pro) {
  return pro || templates.length < FREE_TEMPLATE_LIMIT;
}

function historyLimit(pro) {
  return pro ? PRO_HISTORY_LIMIT : FREE_HISTORY_LIMIT;
}

function imageLimit(pro) {
  return pro ? PRO_IMAGE_LIMIT : FREE_IMAGE_LIMIT;
}

/**
 * Gumroad の /v2/licenses/verify の応答を判定する。
 * 返金・チャージバック・定期購読の終了などは無効。maxUses > 0 なら使用回数も見る。
 */
function evaluateLicenseResponse(json, { maxUses = 0 } = {}) {
  if (!json || json.success !== true) return { valid: false, reason: json?.message || 'ライセンスキーが見つかりません' };
  const p = json.purchase || {};
  if (p.refunded) return { valid: false, reason: '返金済みのライセンスです' };
  if (p.chargebacked || p.disputed) return { valid: false, reason: 'このライセンスは無効になっています' };
  if (p.subscription_ended_at || p.subscription_cancelled_at || p.subscription_failed_at) return { valid: false, reason: '定期購読が終了しています' };
  if (maxUses > 0 && Number(json.uses) > maxUses) return { valid: false, reason: `このライセンスは ${maxUses} 台まで使えます` };
  return { valid: true, email: p.email || '' };
}

/** license = { key, status: 'active'|'invalid'|'none', lastOkAt } が今 Pro として有効か。 */
function isProActive(license, now = Date.now()) {
  if (!license || license.status !== 'active' || !license.key) return false;
  return now - (license.lastOkAt || 0) <= LICENSE_GRACE_MS;
}

function needsRecheck(license, now = Date.now()) {
  return !!license && license.status === 'active' && now - (license.lastCheckAt || license.lastOkAt || 0) >= LICENSE_RECHECK_MS;
}

/** オフラインで Pro を保てる残り日数（切り上げ）。 */
function graceDaysLeft(license, now = Date.now()) {
  if (!license?.lastOkAt) return 0;
  return Math.max(0, Math.ceil((license.lastOkAt + LICENSE_GRACE_MS - now) / DAY_MS));
}

// ---------------------------------------------------------------- ショートカット・ウィンドウ

const CODE_KEYS = {
  Space: 'Space', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left',
  ArrowRight: 'Right', Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
  IntlRo: '\\', IntlYen: '\\',
};

/** キー入力（KeyboardEvent 相当）から Electron のアクセラレータ文字列を作る。 */
function acceleratorFromKeyEvent(e, platform = 'win32') {
  const code = e.code || '';
  if (['ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'OSLeft', 'OSRight'].includes(code) || ['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
    return { pending: true };
  }
  let key = null;
  let m;
  if ((m = code.match(/^Key([A-Z])$/))) key = m[1];
  else if ((m = code.match(/^Digit(\d)$/))) key = m[1];
  else if ((m = code.match(/^Numpad(\d)$/))) key = 'num' + m[1];
  else if ((m = code.match(/^F(\d{1,2})$/)) && Number(m[1]) >= 1 && Number(m[1]) <= 24) key = 'F' + m[1];
  else if (CODE_KEYS[code]) key = CODE_KEYS[code];
  if (!key) return { error: 'このキーはショートカットに使えません' };
  const mods = [];
  if (platform === 'darwin') {
    if (e.metaKey) mods.push('Command');
    if (e.ctrlKey) mods.push('Control');
  } else {
    if (e.ctrlKey) mods.push('Control');
    if (e.metaKey) mods.push('Super');
  }
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');
  const strong = mods.some((x) => x !== 'Shift');
  if (!strong && !/^F\d+$/.test(key)) return { error: 'Ctrl・Alt・⌘ のどれかと一緒に押してください' };
  return { accelerator: [...mods, key].join('+') };
}

/** アクセラレータを画面に出す形にする。 */
function formatAccelerator(acc, platform = 'win32') {
  const mac = platform === 'darwin';
  const names = {
    CommandOrControl: mac ? '⌘' : 'Ctrl', CmdOrCtrl: mac ? '⌘' : 'Ctrl', Command: '⌘', Cmd: '⌘',
    Control: mac ? '⌃' : 'Ctrl', Ctrl: mac ? '⌃' : 'Ctrl', Alt: mac ? '⌥' : 'Alt', Option: '⌥',
    Shift: mac ? '⇧' : 'Shift', Super: 'Win', Meta: mac ? '⌘' : 'Win',
  };
  return String(acc || '').split('+').filter(Boolean).map((p) => names[p] || p).join(mac ? ' ' : ' + ');
}

/** マウスの位置の近くにウィンドウを置く。画面（作業領域）からはみ出さないようにする。 */
function placeNear(cursor, size, area, offset = 12) {
  let x = cursor.x + offset;
  let y = cursor.y + offset;
  if (x + size.width > area.x + area.width) x = cursor.x - size.width - offset;
  if (y + size.height > area.y + area.height) y = area.y + area.height - size.height;
  x = Math.max(area.x, Math.min(x, area.x + area.width - size.width));
  y = Math.max(area.y, Math.min(y, area.y + area.height - size.height));
  return { x: Math.round(x), y: Math.round(y) };
}

const DEFAULT_TEMPLATES = [
  { id: 'tpl-thanks', name: 'お礼（メール）', folder: 'メール', body: '{入力:相手の名前} 様\n\nお世話になっております。\n本日はありがとうございました。\n引き続きよろしくお願いいたします。' },
  { id: 'tpl-date', name: '今日の日付', folder: '', body: '{日付}（{曜日}）' },
  { id: 'tpl-receipt', name: '受付しました', folder: 'メール', body: '{入力:相手の名前} 様\n\nお問い合わせありがとうございます。{日付} {時刻} に受け付けました。\n担当より改めてご連絡いたします。' },
  { id: 'tpl-meeting', name: '打ち合わせの候補', folder: '', body: '次回の打ち合わせ候補です。\n・{来週の月曜:M月D日(曜)} {選択:午前|午後}\n・{来週の水曜:M月D日(曜)} {選択:午前|午後}' },
];

const api = {
  FREE_HISTORY_LIMIT, PRO_HISTORY_LIMIT, FREE_IMAGE_LIMIT, PRO_IMAGE_LIMIT, FREE_TEMPLATE_LIMIT, MAX_TEXT_LENGTH,
  DAY_MS, LICENSE_GRACE_MS, LICENSE_RECHECK_MS, DEFAULT_TEMPLATES, TRANSFORMS, TEMPLATE_VARIABLES,
  addToHistory, addImageToHistory, trimHistory, pruneByAge, togglePin, setPinFolder, cleanFolderName, folderNames,
  removeItem, filterHistory, search, toHalfWidth, toFullWidth, toKatakana, toHiragana, joinLines, normalizeForSearch,
  transformText, looksLikeCardNumber, looksLikePassword, compileExcludePatterns, skipReason, isExcludedApp,
  templateInputs, templateFields, expandTemplate, formatDate, resolveDate, resolveTime, templateUsesCounter,
  sortTemplates, moveItem, moveBy, markTemplateUsed, exportTemplates, importTemplates,
  makeId, canAddTemplate, historyLimit, imageLimit, evaluateLicenseResponse, isProActive, needsRecheck, graceDaysLeft,
  acceleratorFromKeyEvent, formatAccelerator, placeNear,
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
else globalThis.HikidashiCore = api;
