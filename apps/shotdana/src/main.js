'use strict';
const { app, BrowserWindow, Tray, Menu, Notification, clipboard, dialog, globalShortcut, ipcMain, nativeImage, nativeTheme, protocol, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const core = require('./core');
const store = require('./store');
const { createOcr } = require('./ocr');
const { createWatcher, createOrganizer, listImages } = require('./organizer');

// テスト時は SHOTDANA_USER_DATA で保存先を分ける
if (process.env.SHOTDANA_USER_DATA) app.setPath('userData', process.env.SHOTDANA_USER_DATA);
const DATA_FILE = () => path.join(app.getPath('userData'), 'shotdana.json');
const THUMB_DIR = () => path.join(app.getPath('userData'), 'thumbs');
const { setupRetention } = require('./retention-main');
const { TIPS } = require('./tips');
const CONTACT_URL = 'mailto:keizaburo.takashiba@gmail.com?subject=' + encodeURIComponent('【お問い合わせ】Shotdana');
const LIST_LIMIT = 400;
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp' };

protocol.registerSchemesAsPrivileged([{ scheme: 'shotdana', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);

let win = null;
let tray = null;
let data = null;
let retention = null; // 新しい版のお知らせ・ヒント・ご意見
let saveTimer = null;
let ocr = null;
let ocrStatus = 'idle';
let watcher = null;
let organizer = null;
let working = 0;
let shortcutOk = false;
let notifyBatch = [];
let batchRunning = false;
let notifyTimer = null;

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => showWindow());

// ---- フォルダ ----

function macScreenshotDir() {
  try {
    const loc = execFileSync('defaults', ['read', 'com.apple.screencapture', 'location'], { encoding: 'utf8', timeout: 2000 }).trim();
    if (loc) return loc.replace(/^~(?=$|\/)/, app.getPath('home'));
  } catch { /* 未設定 */ }
  return null;
}

// OS ごとのスクリーンショットの保存先
function defaultWatchDir() {
  if (process.platform === 'darwin') return macScreenshotDir() || app.getPath('desktop');
  const pics = app.getPath('pictures');
  const shots = path.join(pics, 'Screenshots');
  if (process.platform === 'win32' || fs.existsSync(shots)) return shots;
  return pics;
}

function defaultDirs() {
  return {
    watchDir: process.env.SHOTDANA_WATCH_DIR || defaultWatchDir(),
    outputDir: process.env.SHOTDANA_OUTPUT_DIR || path.join(app.getPath('pictures'), 'Shotdana'),
  };
}

function countShots(dir) {
  try {
    const names = fs.readdirSync(dir).filter((n) => core.isImageFile(n));
    return { images: names.length, shots: names.filter((n) => core.looksLikeScreenshot(n)).length };
  } catch {
    return null;
  }
}

// 初回ガイド用: スクリーンショットがありそうなフォルダの候補（多い順）
function detectFolders() {
  const home = app.getPath('home');
  const pics = app.getPath('pictures');
  const cands = [
    [data.settings.watchDir, '現在の設定'],
    [macScreenshotDir(), 'Mac のスクリーンショット保存先'],
    [app.getPath('desktop'), 'デスクトップ'],
    [path.join(pics, 'Screenshots'), 'ピクチャ / Screenshots'],
    [path.join(home, 'OneDrive', 'Pictures', 'Screenshots'), 'OneDrive / Screenshots'],
    [path.join(home, 'OneDrive', '画像', 'スクリーンショット'), 'OneDrive / スクリーンショット'],
    [pics, 'ピクチャ'],
  ];
  const seen = new Set();
  const out = [];
  for (const [dir, label] of cands) {
    if (!dir || seen.has(path.resolve(dir))) continue;
    seen.add(path.resolve(dir));
    const c = countShots(dir);
    if (!c) continue;
    out.push({ dir, label, ...c, current: path.resolve(dir) === path.resolve(data.settings.watchDir) });
  }
  return out.sort((a, b) => b.shots - a.shots || Number(b.current) - Number(a.current));
}

// ---- 状態 ----

function persistSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => store.save(DATA_FILE(), data), 300);
}

function publicState() {
  const q = core.quotaState(data.usage, new Date(), data.settings.pro);
  const skipped = data.skippedToday?.day === q.day ? data.skippedToday.count : 0;
  const lastOp = [...data.ops].reverse().find((o) => !o.undone);
  return {
    settings: data.settings,
    quota: { count: q.count, limit: q.limit, remaining: q.remaining === Infinity ? null : q.remaining, skipped },
    total: data.items.length,
    ocrStatus,
    ocrMode: ocr?.mode,
    ocrError: data.lastOcrError || '',
    working,
    watchOk: fs.existsSync(data.settings.watchDir),
    shortcutOk,
    lastOp: lastOp ? { id: lastOp.id, label: lastOp.label } : null,
    platform: process.platform,
    version: app.getVersion(),
    tokens: core.RULE_TOKENS,
    allTags: core.ALL_TAGS,
    retention: retention?.view() ?? null,
  };
}

function changed() {
  persistSoon();
  if (win && !win.isDestroyed()) win.webContents.send('changed', publicState());
  updateTray();
}

function send(ch, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(ch, payload);
}

function iconPath(name) {
  return path.join(__dirname, '..', 'build', name);
}

// ---- ウィンドウ・トレイ・ショートカット・通知 ----

function createWindow() {
  win = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 720,
    minHeight: 500,
    show: false,
    title: 'Shotdana',
    icon: iconPath('icon.png'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#171C21' : '#F4F1EA',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('close', (e) => {
    // ×で閉じても常駐して見張り続ける（終了はトレイの「終了」から）
    if (!app.isQuitting && tray) {
      e.preventDefault();
      win.hide();
    }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

function showWindow() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function latestItem() {
  return [...data.items].sort((a, b) => b.organizedAt - a.organizedAt)[0] || null;
}

function copyLatest() {
  const it = latestItem();
  const img = it ? nativeImage.createFromPath(it.path) : null;
  if (!img || img.isEmpty()) return false;
  clipboard.writeImage(img);
  return true;
}

function updateTray() {
  if (!tray) return;
  const q = core.quotaState(data.usage, new Date(), data.settings.pro);
  tray.setToolTip(`Shotdana — 今日 ${q.count} 枚を整理${data.settings.paused ? '（一時停止中）' : ''}`);
  const last = [...data.ops].reverse().find((o) => !o.undone);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Shotdana を開く', click: showWindow },
    { label: '直近のスクショをコピー', click: copyLatest, enabled: data.items.length > 0 },
    { type: 'separator' },
    { label: data.settings.paused ? '自動整理を再開する' : '自動整理を一時停止する', click: () => setPaused(!data.settings.paused) },
    { label: last ? `元に戻す: ${last.label}` : '元に戻す', enabled: !!last, click: () => organizer.undoLast() },
    { type: 'separator' },
    { label: '終了', click: () => { app.isQuitting = true; app.quit(); } },
  ]));
}

function buildTray() {
  try {
    tray = new Tray(nativeImage.createFromPath(iconPath(process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png')));
    tray.on('click', showWindow);
    updateTray();
  } catch {
    tray = null;
  }
}

// グローバルショートカット: 直近のスクショを画面に呼び出す（選んだ状態で開く）
function registerShortcut() {
  globalShortcut.unregisterAll();
  shortcutOk = false;
  const acc = data.settings.shortcut;
  if (!acc) return;
  try {
    shortcutOk = globalShortcut.register(acc, summonLatest);
  } catch {
    shortcutOk = false;
  }
}

function summonLatest() {
  showWindow();
  send('summon-latest');
}

// 通知はまとめて 1 回（「3 枚整理しました」）。画面を見ているときは出さない
// Linux の通知は D-Bus への同期呼び出しで、通知の仕組みが無い環境（CI など）ではメインスレッド（＝画面の入力処理）を
// 長く止めることがある。デスクトップのセッション（D-Bus のアドレスがある）でだけ出す。
function notificationsUsable() {
  if (process.env.SHOTDANA_NO_NOTIFY) return false;
  if (process.platform === 'linux') {
    const bus = process.env.DBUS_SESSION_BUS_ADDRESS || '';
    if (!bus || bus.startsWith('disabled')) return false;
  }
  return Notification.isSupported();
}

function queueNotify(item) {
  if (!data.settings.notify || !notificationsUsable()) return;
  notifyBatch.push(item);
  clearTimeout(notifyTimer);
  notifyTimer = setTimeout(() => {
    const batch = notifyBatch;
    notifyBatch = [];
    if (!batch.length || (win && win.isVisible() && win.isFocused())) return;
    const n = new Notification({
      title: batch.length === 1 ? 'スクリーンショットを整理しました' : `${batch.length} 枚整理しました`,
      body: batch.length === 1 ? batch[0].name : batch.slice(0, 3).map((i) => i.name).join('\n') + (batch.length > 3 ? '\n…' : ''),
      silent: true,
      icon: iconPath('icon.png'),
    });
    n.on('click', showWindow);
    n.show();
  }, 1500);
}

function setPaused(p) {
  data.settings.paused = p;
  if (p) watcher.stop();
  else startWatching();
  changed();
}

function startWatching() {
  watcher.stop();
  if (data.settings.paused || !fs.existsSync(data.settings.watchDir)) return;
  watcher.start(data.settings.watchDir);
}

async function organize(file, opts) {
  working++;
  changed();
  try {
    return await organizer.organize(file, opts);
  } catch (err) {
    return { ok: false, reason: 'error', error: String(err?.message || err) };
  } finally {
    working--;
    changed();
  }
}

// ---- 画像 ----

function findItem(id) {
  return data.items.find((i) => i.id === id);
}

function fingerprint(file) {
  const buf = fs.readFileSync(file);
  const hash = crypto.createHash('sha256').update(buf).digest('hex');
  const img = nativeImage.createFromBuffer(buf);
  if (img.isEmpty()) return { hash };
  const bmp = img.resize({ width: 9, height: 8, quality: 'good' }).toBitmap(); // BGRA
  const gray = [];
  for (let i = 0; i < 72; i++) gray.push(0.114 * bmp[i * 4] + 0.587 * bmp[i * 4 + 1] + 0.299 * bmp[i * 4 + 2]);
  return { hash, dhash: core.dHashFromGray(gray) };
}

function thumbFor(item) {
  const file = path.join(THUMB_DIR(), `${item.id}.jpg`);
  if (fs.existsSync(file)) return fs.readFileSync(file);
  const img = nativeImage.createFromPath(item.path);
  if (img.isEmpty()) return null;
  const { width } = img.getSize();
  const buf = (width > 400 ? img.resize({ width: 400, quality: 'good' }) : img).toJPEG(84);
  fs.mkdirSync(THUMB_DIR(), { recursive: true });
  fs.writeFileSync(file, buf);
  return buf;
}

function removeThumbs() {
  // 一覧から消えた項目のサムネイルを片付ける
  try {
    const ids = new Set(data.items.map((i) => i.id));
    for (const f of fs.readdirSync(THUMB_DIR())) if (!ids.has(f.replace(/\.jpg$/, ''))) fs.unlinkSync(path.join(THUMB_DIR(), f));
  } catch { /* 無い */ }
}

function itemView(i) {
  return {
    id: i.id, name: i.name, path: i.path, originalName: i.originalName, takenAt: i.takenAt, organizedAt: i.organizedAt,
    tags: i.tags || [], favorite: !!i.favorite, duplicateOf: i.duplicateOf || null, editedFrom: i.editedFrom || null,
    folder: core.folderOf(i.path, data.settings.outputDir),
    excerpt: core.excerpt(i.ocrText, 110), missing: !fs.existsSync(i.path),
  };
}

function listItems(params = {}) {
  const filtered = core.filterItems(data.items, params.filter || {}, { outputDir: data.settings.outputDir });
  const found = core.searchItems(filtered, String(params.query ?? ''));
  return {
    total: found.length,
    items: found.slice(0, LIST_LIMIT).map(itemView),
    facets: core.facets(data.items, data.settings.outputDir),
  };
}

function cleanSettings(patch) {
  const out = {};
  if (typeof patch?.nameRule === 'string') out.nameRule = patch.nameRule.slice(0, 200).trim() || core.DEFAULT_NAME_RULE;
  if (typeof patch?.folderRule === 'string') out.folderRule = patch.folderRule.slice(0, 200).trim();
  if (Number.isFinite(patch?.titleLength)) out.titleLength = Math.max(4, Math.min(60, Math.round(patch.titleLength)));
  for (const k of ['onlyScreenshots', 'duplicateCheck', 'notify', 'onboarded']) if (typeof patch?.[k] === 'boolean') out[k] = patch[k];
  if (['system', 'light', 'dark'].includes(patch?.theme)) out.theme = patch.theme;
  if (typeof patch?.shortcut === 'string') out.shortcut = patch.shortcut.slice(0, 60).trim();
  return out;
}

const ids = (v) => (Array.isArray(v) ? v : [v]).map(String).slice(0, 5000);

// 見張るフォルダの画像を最大 n 枚、実際には動かさずに読み取って名前を試す
async function dryRun(rules, n = 4) {
  const files = listImages(data.settings.watchDir, watchFilter).slice(0, n);
  const out = [];
  for (const f of files) {
    let text = '';
    try { text = await ocr.recognize(f); } catch { text = ''; }
    const st = fs.statSync(f);
    const originalName = path.basename(f);
    const date = core.parseDateFromName(originalName) || new Date(st.mtimeMs);
    const item = { name: originalName, originalName, takenAt: date.getTime(), title: core.pickTitle(text, { maxLength: rules.titleLength || data.settings.titleLength }), tags: core.detectTags(text) };
    out.push({ from: originalName, to: core.plannedRelPath(rules, item).join('/'), tags: item.tags });
  }
  return out;
}

function registerIpc() {
  ipcMain.handle('get-state', () => publicState());
  ipcMain.handle('list', (_e, params) => listItems(params || {}));
  ipcMain.handle('get-item', (_e, id) => {
    const i = findItem(id);
    if (!i) return null;
    const dupOf = i.duplicateOf ? findItem(i.duplicateOf) : null;
    const dupes = data.items.filter((x) => x.duplicateOf === i.id).map((x) => ({ id: x.id, name: x.name }));
    return { ...itemView(i), text: core.cleanOcrText(i.ocrText).join('\n'), size: i.size, originalPath: i.originalPath, duplicateOfName: dupOf?.name || null, duplicates: dupes };
  });
  ipcMain.handle('open-item', (_e, id) => { const i = findItem(id); return i ? shell.openPath(i.path) : null; });
  ipcMain.handle('show-item', (_e, id) => { const i = findItem(id); if (i) shell.showItemInFolder(i.path); });
  ipcMain.handle('copy-item', (_e, id) => {
    const i = findItem(id);
    const img = i ? nativeImage.createFromPath(i.path) : null;
    if (!img || img.isEmpty()) return false;
    clipboard.writeImage(img);
    return true;
  });
  ipcMain.handle('copy-text', (_e, id, text) => {
    const i = findItem(id);
    if (!i) return false;
    clipboard.writeText(typeof text === 'string' && text ? text : core.cleanOcrText(i.ocrText).join('\n'));
    return true;
  });
  ipcMain.handle('copy-latest', () => copyLatest());
  ipcMain.handle('copy-png', (_e, dataUrl) => {
    const img = nativeImage.createFromDataURL(String(dataUrl));
    if (img.isEmpty()) return false;
    clipboard.writeImage(img);
    return true;
  });
  ipcMain.handle('undo', (_e, id) => { const r = organizer.undo(String(id)); removeThumbs(); changed(); return r; });
  ipcMain.handle('undo-op', (_e, opId) => { const r = organizer.undoOp(String(opId)); removeThumbs(); changed(); return r; });
  ipcMain.handle('undo-last', () => { const r = organizer.undoLast(); removeThumbs(); changed(); return r; });
  ipcMain.handle('history', () => [...data.ops].reverse().slice(0, 200).map((o) => ({
    id: o.id, kind: o.kind, label: o.label, at: o.at, undone: o.undone, count: o.entries.length,
    entries: o.entries.slice(0, 5).map((e) => ({ from: e.from ? path.basename(e.from) : '', to: path.basename(e.to) })),
  })));
  ipcMain.handle('apply-rules', (_e, idList, rules) => {
    const r = rules && typeof rules === 'object' ? { ...data.settings, ...cleanSettings(rules) } : data.settings;
    const res = organizer.applyRules(ids(idList), r);
    removeThumbs();
    return res;
  });
  ipcMain.handle('preview-rules', (_e, rules, idList) => {
    const r = { ...data.settings, ...cleanSettings(rules || {}) };
    const list = idList && idList.length ? ids(idList).map(findItem).filter(Boolean) : [...data.items].sort((a, b) => b.organizedAt - a.organizedAt).slice(0, 6);
    return list.map((i) => ({ id: i.id, from: core.folderOf(i.path, data.settings.outputDir) + '/' + i.name, to: core.plannedRelPath(r, i).join('/') }));
  });
  ipcMain.handle('dry-run', (_e, rules) => dryRun({ ...data.settings, ...cleanSettings(rules || {}) }));
  ipcMain.handle('move-to', async (_e, idList, dir) => {
    let target = typeof dir === 'string' && path.isAbsolute(dir) ? dir : null;
    if (!target) {
      const r = await dialog.showOpenDialog(win, { title: '移動先のフォルダ', properties: ['openDirectory', 'createDirectory'], defaultPath: data.settings.outputDir });
      if (r.canceled || !r.filePaths[0]) return { ok: false, canceled: true };
      target = r.filePaths[0];
    }
    return organizer.moveTo(ids(idList), target);
  });
  ipcMain.handle('rename', (_e, id, base) => organizer.rename(String(id), String(base ?? '')));
  ipcMain.handle('set-favorite', (_e, idList, v) => { organizer.setFavorite(ids(idList), !!v); changed(); });
  ipcMain.handle('set-tags', (_e, id, tags) => { organizer.setTags(String(id), Array.isArray(tags) ? tags : []); changed(); });
  ipcMain.handle('trash', async (_e, idList) => {
    const r = await organizer.trash(ids(idList), (p) => shell.trashItem(p));
    removeThumbs();
    changed();
    return r;
  });
  ipcMain.handle('save-edited', async (_e, id, dataUrl) => {
    const m = /^data:image\/png;base64,(.+)$/.exec(String(dataUrl));
    if (!m) return { ok: false, error: '画像を保存できませんでした' };
    working++;
    changed();
    try {
      const r = await organizer.addEdited(String(id), Buffer.from(m[1], 'base64'));
      return r.ok ? { ok: true, item: itemView(r.item) } : r;
    } finally {
      working--;
      changed();
    }
  });
  ipcMain.on('start-drag', (e, id) => {
    const i = findItem(id);
    if (!i || !fs.existsSync(i.path)) return;
    let icon = nativeImage.createFromPath(path.join(THUMB_DIR(), `${i.id}.jpg`));
    if (icon.isEmpty()) icon = nativeImage.createFromPath(iconPath('tray.png'));
    else icon = icon.resize({ width: 96 });
    e.sender.startDrag({ file: i.path, icon });
  });
  // 見張るフォルダに今ある画像をまとめて整理する。二重に押されても 1 回だけ。
  // 見張り側が同じ画像を拾わないよう、先に「見た」ことにしてから 1 枚ずつ処理する。
  ipcMain.handle('organize-existing', async () => {
    if (batchRunning) return { ok: 0, skipped: 0, found: 0, running: true };
    if (!fs.existsSync(data.settings.watchDir)) return { ok: 0, skipped: 0, found: 0 };
    batchRunning = true;
    const files = listImages(data.settings.watchDir, watchFilter);
    for (const f of files) watcher.ignore(path.basename(f));
    let ok = 0, skipped = 0, done = 0;
    try {
      for (const f of files) {
        if (organizer.isBusy(f)) { done++; continue; } // 見張り側がすでに処理中
        const r = await organize(f, { manual: true });
        if (r.ok) ok++; else if (r.reason === 'quota') skipped++;
        done++;
        send('batch-progress', { done, total: files.length });
      }
    } finally {
      batchRunning = false;
    }
    return { ok, skipped, found: files.length };
  });
  ipcMain.handle('detect-folders', () => detectFolders());
  ipcMain.handle('choose-folder', async (_e, kind) => {
    if (kind !== 'watchDir' && kind !== 'outputDir') return null;
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: data.settings[kind] });
    if (r.canceled || !r.filePaths[0]) return null;
    data.settings[kind] = r.filePaths[0];
    if (kind === 'watchDir') startWatching();
    changed();
    return r.filePaths[0];
  });
  ipcMain.handle('set-folder', (_e, kind, dir) => {
    if ((kind !== 'watchDir' && kind !== 'outputDir') || typeof dir !== 'string' || !path.isAbsolute(dir)) return false;
    data.settings[kind] = dir;
    if (kind === 'watchDir') startWatching();
    changed();
    return true;
  });
  ipcMain.handle('update-settings', (_e, patch) => {
    const clean = cleanSettings(patch);
    const shortcutChanged = clean.shortcut != null && clean.shortcut !== data.settings.shortcut;
    data.settings = { ...data.settings, ...clean };
    if (clean.theme) nativeTheme.themeSource = clean.theme;
    if (shortcutChanged) registerShortcut();
    if (typeof patch?.paused === 'boolean' && patch.paused !== data.settings.paused) setPaused(patch.paused);
    changed();
    return publicState();
  });
  ipcMain.handle('preview-name', (_e, rules) => {
    const ctx = { date: new Date(), title: '請求書の件', originalName: 'スクリーンショット.png', tags: ['請求書'] };
    const name = core.buildFileName(String(rules?.nameRule || ''), ctx, '.png');
    const folder = core.buildFolderParts(String(rules?.folderRule ?? ''), ctx);
    return [...folder, name].join('/');
  });
  ipcMain.handle('open-folder', (_e, kind) => {
    const dir = data.settings[kind];
    if (dir) { fs.mkdirSync(dir, { recursive: true }); shell.openPath(dir); }
  });
  ipcMain.handle('contact', () => shell.openExternal(CONTACT_URL));
}

function watchFilter(name) {
  return !data.settings.onlyScreenshots || core.looksLikeScreenshot(name);
}

// 見張り用: 一括処理などで処理中のファイルは拾わない
function watchOnlyNew(name) {
  return watchFilter(name) && !organizer?.isBusy(path.join(data.settings.watchDir, name));
}

app.whenReady().then(() => {
  data = store.load(DATA_FILE(), defaultDirs());
  if (process.env.SHOTDANA_SKIP_GUIDE) data.settings.onboarded = true;
  retention = setupRetention({ app, getData: () => data, changed, tag: 'shotdana', appName: 'Shotdana', email: CONTACT_URL.replace(/^mailto:([^?]+).*$/, '$1'), tips: TIPS, envPrefix: 'SHOTDANA' });
  nativeTheme.themeSource = data.settings.theme || 'system';
  ocr = createOcr({
    cacheDir: path.join(app.getPath('userData'), 'tessdata'),
    onStatus: (s, err) => {
      ocrStatus = s;
      if (err) { data.lastOcrError = String(err?.message || err); console.error('[ocr]', err); }
      changed();
    },
  });
  if (ocr.mode === 'mock') ocrStatus = 'ready';

  // shotdana://thumb/<id> はサムネイル、shotdana://full/<id> は元の画像（編集・拡大表示用）
  protocol.handle('shotdana', (req) => {
    const u = new URL(req.url);
    const item = findItem(decodeURIComponent(u.pathname.replace(/^\//, '')));
    if (!item || !fs.existsSync(item.path)) return new Response('not found', { status: 404 });
    if (u.host === 'full') return new Response(fs.readFileSync(item.path), { headers: { 'content-type': MIME[core.extOf(item.path)] || 'application/octet-stream', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
    const buf = thumbFor(item);
    if (!buf) return new Response('not found', { status: 404 });
    return new Response(buf, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'max-age=86400' } });
  });

  watcher = createWatcher({ filter: watchOnlyNew, onFile: (f) => { organize(f); } });
  organizer = createOrganizer({
    data,
    ocr,
    watcher,
    fingerprint,
    onChange: () => {},
    onOrganized: (item) => {
      send('organized', { id: item.id, name: item.name, path: item.path, tags: item.tags, duplicate: !!item.duplicateOf, manual: !!item.manual });
      if (!item.manual) queueNotify(item);
    },
  });

  if (process.platform === 'darwin' && !process.env.SHOTDANA_SHOW_DOCK) app.dock?.hide();
  createWindow();
  buildTray();
  registerIpc();
  registerShortcut();
  startWatching();
  // 言語データを先に用意しておく（初回だけ取得、以後はローカルのキャッシュ）
  if (ocr.warmUp) setTimeout(() => ocr.warmUp(), 1500);
  if (!data.settings.launched || !data.settings.onboarded || process.env.SHOTDANA_SHOW_ON_START) {
    data.settings.launched = true;
    persistSoon();
    win.once('ready-to-show', showWindow);
  }
});

app.on('before-quit', () => {
  app.isQuitting = true;
  clearTimeout(saveTimer);
  watcher?.stop();
  ocr?.terminate();
  if (data) store.save(DATA_FILE(), data);
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', (e) => { if (!tray) app.quit(); else e.preventDefault?.(); });
app.on('activate', showWindow);
