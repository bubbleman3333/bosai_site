'use strict';
const { app, BrowserWindow, Tray, Menu, clipboard, globalShortcut, ipcMain, nativeImage, nativeTheme, shell, screen, dialog, systemPreferences } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const core = require('./core');
const store = require('./store');
const platform = require('./platform');
const { verifyLicense } = require('./license');
const { resolveConfig } = require('./config');
const { setupRetention } = require('./retention-main');
const { TIPS } = require('./tips');

// テスト時は HIKIDASHI_USER_DATA で保存先を分ける
if (process.env.HIKIDASHI_USER_DATA) app.setPath('userData', process.env.HIKIDASHI_USER_DATA);
const DATA_FILE = () => path.join(app.getPath('userData'), 'hikidashi.json');
const IMAGE_DIR = () => path.join(app.getPath('userData'), 'images');
const POLL_MS = 600;
const CONTACT_EMAIL = 'keizaburo.takashiba@gmail.com';
const WIN_SIZE = { width: 560, height: 700 };
const cfg = resolveConfig({ isPackaged: app.isPackaged });

let win = null;
let tray = null;
let data = null;
let lastText = '';
let lastImageHash = '';
let pollCount = 0;
let polling = false;
let saveTimer = null;
let shortcutOk = false;
let accessibilityTrusted = null;
let retention = null; // 新しい版のお知らせ・ヒント・ご意見
// E2E テスト用の記録（自動貼り付けの回数など）
globalThis.hikidashiTest = { pastes: 0, show: (tab) => showWindow(tab) };

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => showWindow());

const isPro = () => core.isProActive(data.license);
const limits = () => ({
  history: core.historyLimit(isPro()),
  images: core.imageLimit(isPro()),
  templates: isPro() ? null : core.FREE_TEMPLATE_LIMIT,
});

function persistSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    store.save(DATA_FILE(), data);
    cleanupImages();
  }, 300);
}

function changed() {
  persistSoon();
  broadcast();
}

function pasteInfo() {
  if (process.platform === 'darwin') accessibilityTrusted = systemPreferences.isTrustedAccessibilityClient(false);
  return platform.pasteSupport({ trusted: accessibilityTrusted });
}

function maskKey(key) {
  if (!key) return '';
  return key.length <= 8 ? '••••' : `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

function publicState() {
  const lic = data.license;
  return {
    history: data.history,
    templates: data.templates,
    settings: data.settings,
    pro: isPro(),
    license: {
      status: lic.status, key: maskKey(lic.key), email: lic.email, message: lic.message,
      lastOkAt: lic.lastOkAt, graceDaysLeft: core.graceDaysLeft(lic),
      offline: lic.status === 'active' && lic.lastCheckAt > lic.lastOkAt,
    },
    licenseReady: !!cfg.GUMROAD_PRODUCT_ID,
    purchaseUrl: /^https:\/\//.test(cfg.PURCHASE_URL) ? cfg.PURCHASE_URL : '',
    limits: limits(),
    shortcutOk,
    paste: pasteInfo(),
    platform: process.platform,
    version: app.getVersion(),
    dataFile: DATA_FILE(),
    retention: retention?.view() ?? null,
  };
}

function broadcast() {
  if (win && !win.isDestroyed()) win.webContents.send('state', publicState());
}

function iconPath(name) {
  return path.join(__dirname, '..', 'build', name);
}

function applyTheme() {
  nativeTheme.themeSource = data.settings.theme;
}

function createWindow() {
  win = new BrowserWindow({
    ...WIN_SIZE,
    minWidth: 440,
    minHeight: 500,
    show: false,
    title: 'Hikidashi',
    icon: iconPath('icon.png'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1E1A17' : '#FBF8F3',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('close', (e) => {
    // ×で閉じてもトレイに常駐し続ける（終了はトレイの「終了」から）
    if (!app.isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

function positionWindow() {
  if (data.settings.windowPosition !== 'cursor') {
    win.center();
    return;
  }
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const [width, height] = win.getSize();
  const { x, y } = core.placeNear(cursor, { width, height }, display.workArea);
  win.setPosition(x, y);
}

function showWindow(tab) {
  if (!win) return;
  if (!win.isVisible()) positionWindow();
  win.show();
  win.focus();
  win.webContents.send('shown', tab || null);
}

function hideWindow() {
  if (!win) return;
  win.hide();
  // Mac では前のアプリにフォーカスを戻して、すぐ貼り付けられるようにする
  if (process.platform === 'darwin') app.hide();
}

// ---------------------------------------------------------------- クリップボード

function historyOpts() {
  const l = limits();
  return { limit: l.history, imageLimit: l.images };
}

function writeClipboardText(text) {
  const out = data.settings.halfWidthOnCopy ? core.toHalfWidth(text) : text;
  clipboard.writeText(out);
  lastText = out; // 自分で書いた分は二重に数えない（使ったものは先頭へ移す）
  data.history = core.addToHistory(data.history, out, { limit: limits().history });
  return out;
}

function writeClipboardImage(id) {
  const item = data.history.find((h) => h.id === id && h.type === 'image');
  if (!item) return false;
  const img = nativeImage.createFromPath(path.join(app.getPath('userData'), item.file));
  if (img.isEmpty()) return false;
  clipboard.writeImage(img);
  lastText = '';
  lastImageHash = item.hash;
  data.history = core.addImageToHistory(data.history, item, historyOpts()).history;
  return true;
}

function isConcealed() {
  try {
    if (process.platform === 'darwin') return clipboard.has('org.nspasteboard.ConcealedType') || clipboard.has('org.nspasteboard.TransientType');
    if (process.platform === 'win32') return clipboard.has('ExcludeClipboardContentFromMonitorProcessing') || clipboard.has('Clipboard Viewer Ignore');
    const hint = clipboard.readBuffer('x-kde-passwordManagerHint');
    return hint.length > 0 && hint.toString().trim() === 'secret';
  } catch {
    return false;
  }
}

async function excludedByApp() {
  if (!data.settings.excludeApps.trim()) return false;
  const name = await platform.activeAppName();
  return core.isExcludedApp(name, data.settings.excludeApps);
}

function imageHash(img) {
  return crypto.createHash('sha1').update(img.toBitmap()).digest('hex');
}

function saveImage(img, hash) {
  const id = core.makeId();
  fs.mkdirSync(IMAGE_DIR(), { recursive: true });
  const file = path.join('images', `${id}.png`);
  fs.writeFileSync(path.join(app.getPath('userData'), file), img.toPNG());
  const { width, height } = img.getSize();
  const thumbImg = width > 160 || height > 120 ? img.resize(width / height > 160 / 120 ? { width: 160 } : { height: 120 }) : img;
  return { id, hash, width, height, file, thumb: thumbImg.toDataURL() };
}

function cleanupImages() {
  let files;
  try { files = fs.readdirSync(IMAGE_DIR()); } catch { return; }
  const used = new Set(data.history.filter((h) => h.type === 'image').map((h) => path.basename(h.file)));
  for (const f of files) if (!used.has(f)) fs.rmSync(path.join(IMAGE_DIR(), f), { force: true });
}

async function pollClipboard() {
  if (polling) return;
  polling = true;
  try {
    const text = clipboard.readText();
    if (text) {
      if (text === lastText) return;
      lastText = text;
      if (data.settings.paused) return;
      if (data.settings.skipConcealed && isConcealed()) return;
      if (core.skipReason(text, data.settings)) return;
      if (await excludedByApp()) return;
      const before = data.history;
      data.history = core.addToHistory(data.history, text, { limit: limits().history });
      if (data.history !== before) changed();
      return;
    }
    lastText = '';
    if (!data.settings.recordImages || data.settings.paused) return;
    if (++pollCount % 2) return; // 画像の確認は 1.2 秒ごとで十分
    if (!clipboard.availableFormats().some((f) => f.startsWith('image/'))) return;
    const img = clipboard.readImage();
    if (img.isEmpty()) return;
    const hash = imageHash(img);
    if (hash === lastImageHash) return;
    lastImageHash = hash;
    if (data.settings.skipConcealed && isConcealed()) return;
    if (await excludedByApp()) return;
    const existing = data.history.find((h) => h.type === 'image' && h.hash === hash);
    const image = existing || saveImage(img, hash);
    data.history = core.addImageToHistory(data.history, image, historyOpts()).history;
    changed();
  } catch (e) {
    console.error('clipboard poll failed', e);
  } finally {
    polling = false;
  }
}

function pruneOld() {
  const next = core.pruneByAge(data.history, data.settings.retentionDays);
  if (next !== data.history) {
    data.history = next;
    changed();
  }
}

// ---------------------------------------------------------------- 貼り付け

async function deliver(payload, { paste = true } = {}) {
  let text = null;
  if (payload?.kind === 'image') {
    if (!writeClipboardImage(String(payload.id))) return { ok: false };
  } else {
    text = writeClipboardText(String(payload?.text ?? ''));
  }
  changed();
  hideWindow();
  const support = pasteInfo();
  const wantPaste = data.settings.autoPaste && paste !== false;
  let pasted = false;
  if (wantPaste && support.supported) {
    await new Promise((r) => setTimeout(r, process.platform === 'darwin' ? 250 : 160));
    pasted = await platform.sendPasteKeystroke(support.method);
    if (pasted) globalThis.hikidashiTest.pastes++;
  }
  return { ok: true, text, pasted, pasteUnavailable: wantPaste && !support.supported };
}

// ---------------------------------------------------------------- ショートカット

function toggleFromShortcut() {
  if (win.isVisible() && win.isFocused()) hideWindow();
  else showWindow();
}

function registerShortcut(acc = data.settings.shortcut) {
  globalShortcut.unregisterAll();
  try {
    shortcutOk = globalShortcut.register(acc, toggleFromShortcut);
  } catch {
    shortcutOk = false;
  }
  return shortcutOk;
}

function setShortcut(acc) {
  const old = data.settings.shortcut;
  if (typeof acc !== 'string' || !acc.trim()) return { ok: false, error: 'ショートカットが空です' };
  if (registerShortcut(acc)) {
    data.settings.shortcut = acc;
    changed();
    return { ok: true };
  }
  registerShortcut(old);
  broadcast();
  return { ok: false, error: `${core.formatAccelerator(acc, process.platform)} は登録できませんでした。ほかのアプリが使っている可能性があります。` };
}

// ---------------------------------------------------------------- 自動起動

function setAutostart(on) {
  try {
    if (process.platform === 'linux') {
      const exec = process.env.APPIMAGE ? `"${process.env.APPIMAGE}" --hidden` : app.isPackaged ? `"${process.execPath}" --hidden` : `"${process.execPath}" "${app.getAppPath()}" --hidden`;
      platform.setLinuxAutostart(on, { exec });
    } else {
      app.setLoginItemSettings({ openAtLogin: on, openAsHidden: true, args: ['--hidden'] });
    }
    return true;
  } catch (e) {
    console.error('autostart failed', e);
    return false;
  }
}

// ---------------------------------------------------------------- ライセンス

async function activateLicense(key) {
  key = String(key ?? '').trim();
  if (!cfg.GUMROAD_PRODUCT_ID) return { ok: false, error: 'ライセンスの受付は準備中です' };
  if (!key || key.length > 200) return { ok: false, error: 'ライセンスキーを入れてください' };
  const r = await verifyLicense({ productId: cfg.GUMROAD_PRODUCT_ID, key, increment: true, endpoint: cfg.LICENSE_VERIFY_URL, maxUses: cfg.LICENSE_MAX_USES });
  if (!r.network) return { ok: false, error: `${r.error}。インターネットにつながっているか確かめて、もう一度お試しください。` };
  if (!r.valid) return { ok: false, error: r.reason };
  const now = Date.now();
  data.license = { key, status: 'active', lastOkAt: now, lastCheckAt: now, email: r.email || '', message: '' };
  changed();
  return { ok: true };
}

async function recheckLicense(force = false) {
  const lic = data.license;
  if (!cfg.GUMROAD_PRODUCT_ID || lic.status !== 'active') return;
  if (!force && !core.needsRecheck(lic)) return;
  const r = await verifyLicense({ productId: cfg.GUMROAD_PRODUCT_ID, key: lic.key, increment: false, endpoint: cfg.LICENSE_VERIFY_URL });
  const now = Date.now();
  if (!r.network) data.license = { ...data.license, lastCheckAt: now };
  else if (r.valid) data.license = { ...data.license, lastOkAt: now, lastCheckAt: now, message: '' };
  else data.license = { ...data.license, status: 'invalid', lastCheckAt: now, message: r.reason };
  changed();
}

// ---------------------------------------------------------------- トレイ・IPC

function buildTray() {
  const img = nativeImage.createFromPath(iconPath(process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png'));
  tray = new Tray(img);
  tray.setToolTip('Hikidashi — クリップボード履歴と定型文');
  tray.on('click', () => showWindow());
  refreshTray();
}

function refreshTray() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Hikidashi を開く', click: () => showWindow() },
    { label: '定型文', click: () => showWindow('templates') },
    { label: '設定', click: () => showWindow('settings') },
    { type: 'separator' },
    { label: '記録を一時停止する', type: 'checkbox', checked: data.settings.paused, click: () => { data.settings.paused = !data.settings.paused; changed(); refreshTray(); } },
    { label: '自動で貼り付ける', type: 'checkbox', checked: data.settings.autoPaste, click: () => { data.settings.autoPaste = !data.settings.autoPaste; changed(); refreshTray(); } },
    { type: 'separator' },
    { label: '終了', click: () => { app.isQuitting = true; app.quit(); } },
  ]));
}

const SETTING_TYPES = {
  halfWidthOnCopy: 'boolean', paused: 'boolean', autoPaste: 'boolean', numberKeys: 'boolean', showPreview: 'boolean',
  recordImages: 'boolean', skipConcealed: 'boolean', skipCardNumbers: 'boolean', skipPasswordLike: 'boolean', onboarded: 'boolean',
  openAtLogin: 'boolean', excludePatterns: 'string', excludeApps: 'string',
};
const SETTING_CHOICES = { windowPosition: ['cursor', 'center'], theme: ['system', 'light', 'dark'], templateSort: ['manual', 'frequent'], retentionDays: [0, 1, 7, 30, 90, 365] };

function updateSettings(patch) {
  if (!patch || typeof patch !== 'object') return;
  for (const [k, t] of Object.entries(SETTING_TYPES)) {
    if (typeof patch[k] === t) data.settings[k] = t === 'string' ? patch[k].slice(0, 5000) : patch[k];
  }
  for (const [k, choices] of Object.entries(SETTING_CHOICES)) {
    if (choices.includes(patch[k])) data.settings[k] = patch[k];
  }
  if ('theme' in patch) applyTheme();
  if (typeof patch.openAtLogin === 'boolean') setAutostart(patch.openAtLogin);
  if ('retentionDays' in patch) data.history = core.pruneByAge(data.history, data.settings.retentionDays);
  if ('paused' in patch || 'autoPaste' in patch) refreshTray();
  changed();
}

function saveTemplate(tpl) {
  const name = String(tpl?.name ?? '').trim().slice(0, 80);
  const body = String(tpl?.body ?? '').slice(0, core.MAX_TEXT_LENGTH);
  const folder = core.cleanFolderName(tpl?.folder);
  if (!name || !body.trim()) return { ok: false, error: '名前と本文を入れてください' };
  const idx = data.templates.findIndex((t) => t.id === tpl.id);
  if (idx >= 0) {
    data.templates[idx] = { ...data.templates[idx], name, body, folder };
  } else {
    if (!core.canAddTemplate(data.templates, isPro())) return { ok: false, error: `無料版の定型文は ${core.FREE_TEMPLATE_LIMIT} 件までです` };
    data.templates = [...data.templates, { id: core.makeId(), name, body, folder, uses: 0, lastUsed: 0, counter: 0 }];
  }
  changed();
  return { ok: true };
}

async function exportTemplatesToFile() {
  const r = await dialog.showSaveDialog(win, {
    title: '定型文を書き出す',
    defaultPath: path.join(app.getPath('documents'), 'hikidashi-templates.json'),
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false, canceled: true };
  fs.writeFileSync(r.filePath, JSON.stringify(core.exportTemplates(data.templates), null, 2));
  return { ok: true, count: data.templates.length, file: r.filePath };
}

async function importTemplatesFromFile() {
  const r = await dialog.showOpenDialog(win, { title: '定型文を読み込む', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths?.[0]) return { ok: false, canceled: true };
  let json;
  try {
    const stat = fs.statSync(r.filePaths[0]);
    if (stat.size > 20 * 1024 * 1024) return { ok: false, error: 'ファイルが大きすぎます' };
    json = JSON.parse(fs.readFileSync(r.filePaths[0], 'utf8'));
  } catch {
    return { ok: false, error: 'JSON ファイルを読み取れませんでした' };
  }
  const res = core.importTemplates(data.templates, json, { maxTotal: isPro() ? Infinity : core.FREE_TEMPLATE_LIMIT });
  if (!res.ok) return res;
  data.templates = res.templates;
  changed();
  return { ok: true, added: res.added, duplicate: res.duplicate, overLimit: res.overLimit, invalid: res.invalid };
}

function registerIpc() {
  const on = (ch, fn) => ipcMain.handle(ch, (_e, ...args) => fn(...args));
  on('get-state', () => publicState());
  on('deliver', (payload, opts) => deliver(payload, opts));
  on('use-template', (id, inputs) => {
    const tpl = data.templates.find((t) => t.id === id);
    if (!tpl) return null;
    const text = core.expandTemplate(tpl.body, { clipboard: clipboard.readText(), inputs: inputs && typeof inputs === 'object' ? inputs : {}, counter: (tpl.counter || 0) + 1 });
    data.templates = core.markTemplateUsed(data.templates, id);
    changed();
    return text;
  });
  on('image-data', (id) => {
    const item = data.history.find((h) => h.id === id && h.type === 'image');
    if (!item) return null;
    const img = nativeImage.createFromPath(path.join(app.getPath('userData'), item.file));
    if (img.isEmpty()) return null;
    const { width } = img.getSize();
    return (width > 1200 ? img.resize({ width: 1200 }) : img).toDataURL();
  });
  on('toggle-pin', (id) => { data.history = core.togglePin(data.history, id); changed(); });
  on('set-pin-folder', (id, folder) => { data.history = core.setPinFolder(data.history, id, folder); changed(); });
  on('remove-history', (id) => { data.history = core.removeItem(data.history, id); changed(); });
  on('clear-history', () => { data.history = data.history.filter((h) => h.pinned); changed(); });
  on('save-template', (tpl) => saveTemplate(tpl));
  on('remove-template', (id) => { data.templates = core.removeItem(data.templates, id); changed(); });
  on('move-template', (fromId, toId) => { data.templates = core.moveItem(data.templates, fromId, toId); changed(); });
  on('move-template-by', (id, delta) => { data.templates = core.moveBy(data.templates, id, delta > 0 ? 1 : -1); changed(); });
  on('export-templates', () => exportTemplatesToFile());
  on('import-templates', () => importTemplatesFromFile());
  on('update-settings', (patch) => updateSettings(patch));
  on('set-shortcut', (acc) => setShortcut(acc));
  on('capture-shortcut', (capturing) => { if (capturing) globalShortcut.unregisterAll(); else registerShortcut(); });
  on('activate-license', (key) => activateLicense(key));
  on('recheck-license', () => recheckLicense(true));
  on('deactivate-license', () => { data.license = { key: '', status: 'none', lastOkAt: 0, lastCheckAt: 0, email: '', message: '' }; changed(); });
  on('open-purchase', () => { if (/^https:\/\//.test(cfg.PURCHASE_URL)) shell.openExternal(cfg.PURCHASE_URL); });
  on('request-accessibility', () => {
    if (process.platform === 'darwin') systemPreferences.isTrustedAccessibilityClient(true);
    broadcast();
  });
  on('hide', () => hideWindow());
  on('contact', () => shell.openExternal(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`【お問い合わせ】Hikidashi ${app.getVersion()}`)}`));
}

app.whenReady().then(() => {
  data = store.load(DATA_FILE());
  if (process.env.HIKIDASHI_SKIP_GUIDE) data.settings.onboarded = true;
  retention = setupRetention({ app, getData: () => data, changed, tag: 'hikidashi', appName: 'Hikidashi', email: CONTACT_EMAIL, tips: TIPS, envPrefix: 'HIKIDASHI' });
  applyTheme();
  lastText = clipboard.readText();
  try { const img = clipboard.readImage(); if (!img.isEmpty()) lastImageHash = imageHash(img); } catch { /* 無視 */ }
  if (process.platform === 'darwin' && !process.env.HIKIDASHI_SHOW_DOCK) app.dock?.hide();
  createWindow();
  buildTray();
  registerIpc();
  registerShortcut();
  pruneOld();
  persistSoon();
  setInterval(pollClipboard, POLL_MS);
  setInterval(pruneOld, 3_600_000);
  recheckLicense().catch(() => {});
  setInterval(() => recheckLicense().catch(() => {}), 3 * 3_600_000);
  // 初回起動とテスト時は画面を出す（以降はショートカットかトレイから）。ログイン時の自動起動では出さない。
  const hidden = process.argv.includes('--hidden');
  if ((!data.settings.launched && !hidden) || process.env.HIKIDASHI_SHOW_ON_START) {
    data.settings.launched = true;
    persistSoon();
    win.once('ready-to-show', () => showWindow());
  }
});

app.on('before-quit', () => {
  app.isQuitting = true;
  clearTimeout(saveTimer);
  if (data) store.save(DATA_FILE(), data);
  platform.stopHelpers();
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', (e) => e.preventDefault());
