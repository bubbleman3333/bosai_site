'use strict';
// 画面や Electron に依存しない純粋なロジック（単体テストの対象）。
// リネーム規則・日付の読み取り・ファイル名の安全化・OCR テキストからの見出し語抽出・検索・無料枠。

const FREE_DAILY_LIMIT = 20;
const IMAGE_EXTS = ['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif'];
const DEFAULT_NAME_RULE = '{年}-{月}-{日}_{時}{分}_{文字}';
const DEFAULT_FOLDER_RULE = '{年}/{月}';
const FALLBACK_WORD = 'スクショ';
const MAX_NAME_LENGTH = 120;

// OS ごとのスクリーンショットの既定の名前（日本語・英語）
const SCREENSHOT_NAME_RE = /^(スクリーンショット|スクリーン ?ショット|screenshot|screen ?shot|スクリーンショット|capture|キャプチャ|snip|cleanshot)/i;

const pad = (n, w = 2) => String(n).padStart(w, '0');

function extOf(name) {
  const m = /\.[^./\\]+$/.exec(String(name));
  return m ? m[0].toLowerCase() : '';
}

function isImageFile(name) {
  return IMAGE_EXTS.includes(extOf(name)) && !String(name).startsWith('.');
}

function looksLikeScreenshot(name) {
  return SCREENSHOT_NAME_RE.test(String(name).normalize('NFKC').trim());
}

// ファイル名に含まれる撮影日時を読む。
// Mac: 「スクリーンショット 2026-12-01 14.05.33.png」「Screenshot 2026-12-01 at 2.05.33 PM.png」
// Windows: 「スクリーンショット 2026-12-01 140533.png」「Screenshot 2026-12-01 140533.png」
// Linux(GNOME): 「Screenshot from 2026-12-01 14-05-33.png」
// 読めなければ null（呼び出し側はファイルの更新日時を使う）。
function parseDateFromName(name) {
  const s = String(name).normalize('NFKC');
  const d = /(20\d{2})[-_.]?(\d{2})[-_.]?(\d{2})/.exec(s);
  if (!d) return null;
  const [y, mo, da] = [Number(d[1]), Number(d[2]), Number(d[3])];
  if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;
  const rest = s.slice(d.index + d[0].length);
  let h = 0, mi = 0, se = 0;
  const t = /(\d{1,2})[.:\-時]?(\d{2})[.:\-分]?(\d{2})?(?:\s*(AM|PM|午前|午後))?/i.exec(rest);
  if (t) {
    h = Number(t[1]); mi = Number(t[2]); se = Number(t[3] || 0);
    const ap = (t[4] || '').toUpperCase();
    if ((ap === 'PM' || ap === '午後') && h < 12) h += 12;
    if ((ap === 'AM' || ap === '午前') && h === 12) h = 0;
    if (h > 23 || mi > 59 || se > 59) { h = 0; mi = 0; se = 0; }
  }
  const date = new Date(y, mo - 1, da, h, mi, se);
  if (date.getMonth() !== mo - 1) return null;
  return date;
}

function dateParts(date) {
  return {
    年: String(date.getFullYear()),
    月: pad(date.getMonth() + 1),
    日: pad(date.getDate()),
    時: pad(date.getHours()),
    分: pad(date.getMinutes()),
    秒: pad(date.getSeconds()),
  };
}

function dayKey(date) {
  const p = dateParts(date);
  return `${p.年}-${p.月}-${p.日}`;
}

// ファイル名に使えない文字を除き、Windows の予約名や末尾のドット・空白も避ける。
function sanitizeFileName(name, { maxLength = 60 } = {}) {
  let s = String(name ?? '').normalize('NFKC');
  s = s.replace(/[\u0000-\u001f\u007f]/g, '');
  s = s.replace(/[\\/:*?"<>|]/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/^[.\s]+|[.\s]+$/g, '');
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s)) s = `_${s}`;
  const chars = Array.from(s);
  if (chars.length > maxLength) s = chars.slice(0, maxLength).join('').replace(/[.\s_-]+$/, '');
  return s;
}

const CJK = '\\u3040-\\u30ff\\u3400-\\u9fff\\uf900-\\ufaff\\u3005\\u30fc';
const CJK_RE = new RegExp(`[${CJK}]`);
const CJK_GAP_RE = new RegExp(`([${CJK}])\\s+(?=[${CJK}])`, 'g');

// 時刻・URL・数字だけの行など、名前として意味の薄いもの
function isNoise(line) {
  if (/^https?:\/\//i.test(line) || /^www\./i.test(line)) return true;
  if (/^[\d\s:./\-年月日時分秒%°,()（）+＋]*$/.test(line)) return true;
  const meaningful = (line.match(new RegExp(`[${CJK}A-Za-z]`, 'g')) || []).length;
  if (meaningful < 2) return true;
  // 記号や数字ばかり（OCR のゴミ）の行
  if (meaningful / Array.from(line).length < 0.4) return true;
  if (!CJK_RE.test(line) && !/[A-Za-z]{3,}/.test(line)) return true;
  return false;
}

// OCR の生テキストを整える: 日本語の文字間の空白を詰め、行ごとに分ける
function cleanOcrText(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .split(/\r?\n/)
    .map((l) => l.replace(CJK_GAP_RE, '$1').replace(CJK_GAP_RE, '$1').replace(/[|_~`^]+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

// 先頭から見て最初の「意味のある」行を、名前用の短い語にする
function pickTitle(text, { maxLength = 20 } = {}) {
  for (const line of cleanOcrText(text)) {
    if (isNoise(line)) continue;
    let t = line.replace(/[【】「」『』\[\]]/g, ' ').trim().replace(/^[\s\-・•*#>(（"']+/, '').replace(/[、。,.:：;；!！?？\s]+$/, '');
    // 句点などで文が続く場合は最初の文まで
    const cut = t.search(/[。．！？!?]/);
    if (cut > 1) t = t.slice(0, cut);
    const full = sanitizeFileName(t, { maxLength: 1000 });
    t = sanitizeFileName(t, { maxLength });
    // 英単語の途中で切れたら、直前の空白まで戻す
    if (t.length < full.length && /[A-Za-z0-9]$/.test(t) && /^[A-Za-z0-9]/.test(full.slice(t.length)) && t.lastIndexOf(' ') > 0) {
      t = t.slice(0, t.lastIndexOf(' '));
    }
    // 閉じていない括弧で終わるときは、括弧の前まで（"function total(items" → "function total"）
    const open = Math.max(t.lastIndexOf('('), t.lastIndexOf('（'));
    if (open > 1 && !/[)）]/.test(t.slice(open))) t = t.slice(0, open).trim();
    if (Array.from(t).length >= 2) return t;
  }
  return '';
}

// 名前の規則（例: "{年}-{月}-{日}_{時}{分}_{文字}"）を展開する。拡張子は付けない。
// {タグ} は最初のタグ（無ければ「その他」）
function renderRule(rule, { date, title, originalName = '', tags = [] }) {
  const parts = { ...dateParts(date), 文字: title || FALLBACK_WORD, 元の名前: originalName.replace(/\.[^.]+$/, ''), タグ: tags.find((t) => t !== '重複') || 'その他' };
  const out = String(rule || DEFAULT_NAME_RULE).replace(/\{(年|月|日|時|分|秒|文字|元の名前|タグ)\}/g, (_m, k) => parts[k]);
  return out;
}

const RULE_TOKENS = ['{年}', '{月}', '{日}', '{時}', '{分}', '{秒}', '{文字}', '{タグ}', '{元の名前}'];

// 自動タグ: OCR の内容（とファイル名）から種類を判定する。上ほど優先（{タグ} に使う）。
const TAG_RULES = [
  ['請求書', /請求|invoice|billing/i],
  ['領収書', /領収|receipt|レシート/i],
  ['見積', /見積|quotation|estimate/i],
  ['エラー', /error|exception|failed|failure|traceback|fatal|warning|cannot|not found|undefined|エラー|失敗|警告|問題が発生/i],
  ['コード', null],
  ['会話', /既読|返信|メッセージを入力|送信|チャット|slack|line|teams|discord|スレッド|\b(?:午前|午後)\d{1,2}[:：]\d{2}/i],
  ['メール', /件名|宛先|差出人|subject[:：]|from[:：]|to[:：]|cc[:：]|[\w.+-]+@[\w-]+\.[\w.]+/i],
  ['予定', /会議|打ち合わせ|打合せ|ミーティング|予定|カレンダー|meeting|schedule|calendar|\d{1,2}月\d{1,2}日/i],
  ['金額', /[¥￥$]\s?\d|\d[\d,]*\s?円|合計|税込|小計|(?:total|price|amount)\s*[:：]?\s*[¥￥$]?\s*\d/i],
  ['住所・地図', /〒\s?\d{3}-?\d{4}|丁目|番地|[都道府県][^\s]{1,6}[市区町村]|駅|ルート|地図|map/i],
  ['URL', /https?:\/\/|www\.|\b[\w-]+\.(?:com|jp|net|org|io|dev|co\.jp)\b/i],
];
const CODE_HINTS = [/\bfunction\b/, /\bconst\b|\blet\b|\bvar\b/, /=>/, /\bimport\b|\brequire\(/, /\bdef\b|\bclass\b/, /[{}];?\s*$/m, /<\/?[a-z]+[^>]*>/i, /console\.|print\(|System\.out/, /\bif\s*\(|\breturn\b/, /^\s*(?:\$|>)\s*\w+/m];
const ALL_TAGS = [...TAG_RULES.map(([t]) => t), '文字なし', '重複'];

function detectTags(text) {
  const raw = String(text ?? '').normalize('NFKC');
  const joined = cleanOcrText(raw).join('\n');
  if (!joined.replace(/[\s\d\p{P}\p{S}]/gu, '')) return ['文字なし'];
  const tags = [];
  for (const [tag, re] of TAG_RULES) {
    if (tag === 'コード') {
      if (CODE_HINTS.filter((h) => h.test(raw)).length >= 2) tags.push(tag);
    } else if (re.test(joined)) tags.push(tag);
  }
  return tags;
}

// 画像の指紋（dHash, 64bit を 16 進 16 桁）の距離。似た画像（再撮影・同じ画面）ほど小さい
function hammingHex(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) { d += x & 1; x >>= 1; }
  }
  return d;
}

// 9x8 のグレースケール画素（72 個）から dHash を作る
function dHashFromGray(gray) {
  let bits = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += gray[y * 9 + x] > gray[y * 9 + x + 1] ? '1' : '0';
  let hex = '';
  for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}

// 既存の一覧から重複（同じ中身、またはほぼ同じ見た目）を探す
function findDuplicate(items, { hash, dhash }, { maxDistance = 3 } = {}) {
  for (const it of items) {
    if (hash && it.hash === hash) return it;
  }
  if (!dhash || /^(0+|f+)$/.test(dhash)) return null; // 真っ白・真っ黒は比べない
  let best = null, bestD = Infinity;
  for (const it of items) {
    const d = hammingHex(it.dhash, dhash);
    if (d <= maxDistance && d < bestD) { best = it; bestD = d; }
  }
  return best;
}

// 規則を当てたときの、整理先からの相対パス（プレビュー・一括リネーム用）
function plannedRelPath(rules, item) {
  const ctx = { date: new Date(item.takenAt), title: item.title || '', originalName: item.originalName || item.name, tags: item.tags || [] };
  return [...buildFolderParts(rules.folderRule, ctx), buildFileName(rules.nameRule, ctx, extOf(item.name || item.originalName))];
}

function buildFileName(rule, ctx, ext) {
  let base = sanitizeFileName(renderRule(rule, ctx), { maxLength: MAX_NAME_LENGTH });
  base = base.replace(/_+$/, '');
  if (!base) base = sanitizeFileName(renderRule(DEFAULT_NAME_RULE, ctx));
  return base + (ext || '').toLowerCase();
}

// フォルダの規則（例: "{年}/{月}"）を、区切りごとに安全化した配列にする
function buildFolderParts(rule, ctx) {
  if (rule == null) rule = DEFAULT_FOLDER_RULE;
  if (!String(rule).trim()) return [];
  const rendered = renderRule(rule, ctx);
  return rendered.split(/[\\/]+/).map((p) => sanitizeFileName(p)).filter((p) => p && p !== '..' && p !== '.');
}

// 同名があれば「名前 (2).png」のように番号を付ける。exists は (name) => boolean
function uniqueName(name, exists) {
  if (!exists(name)) return name;
  const ext = extOf(name);
  const base = name.slice(0, name.length - ext.length);
  for (let i = 2; i < 10000; i++) {
    const cand = `${base} (${i})${ext}`;
    if (!exists(cand)) return cand;
  }
  return `${base} (${Date.now()})${ext}`;
}

// 検索用の正規化: 全角半角・大文字小文字・空白の違いを無視
function normalizeForSearch(s) {
  return String(s ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
}

// スペース区切りの語をすべて含むものを新しい順に返す
function searchItems(items, query) {
  const terms = String(query ?? '').normalize('NFKC').split(/\s+/).map(normalizeForSearch).filter(Boolean);
  const sorted = [...items].sort((a, b) => (b.organizedAt || 0) - (a.organizedAt || 0));
  if (!terms.length) return sorted;
  return sorted.filter((it) => {
    const hay = normalizeForSearch(`${it.name} ${it.ocrText || ''} ${it.originalName || ''} ${(it.tags || []).join(' ')} ${it.note || ''}`);
    return terms.every((t) => hay.includes(t));
  });
}

// 絞り込み: タグ（すべて含む）・日付範囲（YYYY-MM-DD、両端を含む）・フォルダ（整理先からの相対）・お気に入り・重複
function filterItems(items, f = {}, { outputDir = '' } = {}) {
  const from = f.from ? new Date(`${f.from}T00:00:00`).getTime() : -Infinity;
  const to = f.to ? new Date(`${f.to}T23:59:59.999`).getTime() : Infinity;
  const tags = Array.isArray(f.tags) ? f.tags : [];
  return items.filter((it) => {
    if (f.favorite && !it.favorite) return false;
    if (f.duplicates && !(it.tags || []).includes('重複')) return false;
    if (tags.length && !tags.every((t) => (it.tags || []).includes(t))) return false;
    if (it.takenAt < from || it.takenAt > to) return false;
    if (f.folder != null && f.folder !== '' && folderOf(it.path, outputDir) !== f.folder) return false;
    return true;
  });
}

// 整理先からの相対フォルダ（"2026/12" など。整理先の外なら絶対パス）
function folderOf(file, outputDir) {
  const sep = file.includes('\\') && !file.includes('/') ? '\\' : '/';
  const dir = file.slice(0, file.lastIndexOf(sep));
  const root = String(outputDir || '').replace(/[\\/]+$/, '');
  if (root && (dir === root || dir.startsWith(root + sep))) return dir.slice(root.length + 1).split(sep).join('/');
  return dir;
}

// タグ・フォルダごとの件数（サイドバー用）
function facets(items, outputDir) {
  const tags = {}, folders = {};
  let favorite = 0;
  for (const it of items) {
    for (const t of it.tags || []) tags[t] = (tags[t] || 0) + 1;
    const f = folderOf(it.path, outputDir);
    folders[f] = (folders[f] || 0) + 1;
    if (it.favorite) favorite++;
  }
  return {
    tags: ALL_TAGS.filter((t) => tags[t]).map((t) => ({ tag: t, count: tags[t] })),
    folders: Object.keys(folders).sort().reverse().map((f) => ({ folder: f, count: folders[f] })),
    favorite,
    duplicates: tags['重複'] || 0,
  };
}

// 無料枠: 日ごとの件数。usage は { day, count }
function quotaState(usage, now, pro) {
  const today = dayKey(now);
  const count = usage && usage.day === today ? usage.count : 0;
  const limit = pro ? null : FREE_DAILY_LIMIT;
  return { day: today, count, limit, remaining: limit == null ? Infinity : Math.max(0, limit - count) };
}

function consumeQuota(usage, now) {
  const today = dayKey(now);
  return { day: today, count: (usage && usage.day === today ? usage.count : 0) + 1 };
}

// 本文の抜粋（一覧表示用）
function excerpt(text, max = 80) {
  const s = cleanOcrText(text).join(' ');
  const chars = Array.from(s);
  return chars.length > max ? chars.slice(0, max).join('') + '…' : s;
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

module.exports = {
  FREE_DAILY_LIMIT,
  IMAGE_EXTS,
  DEFAULT_NAME_RULE,
  DEFAULT_FOLDER_RULE,
  FALLBACK_WORD,
  extOf,
  isImageFile,
  looksLikeScreenshot,
  parseDateFromName,
  dateParts,
  dayKey,
  sanitizeFileName,
  cleanOcrText,
  pickTitle,
  renderRule,
  RULE_TOKENS,
  ALL_TAGS,
  detectTags,
  hammingHex,
  dHashFromGray,
  findDuplicate,
  plannedRelPath,
  filterItems,
  folderOf,
  facets,
  buildFileName,
  buildFolderParts,
  uniqueName,
  normalizeForSearch,
  searchItems,
  quotaState,
  consumeQuota,
  excerpt,
  makeId,
};
