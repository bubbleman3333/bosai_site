'use strict';
/* global shotdana */
const $ = (sel) => document.querySelector(sel);
const api = window.shotdana;

let state = null;
let query = '';
let listTimer = null;
let toastTimer = null;

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null) n.append(c);
  return n;
}

const fmtMonth = (t) => { const d = new Date(t); return `${d.getFullYear()}年${d.getMonth() + 1}月`; };
const fmtWhen = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

function shortenPath(p) {
  return String(p || '').replace(/^\/(Users|home)\/[^/]+/, '~').replace(/^[A-Z]:\\Users\\[^\\]+/i, '~');
}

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

function showToast(text, undoId) {
  $('#toast-text').textContent = text;
  const btn = $('#toast-undo');
  btn.hidden = !undoId;
  btn.onclick = undoId ? async () => { await doUndo(undoId); } : null;
  $('#toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('show'), undoId ? 7000 : 2600);
}

async function doUndo(id) {
  const r = await api.undo(id);
  showToast(r.ok ? '元の場所に戻しました' : r.error || '戻せませんでした');
  refreshList();
}

function card(item) {
  const open = () => api.openItem(item.id);
  return el('article', { class: `shot${item.missing ? ' missing' : ''}`, 'data-id': item.id, title: item.path, tabindex: '0', onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(); } },
    el('div', { class: 'thumb', onclick: open }, el('img', { src: `shotdana://thumb/${encodeURIComponent(item.id)}`, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() })),
    el('div', { class: 'body', onclick: open },
      el('div', { class: 'name' }, item.name),
      el('div', { class: 'excerpt' }, item.excerpt ? highlight(item.excerpt, query) : el('span', { class: 'muted' }, '（文字は読み取れませんでした）')),
      el('div', { class: 'when' }, `${fmtWhen(item.takenAt)} 撮影 · 元: ${item.originalName}`)),
    el('div', { class: 'acts' },
      el('button', { class: 'icon', 'data-act': 'show', onclick: () => api.showItem(item.id) }, 'フォルダで表示'),
      el('button', { class: 'icon', 'data-act': 'copy', title: '画像をクリップボードにコピー', onclick: async () => showToast((await api.copyItem(item.id)) ? '画像をコピーしました' : 'コピーできませんでした') }, '画像コピー'),
      el('button', { class: 'icon', 'data-act': 'copy-text', onclick: async () => { await api.copyText(item.id); showToast('文字をコピーしました'); }, title: '読み取った文字をコピー' }, '文字コピー'),
      el('button', { class: 'icon undo', 'data-act': 'undo', title: '元の場所・元の名前に戻す', onclick: () => doUndo(item.id) }, '元に戻す')));
}

async function refreshList() {
  const { items, total } = await api.list(query);
  const shelf = $('#shelf');
  shelf.replaceChildren();
  const groups = new Map();
  for (const it of items) {
    const key = fmtMonth(it.takenAt);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it);
  }
  // 撮影月の新しい順
  const ordered = [...groups.entries()].sort((a, b) => Math.max(...b[1].map((i) => i.takenAt)) - Math.max(...a[1].map((i) => i.takenAt)));
  for (const [label, list] of ordered) {
    list.sort((a, b) => b.takenAt - a.takenAt);
    shelf.append(el('section', { class: 'shelf-group' },
      el('h3', { class: 'shelf-label' }, label, el('span', { class: 'count' }, `${list.length} 枚`)),
      el('div', { class: 'shelf-row' }, list.map(card))));
  }
  const totalAll = state?.total ?? 0;
  $('#shelf-empty').hidden = totalAll > 0;
  $('#no-results').hidden = !(totalAll > 0 && total === 0);
  $('#list-more').hidden = total <= items.length;
  $('#list-more').textContent = `ほか ${total - items.length} 枚。検索で絞り込んでください。`;
}

function renderStatus() {
  const s = state;
  const dot = $('#status-dot');
  dot.className = 'dot' + (s.settings.paused || !s.watchOk ? ' off' : s.working ? ' busy' : '');
  $('#status-watch').textContent = s.settings.paused ? '一時停止中' : s.watchOk ? `見張り中: ${shortenPath(s.settings.watchDir)}` : `フォルダが見つかりません: ${shortenPath(s.settings.watchDir)}`;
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
}

function renderSettings() {
  const s = state.settings;
  $('#watch-dir').textContent = s.watchDir;
  $('#watch-dir').title = s.watchDir;
  $('#output-dir').textContent = s.outputDir;
  $('#output-dir').title = s.outputDir;
  $('#set-only-shots').checked = s.onlyScreenshots;
  $('#set-paused').checked = s.paused;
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
        const input = $('#name-rule');
        const pos = input.selectionStart ?? input.value.length;
        input.value = input.value.slice(0, pos) + t + input.value.slice(input.selectionEnd ?? pos);
        input.focus();
        input.setSelectionRange(pos + t.length, pos + t.length);
        updatePreview();
      } }, t));
    }
  }
}

async function updatePreview() {
  $('#rule-preview').textContent = await api.previewName({ nameRule: $('#name-rule').value, folderRule: $('#folder-rule').value });
}

function applyState(s) {
  state = s;
  renderStatus();
  renderSettings();
}

function selectTab(name) {
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === name));
  $('#panel-shelf').hidden = name !== 'shelf';
  $('#panel-settings').hidden = name !== 'settings';
}

async function organizeExisting() {
  $('#existing-result').textContent = '整理しています…';
  const r = await api.organizeExisting();
  const msg = r.found === 0 ? '整理する画像はありませんでした' : `${r.ok} 枚を整理しました${r.skipped ? `（上限のため ${r.skipped} 枚はそのまま）` : ''}`;
  $('#existing-result').textContent = msg;
  showToast(msg);
  refreshList();
}

function bind() {
  for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', () => selectTab(b.dataset.tab));
  $('#search').addEventListener('input', (e) => {
    query = e.target.value;
    selectTab('shelf');
    clearTimeout(listTimer);
    listTimer = setTimeout(refreshList, 120);
  });
  $('#undo-last').addEventListener('click', async () => {
    const r = await api.undoLast();
    showToast(r.ok ? '直前の整理を元に戻しました' : r.error);
    refreshList();
  });
  for (const b of document.querySelectorAll('[data-choose]')) b.addEventListener('click', () => api.chooseFolder(b.dataset.choose));
  for (const b of document.querySelectorAll('[data-open]')) b.addEventListener('click', () => api.openFolder(b.dataset.open));
  $('#set-only-shots').addEventListener('change', (e) => api.updateSettings({ onlyScreenshots: e.target.checked }));
  $('#set-paused').addEventListener('change', (e) => api.updateSettings({ paused: e.target.checked }));
  $('#organize-existing').addEventListener('click', organizeExisting);
  $('#organize-existing-empty').addEventListener('click', organizeExisting);
  $('#name-rule').addEventListener('input', updatePreview);
  $('#folder-rule').addEventListener('input', updatePreview);
  $('#rule-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    await api.updateSettings({ nameRule: $('#name-rule').value, folderRule: $('#folder-rule').value, titleLength: Number($('#title-length').value) });
    $('#rule-saved').textContent = '保存しました（次に整理する画像から使います）';
    document.activeElement?.blur();
    applyState(await api.getState());
  });
  $('#rule-reset').addEventListener('click', () => {
    $('#name-rule').value = '{年}-{月}-{日}_{時}{分}_{文字}';
    $('#folder-rule').value = '{年}/{月}';
    $('#title-length').value = 20;
    updatePreview();
  });
  $('#contact').addEventListener('click', () => api.contact());
  api.onChanged((s) => {
    const totalChanged = state && s.total !== state.total;
    applyState(s);
    if (totalChanged) refreshList();
  });
  api.onOrganized((item) => {
    showToast(`「${item.name}」に整理しました`, item.id);
    refreshList();
  });
}

(async () => {
  bind();
  applyState(await api.getState());
  await refreshList();
})();
