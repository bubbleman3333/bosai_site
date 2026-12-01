(() => {
  'use strict';
  const C = globalThis.HikidashiCore;
  const api = window.hikidashi;
  const $ = (id) => document.getElementById(id);

  let state = null;
  let tab = 'history';
  const sel = { history: 0, templates: 0 };
  let historyFilter = 'all';
  let templateFolder = '';
  let editingId = null;
  let pendingTemplate = null;
  let capturing = false;
  let guideStep = 0;
  let dragId = null;
  const imageCache = new Map();

  const isMac = () => state?.platform === 'darwin';
  const modName = () => (isMac() ? '⌘' : 'Ctrl');

  // ---------------------------------------------------------------- 共通

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  function oneLine(text, max = 140) {
    const one = String(text).replace(/\s+/g, ' ').trim();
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
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'dataset') Object.assign(e.dataset, v);
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children) if (c !== null && c !== undefined && c !== false) e.append(c);
    return e;
  }

  function anyOverlayOpen() {
    return !$('menu').hidden || !$('guide').hidden || !$('keys-help').hidden;
  }

  function sheetOpen() {
    return !$('tpl-form').hidden || !$('input-form').hidden;
  }

  function setTab(next) {
    tab = next;
    for (const b of document.querySelectorAll('[role=tab]')) {
      b.setAttribute('aria-selected', String(b.dataset.tab === next));
      b.tabIndex = b.dataset.tab === next ? 0 : -1;
    }
    for (const name of ['history', 'templates', 'settings']) $(`panel-${name}`).hidden = name !== next;
    render();
    if (next === 'history') $('search').focus();
    if (next === 'templates') $('tpl-search').focus();
    if (next === 'settings') $('set-autopaste').focus();
  }

  // ---------------------------------------------------------------- 貼り付け・コピー

  async function deliver(payload, { paste = true, label } = {}) {
    const res = await api.deliver(payload, { paste });
    if (!res?.ok) { toast('コピーできませんでした'); return; }
    toast(res.pasted ? '貼り付けました' : label || 'コピーしました');
  }

  function deliverItem(item, opts = {}) {
    if (!item) return;
    if (item.type === 'image') return deliver({ kind: 'image', id: item.id }, { ...opts, label: '画像をコピーしました' });
    return deliver({ kind: 'text', text: item.text }, opts);
  }

  // ---------------------------------------------------------------- 履歴

  function historyFilters() {
    const f = [{ id: 'all', label: 'すべて' }, { id: 'pinned', label: '📌 ピン' }];
    for (const name of C.folderNames(state.history.filter((h) => h.pinned))) f.push({ id: `folder:${name}`, label: `📁 ${name}` });
    if (state.history.some((h) => h.type === 'image')) f.push({ id: 'images', label: '🖼 画像' });
    return f;
  }

  function visibleHistory() {
    if (!historyFilters().some((f) => f.id === historyFilter)) historyFilter = 'all';
    return C.search(C.filterHistory(state.history, historyFilter), $('search').value);
  }

  function renderChips(container, chips, current, onPick) {
    container.replaceChildren(...chips.map((c) => el('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(c.id === current), tabindex: '-1', onclick: () => onPick(c.id),
    }, c.label)));
    container.hidden = chips.length <= 1;
  }

  function numBadge(i) {
    return i < 9 ? el('span', { class: 'num', 'aria-hidden': 'true' }, String(i + 1)) : el('span', { class: 'num blank', 'aria-hidden': 'true' });
  }

  function historyRow(h, i, selected) {
    const isImg = h.type === 'image';
    const body = isImg
      ? el('div', { class: 'text img-row' }, el('img', { class: 'thumb', src: h.thumb, alt: '' }), `画像 ${h.width}×${h.height}`)
      : el('div', { class: 'text' }, oneLine(h.text));
    const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
    return el('li', {
      class: 'item' + (i === selected ? ' selected' : '') + (h.pinned ? ' pinned' : ''),
      role: 'option', 'aria-selected': String(i === selected), dataset: { id: h.id, type: h.type },
      onclick: () => { sel.history = i; deliverItem(h); },
      onmousemove: () => { if (sel.history !== i) { sel.history = i; markSelected('history-list', i); renderHistoryPreview(); } },
    },
    el('div', { class: 'line' }, numBadge(i), body),
    el('div', { class: 'meta' },
      el('span', { class: 'muted' }, (h.pinned ? '📌 ' : '') + (h.folder ? `📁 ${h.folder} ・ ` : '') + ago(h.at) + (isImg ? '' : ` ・ ${h.text.length} 文字`)),
      el('span', { class: 'actions' },
        !isImg && el('button', { type: 'button', class: 'icon', tabindex: '-1', 'aria-label': '変換', title: `変換（${modName()}+T）`, onclick: stop(() => openTransformMenu(h)) }, '変換'),
        el('button', { type: 'button', class: 'icon', tabindex: '-1', 'aria-label': h.pinned ? 'ピンを外す' : 'ピン留め', title: `${modName()}+P`, onclick: stop(() => api.togglePin(h.id)) }, h.pinned ? '外す' : 'ピン'),
        h.pinned && el('button', { type: 'button', class: 'icon', tabindex: '-1', 'aria-label': 'フォルダ', title: `${modName()}+G`, onclick: stop(() => openFolderMenu(h)) }, 'フォルダ'),
        el('button', { type: 'button', class: 'icon', tabindex: '-1', 'aria-label': '削除', title: `${modName()}+D`, onclick: stop(() => api.removeHistory(h.id)) }, '削除'),
      ),
    ));
  }

  function markSelected(listId, i) {
    const items = $(listId).children;
    for (let k = 0; k < items.length; k++) {
      items[k].classList.toggle('selected', k === i);
      items[k].setAttribute('aria-selected', String(k === i));
    }
    items[i]?.scrollIntoView({ block: 'nearest' });
  }

  function renderHistory() {
    renderChips($('history-filters'), historyFilters(), historyFilter, (id) => { historyFilter = id; sel.history = 0; renderHistory(); $('search').focus(); });
    const items = visibleHistory();
    if (sel.history >= items.length) sel.history = Math.max(0, items.length - 1);
    $('history-list').replaceChildren(...items.map((h, i) => historyRow(h, i, sel.history)));
    $('history-empty').hidden = items.length > 0;
    $('history-empty').textContent = state.history.length ? '見つかりませんでした。' : 'まだ履歴がありません。何かをコピーすると、ここにたまります。';
    $('paused-banner').hidden = !state.settings.paused;
    const imgs = state.history.filter((h) => h.type === 'image').length;
    $('history-count').textContent = `${state.history.length - imgs} / ${state.limits.history} 件` + (imgs ? ` ・ 画像 ${imgs} / ${state.limits.images}` : '');
    $('history-hint').textContent = `Enter ${state.settings.autoPaste ? '貼り付け' : 'コピー'} ・ ${modName()}+T 変換 ・ F1 キー一覧`;
    $('history-list').querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
    renderHistoryPreview();
  }

  function renderHistoryPreview() {
    const pane = $('history-preview');
    pane.hidden = !state.settings.showPreview;
    if (pane.hidden) return;
    const h = visibleHistory()[sel.history];
    if (!h) { pane.replaceChildren(el('p', { class: 'muted' }, '項目を選ぶと、ここに全体が出ます。')); return; }
    if (h.type === 'image') {
      const img = el('img', { class: 'preview-img', alt: `画像 ${h.width}×${h.height}`, src: imageCache.get(h.id) || h.thumb });
      pane.replaceChildren(img);
      if (!imageCache.has(h.id)) {
        api.imageData(h.id).then((url) => {
          if (!url) return;
          imageCache.set(h.id, url);
          if (imageCache.size > 20) imageCache.delete(imageCache.keys().next().value);
          img.src = url;
        });
      }
      return;
    }
    const lines = h.text.split('\n').length;
    pane.replaceChildren(el('pre', { class: 'full' }, h.text), el('p', { class: 'muted small' }, `${h.text.length} 文字 ・ ${lines} 行`));
  }

  function openTransformMenu(h) {
    if (!h || h.type === 'image') { toast('画像は変換できません'); return; }
    openMenu({
      title: '変換して使う',
      items: C.TRANSFORMS.map((t) => ({ label: t.label, hint: oneLine(C.transformText(h.text, t.id), 40), run: (e) => deliver({ kind: 'text', text: C.transformText(h.text, t.id) }, { paste: !e?.shiftKey, label: '変換してコピーしました' }) })),
    });
  }

  function openFolderMenu(h) {
    if (!h) return;
    const names = C.folderNames(state.history.filter((x) => x.pinned));
    openMenu({
      title: 'ピン留めのフォルダ',
      items: [
        ...names.map((n) => ({ label: `📁 ${n}`, current: h.folder === n, run: () => api.setPinFolder(h.id, n).then(() => toast(`「${n}」に入れました`)) })),
        { label: 'フォルダに入れない', current: h.pinned && !h.folder, run: () => api.setPinFolder(h.id, '') },
      ],
      input: { placeholder: '新しいフォルダ名を入力して Enter', submit: (v) => api.setPinFolder(h.id, v).then(() => toast(`「${v}」に入れました`)) },
    });
  }

  // ---------------------------------------------------------------- 定型文

  function templateFolders() {
    return C.folderNames(state.templates);
  }

  function visibleTemplates() {
    if (templateFolder && !templateFolders().includes(templateFolder)) templateFolder = '';
    const sorted = C.sortTemplates(state.templates, { sort: state.settings.templateSort, folder: templateFolder });
    return C.search(sorted.map((t) => ({ ...t, text: t.body })), $('tpl-search').value);
  }

  const canDrag = () => state.settings.templateSort === 'manual' && !$('tpl-search').value.trim();

  function sampleInputs(body) {
    const inputs = {};
    for (const f of C.templateFields(body)) inputs[f.key] = f.kind === 'input' ? `［${f.label}］` : f.options[0];
    return inputs;
  }

  function sampleExpand(t, inputs) {
    return C.expandTemplate(t.body, { inputs: inputs || sampleInputs(t.body), clipboard: '（コピー中の文字）', counter: (t.counter || 0) + 1 });
  }

  async function useTemplate(t, { paste = true } = {}) {
    if (!t) return;
    const fields = C.templateFields(t.body);
    if (fields.length === 0) {
      const text = await api.useTemplate(t.id, {});
      return deliver({ kind: 'text', text }, { paste, label: `「${t.name}」をコピーしました` });
    }
    pendingTemplate = t;
    $('input-title').textContent = t.name;
    $('input-fields').replaceChildren(...fields.map((f) => el('label', {}, f.kind === 'input' ? f.label : `どれにしますか: ${f.label}`,
      f.kind === 'input'
        ? el('input', { 'data-key': f.key, autocomplete: 'off' })
        : el('select', { 'data-key': f.key }, ...f.options.map((o) => el('option', { value: o }, o))))));
    $('input-submit').textContent = state.settings.autoPaste && state.paste.supported ? '貼り付け' : 'コピー';
    $('input-copy').hidden = !(state.settings.autoPaste && state.paste.supported);
    $('input-form').hidden = false;
    updateInputPreview();
    $('input-fields').querySelector('input, select')?.focus();
  }

  function collectInputs() {
    const inputs = {};
    for (const i of $('input-fields').querySelectorAll('[data-key]')) inputs[i.dataset.key] = i.value;
    return inputs;
  }

  function updateInputPreview() {
    if (!pendingTemplate) return;
    $('input-preview').textContent = sampleExpand(pendingTemplate, collectInputs());
  }

  async function submitInputs(paste) {
    const t = pendingTemplate;
    if (!t) return;
    const text = await api.useTemplate(t.id, collectInputs());
    $('input-form').hidden = true;
    pendingTemplate = null;
    deliver({ kind: 'text', text }, { paste, label: `「${t.name}」をコピーしました` });
  }

  function openEditor(t) {
    editingId = t ? t.id : null;
    $('tpl-form-title').textContent = t ? '定型文を編集' : '新しい定型文';
    $('tpl-name').value = t ? t.name : '';
    $('tpl-folder').value = t ? t.folder || '' : templateFolder;
    $('tpl-body').value = t ? t.body : '';
    $('tpl-folder-list').replaceChildren(...templateFolders().map((f) => el('option', { value: f })));
    $('tpl-error').textContent = '';
    $('tpl-delete').hidden = !t;
    $('tpl-form').hidden = false;
    updateEditorPreview();
    $('tpl-name').focus();
  }

  function updateEditorPreview() {
    const body = $('tpl-body').value;
    const t = state.templates.find((x) => x.id === editingId) || { counter: 0 };
    $('tpl-live-preview').textContent = body.trim() ? sampleExpand({ ...t, body }) : '（本文を入れると、ここに見本が出ます）';
  }

  function insertAtCursor(textarea, s) {
    const { selectionStart: a, selectionEnd: b, value } = textarea;
    textarea.value = value.slice(0, a) + s + value.slice(b);
    textarea.selectionStart = textarea.selectionEnd = a + s.length;
    textarea.focus();
    updateEditorPreview();
  }

  function templateRow(t, i, selected) {
    const draggable = canDrag();
    return el('li', {
      class: 'item' + (i === selected ? ' selected' : ''), role: 'option', 'aria-selected': String(i === selected),
      dataset: { id: t.id }, draggable: draggable ? 'true' : null,
      onclick: () => { sel.templates = i; useTemplate(state.templates.find((x) => x.id === t.id)); },
      onmousemove: () => { if (sel.templates !== i) { sel.templates = i; markSelected('template-list', i); renderTemplatePreview(); } },
      ondragstart: (e) => { dragId = t.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.id); e.currentTarget.classList.add('dragging'); },
      ondragend: (e) => { dragId = null; e.currentTarget.classList.remove('dragging'); },
      ondragover: (e) => { if (dragId && dragId !== t.id) { e.preventDefault(); e.currentTarget.classList.add('drop-target'); } },
      ondragleave: (e) => e.currentTarget.classList.remove('drop-target'),
      ondrop: (e) => { e.preventDefault(); e.currentTarget.classList.remove('drop-target'); const from = dragId || e.dataTransfer.getData('text/plain'); if (from && from !== t.id) api.moveTemplate(from, t.id); },
    },
    el('div', { class: 'line' }, numBadge(i), draggable && el('span', { class: 'grip', 'aria-hidden': 'true', title: 'ドラッグで並べ替え' }, '⋮⋮'),
      el('div', { class: 'name' }, t.name),
      el('span', { class: 'muted small tags' }, [t.folder ? `📁 ${t.folder}` : '', t.uses ? `${t.uses} 回使用` : ''].filter(Boolean).join(' ・ ')),
      el('span', { class: 'actions' },
        el('button', { type: 'button', class: 'icon', tabindex: '-1', 'aria-label': `${t.name} を編集`, title: `${modName()}+E`, onclick: (e) => { e.stopPropagation(); openEditor(state.templates.find((x) => x.id === t.id)); } }, '編集'))),
    el('div', { class: 'text muted' }, oneLine(t.body, 100)));
  }

  function renderTemplates() {
    const folders = templateFolders();
    renderChips($('tpl-filters'), [{ id: '', label: 'すべて' }, ...folders.map((f) => ({ id: f, label: `📁 ${f}` }))], templateFolder, (id) => { templateFolder = id; sel.templates = 0; renderTemplates(); $('tpl-search').focus(); });
    $('tpl-sort').value = state.settings.templateSort;
    const items = visibleTemplates();
    if (sel.templates >= items.length) sel.templates = Math.max(0, items.length - 1);
    $('template-list').replaceChildren(...items.map((t, i) => templateRow(t, i, sel.templates)));
    $('template-empty').hidden = items.length > 0;
    const lim = state.limits.templates;
    $('template-count').textContent = lim ? `${state.templates.length} / ${lim} 件（無料版）` : `${state.templates.length} 件`;
    $('template-list').querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
    renderTemplatePreview();
  }

  function renderTemplatePreview() {
    const pane = $('template-preview');
    pane.hidden = !state.settings.showPreview;
    if (pane.hidden) return;
    const t = visibleTemplates()[sel.templates];
    pane.replaceChildren(t ? el('pre', { class: 'full' }, sampleExpand(t)) : el('p', { class: 'muted' }, '定型文を選ぶと、使ったときの見本が出ます。'));
  }

  // ---------------------------------------------------------------- 設定

  function renderSettings() {
    const s = state.settings;
    $('set-autopaste').checked = s.autoPaste;
    $('paste-note').textContent = state.paste.note;
    $('paste-note').classList.toggle('error', !state.paste.supported && s.autoPaste);
    $('paste-permission').hidden = !state.paste.needsPermission;
    $('set-halfwidth').checked = s.halfWidthOnCopy;
    $('shortcut-label').textContent = C.formatAccelerator(s.shortcut, state.platform);
    $('shortcut-warning').hidden = state.shortcutOk || capturing;
    $('set-position').value = s.windowPosition;
    $('set-numberkeys').checked = s.numberKeys;
    $('set-preview').checked = s.showPreview;
    $('set-paused').checked = s.paused;
    $('set-images').checked = s.recordImages;
    $('image-limit-text').textContent = state.pro ? `直近 ${state.limits.images} 件` : `無料版は直近 ${state.limits.images} 件`;
    $('set-retention').value = String(s.retentionDays);
    $('set-concealed').checked = s.skipConcealed;
    $('set-cards').checked = s.skipCardNumbers;
    $('set-passwords').checked = s.skipPasswordLike;
    if (document.activeElement !== $('set-patterns')) $('set-patterns').value = s.excludePatterns;
    if (document.activeElement !== $('set-apps')) $('set-apps').value = s.excludeApps;
    $('apps-note').textContent = state.platform === 'linux'
      ? 'Linux では X11 で xdotool が入っているときに使えます（Wayland では使えません）。'
      : 'コピーを見つけた時点で前面にあるアプリで判定します。';
    $('set-theme').value = s.theme;
    $('set-login').checked = s.openAtLogin;
    renderPlan();
    $('data-file').textContent = `保存場所: ${state.dataFile}`;
    $('version').textContent = `Hikidashi ${state.version}`;
  }

  function renderPlan() {
    const lic = state.license;
    $('pro-badge').hidden = !state.pro;
    $('plan-text').textContent = state.pro
      ? `Pro 版です。履歴 ${C.PRO_HISTORY_LIMIT.toLocaleString()} 件・画像 ${C.PRO_IMAGE_LIMIT} 件・定型文は無制限です。`
      : `無料版です。履歴は ${C.FREE_HISTORY_LIMIT} 件・画像は ${C.FREE_IMAGE_LIMIT} 件・定型文は ${C.FREE_TEMPLATE_LIMIT} 件まで保存できます。Pro 版は履歴 ${C.PRO_HISTORY_LIMIT.toLocaleString()} 件・画像 ${C.PRO_IMAGE_LIMIT} 件・定型文無制限です。`;
    $('license-pending').hidden = state.licenseReady;
    const active = lic.status === 'active';
    $('license-form').hidden = !state.licenseReady || active;
    $('license-active').hidden = !state.licenseReady || !active;
    if (active) {
      const parts = [`ライセンス ${lic.key}`];
      if (lic.email) parts.push(`（${lic.email}）`);
      if (lic.offline || !state.pro) parts.push(state.pro ? ` ・ 確認できていません。オフラインでもあと ${lic.graceDaysLeft} 日は Pro のまま使えます。` : ' ・ しばらく確認できていないため、Pro が止まっています。インターネットにつないで「今すぐ確認」を押してください。');
      $('license-info').textContent = parts.join('');
    }
    if (lic.status === 'invalid' && lic.message && !$('license-error').textContent) $('license-error').textContent = lic.message;
    $('purchase').hidden = !state.purchaseUrl || state.pro;
  }

  function render() {
    if (!state) return;
    document.documentElement.dataset.theme = state.settings.theme;
    $('pro-badge').hidden = !state.pro;
    if (tab === 'history') renderHistory();
    if (tab === 'templates') renderTemplates();
    if (tab === 'settings') renderSettings();
    for (const m of document.querySelectorAll('.mod')) m.textContent = modName();
    const sc = C.formatAccelerator(state.settings.shortcut, state.platform);
    for (const k of document.querySelectorAll('.guide-shortcut')) k.textContent = sc;
    $('help-shortcut').textContent = sc;
  }

  // ---------------------------------------------------------------- メニュー（変換・フォルダ）

  let menu = null;

  function openMenu(opts) {
    menu = { ...opts, index: Math.max(0, opts.items.findIndex((x) => x.current)) };
    $('menu-title').textContent = opts.title;
    const input = $('menu-input');
    input.hidden = !opts.input;
    input.value = '';
    input.placeholder = opts.input?.placeholder || '';
    $('menu').hidden = false;
    renderMenu();
    (opts.input ? input : $('menu-list')).focus();
  }

  function renderMenu() {
    $('menu-list').replaceChildren(...menu.items.map((it, i) => el('li', {
      role: 'option', class: 'menu-item' + (i === menu.index ? ' selected' : ''), 'aria-selected': String(i === menu.index),
      onclick: (e) => runMenu(i, e), onmousemove: () => { if (menu.index !== i) { menu.index = i; renderMenu(); } },
    }, el('span', { class: 'num' }, i < 9 ? String(i + 1) : ''), el('span', { class: 'grow' }, it.label + (it.current ? '（いま）' : '')), it.hint && el('span', { class: 'muted small hint-r' }, it.hint))));
    $('menu-list').querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
  }

  function closeMenu() {
    $('menu').hidden = true;
    menu = null;
    focusCurrentSearch();
  }

  function runMenu(i, e) {
    const m = menu;
    const it = m?.items[i];
    closeMenu();
    if (it) it.run(e);
  }

  function menuKey(e) {
    const input = $('menu-input');
    if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); menu.index = Math.min(menu.items.length - 1, menu.index + 1); renderMenu(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); menu.index = Math.max(0, menu.index - 1); renderMenu(); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      const v = input.value.trim();
      if (menu.input && v) { const submit = menu.input.submit; closeMenu(); submit(v); return; }
      runMenu(menu.index, e);
      return;
    }
    if (/^[1-9]$/.test(e.key) && (!menu.input || !input.value) && !e.altKey) {
      const i = Number(e.key) - 1;
      if (i < menu.items.length) { e.preventDefault(); runMenu(i, e); }
    }
  }

  // ---------------------------------------------------------------- ガイド・キー一覧

  const GUIDE_STEPS = 4;

  function openGuide() {
    guideStep = 0;
    $('guide').hidden = false;
    renderGuide();
  }

  function renderGuide(focus = true) {
    for (const p of document.querySelectorAll('.guide-page')) p.hidden = Number(p.dataset.step) !== guideStep;
    $('guide-steps').textContent = Array.from({ length: GUIDE_STEPS }, (_, i) => (i === guideStep ? '●' : '○')).join(' ');
    $('guide-back').hidden = guideStep === 0;
    $('guide-next').textContent = guideStep === GUIDE_STEPS - 1 ? 'はじめる' : '次へ';
    if (state) {
      $('guide-autopaste').checked = state.settings.autoPaste;
      $('guide-paste-note').textContent = state.paste.note;
    }
    if (focus) $('guide-next').focus();
  }

  function closeGuide() {
    $('guide').hidden = true;
    api.updateSettings({ onboarded: true });
    focusCurrentSearch();
  }

  function guideKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); closeGuide(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); $('guide-next').click(); }
    else if (e.key === 'ArrowLeft' && guideStep > 0) { e.preventDefault(); $('guide-back').click(); }
    else if (e.key === 'Tab') trapFocus(e, $('guide'));
  }

  function trapFocus(e, root) {
    const f = [...root.querySelectorAll('button, input, select, textarea, [tabindex="0"]')].filter((x) => !x.hidden && x.offsetParent !== null);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  }

  function openHelp() {
    $('keys-help').hidden = false;
    $('keys-close').focus();
  }

  function closeHelp() {
    $('keys-help').hidden = true;
    focusCurrentSearch();
  }

  function focusCurrentSearch() {
    if (tab === 'history') $('search').focus();
    else if (tab === 'templates' && !sheetOpen()) $('tpl-search').focus();
  }

  // ---------------------------------------------------------------- ショートカットの変更

  function startCapture() {
    capturing = true;
    api.captureShortcut(true);
    $('shortcut-capture').hidden = false;
    $('shortcut-capture').textContent = '新しいキーの組み合わせを押してください（Esc でやめる）';
    $('shortcut-change').disabled = true;
    $('shortcut-warning').hidden = true;
  }

  function endCapture(msg) {
    capturing = false;
    api.captureShortcut(false);
    $('shortcut-change').disabled = false;
    $('shortcut-capture').textContent = msg || '';
    $('shortcut-capture').hidden = !msg;
    $('shortcut-change').focus();
  }

  async function captureKey(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) { endCapture(''); return; }
    const r = C.acceleratorFromKeyEvent(e, state.platform);
    if (r.pending) {
      const mods = [e.ctrlKey && (isMac() ? '⌃' : 'Ctrl'), e.metaKey && (isMac() ? '⌘' : 'Win'), e.altKey && (isMac() ? '⌥' : 'Alt'), e.shiftKey && (isMac() ? '⇧' : 'Shift')].filter(Boolean);
      $('shortcut-capture').textContent = `${mods.join(' + ')} + …`;
      return;
    }
    if (r.error) { $('shortcut-capture').textContent = `${r.error}（Esc でやめる）`; return; }
    const res = await api.setShortcut(r.accelerator);
    endCapture(res.ok ? `${C.formatAccelerator(r.accelerator, state.platform)} に変更しました` : res.error);
  }

  // ---------------------------------------------------------------- キー操作

  function currentItems() {
    return tab === 'history' ? visibleHistory() : visibleTemplates();
  }

  function selectedItem() {
    return currentItems()[sel[tab]];
  }

  function useAt(i, opts) {
    const items = currentItems();
    if (!items[i]) return;
    sel[tab] = i;
    if (tab === 'history') deliverItem(items[i], opts);
    else useTemplate(state.templates.find((t) => t.id === items[i].id), opts);
  }

  function moveSel(delta) {
    const n = currentItems().length;
    if (!n) return;
    sel[tab] = Math.max(0, Math.min(n - 1, sel[tab] + delta));
    markSelected(tab === 'history' ? 'history-list' : 'template-list', sel[tab]);
    if (tab === 'history') renderHistoryPreview(); else renderTemplatePreview();
  }

  function cycleFilter(delta) {
    if (tab === 'history') {
      const ids = historyFilters().map((f) => f.id);
      historyFilter = ids[(ids.indexOf(historyFilter) + delta + ids.length) % ids.length];
      sel.history = 0;
      renderHistory();
    } else if (tab === 'templates') {
      const ids = ['', ...templateFolders()];
      templateFolder = ids[(ids.indexOf(templateFolder) + delta + ids.length) % ids.length];
      sel.templates = 0;
      renderTemplates();
    }
  }

  function onKeyDown(e) {
    if (!state) return;
    if (capturing) return captureKey(e);
    if (!$('menu').hidden) return menuKey(e);
    if (!$('guide').hidden) return guideKey(e);
    if (!$('keys-help').hidden) {
      if (e.key === 'Escape' || e.key === 'F1') { e.preventDefault(); closeHelp(); }
      else if (e.key === 'Tab') trapFocus(e, $('keys-help'));
      return;
    }
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

    if (key === 'F1') { e.preventDefault(); openHelp(); return; }
    if (e.key === 'Tab' && e.ctrlKey) {
      e.preventDefault();
      const order = ['history', 'templates', 'settings'];
      setTab(order[(order.indexOf(tab) + (e.shiftKey ? 2 : 1)) % 3]);
      return;
    }

    if (sheetOpen()) {
      if (e.key === 'Escape') {
        e.preventDefault();
        $('tpl-form').hidden = true;
        $('input-form').hidden = true;
        pendingTemplate = null;
        $('tpl-search').focus();
      } else if (e.key === 'Enter' && mod && !$('tpl-form').hidden) {
        e.preventDefault();
        $('tpl-form').requestSubmit();
      } else if (e.key === 'Enter' && !$('input-form').hidden && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        submitInputs(!e.shiftKey);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      const box = tab === 'templates' ? $('tpl-search') : $('search');
      if (tab !== 'settings' && box.value) { box.value = ''; sel[tab] = 0; render(); }
      else api.hide();
      return;
    }
    if (tab === 'settings') return;

    const searchBox = tab === 'history' ? $('search') : $('tpl-search');
    const inSearch = document.activeElement === searchBox;
    const typingElsewhere = !inSearch && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    if (typingElsewhere) return;
    if ((e.key === 'Enter' || e.key === ' ') && document.activeElement?.tagName === 'BUTTON') return;

    if (mod && key === 'f') { e.preventDefault(); searchBox.focus(); searchBox.select(); return; }
    if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); cycleFilter(e.key === 'ArrowLeft' ? -1 : 1); return; }
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && tab === 'templates') {
      e.preventDefault();
      const t = selectedItem();
      if (!t) return;
      if (!canDrag()) { toast('並べ替えは「並べ替えた順」で検索していないときにできます'); return; }
      const delta = e.key === 'ArrowUp' ? -1 : 1;
      const list = visibleTemplates();
      const neighbor = list[sel.templates + delta];
      if (!neighbor) return;
      sel.templates += delta;
      api.moveTemplate(t.id, neighbor.id);
      return;
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); moveSel(1); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(-1); return; }
    if (e.key === 'PageDown') { e.preventDefault(); moveSel(8); return; }
    if (e.key === 'PageUp') { e.preventDefault(); moveSel(-8); return; }
    if (e.key === 'Enter') {
      e.preventDefault();
      useAt(sel[tab], { paste: !e.shiftKey });
      return;
    }
    const digit = /^Digit([1-9])$/.exec(e.code)?.[1] || (/^[1-9]$/.test(e.key) ? e.key : null);
    if (digit && !e.altKey && (mod || (state.settings.numberKeys && !searchBox.value))) {
      e.preventDefault();
      useAt(Number(digit) - 1, { paste: !e.shiftKey });
      return;
    }
    if (!mod) return;
    const item = selectedItem();
    if (tab === 'history') {
      if (key === 't') { e.preventDefault(); openTransformMenu(item); }
      else if (key === 'p' && item) { e.preventDefault(); api.togglePin(item.id); }
      else if (key === 'g' && item) { e.preventDefault(); openFolderMenu(item); }
      else if ((key === 'd' || e.key === 'Delete' || e.key === 'Backspace') && item && !(e.key === 'Backspace' && searchBox.value)) { e.preventDefault(); api.removeHistory(item.id); }
    } else {
      if (key === 'n') { e.preventDefault(); openEditor(null); }
      else if (key === 'e' && item) { e.preventDefault(); openEditor(state.templates.find((t) => t.id === item.id)); }
    }
  }

  // ---------------------------------------------------------------- イベント

  for (const b of document.querySelectorAll('[role=tab]')) b.addEventListener('click', () => setTab(b.dataset.tab));
  $('help-btn').addEventListener('click', openHelp);
  $('keys-close').addEventListener('click', closeHelp);
  $('search').addEventListener('input', () => { sel.history = 0; renderHistory(); });
  $('tpl-search').addEventListener('input', () => { sel.templates = 0; renderTemplates(); });
  $('tpl-sort').addEventListener('change', (e) => api.updateSettings({ templateSort: e.target.value }));
  $('clear-history').addEventListener('click', () => { api.clearHistory(); toast('ピン以外の履歴を消しました'); });
  $('new-template').addEventListener('click', () => openEditor(null));
  $('tpl-cancel').addEventListener('click', () => { $('tpl-form').hidden = true; $('tpl-search').focus(); });
  $('tpl-delete').addEventListener('click', async () => { await api.removeTemplate(editingId); $('tpl-form').hidden = true; toast('削除しました'); $('tpl-search').focus(); });
  $('tpl-body').addEventListener('input', updateEditorPreview);
  $('var-buttons').replaceChildren(...C.TEMPLATE_VARIABLES.map((v) => el('button', { type: 'button', class: 'var', title: v.note, onclick: () => insertAtCursor($('tpl-body'), v.token) }, v.token)));
  $('tpl-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await api.saveTemplate({ id: editingId, name: $('tpl-name').value, body: $('tpl-body').value, folder: $('tpl-folder').value });
    if (!res.ok) { $('tpl-error').textContent = res.error; return; }
    $('tpl-form').hidden = true;
    toast('保存しました');
    $('tpl-search').focus();
  });
  $('export-templates').addEventListener('click', async () => {
    const r = await api.exportTemplates();
    if (r.ok) toast(`${r.count} 件を書き出しました`);
  });
  $('import-templates').addEventListener('click', async () => {
    const r = await api.importTemplates();
    if (r.canceled) return;
    if (!r.ok) { toast(r.error); return; }
    const extra = [r.duplicate && `同じもの ${r.duplicate} 件は飛ばしました`, r.overLimit && `無料版の上限で ${r.overLimit} 件は入りませんでした`].filter(Boolean).join('・');
    toast(`${r.added} 件を読み込みました` + (extra ? `（${extra}）` : ''));
  });
  $('input-fields').addEventListener('input', updateInputPreview);
  $('input-fields').addEventListener('change', updateInputPreview);
  $('input-cancel').addEventListener('click', () => { $('input-form').hidden = true; pendingTemplate = null; $('tpl-search').focus(); });
  $('input-copy').addEventListener('click', () => submitInputs(false));
  $('input-form').addEventListener('submit', (e) => { e.preventDefault(); submitInputs(true); });

  const bindCheck = (id, key) => $(id).addEventListener('change', (e) => api.updateSettings({ [key]: e.target.checked }));
  bindCheck('set-autopaste', 'autoPaste');
  bindCheck('set-halfwidth', 'halfWidthOnCopy');
  bindCheck('set-numberkeys', 'numberKeys');
  bindCheck('set-preview', 'showPreview');
  bindCheck('set-paused', 'paused');
  bindCheck('set-images', 'recordImages');
  bindCheck('set-concealed', 'skipConcealed');
  bindCheck('set-cards', 'skipCardNumbers');
  bindCheck('set-passwords', 'skipPasswordLike');
  bindCheck('set-login', 'openAtLogin');
  $('set-position').addEventListener('change', (e) => api.updateSettings({ windowPosition: e.target.value }));
  $('set-theme').addEventListener('change', (e) => api.updateSettings({ theme: e.target.value }));
  $('set-retention').addEventListener('change', (e) => api.updateSettings({ retentionDays: Number(e.target.value) }));
  $('set-patterns').addEventListener('change', (e) => { api.updateSettings({ excludePatterns: e.target.value }); toast('保存しました'); });
  $('set-apps').addEventListener('change', (e) => { api.updateSettings({ excludeApps: e.target.value }); toast('保存しました'); });
  $('paste-permission').addEventListener('click', () => api.requestAccessibility());
  $('shortcut-change').addEventListener('click', startCapture);
  $('shortcut-reset').addEventListener('click', async () => {
    const r = await api.setShortcut('CommandOrControl+Shift+V');
    $('shortcut-capture').hidden = false;
    $('shortcut-capture').textContent = r.ok ? '元のショートカットに戻しました' : r.error;
  });
  $('show-guide').addEventListener('click', openGuide);
  $('license-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('license-error').textContent = '';
    $('license-activate').disabled = true;
    $('license-activate').textContent = '確認中…';
    const r = await api.activateLicense($('license-key').value);
    $('license-activate').disabled = false;
    $('license-activate').textContent = '有効にする';
    if (r.ok) { $('license-key').value = ''; toast('Pro 版になりました。ありがとうございます！'); }
    else $('license-error').textContent = r.error;
  });
  $('license-recheck').addEventListener('click', async () => { $('license-error').textContent = ''; await api.recheckLicense(); toast('確認しました'); });
  $('license-remove').addEventListener('click', async () => { $('license-error').textContent = ''; await api.deactivateLicense(); toast('このパソコンでのライセンスを解除しました'); });
  $('purchase').addEventListener('click', () => api.openPurchase());
  $('contact').addEventListener('click', () => api.contact());

  $('guide-next').addEventListener('click', () => { if (guideStep < GUIDE_STEPS - 1) { guideStep++; renderGuide(); } else closeGuide(); });
  $('guide-back').addEventListener('click', () => { if (guideStep > 0) { guideStep--; renderGuide(); } });
  $('guide-skip').addEventListener('click', closeGuide);
  $('guide-autopaste').addEventListener('change', (e) => api.updateSettings({ autoPaste: e.target.checked }));
  $('menu-input').addEventListener('keydown', (e) => e.stopPropagation() || menuKey(e));
  $('menu').addEventListener('mousedown', (e) => { if (e.target === $('menu')) closeMenu(); });
  $('keys-help').addEventListener('mousedown', (e) => { if (e.target === $('keys-help')) closeHelp(); });

  document.addEventListener('keydown', onKeyDown);

  api.onState((s) => {
    const first = !state;
    state = s;
    render();
    if (!$('guide').hidden) renderGuide(false);
    if (first && !s.settings.onboarded && $('guide').hidden) openGuide();
  });
  api.onShown((nextTab) => {
    if (nextTab && nextTab !== tab) setTab(nextTab);
    if (anyOverlayOpen() || sheetOpen()) return;
    const box = tab === 'templates' ? $('tpl-search') : tab === 'history' ? $('search') : null;
    sel[tab] = 0;
    render();
    if (box) { box.focus(); box.select(); }
  });
  api.getState().then((s) => {
    state = s;
    setTab('history');
    if (!s.settings.onboarded && $('guide').hidden) openGuide();
  });
  setInterval(() => { if (tab === 'history' && state && !anyOverlayOpen()) renderHistory(); }, 60_000);
})();
