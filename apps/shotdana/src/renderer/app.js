'use strict';
/* global ShotEditor */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const api = window.shotdana;

let state = null;
let query = '';
let filter = { tags: [], from: '', to: '', folder: '', favorite: false, duplicates: false };
let items = []; // 表示中（棚に並んだ順）
let currentId = null; // キーボードで選んでいる画像
let detailOpen = false;
const selected = new Set();
let lastClickedId = null;
let listTimer = null;
let toastTimer = null;
let lastRuleInput = null;
let tab = 'shelf';

const PRESETS = [
  ['標準（日付_時刻_文字）', '{年}-{月}-{日}_{時}{分}_{文字}', '{年}/{月}'],
  ['タグ別のフォルダ', '{年}-{月}-{日}_{文字}', '{タグ}/{年}-{月}'],
  ['文字を先頭に', '{文字}_{年}-{月}-{日}', '{年}'],
  ['日時だけ', '{年}{月}{日}_{時}{分}{秒}', '{年}/{月}'],
];

// ---------- 小物 ----------

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) n.append(c);
  return n;
}

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fmtMonth = (t) => { const d = new Date(t); return `${d.getFullYear()}年${d.getMonth() + 1}月`; };
const fmtWhen = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fmtFull = (t) => { const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const shortenPath = (p) => String(p || '').replace(/^\/(Users|home)\/[^/]+/, '~').replace(/^[A-Z]:\\Users\\[^\\]+/i, '~');
const isTyping = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
const prettyKey = (acc) => String(acc || '').replace('CommandOrControl', state?.platform === 'darwin' ? '⌘' : 'Ctrl').replace(/\+/g, ' + ');

// 検索語を <mark> で目立たせる（テキストノードだけで組み立てる）
function highlight(text, q) {
  const terms = q.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [text];
  const lower = text.normalize('NFKC').toLowerCase();
  if (lower.length !== text.length) return [text];
  const marks = new Array(text.length).fill(false);
  for (const t of terms) {
    let i = lower.indexOf(t);
    while (i >= 0) { for (let k = i; k < i + t.length; k++) marks[k] = true; i = lower.indexOf(t, i + t.length); }
  }
  const out = [];
  let buf = '', on = false;
  for (let i = 0; i <= text.length; i++) {
    const m = i < text.length && marks[i];
    if (i === text.length || m !== on) {
      if (buf) out.push(on ? el('mark', {}, buf) : buf);
      buf = ''; on = m;
    }
    if (i < text.length) buf += text[i];
  }
  return out;
}

function showToast(text, undo) {
  $('#toast-text').textContent = text;
  const btn = $('#toast-undo');
  btn.hidden = !undo;
  btn.onclick = undo ? async () => { $('#toast').classList.remove('show'); await undo(); } : null;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), undo ? 7000 : 2600);
}

// 確認用の小さなダイアログ。OK なら true
function modal(title, body, { ok = 'OK', danger = false } = {}) {
  return new Promise((resolve) => {
    const m = $('#modal');
    $('#modal-title').textContent = title;
    $('#modal-body').replaceChildren(...(Array.isArray(body) ? body : [body]).filter(Boolean).map((b) => (typeof b === 'string' ? el('p', {}, b) : b)));
    const okBtn = $('#modal-ok');
    okBtn.textContent = ok;
    okBtn.classList.toggle('danger-btn', danger);
    const prev = document.activeElement;
    const done = (v) => {
      m.hidden = true;
      okBtn.onclick = null; $('#modal-cancel').onclick = null; m.onkeydown = null;
      prev?.focus?.();
      resolve(v);
    };
    okBtn.onclick = () => done(true);
    $('#modal-cancel').onclick = () => done(false);
    m.onkeydown = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } };
    m.hidden = false;
    okBtn.focus();
  });
}

function previewList(rows) {
  return el('ul', { class: 'preview-list' }, rows.map((r) => el('li', {}, el('span', {}, r.from), el('span', { class: 'arrow' }, '→'), el('span', { class: 'to' }, r.to))));
}

// ---------- 棚 ----------

function targets() {
  if (selected.size) return [...selected];
  return currentId ? [currentId] : [];
}

function card(item) {
  const isSel = selected.has(item.id);
  return el('article', {
    class: `shot${item.missing ? ' missing' : ''}${isSel ? ' selected' : ''}${item.id === currentId ? ' current' : ''}`,
    'data-id': item.id, title: item.path, tabindex: item.id === currentId ? '0' : '-1', draggable: 'true',
    'aria-selected': String(isSel), role: 'gridcell', 'aria-label': item.name,
  },
  el('div', { class: 'thumb' }, el('img', { src: `shotdana://thumb/${encodeURIComponent(item.id)}`, alt: '', loading: 'lazy', draggable: 'false', onerror: (e) => e.target.remove() })),
  el('button', { class: 'check-box', 'data-act': 'select', 'aria-label': isSel ? '選択を外す' : '選択する', tabindex: '-1' }, isSel ? '✓' : ''),
  el('button', { class: `star${item.favorite ? ' on' : ''}`, 'data-act': 'fav', 'aria-label': item.favorite ? 'お気に入りを外す' : 'お気に入りにする', tabindex: '-1' }, item.favorite ? '★' : '☆'),
  el('div', { class: 'body' },
    el('div', { class: 'name' }, item.name),
    el('div', { class: 'excerpt' }, item.excerpt ? highlight(item.excerpt, query) : el('span', { class: 'muted' }, '（文字は読み取れませんでした）')),
    el('div', { class: 'tags' },
      item.tags.map((t) => el('span', { class: `tag${t === '重複' ? ' dup' : ''}` }, t)),
      item.editedFrom ? el('span', { class: 'tag edit' }, '編集') : null),
    el('div', { class: 'when' }, `${fmtWhen(item.takenAt)} 撮影 · ${item.folder}`)));
}

async function refreshList({ keepScroll = true } = {}) {
  const res = await api.list({ query, filter });
  // 撮影月ごとの段（新しい月が上）、段の中は撮影日時の新しい順
  const groups = new Map();
  for (const it of res.items) {
    const key = fmtMonth(it.takenAt);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it);
  }
  const ordered = [...groups.entries()].map(([k, list]) => [k, list.sort((a, b) => b.takenAt - a.takenAt)]).sort((a, b) => b[1][0].takenAt - a[1][0].takenAt);
  items = ordered.flatMap(([, list]) => list);
  const ids = new Set(items.map((i) => i.id));
  for (const id of [...selected]) if (!ids.has(id)) selected.delete(id);
  if (currentId && !ids.has(currentId)) currentId = null;

  const shelf = $('#shelf');
  const scroll = $('.content').scrollTop;
  const hadFocus = document.activeElement?.closest?.('.shot');
  shelf.replaceChildren(...ordered.map(([label, list]) => el('section', { class: 'shelf-group' },
    el('h3', { class: 'shelf-label' }, label, el('span', { class: 'count' }, `${list.length} 枚`)),
    el('div', { class: 'shelf-row', role: 'row' }, list.map(card)))));
  if (keepScroll) $('.content').scrollTop = scroll;
  if (hadFocus && currentId) cardNode(currentId)?.focus({ preventScroll: true });
  shelf.classList.toggle('selecting', selected.size > 0);

  const totalAll = state?.total ?? 0;
  $('#shelf-empty').hidden = totalAll > 0;
  $('#no-results').hidden = !(totalAll > 0 && res.total === 0);
  $('#list-more').hidden = res.total <= res.items.length;
  $('#list-more').textContent = `ほか ${res.total - res.items.length} 枚。検索や絞り込みで探してください。`;
  renderSidebar(res.facets, totalAll);
  renderFilterSummary(res.total);
  renderSelectBar();
  if (detailOpen) {
    if (currentId) renderDetail(currentId);
    else closeDetail();
  }
}

function scheduleList() {
  clearTimeout(listTimer);
  listTimer = setTimeout(() => refreshList({ keepScroll: false }), 120);
}

function renderSidebar(f, totalAll) {
  $('#count-all').textContent = totalAll;
  $('#count-fav').textContent = f.favorite;
  $('#count-dup').textContent = f.duplicates;
  const lib = filter.favorite ? 'favorite' : filter.duplicates ? 'duplicates' : 'all';
  for (const b of $$('[data-lib]')) b.setAttribute('aria-pressed', String(b.dataset.lib === lib));
  const tl = $('#tag-list');
  const tagNames = new Set(f.tags.map((t) => t.tag));
  for (const t of filter.tags) if (!tagNames.has(t)) f.tags.push({ tag: t, count: 0 });
  tl.replaceChildren(...f.tags.filter((t) => t.tag !== '重複').map((t) => el('button', {
    class: 'chip', 'data-tag': t.tag, 'aria-pressed': String(filter.tags.includes(t.tag)),
    onclick: () => { filter.tags = filter.tags.includes(t.tag) ? filter.tags.filter((x) => x !== t.tag) : [...filter.tags, t.tag]; scheduleList(); },
  }, t.tag, el('b', {}, t.count))));
  if (!tl.childElementCount) tl.append(el('span', { class: 'muted small' }, 'まだありません'));
  const fl = $('#folder-list');
  fl.replaceChildren(...f.folders.slice(0, 40).map((x) => el('button', {
    class: 'side-item', 'data-folder': x.folder, 'aria-pressed': String(filter.folder === x.folder), title: x.folder,
    onclick: () => { filter.folder = filter.folder === x.folder ? '' : x.folder; scheduleList(); },
  }, el('span', {}, x.folder || '（整理先の直下）'), el('b', {}, x.count))));
  if (!fl.childElementCount) fl.append(el('span', { class: 'muted small' }, 'まだありません'));
  $('#date-from').value = filter.from;
  $('#date-to').value = filter.to;
  $('#clear-filters').hidden = !hasFilter();
}

function hasFilter() {
  return !!(filter.tags.length || filter.from || filter.to || filter.folder || filter.favorite || filter.duplicates);
}

function renderFilterSummary(total) {
  const parts = [];
  if (filter.favorite) parts.push('お気に入り');
  if (filter.duplicates) parts.push('重複');
  if (filter.tags.length) parts.push(`タグ: ${filter.tags.join('・')}`);
  if (filter.from || filter.to) parts.push(`期間: ${filter.from || '…'} 〜 ${filter.to || '…'}`);
  if (filter.folder) parts.push(`フォルダ: ${filter.folder}`);
  if (query) parts.push(`「${query}」`);
  const box = $('#filter-summary');
  box.hidden = !parts.length;
  box.replaceChildren(`${parts.join(' / ')} — ${total} 枚 `, hasFilter() ? el('button', { class: 'link small', onclick: clearFilters }, '絞り込みを解除') : '');
}

function clearFilters() {
  filter = { tags: [], from: '', to: '', folder: '', favorite: false, duplicates: false };
  scheduleList();
}

function renderSelectBar() {
  $('#select-bar').hidden = selected.size === 0;
  $('#select-count').textContent = `${selected.size} 枚を選択中`;
}

function cardNode(id) {
  return id ? document.querySelector(`.shot[data-id="${CSS.escape(id)}"]`) : null;
}

function setCurrent(id, { focus = true, scroll = true } = {}) {
  const prev = cardNode(currentId);
  if (prev) { prev.classList.remove('current'); prev.tabIndex = -1; }
  currentId = id;
  const n = cardNode(id);
  if (n) {
    n.classList.add('current');
    n.tabIndex = 0;
    if (scroll) n.scrollIntoView({ block: 'nearest' });
    if (focus) n.focus({ preventScroll: true });
  }
  if (detailOpen && id) renderDetail(id);
}

function toggleSelect(id, on = !selected.has(id)) {
  if (on) selected.add(id); else selected.delete(id);
  const n = cardNode(id);
  if (n) {
    n.classList.toggle('selected', on);
    n.setAttribute('aria-selected', String(on));
    n.querySelector('.check-box').textContent = on ? '✓' : '';
  }
  $('#shelf').classList.toggle('selecting', selected.size > 0);
  renderSelectBar();
}

function clearSelection() {
  for (const id of [...selected]) toggleSelect(id, false);
}

// 矢印キーでの移動（段をまたいでも、見た目の上下左右で動く）
function moveFocus(dir) {
  if (!items.length) return;
  const nodes = $$('.shot');
  const idx = nodes.findIndex((n) => n.dataset.id === currentId);
  if (idx < 0) return setCurrent(items[0].id);
  if (dir === 'left' || dir === 'right') {
    const next = nodes[Math.max(0, Math.min(nodes.length - 1, idx + (dir === 'right' ? 1 : -1)))];
    return setCurrent(next.dataset.id);
  }
  const cur = nodes[idx].getBoundingClientRect();
  const cx = cur.left + cur.width / 2;
  const cands = nodes.map((n) => ({ n, r: n.getBoundingClientRect() })).filter(({ r }) => (dir === 'down' ? r.top > cur.top + 5 : r.top < cur.top - 5));
  if (!cands.length) return;
  const rowTop = dir === 'down' ? Math.min(...cands.map((c) => c.r.top)) : Math.max(...cands.map((c) => c.r.top));
  const row = cands.filter((c) => Math.abs(c.r.top - rowTop) < 5);
  row.sort((a, b) => Math.abs(a.r.left + a.r.width / 2 - cx) - Math.abs(b.r.left + b.r.width / 2 - cx));
  setCurrent(row[0].n.dataset.id);
}

// ---------- 詳細 ----------

async function openDetail(id) {
  detailOpen = true;
  $('#detail').hidden = false;
  setCurrent(id, { focus: false });
  await renderDetail(id);
}

function closeDetail() {
  detailOpen = false;
  $('#detail').hidden = true;
  cardNode(currentId)?.focus({ preventScroll: true });
}

async function renderDetail(id) {
  const it = await api.getItem(id);
  if (!it || id !== currentId) return;
  $('#detail').dataset.id = id;
  $('#d-img').src = `shotdana://thumb/${encodeURIComponent(id)}`;
  const ext = (/\.[^.]+$/.exec(it.name) || [''])[0];
  if (document.activeElement !== $('#d-name')) $('#d-name').value = it.name.slice(0, it.name.length - ext.length);
  $('#d-ext').textContent = ext;
  $('#d-meta').textContent = `${fmtFull(it.takenAt)} 撮影 · ${it.folder} · ${Math.max(1, Math.round((it.size || 0) / 1024))} KB · 元の名前: ${it.originalName}`;
  const dup = $('#d-dup');
  dup.hidden = !it.duplicateOfName && !it.duplicates.length;
  dup.textContent = it.duplicateOfName ? `「${it.duplicateOfName}」と同じ（またはほぼ同じ）画像です。` : `この画像の重複が ${it.duplicates.length} 枚あります。`;
  $('#d-tags').replaceChildren(
    ...it.tags.map((t) => el('span', { class: `tag${t === '重複' ? ' dup' : ''}` }, t, el('button', { 'aria-label': `タグ「${t}」を外す`, onclick: async () => { await api.setTags(id, it.tags.filter((x) => x !== t)); refreshList(); } }, '×'))),
    el('input', { type: 'text', id: 'd-tag-input', placeholder: '＋ タグ', 'aria-label': 'タグを追加（Enter）', list: 'tag-suggest', onkeydown: async (e) => {
      if (e.key === 'Enter' && e.target.value.trim()) {
        e.preventDefault();
        await api.setTags(id, [...it.tags, e.target.value.trim()]);
        await refreshList();
        $('#d-tag-input')?.focus();
      }
    } }),
  );
  $('#d-fav').textContent = it.favorite ? '★ お気に入り' : '☆ お気に入り';
  $('#d-fav').setAttribute('aria-pressed', String(it.favorite));
  $('#d-text').value = it.text || '（文字は読み取れませんでした）';
}

// ---------- 操作 ----------

async function copyImage(id = currentId) {
  if (!id) return;
  showToast((await api.copyItem(id)) ? '画像をコピーしました' : 'コピーできませんでした');
}

async function copyText(id = currentId) {
  if (!id) return;
  const ta = $('#d-text');
  const part = detailOpen && ta.selectionEnd > ta.selectionStart ? ta.value.slice(ta.selectionStart, ta.selectionEnd) : '';
  await api.copyText(id, part);
  showToast(part ? '選んだ文字をコピーしました' : '文字をコピーしました');
}

async function toggleFavorite(idList = targets()) {
  if (!idList.length) return;
  const anyOff = idList.some((id) => !items.find((i) => i.id === id)?.favorite);
  await api.setFavorite(idList, anyOff);
  showToast(anyOff ? 'お気に入りにしました' : 'お気に入りを外しました');
  refreshList();
}

async function undoItem(id = currentId) {
  if (!id) return;
  const r = await api.undo(id);
  showToast(r.ok ? '元の場所・元の名前に戻しました' : r.error || '戻せませんでした');
  refreshList();
}

async function undoLast() {
  const r = await api.undoLast();
  showToast(r.ok ? `元に戻しました: ${r.label}` : r.error || '戻せませんでした');
  refreshList();
  if (tab === 'history') renderHistory();
}

async function trashItems(idList = targets()) {
  if (!idList.length) return;
  const ok = await modal(`${idList.length} 枚をゴミ箱へ移しますか？`, 'OS のゴミ箱から元に戻せます。棚の一覧からは消えます。', { ok: 'ゴミ箱へ', danger: true });
  if (!ok) return;
  const r = await api.trash(idList);
  showToast(`${r.count} 枚をゴミ箱へ移しました`);
  refreshList();
}

async function bulkRules(idList = targets()) {
  if (!idList.length) return;
  const rows = await api.previewRules({}, idList);
  const changes = rows.filter((r) => r.from !== r.to);
  if (!changes.length) return showToast('すでに今の規則どおりの名前です');
  const ok = await modal(`${changes.length} 枚の名前を付け直します`, [
    `今の規則（${state.settings.nameRule} / ${state.settings.folderRule || '直下'}）で付け直します。あとから履歴で元に戻せます。`,
    previewList(changes.slice(0, 8)),
    changes.length > 8 ? `ほか ${changes.length - 8} 枚` : '',
  ], { ok: '付け直す' });
  if (!ok) return;
  const r = await api.applyRules(idList);
  showToast(`${r.count} 枚の名前を付け直しました`, async () => { await api.undoOp(r.opId); refreshList(); });
  refreshList();
}

async function bulkMove(idList = targets()) {
  if (!idList.length) return;
  const r = await api.moveTo(idList);
  if (r.canceled) return;
  showToast(`${r.count} 枚を移動しました`, async () => { await api.undoOp(r.opId); refreshList(); });
  refreshList();
}

async function editItem(id = currentId) {
  if (!id) return;
  let res;
  try {
    res = await ShotEditor.open(id);
  } catch (err) {
    return showToast(String(err.message || err));
  }
  if (res.action === 'copy') {
    await api.copyPng(res.dataUrl);
    showToast('編集した画像をコピーしました');
  } else if (res.action === 'save') {
    const r = await api.saveEdited(id, res.dataUrl);
    if (!r.ok) return showToast(r.error || '保存できませんでした');
    await refreshList();
    setCurrent(r.item.id);
    showToast(`「${r.item.name}」として保存しました`, async () => { await api.undoLast(); refreshList(); });
  }
  cardNode(currentId)?.focus({ preventScroll: true });
}

function startDrag(e, id) {
  e.preventDefault();
  if (id) api.startDrag(id);
}

// ---------- 履歴 ----------

const KIND = { organize: '整理', rename: '名前', move: '移動', edit: '編集' };

async function renderHistory() {
  const ops = await api.history();
  $('#history-empty').hidden = ops.length > 0;
  $('#history-list').replaceChildren(...ops.map((o) => el('li', { class: o.undone ? 'undone' : '', 'data-op': o.id },
    el('span', { class: 'h-label' }, el('span', { class: 'kind' }, KIND[o.kind] || o.kind), o.label),
    el('span', { class: 'h-detail' }, `${fmtFull(o.at)} · ${o.entries.map((e) => (e.from ? `${e.from} → ${e.to}` : e.to)).join(' / ')}${o.count > o.entries.length ? ` ほか ${o.count - o.entries.length} 件` : ''}`),
    o.undone ? el('span', { class: 'muted small' }, '戻し済み') : el('button', { class: 'btn-ghost small-btn', onclick: async () => {
      const r = await api.undoOp(o.id);
      showToast(r.ok ? `元に戻しました（${r.done} 件${r.failed ? `、${r.failed} 件は戻せませんでした` : ''}）` : r.error);
      renderHistory();
      refreshList();
    } }, '元に戻す'))));
}

// ---------- 状態・設定 ----------

function renderStatus() {
  const s = state;
  $('#status-dot').className = 'dot' + (s.settings.paused || !s.watchOk ? ' off' : s.working ? ' busy' : '');
  $('#status-watch').textContent = s.settings.paused ? '一時停止中' : s.watchOk ? `見張り中: ${shortenPath(s.settings.watchDir)}` : `フォルダが見つかりません: ${shortenPath(s.settings.watchDir)}`;
  $('#status-watch').title = s.settings.watchDir;
  const ocrText = { idle: '文字読み取り: 待機中', downloading: '文字読み取り: 言語データを取得中…（初回のみ）', loading: '文字読み取り: 準備中…', ready: '文字読み取り: OK（ローカル）', error: '文字読み取り: 言語データを取得できません（文字なしで整理します）' }[s.ocrStatus] || '';
  $('#status-ocr').textContent = s.working ? `整理中…（${ocrText.replace('文字読み取り: ', '')}）` : ocrText;
  const q = s.quota;
  const quota = $('#status-quota');
  quota.textContent = q.limit == null ? `今日 ${q.count} 枚を整理（Pro）` : `今日 ${q.count} / ${q.limit} 枚`;
  quota.classList.toggle('full', q.limit != null && q.remaining === 0);
  const banner = $('#quota-banner');
  banner.hidden = !(q.limit != null && q.remaining === 0);
  banner.textContent = `無料版の今日の上限（${q.limit} 枚）に達しました。${q.skipped ? `${q.skipped} 枚はそのまま残しています。` : ''}明日になると、また自動で整理します。`;
  $('#plan-today').textContent = `今日は ${q.count} 枚を整理しました`;
  const ub = $('#undo-last');
  ub.disabled = !s.lastOp;
  ub.title = s.lastOp ? `元に戻す: ${s.lastOp.label}（Ctrl+Z）` : '戻せる操作はありません';
}

function renderSettings() {
  const s = state.settings;
  $('#watch-dir').textContent = s.watchDir;
  $('#watch-dir').title = s.watchDir;
  $('#output-dir').textContent = s.outputDir;
  $('#output-dir').title = s.outputDir;
  $('#set-only-shots').checked = s.onlyScreenshots;
  $('#set-dup').checked = s.duplicateCheck !== false;
  $('#set-paused').checked = s.paused;
  $('#set-notify').checked = s.notify !== false;
  $('#set-theme').value = s.theme || 'system';
  if (document.activeElement !== $('#set-shortcut')) $('#set-shortcut').value = s.shortcut || '';
  const sc = $('#shortcut-state');
  sc.textContent = !s.shortcut ? '（なし）' : state.shortcutOk ? `✓ 有効（${prettyKey(s.shortcut)}）` : '✗ 登録できませんでした（ほかのアプリが使っているかもしれません）';
  sc.className = `small ${state.shortcutOk || !s.shortcut ? 'muted' : 'danger'}`;
  if (document.activeElement?.closest('#rule-form') == null) {
    $('#name-rule').value = s.nameRule;
    $('#folder-rule').value = s.folderRule;
    $('#title-length').value = s.titleLength;
    updatePreview();
  }
  $('#ocr-detail').textContent = state.ocrMode === 'mock' ? 'テスト用の読み取り' : { idle: '待機中', downloading: '取得中', loading: '準備中', ready: '利用可能', error: `取得できませんでした（ネットワークを確認してください）${state.ocrError ? `: ${state.ocrError}` : ''}` }[state.ocrStatus] || '';
  $('#version').textContent = `Shotdana ${state.version}`;
  const tokens = $('#tokens');
  if (!tokens.childElementCount) {
    for (const t of state.tokens) {
      tokens.append(el('button', { type: 'button', class: 'token', onclick: () => {
        const input = lastRuleInput || $('#name-rule');
        const pos = input.selectionStart ?? input.value.length;
        input.value = input.value.slice(0, pos) + t + input.value.slice(input.selectionEnd ?? pos);
        input.focus();
        input.setSelectionRange(pos + t.length, pos + t.length);
        updatePreview();
      } }, t));
    }
    $('#presets').replaceChildren(...PRESETS.map(([label, n, f]) => el('button', { type: 'button', class: 'preset', title: `${n} / ${f}`, onclick: () => {
      $('#name-rule').value = n; $('#folder-rule').value = f; updatePreview(); $('#name-rule').focus();
    } }, label)));
    document.body.append(el('datalist', { id: 'tag-suggest' }, state.allTags.map((t) => el('option', { value: t }))));
  }
}

const currentRules = () => ({ nameRule: $('#name-rule').value, folderRule: $('#folder-rule').value, titleLength: Number($('#title-length').value) });

async function updatePreview() {
  $('#rule-preview').textContent = await api.previewName(currentRules());
}

async function saveRules() {
  await api.updateSettings(currentRules());
  $('#rule-saved').textContent = '保存しました（次に整理する画像から使います）';
  applyState(await api.getState());
}

async function renderCands() {
  const cands = await api.detectFolders();
  $('#folder-cands').replaceChildren(...cands.filter((c) => !c.current && c.shots > 0).slice(0, 3).map((c) => el('button', {
    class: 'chip', title: c.dir, onclick: async () => { await api.setFolder('watchDir', c.dir); applyState(await api.getState()); renderCands(); showToast(`「${c.label}」を見張ります`); },
  }, `${c.label}（スクショ ${c.shots} 枚）`)));
}

function applyState(s) {
  state = s;
  renderStatus();
  renderSettings();
}

function selectTab(name) {
  tab = name;
  for (const b of $$('.tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === name));
  $('#panel-shelf').hidden = name !== 'shelf';
  $('#panel-history').hidden = name !== 'history';
  $('#panel-settings').hidden = name !== 'settings';
  if (name === 'history') renderHistory();
  if (name === 'settings') renderCands();
}

// main からのイベント（webContents.send）と invoke の返事は順番が保証されない。
// 遅い PC では返事の後に進み具合が届いて集計のお知らせを上書きするので、実行中の回の分だけ受け付ける。
let batchRun = 0;
let batchActive = false;

async function organizeExisting() {
  const run = ++batchRun;
  batchActive = true;
  $('#existing-result').textContent = '整理しています…';
  let r;
  try {
    r = await api.organizeExisting();
  } finally {
    if (run === batchRun) batchActive = false;
  }
  if (r.running) return showToast('いま整理しています。終わるまでお待ちください');
  const msg = r.found === 0 ? '整理する画像はありませんでした' : `${r.ok} 枚を整理しました${r.skipped ? `（上限のため ${r.skipped} 枚はそのまま）` : ''}`;
  $('#existing-result').textContent = msg;
  showToast(msg);
  refreshList();
}

// 整理のたびに一覧を作り直すと重いので、続けて来たときはまとめて 1 回にする
let organizedTimer = null;
function refreshSoon() {
  clearTimeout(organizedTimer);
  organizedTimer = setTimeout(() => refreshList(), 150);
}

// 直近のスクショを呼び出す（グローバルショートカット）
async function summonLatest() {
  selectTab('shelf');
  query = '';
  $('#search').value = '';
  filter = { tags: [], from: '', to: '', folder: '', favorite: false, duplicates: false };
  await refreshList({ keepScroll: false });
  const newest = [...items].sort((a, b) => b.organizedAt - a.organizedAt)[0];
  if (!newest) return;
  await openDetail(newest.id);
  cardNode(newest.id)?.focus();
}

// ---------- 初回ガイド ----------

let guideStep = 0;
let guideChoice = null;

function openGuide() {
  guideStep = 0;
  guideChoice = state.settings.watchDir;
  $('#guide').hidden = false;
  renderGuide();
  $('#guide-next').focus();
}

async function renderGuide() {
  for (const s of $$('.guide-step')) s.hidden = Number(s.dataset.step) !== guideStep;
  $$('.steps i').forEach((i, n) => i.classList.toggle('on', n <= guideStep));
  $('#guide-back').hidden = guideStep === 0;
  $('#guide-next').textContent = guideStep === 2 ? 'はじめる' : '次へ';
  if (guideStep === 1) {
    const cands = await api.detectFolders();
    const box = $('#guide-cands');
    const pick = (dir) => { guideChoice = dir; for (const b of $$('.guide-cand')) b.setAttribute('aria-checked', String(b.dataset.dir === dir)); };
    box.replaceChildren(...cands.map((c) => el('button', {
      class: 'guide-cand', role: 'radio', 'aria-checked': String(c.dir === guideChoice), 'data-dir': c.dir,
      onclick: () => pick(c.dir),
      onkeydown: (e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        const list = $$('.guide-cand');
        const n = list[(list.indexOf(e.currentTarget) + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length];
        n.focus();
        pick(n.dataset.dir);
      },
    }, el('span', { class: 'gc-main' }, el('b', {}, c.label), el('span', { class: 'gc-path' }, c.dir)), el('span', { class: 'gc-count' }, `スクショ ${c.shots} 枚`))));
    if (!cands.some((c) => c.dir === guideChoice)) box.prepend(el('button', { class: 'guide-cand', role: 'radio', 'aria-checked': 'true', 'data-dir': guideChoice, onclick: () => pick(guideChoice) }, el('span', { class: 'gc-main' }, el('b', {}, '選んだフォルダ'), el('span', { class: 'gc-path' }, guideChoice))));
  }
  if (guideStep === 2) {
    $('#guide-output').textContent = shortenPath(state.settings.outputDir);
    $('#guide-shortcut').textContent = prettyKey(state.settings.shortcut);
    const cands = await api.detectFolders();
    const c = cands.find((x) => x.dir === guideChoice);
    const n = c ? (state.settings.onlyScreenshots ? c.shots : c.images) : 0;
    $('#guide-existing-wrap').hidden = n === 0;
    $('#guide-existing-label').textContent = `このフォルダに今あるスクリーンショット ${n} 枚も整理する${state.quota.limit != null && n > state.quota.remaining ? `（無料版は今日あと ${state.quota.remaining} 枚まで）` : ''}`;
  }
}

async function guideNext() {
  if (guideStep === 1 && guideChoice && guideChoice !== state.settings.watchDir) {
    await api.setFolder('watchDir', guideChoice);
    applyState(await api.getState());
  }
  if (guideStep < 2) { guideStep++; await renderGuide(); return $('#guide-next').focus(); }
  const existing = !$('#guide-existing-wrap').hidden && $('#guide-existing').checked;
  await finishGuide();
  if (existing) organizeExisting();
}

async function finishGuide() {
  $('#guide').hidden = true;
  applyState(await api.updateSettings({ onboarded: true }));
  $('#search').focus();
}

// ---------- キーボード ----------

function onKey(e) {
  if (ShotEditor.isOpen()) return;
  if (!$('#help').hidden) { if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); $('#help').hidden = true; } return; }
  if (!$('#guide').hidden) { if (e.key === 'Escape') { e.preventDefault(); finishGuide(); } return; }
  if (!$('#modal').hidden) return;
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key;
  const typing = isTyping(e.target);

  if (mod && ['1', '2', '3'].includes(k)) { e.preventDefault(); return selectTab(['shelf', 'history', 'settings'][Number(k) - 1]); }
  if (mod && k.toLowerCase() === 'f') { e.preventDefault(); selectTab('shelf'); return $('#search').focus(); }
  if (mod && k.toLowerCase() === 'z' && !typing) { e.preventDefault(); return undoLast(); }

  if (e.target === $('#search')) {
    if (k === 'ArrowDown' || k === 'Enter') {
      e.preventDefault();
      if (items.length) {
        setCurrent(cardNode(currentId) ? currentId : items[0].id);
        if (k === 'Enter') openDetail(currentId);
      }
    } else if (k === 'Escape') {
      e.preventDefault();
      if ($('#search').value) { $('#search').value = ''; query = ''; scheduleList(); } else $('#search').blur();
    }
    return;
  }
  if (typing) return;

  if (k === '/') { e.preventDefault(); selectTab('shelf'); return $('#search').focus(); }
  if (k === '?') { e.preventDefault(); return showHelp(); }
  if (k === 'Escape') {
    if (detailOpen) return closeDetail();
    if (selected.size) return clearSelection();
    if (hasFilter() || query) { $('#search').value = ''; query = ''; return clearFilters(); }
    return;
  }
  if (tab !== 'shelf') return;
  if (e.target.closest?.('button, a') && (k === 'Enter' || k === ' ')) return; // ボタンはそのまま押す
  const arrows = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
  if (arrows[k]) {
    e.preventDefault();
    if (e.shiftKey && currentId) toggleSelect(currentId, true);
    moveFocus(arrows[k]);
    if (e.shiftKey && currentId) toggleSelect(currentId, true);
    return;
  }
  if (mod && k.toLowerCase() === 'a') { e.preventDefault(); for (const it of items) toggleSelect(it.id, true); return; }
  if (mod && k === 'Enter') { e.preventDefault(); if (currentId) api.openItem(currentId); return; }
  if (mod || e.altKey) return;
  const act = {
    enter: () => currentId && (detailOpen ? api.openItem(currentId) : openDetail(currentId)),
    ' ': () => currentId && toggleSelect(currentId),
    o: () => currentId && api.openItem(currentId),
    c: () => copyImage(),
    t: () => copyText(),
    e: () => editItem(),
    f: () => toggleFavorite(),
    u: () => undoItem(),
    delete: () => trashItems(),
    backspace: () => trashItems(),
    home: () => items.length && setCurrent(items[0].id),
    end: () => items.length && setCurrent(items[items.length - 1].id),
  }[k.toLowerCase()];
  if (act) { e.preventDefault(); act(); }
}

function showHelp() {
  $('#help').hidden = false;
  $('#help-close').focus();
}

// ---------- イベント ----------

function bind() {
  for (const b of $$('.tabs button')) b.addEventListener('click', () => selectTab(b.dataset.tab));
  $('#help-btn').addEventListener('click', showHelp);
  $('#show-help').addEventListener('click', showHelp);
  $('#help-close').addEventListener('click', () => { $('#help').hidden = true; });
  $('#search').addEventListener('input', (e) => {
    query = e.target.value;
    if (tab !== 'shelf') selectTab('shelf');
    scheduleList();
  });
  $('#undo-last').addEventListener('click', undoLast);

  // 棚のカード（イベントはまとめて受ける）
  const shelf = $('#shelf');
  shelf.addEventListener('click', (e) => {
    const n = e.target.closest('.shot');
    if (!n) return;
    const id = n.dataset.id;
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'select') { setCurrent(id, { focus: false }); return toggleSelect(id); }
    if (act === 'fav') return toggleFavorite([id]);
    if (e.shiftKey && lastClickedId) {
      const a = items.findIndex((i) => i.id === lastClickedId), b = items.findIndex((i) => i.id === id);
      for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (i >= 0) toggleSelect(items[i].id, true);
      return setCurrent(id);
    }
    lastClickedId = id;
    if (e.ctrlKey || e.metaKey || selected.size) { setCurrent(id); return toggleSelect(id); }
    openDetail(id);
  });
  shelf.addEventListener('dblclick', (e) => {
    const n = e.target.closest('.shot');
    if (n && !e.target.closest('[data-act]')) api.openItem(n.dataset.id);
  });
  shelf.addEventListener('dragstart', (e) => {
    const n = e.target.closest('.shot');
    if (n) startDrag(e, n.dataset.id);
  });
  shelf.addEventListener('focusin', (e) => {
    const n = e.target.closest('.shot');
    if (n && n.dataset.id !== currentId) setCurrent(n.dataset.id, { focus: false, scroll: false });
  });

  // サイドバー
  for (const b of $$('[data-lib]')) b.addEventListener('click', () => {
    filter.favorite = b.dataset.lib === 'favorite';
    filter.duplicates = b.dataset.lib === 'duplicates';
    scheduleList();
  });
  $('#date-from').addEventListener('change', (e) => { filter.from = e.target.value; scheduleList(); });
  $('#date-to').addEventListener('change', (e) => { filter.to = e.target.value; scheduleList(); });
  for (const b of $$('[data-range]')) b.addEventListener('click', () => {
    const now = new Date();
    const r = b.dataset.range;
    filter.to = ymd(now);
    filter.from = r === 'today' ? ymd(now) : r === 'week' ? ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)) : ymd(new Date(now.getFullYear(), now.getMonth(), 1));
    scheduleList();
  });
  $('#clear-filters').addEventListener('click', clearFilters);

  // 選択バー
  $('#sel-all').addEventListener('click', () => { for (const it of items) toggleSelect(it.id, true); });
  $('#sel-clear').addEventListener('click', clearSelection);
  $('#sel-rules').addEventListener('click', () => bulkRules());
  $('#sel-move').addEventListener('click', () => bulkMove());
  $('#sel-fav').addEventListener('click', () => toggleFavorite());
  $('#sel-trash').addEventListener('click', () => trashItems());

  // 詳細
  $('#detail-close').addEventListener('click', closeDetail);
  $('#d-prev').addEventListener('click', () => moveFocus('left'));
  $('#d-next').addEventListener('click', () => moveFocus('right'));
  $('#d-open').addEventListener('click', () => api.openItem(currentId));
  $('#d-show').addEventListener('click', () => api.showItem(currentId));
  $('#d-copy').addEventListener('click', () => copyImage());
  $('#d-copytext').addEventListener('click', () => copyText());
  $('#d-edit').addEventListener('click', () => editItem());
  $('#d-fav').addEventListener('click', () => toggleFavorite([currentId]));
  $('#d-undo').addEventListener('click', () => undoItem());
  $('#d-trash').addEventListener('click', () => trashItems([currentId]));
  $('#d-img').addEventListener('dragstart', (e) => startDrag(e, currentId));
  $('#d-img').addEventListener('dblclick', () => api.openItem(currentId));
  $('#rename-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await api.rename(currentId, $('#d-name').value);
    $('#d-name').blur();
    if (!r.ok) return showToast(r.error);
    if (r.name) showToast(`「${r.name}」に名前を変えました`, async () => { await api.undoLast(); refreshList(); });
    refreshList();
  });
  $('#d-name').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); e.target.blur(); renderDetail(currentId); } });

  // 設定
  for (const b of $$('[data-choose]')) b.addEventListener('click', () => api.chooseFolder(b.dataset.choose));
  for (const b of $$('[data-open]')) b.addEventListener('click', () => api.openFolder(b.dataset.open));
  $('#set-only-shots').addEventListener('change', (e) => api.updateSettings({ onlyScreenshots: e.target.checked }));
  $('#set-dup').addEventListener('change', (e) => api.updateSettings({ duplicateCheck: e.target.checked }));
  $('#set-paused').addEventListener('change', (e) => api.updateSettings({ paused: e.target.checked }));
  $('#set-notify').addEventListener('change', (e) => api.updateSettings({ notify: e.target.checked }));
  $('#set-theme').addEventListener('change', (e) => api.updateSettings({ theme: e.target.value }));
  $('#shortcut-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    applyState(await api.updateSettings({ shortcut: $('#set-shortcut').value }));
    showToast(state.shortcutOk ? 'ショートカットを変更しました' : 'このショートカットは使えませんでした');
  });
  $('#organize-existing').addEventListener('click', organizeExisting);
  $('#organize-existing-empty').addEventListener('click', organizeExisting);
  for (const id of ['#name-rule', '#folder-rule']) {
    $(id).addEventListener('input', updatePreview);
    $(id).addEventListener('focus', (e) => { lastRuleInput = e.target; });
  }
  $('#rule-form').addEventListener('submit', async (e) => { e.preventDefault(); await saveRules(); document.activeElement?.blur(); });
  $('#rule-reset').addEventListener('click', () => {
    [, $('#name-rule').value, $('#folder-rule').value] = PRESETS[0];
    $('#title-length').value = 20;
    updatePreview();
  });
  $('#preview-recent').addEventListener('click', async () => {
    const rows = await api.previewRules(currentRules());
    $('#rule-preview-list').replaceChildren(...(rows.length ? [...previewList(rows).children] : [el('li', {}, 'まだ整理済みの画像がありません')]));
  });
  $('#preview-dry').addEventListener('click', async () => {
    $('#rule-preview-list').replaceChildren(el('li', {}, '読み取っています…'));
    const rows = await api.dryRun(currentRules());
    $('#rule-preview-list').replaceChildren(...(rows.length ? [...previewList(rows).children] : [el('li', {}, '見張るフォルダに対象の画像がありません')]));
  });
  $('#rule-apply-all').addEventListener('click', async () => {
    await saveRules();
    const all = (await api.list({})).items.map((i) => i.id);
    if (!all.length) return showToast('整理済みの画像がありません');
    selectTab('shelf');
    await bulkRules(all);
  });
  $('#show-guide').addEventListener('click', openGuide);
  $('#contact').addEventListener('click', () => api.contact());

  // ガイド
  $('#guide-next').addEventListener('click', guideNext);
  $('#guide-back').addEventListener('click', () => { guideStep = Math.max(0, guideStep - 1); renderGuide(); });
  $('#guide-skip').addEventListener('click', finishGuide);
  $('#guide-choose').addEventListener('click', async () => {
    const dir = await api.chooseFolder('watchDir');
    if (dir) { guideChoice = dir; applyState(await api.getState()); renderGuide(); }
  });

  document.addEventListener('keydown', onKey);

  api.onChanged((s) => {
    const totalChanged = state && s.total !== state.total;
    applyState(s);
    if (totalChanged) refreshList();
  });
  api.onBatchProgress(({ done, total }) => {
    if (!batchActive) return; // 返事の後に遅れて届いた分は捨てる
    const text = `整理しています… ${done} / ${total}`;
    $('#existing-result').textContent = text;
    if (done < total) showToast(text);
  });
  api.onOrganized((item) => {
    // まとめて整理しているときは 1 枚ずつのお知らせは出さない（進み具合と最後の集計だけ）
    if (item.manual) return refreshSoon();
    showToast(`「${item.name}」に整理しました${item.duplicate ? '（重複）' : ''}`, async () => {
      const r = await api.undo(item.id);
      showToast(r.ok ? '元の場所・元の名前に戻しました' : r.error);
      refreshList();
    });
    refreshSoon();
  });
  api.onSummonLatest(summonLatest);
}

(async () => {
  bind();
  applyState(await api.getState());
  await refreshList();
  if (!state.settings.onboarded) openGuide();
})();
