(() => {
  'use strict';
  const C = globalThis.HikidashiCore;
  const api = window.hikidashi;
  const $ = (id) => document.getElementById(id);

  let state = null;
  let tab = 'history';
  let selected = 0;
  let editingId = null;
  let pendingTemplate = null;

  // ---------- 共通 ----------
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), 1600);
  }

  function preview(text, max = 140) {
    const one = text.replace(/\s+/g, ' ').trim();
    return one.length > max ? one.slice(0, max) + '…' : one;
  }

  function ago(at) {
    const s = Math.max(0, Math.round((Date.now() - at) / 1000));
    if (s < 60) return 'たった今';
    if (s < 3600) return `${Math.floor(s / 60)} 分前`;
    if (s < 86400) return `${Math.floor(s / 3600)} 時間前`;
    return `${Math.floor(s / 86400)} 日前`;
  }

  function el(tag, props = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') e.className = v;
      else if (k === 'dataset') Object.assign(e.dataset, v);
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const c of children) e.append(c);
    return e;
  }

  function setTab(next) {
    tab = next;
    for (const b of document.querySelectorAll('[role=tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === next));
    for (const name of ['history', 'templates', 'settings']) $(`panel-${name}`).hidden = name !== next;
    selected = 0;
    render();
    if (next === 'history') $('search').focus();
    if (next === 'templates') $('tpl-search').focus();
  }

  // ---------- 履歴 ----------
  function visibleHistory() {
    const items = C.search(state.history, $('search').value);
    return [...items.filter((h) => h.pinned), ...items.filter((h) => !h.pinned)];
  }

  async function copy(text, label = 'コピーしました') {
    await api.copyText(text);
    toast(label);
  }

  function renderHistory() {
    const list = $('history-list');
    const items = visibleHistory();
    if (selected >= items.length) selected = Math.max(0, items.length - 1);
    list.replaceChildren(...items.map((h, i) => el('li', {
      class: 'item' + (i === selected ? ' selected' : '') + (h.pinned ? ' pinned' : ''),
      'aria-selected': String(i === selected),
      dataset: { id: h.id },
      onclick: () => copy(h.text),
    },
      el('div', { class: 'text' }, preview(h.text)),
      el('div', { class: 'meta' },
        el('span', { class: 'muted' }, (h.pinned ? '📌 ' : '') + ago(h.at) + ` ・ ${h.text.length} 文字`),
        el('span', { class: 'actions' },
          el('button', { class: 'icon', title: h.pinned ? 'ピンを外す' : 'ピン留め', 'aria-label': h.pinned ? 'ピンを外す' : 'ピン留め', onclick: (e) => { e.stopPropagation(); api.togglePin(h.id); } }, h.pinned ? '外す' : 'ピン'),
          el('button', { class: 'icon', title: '削除', 'aria-label': '削除', onclick: (e) => { e.stopPropagation(); api.removeHistory(h.id); } }, '削除'),
        ),
      ),
    )));
    $('history-empty').hidden = state.history.length > 0;
    $('paused-banner').hidden = !state.settings.paused;
    $('history-count').textContent = `${state.history.length} / ${state.limits.history} 件`;
    list.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
  }

  // ---------- 定型文 ----------
  function visibleTemplates() {
    const q = $('tpl-search').value;
    return C.search(state.templates.map((t) => ({ ...t, text: t.body })), q);
  }

  async function useTemplate(t) {
    const labels = C.templateInputs(t.body);
    if (labels.length === 0) {
      const text = await api.expandTemplate(t.id, {});
      return copy(text, `「${t.name}」をコピーしました`);
    }
    pendingTemplate = t;
    $('input-title').textContent = t.name;
    $('input-fields').replaceChildren(...labels.map((label, i) => el('label', {}, label, el('input', { 'data-label': label, ...(i === 0 ? { autofocus: '' } : {}) }))));
    $('input-form').hidden = false;
    updateInputPreview();
    $('input-fields').querySelector('input')?.focus();
  }

  function collectInputs() {
    const inputs = {};
    for (const i of $('input-fields').querySelectorAll('input')) inputs[i.dataset.label] = i.value;
    return inputs;
  }

  function updateInputPreview() {
    if (!pendingTemplate) return;
    $('input-preview').textContent = C.expandTemplate(pendingTemplate.body, { inputs: collectInputs(), clipboard: '（コピー中の文字）' });
  }

  function openEditor(t) {
    editingId = t ? t.id : null;
    $('tpl-form-title').textContent = t ? '定型文を編集' : '新しい定型文';
    $('tpl-name').value = t ? t.name : '';
    $('tpl-body').value = t ? t.body : '';
    $('tpl-error').textContent = '';
    $('tpl-delete').hidden = !t;
    $('tpl-form').hidden = false;
    $('tpl-name').focus();
  }

  function renderTemplates() {
    const items = visibleTemplates();
    if (selected >= items.length) selected = Math.max(0, items.length - 1);
    $('template-list').replaceChildren(...items.map((t, i) => el('li', {
      class: 'item' + (i === selected ? ' selected' : ''),
      dataset: { id: t.id },
      onclick: () => useTemplate(t),
    },
      el('div', { class: 'name' }, t.name),
      el('div', { class: 'text muted' }, preview(t.body, 100)),
      el('div', { class: 'meta' }, el('span'), el('span', { class: 'actions' },
        el('button', { class: 'icon', 'aria-label': `${t.name} を編集`, onclick: (e) => { e.stopPropagation(); openEditor(t); } }, '編集'))),
    )));
    const lim = state.limits.templates;
    $('template-count').textContent = lim ? `${state.templates.length} / ${lim} 件（無料版）` : `${state.templates.length} 件`;
  }

  // ---------- 設定 ----------
  function renderSettings() {
    $('set-halfwidth').checked = state.settings.halfWidthOnCopy;
    $('set-paused').checked = state.settings.paused;
    $('shortcut-label').textContent = state.platform === 'darwin' ? '⌘ + Shift + V' : 'Ctrl + Shift + V';
    $('shortcut-warning').hidden = state.shortcutOk;
    $('plan-text').textContent = state.settings.pro
      ? 'Pro 版です。履歴 1,000 件、定型文は無制限です。'
      : `無料版です。履歴は ${state.limits.history} 件、定型文は ${state.limits.templates} 件まで保存できます。Pro 版（履歴 1,000 件・定型文無制限）は準備中です。`;
    $('data-file').textContent = `保存場所: ${state.dataFile}`;
    $('version').textContent = `Hikidashi ${state.version}`;
  }

  function render() {
    if (!state) return;
    if (tab === 'history') renderHistory();
    if (tab === 'templates') renderTemplates();
    if (tab === 'settings') renderSettings();
  }

  // ---------- イベント ----------
  for (const b of document.querySelectorAll('[role=tab]')) b.addEventListener('click', () => setTab(b.dataset.tab));
  $('search').addEventListener('input', () => { selected = 0; renderHistory(); });
  $('tpl-search').addEventListener('input', () => { selected = 0; renderTemplates(); });
  $('clear-history').addEventListener('click', () => { api.clearHistory(); toast('ピン以外の履歴を消しました'); });
  $('new-template').addEventListener('click', () => openEditor(null));
  $('tpl-cancel').addEventListener('click', () => { $('tpl-form').hidden = true; });
  $('tpl-delete').addEventListener('click', async () => { await api.removeTemplate(editingId); $('tpl-form').hidden = true; toast('削除しました'); });
  $('tpl-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await api.saveTemplate({ id: editingId, name: $('tpl-name').value, body: $('tpl-body').value });
    if (!res.ok) { $('tpl-error').textContent = res.error; return; }
    $('tpl-form').hidden = true;
    toast('保存しました');
  });
  $('input-fields').addEventListener('input', updateInputPreview);
  $('input-cancel').addEventListener('click', () => { $('input-form').hidden = true; pendingTemplate = null; });
  $('input-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const t = pendingTemplate;
    const text = await api.expandTemplate(t.id, collectInputs());
    $('input-form').hidden = true;
    pendingTemplate = null;
    copy(text, `「${t.name}」をコピーしました`);
  });
  $('set-halfwidth').addEventListener('change', (e) => api.updateSettings({ halfWidthOnCopy: e.target.checked }));
  $('contact').addEventListener('click', () => api.contact());
  $('set-paused').addEventListener('change', (e) => api.updateSettings({ paused: e.target.checked }));

  document.addEventListener('keydown', (e) => {
    const sheetOpen = !$('tpl-form').hidden || !$('input-form').hidden;
    if (e.key === 'Escape') {
      if (sheetOpen) { $('tpl-form').hidden = true; $('input-form').hidden = true; pendingTemplate = null; }
      else api.hide();
      return;
    }
    if (sheetOpen || tab === 'settings') return;
    const items = tab === 'history' ? visibleHistory() : visibleTemplates();
    if (e.key === 'ArrowDown') { selected = Math.min(items.length - 1, selected + 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { selected = Math.max(0, selected - 1); render(); e.preventDefault(); }
    else if (e.key === 'Enter' && items[selected]) {
      e.preventDefault();
      if (tab === 'history') copy(items[selected].text);
      else useTemplate(state.templates.find((t) => t.id === items[selected].id));
    } else if (e.key === 'Tab' && e.ctrlKey) {
      e.preventDefault();
      setTab(tab === 'history' ? 'templates' : tab === 'templates' ? 'settings' : 'history');
    }
  });

  api.onState((s) => { state = s; render(); });
  api.onFocusSearch(() => {
    const box = tab === 'templates' ? $('tpl-search') : $('search');
    box.focus();
    box.select();
    selected = 0;
    render();
  });
  api.getState().then((s) => { state = s; render(); $('search').focus(); });
  setInterval(() => { if (tab === 'history' && state) renderHistory(); }, 60_000);
})();
