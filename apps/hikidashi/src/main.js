'use strict';
const { app, BrowserWindow, Tray, Menu, clipboard, globalShortcut, ipcMain, nativeImage, shell } = require('electron');
const path = require('node:path');
const core = require('./core');
const store = require('./store');

// テスト時は HIKIDASHI_USER_DATA で保存先を分ける
if (process.env.HIKIDASHI_USER_DATA) app.setPath('userData', process.env.HIKIDASHI_USER_DATA);
const DATA_FILE = () => path.join(app.getPath('userData'), 'hikidashi.json');
const POLL_MS = 600;
const CONTACT_EMAIL = 'keizaburo.takashiba@gmail.com';

let win = null;
let tray = null;
let data = null;
let lastSeen = '';
let saveTimer = null;
let shortcutOk = false;

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => showWindow());

function persistSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => store.save(DATA_FILE(), data), 300);
}

function publicState() {
  return {
    history: data.history,
    templates: data.templates,
    settings: data.settings,
    limits: { history: core.historyLimit(data.settings.pro), templates: data.settings.pro ? null : core.FREE_TEMPLATE_LIMIT },
    shortcutOk,
    platform: process.platform,
    version: app.getVersion(),
    dataFile: DATA_FILE(),
  };
}

function broadcast() {
  if (win && !win.isDestroyed()) win.webContents.send('state', publicState());
}

function iconPath(name) {
  return path.join(__dirname, '..', 'build', name);
}

function createWindow() {
  win = new BrowserWindow({
    width: 520,
    height: 640,
    minWidth: 420,
    minHeight: 480,
    show: false,
    title: 'Hikidashi',
    icon: iconPath('icon.png'),
    backgroundColor: '#FBF8F3',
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
}

function showWindow() {
  if (!win) return;
  win.show();
  win.focus();
  win.webContents.send('focus-search');
}

function hideWindow() {
  if (!win) return;
  win.hide();
  // Mac では前のアプリにフォーカスを戻して、すぐ貼り付けられるようにする
  if (process.platform === 'darwin') app.hide();
}

function writeClipboard(text) {
  const out = data.settings.halfWidthOnCopy ? core.toHalfWidth(text) : text;
  clipboard.writeText(out);
  lastSeen = out; // 自分で書いた分は履歴の並びを変えない（使ったものは先頭へ移す）
  data.history = core.addToHistory(data.history, out, { limit: core.historyLimit(data.settings.pro) });
  persistSoon();
  broadcast();
  return out;
}

function pollClipboard() {
  const text = clipboard.readText();
  if (text === lastSeen) return;
  lastSeen = text;
  if (data.settings.paused) return;
  const before = data.history;
  data.history = core.addToHistory(data.history, text, { limit: core.historyLimit(data.settings.pro) });
  if (data.history !== before) {
    persistSoon();
    broadcast();
  }
}

function registerShortcut() {
  globalShortcut.unregisterAll();
  try {
    shortcutOk = globalShortcut.register(data.settings.shortcut, () => (win.isVisible() && win.isFocused() ? hideWindow() : showWindow()));
  } catch {
    shortcutOk = false;
  }
}

function buildTray() {
  const img = nativeImage.createFromPath(iconPath(process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png'));
  tray = new Tray(img);
  tray.setToolTip('Hikidashi — クリップボード履歴と定型文');
  const menu = () => Menu.buildFromTemplate([
    { label: 'Hikidashi を開く', click: showWindow },
    { label: data.settings.paused ? '記録を再開する' : '記録を一時停止する', click: () => { data.settings.paused = !data.settings.paused; persistSoon(); broadcast(); tray.setContextMenu(menu()); } },
    { type: 'separator' },
    { label: '終了', click: () => { app.isQuitting = true; app.quit(); } },
  ]);
  tray.setContextMenu(menu());
  tray.on('click', showWindow);
}

function registerIpc() {
  ipcMain.handle('get-state', () => publicState());
  ipcMain.handle('copy-text', (_e, text) => { const out = writeClipboard(String(text)); hideWindow(); return out; });
  ipcMain.handle('expand-template', (_e, id, inputs) => {
    const tpl = data.templates.find((t) => t.id === id);
    if (!tpl) return null;
    return core.expandTemplate(tpl.body, { clipboard: clipboard.readText(), inputs: inputs || {} });
  });
  ipcMain.handle('toggle-pin', (_e, id) => { data.history = core.togglePin(data.history, id); persistSoon(); broadcast(); });
  ipcMain.handle('remove-history', (_e, id) => { data.history = core.removeItem(data.history, id); persistSoon(); broadcast(); });
  ipcMain.handle('clear-history', () => { data.history = data.history.filter((h) => h.pinned); persistSoon(); broadcast(); });
  ipcMain.handle('save-template', (_e, tpl) => {
    const name = String(tpl?.name ?? '').trim().slice(0, 80);
    const body = String(tpl?.body ?? '').slice(0, core.MAX_TEXT_LENGTH);
    if (!name || !body.trim()) return { ok: false, error: '名前と本文を入れてください' };
    const idx = data.templates.findIndex((t) => t.id === tpl.id);
    if (idx >= 0) {
      data.templates[idx] = { ...data.templates[idx], name, body };
    } else {
      if (!core.canAddTemplate(data.templates, data.settings.pro)) return { ok: false, error: `無料版の定型文は ${core.FREE_TEMPLATE_LIMIT} 件までです` };
      data.templates = [...data.templates, { id: core.makeId(), name, body }];
    }
    persistSoon(); broadcast();
    return { ok: true };
  });
  ipcMain.handle('remove-template', (_e, id) => { data.templates = core.removeItem(data.templates, id); persistSoon(); broadcast(); });
  ipcMain.handle('update-settings', (_e, patch) => {
    const allowed = ['halfWidthOnCopy', 'paused'];
    for (const k of allowed) if (typeof patch?.[k] === 'boolean') data.settings[k] = patch[k];
    persistSoon(); broadcast();
  });
  ipcMain.handle('hide', () => hideWindow());
  ipcMain.handle('contact', () => shell.openExternal(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`【お問い合わせ】Hikidashi ${app.getVersion()}`)}`));
}

app.whenReady().then(() => {
  data = store.load(DATA_FILE());
  lastSeen = clipboard.readText();
  if (process.platform === 'darwin' && !process.env.HIKIDASHI_SHOW_DOCK) app.dock?.hide();
  createWindow();
  buildTray();
  registerIpc();
  registerShortcut();
  setInterval(pollClipboard, POLL_MS);
  // 初回起動とテスト時は画面を出す（以降はショートカットかトレイから）
  if (!data.settings.launched || process.env.HIKIDASHI_SHOW_ON_START) {
    data.settings.launched = true;
    persistSoon();
    win.once('ready-to-show', showWindow);
  }
});

app.on('before-quit', () => {
  app.isQuitting = true;
  clearTimeout(saveTimer);
  if (data) store.save(DATA_FILE(), data);
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', (e) => e.preventDefault());
