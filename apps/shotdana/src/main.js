'use strict';
const { app, BrowserWindow, Tray, Menu, clipboard, dialog, ipcMain, nativeImage, protocol, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const core = require('./core');
const store = require('./store');
const { createOcr } = require('./ocr');
const { createWatcher, createOrganizer } = require('./organizer');

// テスト時は SHOTDANA_USER_DATA で保存先を分ける
if (process.env.SHOTDANA_USER_DATA) app.setPath('userData', process.env.SHOTDANA_USER_DATA);
const DATA_FILE = () => path.join(app.getPath('userData'), 'shotdana.json');
const THUMB_DIR = () => path.join(app.getPath('userData'), 'thumbs');
const CONTACT_URL = 'mailto:keizaburo.takashiba@gmail.com?subject=' + encodeURIComponent('【お問い合わせ】Shotdana');
const LIST_LIMIT = 300;

protocol.registerSchemesAsPrivileged([{ scheme: 'shotdana', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let win = null;
let tray = null;
let data = null;
let saveTimer = null;
let ocr = null;
let ocrStatus = 'idle';
let watcher = null;
let organizer = null;
let working = 0;

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => showWindow());

// OS ごとのスクリーンショットの保存先
function defaultWatchDir() {
  const home = app.getPath('home');
  if (process.platform === 'darwin') {
    try {
      const loc = execFileSync('defaults', ['read', 'com.apple.screencapture', 'location'], { encoding: 'utf8', timeout: 2000 }).trim();
      if (loc) return loc.replace(/^~(?=$|\/)/, home);
    } catch { /* 未設定ならデスクトップ */ }
    return app.getPath('desktop');
  }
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

function persistSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => store.save(DATA_FILE(), data), 300);
}

function publicState() {
  const q = core.quotaState(data.usage, new Date(), data.settings.pro);
  const skipped = data.skippedToday?.day === q.day ? data.skippedToday.count : 0;
  return {
    settings: data.settings,
    quota: { count: q.count, limit: q.limit, remaining: q.remaining === Infinity ? null : q.remaining, skipped },
    total: data.items.length,
    ocrStatus,
    ocrMode: ocr?.mode,
    ocrError: data.lastOcrError || '',
    working,
    watchOk: fs.existsSync(data.settings.watchDir),
    platform: process.platform,
    version: app.getVersion(),
    tokens: ['{年}', '{月}', '{日}', '{時}', '{分}', '{秒}', '{文字}', '{元の名前}'],
  };
}

function changed() {
  persistSoon();
  if (win && !win.isDestroyed()) win.webContents.send('changed', publicState());
  updateTray();
}

function iconPath(name) {
  return path.join(__dirname, '..', 'build', name);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1040,
    height: 720,
    minWidth: 640,
    minHeight: 480,
    show: false,
    title: 'Shotdana',
    icon: iconPath('icon.png'),
    backgroundColor: '#F4F1EA',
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
  win.show();
  win.focus();
}

function updateTray() {
  if (!tray) return;
  const q = publicState().quota;
  tray.setToolTip(`Shotdana — 今日 ${q.count} 枚を整理${data.settings.paused ? '（一時停止中）' : ''}`);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Shotdana を開く', click: showWindow },
    { label: data.settings.paused ? '自動整理を再開する' : '自動整理を一時停止する', click: () => setPaused(!data.settings.paused) },
    { label: '直前の整理を元に戻す', click: () => organizer.undoLast() },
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

function findItem(id) {
  return data.items.find((i) => i.id === id);
}

function thumbFor(item) {
  const file = path.join(THUMB_DIR(), `${item.id}.jpg`);
  if (fs.existsSync(file)) return fs.readFileSync(file);
  const img = nativeImage.createFromPath(item.path);
  if (img.isEmpty()) return null;
  const { width } = img.getSize();
  const buf = (width > 360 ? img.resize({ width: 360, quality: 'good' }) : img).toJPEG(82);
  fs.mkdirSync(THUMB_DIR(), { recursive: true });
  fs.writeFileSync(file, buf);
  return buf;
}

function removeThumb(id) {
  try { fs.unlinkSync(path.join(THUMB_DIR(), `${id}.jpg`)); } catch { /* 無い */ }
}

function listItems(query) {
  const found = core.searchItems(data.items, query);
  return {
    total: found.length,
    items: found.slice(0, LIST_LIMIT).map((i) => ({
      id: i.id, name: i.name, path: i.path, originalName: i.originalName, takenAt: i.takenAt, organizedAt: i.organizedAt,
      excerpt: core.excerpt(i.ocrText, 90), missing: !fs.existsSync(i.path),
    })),
  };
}

function cleanSettings(patch) {
  const s = data.settings;
  const out = {};
  if (typeof patch?.nameRule === 'string') out.nameRule = patch.nameRule.slice(0, 200).trim() || core.DEFAULT_NAME_RULE;
  if (typeof patch?.folderRule === 'string') out.folderRule = patch.folderRule.slice(0, 200).trim();
  if (Number.isFinite(patch?.titleLength)) out.titleLength = Math.max(4, Math.min(60, Math.round(patch.titleLength)));
  if (typeof patch?.onlyScreenshots === 'boolean') out.onlyScreenshots = patch.onlyScreenshots;
  return { ...s, ...out };
}

function registerIpc() {
  ipcMain.handle('get-state', () => publicState());
  ipcMain.handle('list', (_e, q) => listItems(String(q ?? '')));
  ipcMain.handle('open-item', (_e, id) => { const i = findItem(id); return i ? shell.openPath(i.path) : null; });
  ipcMain.handle('show-item', (_e, id) => { const i = findItem(id); if (i) shell.showItemInFolder(i.path); });
  ipcMain.handle('copy-item', (_e, id) => {
    const i = findItem(id);
    const img = i ? nativeImage.createFromPath(i.path) : null;
    if (!img || img.isEmpty()) return false;
    clipboard.writeImage(img);
    return true;
  });
  ipcMain.handle('copy-text', (_e, id) => { const i = findItem(id); if (!i) return false; clipboard.writeText(core.cleanOcrText(i.ocrText).join('\n')); return true; });
  ipcMain.handle('undo', (_e, id) => { const r = organizer.undo(String(id)); removeThumb(id); changed(); return r; });
  ipcMain.handle('undo-last', () => { const r = organizer.undoLast(); changed(); return r; });
  ipcMain.handle('organize-existing', async () => {
    if (!fs.existsSync(data.settings.watchDir)) return { ok: 0, skipped: 0 };
    const tmp = createWatcher({ filter: watchFilter, onFile: () => {} });
    tmp.start(data.settings.watchDir);
    const files = tmp.existing();
    tmp.stop();
    let ok = 0, skipped = 0;
    for (const f of files) {
      const r = await organize(f, { manual: true });
      if (r.ok) ok++; else if (r.reason === 'quota') skipped++;
    }
    return { ok, skipped, found: files.length };
  });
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
    // テストと「既定に戻す」用
    if ((kind !== 'watchDir' && kind !== 'outputDir') || typeof dir !== 'string' || !path.isAbsolute(dir)) return false;
    data.settings[kind] = dir;
    if (kind === 'watchDir') startWatching();
    changed();
    return true;
  });
  ipcMain.handle('update-settings', (_e, patch) => {
    data.settings = cleanSettings(patch);
    if (typeof patch?.paused === 'boolean' && patch.paused !== data.settings.paused) setPaused(patch.paused);
    changed();
    return publicState();
  });
  ipcMain.handle('preview-name', (_e, rules) => {
    const ctx = { date: new Date(), title: '請求書の件', originalName: 'スクリーンショット.png' };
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

app.whenReady().then(() => {
  data = store.load(DATA_FILE(), defaultDirs());
  ocr = createOcr({
    cacheDir: path.join(app.getPath('userData'), 'tessdata'),
    onStatus: (s, err) => {
      ocrStatus = s;
      if (err) { data.lastOcrError = String(err?.message || err); console.error('[ocr]', err); }
      changed();
    },
  });
  if (ocr.mode === 'mock') ocrStatus = 'ready';

  protocol.handle('shotdana', (req) => {
    const id = decodeURIComponent(new URL(req.url).pathname.replace(/^\//, ''));
    const item = findItem(id);
    const buf = item && fs.existsSync(item.path) ? thumbFor(item) : null;
    if (!buf) return new Response('not found', { status: 404 });
    return new Response(buf, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'max-age=86400' } });
  });

  watcher = createWatcher({ filter: watchFilter, onFile: (f) => { organize(f); } });
  organizer = createOrganizer({
    data,
    ocr,
    watcher,
    onChange: () => {},
    onOrganized: (item) => { if (win && !win.isDestroyed()) win.webContents.send('organized', { id: item.id, name: item.name, path: item.path }); },
  });

  if (process.platform === 'darwin' && !process.env.SHOTDANA_SHOW_DOCK) app.dock?.hide();
  createWindow();
  buildTray();
  registerIpc();
  startWatching();
  // 言語データを先に用意しておく（初回だけ取得、以後はローカルのキャッシュ）
  if (ocr.warmUp) setTimeout(() => ocr.warmUp(), 1500);
  if (!data.settings.launched || process.env.SHOTDANA_SHOW_ON_START) {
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
app.on('window-all-closed', (e) => { if (!tray) app.quit(); else e.preventDefault?.(); });
app.on('activate', showWindow);
