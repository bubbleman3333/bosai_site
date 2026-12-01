'use strict';
const { app, BrowserWindow, Tray, Menu, Notification, globalShortcut, ipcMain, nativeImage, nativeTheme, shell, screen, dialog } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const core = require('./core');
const T = require('./timer');
const store = require('./store');
const { migrate, migrateSettings, validateBackup, DEFAULT_LICENSE } = require('./migrate');
const { verifyLicense } = require('./license');
const { resolveConfig } = require('./config');
const { setupRetention } = require('./retention-main');
const { TIPS } = require('./tips');

// テスト時は KOMADO_USER_DATA で保存先を分ける
if (process.env.KOMADO_USER_DATA) app.setPath('userData', process.env.KOMADO_USER_DATA);
// 環境音（Web Audio）を、画面を触る前でも鳴らせるようにする
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const DATA_FILE = () => path.join(app.getPath('userData'), 'komado.json');
const CONTACT_URL = `mailto:keizaburo.takashiba@gmail.com?subject=${encodeURIComponent('【お問い合わせ】Komado')}`;
const TEST = !!process.env.KOMADO_TEST;
const cfg = resolveConfig({ isPackaged: app.isPackaged });
const TICK_MS = 250;

let data = null;
let retention = null; // 新しい版のお知らせ・ヒント・ご意見
let win = null;
let mini = null;
let tray = null;
let dimWins = [];
let saveTimer = null;
let lastSecond = -1;
let lastTrayMinute = '';
let quitting = false;
let shortcutStatus = { toggle: true, mini: true };

// ---------- 時計（テストで早送りできる） ----------
const clock = { offset: 0, now: () => Date.now() + clock.offset };
const now = () => clock.now();

// E2E テスト用の口（KOMADO_TEST のときだけ使う）
globalThis.komadoTest = {
  advance: (ms) => { clock.offset += ms; runTick(true); return T.view(data.timer, now()); },
  now: () => now(),
  notifications: [],
  opened: [],
  nextSavePath: null,
  nextOpenPath: null,
  trayLabel: '',
  dimCount: () => dimWins.filter((w) => !w.isDestroyed() && w.isVisible()).length,
  miniVisible: () => !!mini && !mini.isDestroyed() && mini.isVisible(),
  miniBounds: () => mini && !mini.isDestroyed() ? mini.getBounds() : null,
  show: (tab) => showMain(tab),
  data: () => data,
};

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => showMain());

const isPro = () => core.isProActive(data.license, Date.now());

// ---------- 保存・送信 ----------
function persistSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => store.save(DATA_FILE(), data), 300);
}
function persistNow() {
  clearTimeout(saveTimer);
  store.save(DATA_FILE(), data);
}

function snapshot() {
  const actuals = core.taskActuals(data.sessions);
  const t = now();
  const today = core.dailyTotals(data.sessions).get(core.dayKey(t)) || 0;
  return {
    now: t,
    version: app.getVersion(),
    platform: process.platform,
    projects: data.projects,
    tasks: data.tasks.map((x) => ({ ...x, actualMs: actuals.get(x.id) || 0 })).sort((a, b) => a.order - b.order),
    currentTaskId: data.currentTaskId,
    settings: data.settings,
    timer: T.view(data.timer, t),
    today: { ms: today, goal: core.goalProgress(data.sessions, t, data.settings.goalMin), streak: core.streaks(data.sessions, t) },
    stretch: core.stretchFor(data.stretchSeq || 0),
    pro: isPro(),
    limits: { projects: isPro() ? null : core.FREE_PROJECT_LIMIT, statsDays: isPro() ? null : core.FREE_STATS_DAYS },
    license: { status: data.license.status, key: data.license.key ? data.license.key.replace(/^(.{4}).*(.{4})$/, '$1…$2') : '', email: data.license.email, message: data.license.message },
    licenseReady: !!cfg.GUMROAD_PRODUCT_ID,
    purchaseReady: !!cfg.PURCHASE_URL,
    shortcutStatus,
    miniVisible: !!mini && !mini.isDestroyed() && mini.isVisible(),
    sessionCount: data.sessions.length,
    retention: retention?.view() ?? null,
  };
}

function send(w, ch, payload) {
  if (w && !w.isDestroyed()) w.webContents.send(ch, payload);
}

function broadcast() {
  const s = snapshot();
  send(win, 'state', s);
  send(mini, 'state', miniState(s));
  refreshTray(true);
}

function miniState(s = snapshot()) {
  const task = data.tasks.find((t) => t.id === data.timer.taskId) || data.tasks.find((t) => t.id === data.currentTaskId);
  const proj = data.projects.find((p) => p.id === task?.projectId);
  return { timer: s.timer, task: task?.title || '', color: proj?.color || '', size: data.settings.miniSize, opacity: data.settings.miniOpacity, theme: data.settings.theme, longEvery: data.settings.longEvery };
}

function changed() {
  persistSoon();
  broadcast();
}

// ---------- タイマー ----------
function applyTimer(result) {
  data.timer = result.timer;
  for (const ev of result.events) handleEvent(ev);
  syncDim();
  changed();
}

function handleEvent(ev) {
  const s = data.settings;
  if (ev.type === 'session') {
    const task = data.tasks.find((t) => t.id === ev.session.taskId);
    data.sessions.push({ id: core.makeId('s'), ...ev.session, projectId: task?.projectId || '' });
  } else if (ev.type === 'focus-done') {
    if (ev.mode !== 'pomodoro' && s.notifyBreak) notify('時間になりました', 'おつかれさまでした。記録に残しました。');
    send(win, 'chime', 'focus');
  } else if (ev.type === 'break-start') {
    data.stretchSeq = (data.stretchSeq || 0) + 1;
    const st = core.stretchFor(data.stretchSeq);
    if (s.notifyBreak) {
      const len = ev.long ? s.longMin : s.shortMin;
      notify(ev.long ? `長い休憩（${len}分）にしましょう` : `${len}分の休憩にしましょう`, s.stretch ? `${st.title}: ${st.body}` : 'おつかれさまでした。少し目と体を休めましょう。');
    }
    if (s.showOnBreak) showMain('timer');
  } else if (ev.type === 'break-done') {
    if (!ev.skipped && s.notifyFocus) notify('休憩おわり', s.autoStartFocus ? '次の集中を始めました。' : '作業に戻りましょう。小窓をクリックすると始まります。');
    send(win, 'chime', 'break');
  }
}

function notify(title, body) {
  komadoTest.notifications.push({ title, body, at: now() });
  if (process.env.KOMADO_NO_NOTIFY || !Notification.isSupported()) return;
  try {
    const n = new Notification({ title, body, silent: false });
    n.on('click', () => showMain('timer'));
    n.show();
  } catch { /* 通知が出せない環境でも続ける */ }
}

function runTick(force = false) {
  if (!data) return;
  const t = now();
  const r = T.tick(data.timer, data.settings, t);
  if (r.events.length) { applyTimer(r); return; }
  const sec = Math.floor(T.elapsed(data.timer, t) / 1000);
  if (force || sec !== lastSecond) {
    lastSecond = sec;
    const v = T.view(data.timer, t);
    send(win, 'tick', { timer: v, now: t });
    send(mini, 'tick', { timer: v });
    refreshTray(false);
  }
}

const timerActions = {
  start: (opts = {}) => {
    const taskId = opts.taskId ?? data.currentTaskId;
    if (opts.taskId !== undefined) data.currentTaskId = opts.taskId;
    const r = data.timer.status === 'idle' ? { timer: data.timer, events: [] } : T.stop(data.timer, data.settings, now());
    for (const ev of r.events) handleEvent(ev);
    const phase = opts.mode && opts.mode !== data.timer.mode ? 'focus' : (opts.phase ?? r.timer.phase);
    applyTimer({ timer: T.start(r.timer, { ...opts, taskId, phase }, data.settings, now()), events: [] });
  },
  toggle: () => {
    if (data.timer.status === 'idle' && data.timer.phase === 'focus') data.timer = { ...data.timer, taskId: data.currentTaskId };
    applyTimer({ timer: T.toggle(data.timer, data.settings, now()), events: [] });
  },
  stop: () => applyTimer(T.stop(data.timer, data.settings, now())),
  skip: () => applyTimer(T.skip(data.timer, data.settings, now())),
};

// ---------- 休憩中に画面を少し暗くする ----------
function syncDim() {
  const want = data.settings.dimOnBreak && data.timer.phase !== 'focus' && data.timer.status === 'running';
  if (!want) {
    for (const w of dimWins) if (!w.isDestroyed()) w.close();
    dimWins = [];
    return;
  }
  if (dimWins.length) {
    for (const w of dimWins) send(w, 'dim', data.settings.dimLevel);
    return;
  }
  for (const d of screen.getAllDisplays()) {
    const w = new BrowserWindow({
      ...d.bounds, frame: false, transparent: true, focusable: false, skipTaskbar: true, resizable: false, movable: false,
      hasShadow: false, alwaysOnTop: true, show: false,
      webPreferences: { preload: path.join(__dirname, 'preload-dim.js') },
    });
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setIgnoreMouseEvents(true); // 下の画面はそのまま操作できる
    w.loadFile(path.join(__dirname, 'renderer', 'dim.html'), { query: { level: String(data.settings.dimLevel) } });
    w.once('ready-to-show', () => w.showInactive());
    dimWins.push(w);
  }
  // 小窓は暗くした画面より手前に
  if (mini && !mini.isDestroyed() && mini.isVisible()) mini.setAlwaysOnTop(true, 'screen-saver');
}

// ---------- メイン画面 ----------
function createMain() {
  win = new BrowserWindow({
    width: 940, height: 680, minWidth: 760, minHeight: 560, show: false, title: 'Komado',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#161a21' : '#f6f4ef',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('close', (e) => {
    if (!quitting) { e.preventDefault(); win.hide(); }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

function showMain(tab) {
  if (!win || win.isDestroyed()) createMain();
  if (process.platform === 'darwin') app.dock?.show();
  win.show();
  win.focus();
  if (tab) send(win, 'show-tab', tab);
}

// ---------- 小窓 ----------
function defaultMiniPos(size) {
  const wa = screen.getPrimaryDisplay().workArea;
  return { x: wa.x + wa.width - size - 24, y: wa.y + wa.height - size - 24 };
}

function miniPosition(size) {
  const { miniX: x, miniY: y } = data.settings;
  if (x < 0 || y < 0) return defaultMiniPos(size);
  // 外したモニターの位置に出さない
  const onScreen = screen.getAllDisplays().some((d) => x + size / 2 >= d.workArea.x && x + size / 2 <= d.workArea.x + d.workArea.width && y + size / 2 >= d.workArea.y && y + size / 2 <= d.workArea.y + d.workArea.height);
  return onScreen ? { x, y } : defaultMiniPos(size);
}

function createMini() {
  const size = data.settings.miniSize;
  const pos = miniPosition(size);
  mini = new BrowserWindow({
    width: size, height: size, x: pos.x, y: pos.y, frame: false, transparent: true, resizable: false, maximizable: false, minimizable: false,
    fullscreenable: false, skipTaskbar: true, hasShadow: false, show: false, title: 'Komado 小窓',
    alwaysOnTop: data.settings.miniOnTop,
    webPreferences: { preload: path.join(__dirname, 'preload-mini.js'), backgroundThrottling: false },
  });
  if (data.settings.miniOnTop) mini.setAlwaysOnTop(true, 'floating');
  mini.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mini.loadFile(path.join(__dirname, 'renderer', 'mini.html'));
  mini.once('ready-to-show', () => { if (data.settings.miniVisible) mini.showInactive(); broadcast(); });
  mini.on('closed', () => { mini = null; });
}

function setMiniVisible(on) {
  data.settings.miniVisible = on;
  if (on) {
    if (!mini || mini.isDestroyed()) createMini();
    else mini.showInactive();
  } else if (mini && !mini.isDestroyed()) {
    mini.hide();
  }
  changed();
}

function applyMiniSettings() {
  if (!mini || mini.isDestroyed()) return;
  const s = data.settings;
  const b = mini.getBounds();
  if (b.width !== s.miniSize) {
    // 中心を保ったまま大きさを変える
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    mini.setBounds({ x: Math.round(cx - s.miniSize / 2), y: Math.round(cy - s.miniSize / 2), width: s.miniSize, height: s.miniSize });
  }
  mini.setAlwaysOnTop(s.miniOnTop, 'floating');
}

let dragStart = null;
function miniMenu() {
  const t = data.timer;
  const running = t.status === 'running';
  const items = [
    { label: running ? '一時停止' : t.status === 'paused' ? '再開' : '開始', click: () => timerActions.toggle() },
    { label: t.phase === 'focus' ? (t.mode === 'pomodoro' ? '集中を終えて休憩へ' : '止めて記録') : '休憩を飛ばす', enabled: t.status !== 'idle' || t.phase !== 'focus', click: () => timerActions.skip() },
    { label: '止める', enabled: t.status !== 'idle', click: () => timerActions.stop() },
    { type: 'separator' },
    { label: 'タスクを選ぶ…', click: () => showMain('timer') },
    { label: 'メイン画面を開く', click: () => showMain() },
    { label: '大きさ', submenu: [['小', 110], ['中', 150], ['大', 200], ['特大', 260]].map(([l, v]) => ({ label: l, type: 'radio', checked: data.settings.miniSize === v, click: () => updateSettings({ miniSize: v }) })) },
    { label: '透明度', submenu: [['不透明', 1], ['少し透ける', 0.85], ['半透明', 0.6], ['かなり透ける', 0.4]].map(([l, v]) => ({ label: l, type: 'radio', checked: Math.abs(data.settings.miniOpacity - v) < 0.01, click: () => updateSettings({ miniOpacity: v }) })) },
    { label: '常に手前に表示', type: 'checkbox', checked: data.settings.miniOnTop, click: () => updateSettings({ miniOnTop: !data.settings.miniOnTop }) },
    { label: '右下の隅に戻す', click: () => { updateSettings({ miniX: -1, miniY: -1 }); const p = defaultMiniPos(data.settings.miniSize); mini?.setPosition(p.x, p.y); } },
    { type: 'separator' },
    { label: '小窓を隠す', click: () => setMiniVisible(false) },
  ];
  Menu.buildFromTemplate(items).popup({ window: mini });
}

// ---------- トレイ ----------
function trayImage() {
  const base = path.join(__dirname, '..', 'build');
  if (process.platform === 'darwin') {
    const img = nativeImage.createFromPath(path.join(base, 'trayTemplate.png'));
    img.setTemplateImage(true);
    return img;
  }
  return nativeImage.createFromPath(path.join(base, 'tray.png'));
}

function buildTray() {
  try {
    tray = new Tray(trayImage());
  } catch {
    tray = null; // トレイの無い環境でも動かす
    return;
  }
  tray.on('click', () => (process.platform === 'darwin' ? null : showMain()));
  refreshTray(true);
}

function phaseLabel(t) {
  if (t.phase === 'short') return '休憩';
  if (t.phase === 'long') return '長い休憩';
  return t.mode === 'stopwatch' ? 'カウントアップ' : '集中';
}

function refreshTray(rebuildMenu) {
  const v = T.view(data.timer, now());
  const active = v.status !== 'idle';
  const label = active ? `${phaseLabel(v)} ${v.clock}${v.status === 'paused' ? '（一時停止）' : ''}` : '待機中';
  komadoTest.trayLabel = label;
  if (!tray || tray.isDestroyed?.()) return;
  tray.setToolTip(`Komado — ${label}`);
  komadoTest.trayLabel = label;
  if (process.platform !== 'win32') tray.setTitle(active ? v.clock : '');
  const minute = `${label.replace(/:\d\d(（|$)/, '$1')}|${v.status}|${v.phase}`;
  if (!rebuildMenu && minute === lastTrayMinute) return;
  lastTrayMinute = minute;
  const task = data.tasks.find((t) => t.id === (data.timer.taskId || data.currentTaskId));
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: active ? `${phaseLabel(v)}  残り ${v.remainingMs == null ? v.clock : v.clock}` : '待機中', enabled: false },
    ...(task ? [{ label: `タスク: ${task.title}`, enabled: false }] : []),
    { type: 'separator' },
    { label: v.status === 'running' ? '一時停止' : v.status === 'paused' ? '再開' : '開始', click: () => timerActions.toggle() },
    { label: '止める', enabled: active, click: () => timerActions.stop() },
    { label: v.phase === 'focus' ? '休憩へ進む' : '休憩を飛ばす', enabled: active || v.phase !== 'focus', click: () => timerActions.skip() },
    { type: 'separator' },
    { label: '小窓を表示', type: 'checkbox', checked: data.settings.miniVisible, click: () => setMiniVisible(!data.settings.miniVisible) },
    { label: 'Komado を開く', click: () => showMain() },
    { label: '記録を見る', click: () => showMain('stats') },
    { type: 'separator' },
    { label: '終了', click: () => { quitting = true; app.quit(); } },
  ]));
}

// ---------- ショートカット ----------
function registerShortcuts() {
  globalShortcut.unregisterAll();
  const reg = (accel, fn) => {
    if (!accel) return true;
    try { return globalShortcut.register(accel, fn); } catch { return false; }
  };
  shortcutStatus = {
    toggle: reg(data.settings.shortcutToggle, () => timerActions.toggle()),
    mini: reg(data.settings.shortcutMini, () => setMiniVisible(!data.settings.miniVisible)),
  };
}

// ---------- 自動起動 ----------
function linuxAutostartFile() {
  const dir = process.env.KOMADO_AUTOSTART_DIR || path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart');
  return path.join(dir, 'komado.desktop');
}
function applyOpenAtLogin(on) {
  try {
    if (process.platform === 'linux') {
      const file = linuxAutostartFile();
      if (on) {
        const exec = process.env.APPIMAGE || process.execPath;
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, `[Desktop Entry]\nType=Application\nName=Komado\nExec="${exec}" --hidden\nX-GNOME-Autostart-enabled=true\n`);
      } else {
        fs.rmSync(file, { force: true });
      }
    } else if (!TEST) {
      app.setLoginItemSettings({ openAtLogin: on, openAsHidden: true, args: ['--hidden'] });
    }
    return true;
  } catch {
    return false;
  }
}

// ---------- 設定 ----------
function updateSettings(patch) {
  const before = data.settings;
  data.settings = migrateSettings({ ...before, ...patch });
  const s = data.settings;
  if ('customMin' in patch && data.timer.status === 'idle') data.timer = { ...data.timer, customMin: s.customMin };
  if (['focusMin', 'shortMin', 'longMin', 'customMin'].some((k) => k in patch)) data.timer = T.refreshIdle(data.timer, s);
  if ('theme' in patch) nativeTheme.themeSource = s.theme;
  if ('openAtLogin' in patch) applyOpenAtLogin(s.openAtLogin);
  if ('shortcutToggle' in patch || 'shortcutMini' in patch) registerShortcuts();
  if (['miniSize', 'miniOnTop'].some((k) => k in patch)) applyMiniSettings();
  if ('miniVisible' in patch) { setMiniVisible(s.miniVisible); return; }
  if ('dimOnBreak' in patch || 'dimLevel' in patch) syncDim();
  changed();
}

// ---------- ファイルの保存・読み込み ----------
async function pickSavePath(defaultName, filters) {
  if (TEST && komadoTest.nextSavePath) { const p = komadoTest.nextSavePath; komadoTest.nextSavePath = null; return p; }
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), defaultName), filters });
  return r.canceled ? null : r.filePath;
}
async function pickOpenPath(filters) {
  if (TEST && komadoTest.nextOpenPath) { const p = komadoTest.nextOpenPath; komadoTest.nextOpenPath = null; return p; }
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters });
  return r.canceled ? null : r.filePaths[0];
}

async function exportCsv({ kind, view, anchor }) {
  if (!isPro()) return { error: 'CSV の書き出しは Pro 版の機能です' };
  const { from, to } = core.rangeFor(view, anchor);
  const csv = kind === 'billing'
    ? core.billingCsv({ sessions: data.sessions, tasks: data.tasks, projects: data.projects, from, to, currency: data.settings.currency })
    : core.sessionsCsv({ sessions: data.sessions, tasks: data.tasks, projects: data.projects, from, to });
  const name = `komado-${kind === 'billing' ? '請求' : '記録'}-${core.dayKey(from)}.csv`;
  const file = await pickSavePath(name, [{ name: 'CSV', extensions: ['csv'] }]);
  if (!file) return { canceled: true };
  fs.writeFileSync(file, csv);
  return { ok: true, path: file };
}

function backupPayload() {
  const { license, ...rest } = data;
  void license; // ライセンスキーはバックアップに含めない
  return { app: 'komado', version: app.getVersion(), exportedAt: new Date(now()).toISOString(), data: rest };
}

async function backup() {
  const file = await pickSavePath(`komado-backup-${core.dayKey(now())}.json`, [{ name: 'JSON', extensions: ['json'] }]);
  if (!file) return { canceled: true };
  fs.writeFileSync(file, JSON.stringify(backupPayload(), null, 2));
  return { ok: true, path: file };
}

async function restore() {
  const file = await pickOpenPath([{ name: 'JSON', extensions: ['json'] }]);
  if (!file) return { canceled: true };
  let raw;
  try { raw = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { error: 'ファイルを読み取れませんでした（JSON ではありません）' }; }
  const why = validateBackup(raw);
  if (why) return { error: why };
  // 念のため、今のデータを残してから入れ替える
  const dir = path.join(app.getPath('userData'), 'backups');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `before-restore-${Date.now()}.json`), JSON.stringify(backupPayload(), null, 2));
  const incoming = raw.data && typeof raw.data === 'object' ? raw.data : raw;
  const next = migrate({ ...incoming, license: data.license });
  next.timer = T.idleTimer({ customMin: next.settings.customMin, durationMs: next.settings.focusMin * 60_000 });
  data = next;
  nativeTheme.themeSource = data.settings.theme;
  registerShortcuts();
  syncDim();
  persistNow();
  broadcast();
  return { ok: true, tasks: data.tasks.length, sessions: data.sessions.length, projects: data.projects.length };
}

// ---------- タスク・プロジェクト ----------
function saveTask(t) {
  const title = String(t.title || '').trim();
  if (!title) return { error: 'タスク名を入れてください' };
  const fields = { title, projectId: data.projects.some((p) => p.id === t.projectId) ? t.projectId : '', estimateMin: Math.max(0, Math.round(Number(t.estimateMin) || 0)), notes: String(t.notes || '') };
  if (t.id) {
    const cur = data.tasks.find((x) => x.id === t.id);
    if (!cur) return { error: 'タスクが見つかりません' };
    Object.assign(cur, fields);
  } else {
    const order = Math.min(0, ...data.tasks.map((x) => x.order)) - 1;
    const task = { id: core.makeId('t'), ...fields, done: false, doneAt: 0, createdAt: now(), order };
    data.tasks.push(task);
    if (t.select || !data.currentTaskId) data.currentTaskId = task.id;
    changed();
    return { ok: true, id: task.id };
  }
  changed();
  return { ok: true, id: t.id };
}

function saveProject(p) {
  const name = String(p.name || '').trim();
  if (!name) return { error: 'プロジェクト名を入れてください' };
  const fields = { name, color: /^#[0-9a-fA-F]{6}$/.test(p.color) ? p.color : core.PROJECT_COLORS[data.projects.length % core.PROJECT_COLORS.length], rate: Math.max(0, Math.round(Number(p.rate) || 0)) };
  if (p.id) {
    const cur = data.projects.find((x) => x.id === p.id);
    if (!cur) return { error: 'プロジェクトが見つかりません' };
    Object.assign(cur, fields);
  } else {
    if (!core.canAddProject(data.projects, isPro())) return { error: `無料版のプロジェクトは ${core.FREE_PROJECT_LIMIT} つまでです。Pro 版で無制限になります。`, limit: true };
    data.projects.push({ id: core.makeId('p'), ...fields, archived: false });
  }
  changed();
  return { ok: true };
}

function addManualSession({ taskId = '', date, startTime, minutes }) {
  const m = Math.round(Number(minutes));
  if (!(m > 0 && m <= 24 * 60)) return { error: '分を 1〜1440 で入れてください' };
  const [y, mo, d] = String(date).split('-').map(Number);
  const [hh, mm] = String(startTime || '09:00').split(':').map(Number);
  const start = new Date(y, mo - 1, d, hh || 0, mm || 0).getTime();
  if (!Number.isFinite(start)) return { error: '日付を確かめてください' };
  const task = data.tasks.find((t) => t.id === taskId);
  data.sessions.push({ id: core.makeId('s'), taskId: task ? taskId : '', projectId: task?.projectId || '', start, end: start + m * 60_000, durationMs: m * 60_000, mode: 'free', completed: true, manual: true });
  data.sessions.sort((a, b) => a.end - b.end);
  changed();
  return { ok: true };
}

function statsFor({ view, anchor }) {
  const t = now();
  const st = core.buildStats({ sessions: data.sessions, tasks: data.tasks, projects: data.projects, view, anchor: anchor ?? t, now: t, pro: isPro(), goalMin: data.settings.goalMin });
  const lockedFrom = st.lockedFrom ?? -Infinity;
  const list = data.sessions.filter((s) => s.end > Math.max(st.from, lockedFrom) && s.end <= st.to).slice(-200).reverse().map((s) => {
    const task = data.tasks.find((x) => x.id === s.taskId);
    const proj = data.projects.find((p) => p.id === (s.projectId || task?.projectId));
    return { ...s, title: task?.title || (s.taskId ? '（削除したタスク）' : 'タスクなし'), color: proj?.color || '#9aa3ad', project: proj?.name || '' };
  });
  return { ...st, list, pro: isPro(), now: t, goalMin: data.settings.goalMin };
}

// ---------- ライセンス ----------
async function activateLicense(key) {
  key = String(key || '').trim();
  if (!cfg.GUMROAD_PRODUCT_ID) return { error: 'ライセンスの受付は準備中です' };
  if (!key) return { error: 'ライセンスキーを入れてください' };
  const r = await verifyLicense({ productId: cfg.GUMROAD_PRODUCT_ID, key, increment: true, endpoint: cfg.LICENSE_VERIFY_URL, maxUses: cfg.LICENSE_MAX_USES });
  if (!r.network) return { error: r.error };
  if (!r.valid) return { error: r.reason };
  const t = Date.now();
  data.license = { key, status: 'active', lastOkAt: t, lastCheckAt: t, email: r.email || '', message: '' };
  changed();
  return { ok: true };
}

async function recheckLicense(force = false) {
  const lic = data.license;
  if (!cfg.GUMROAD_PRODUCT_ID || !lic.key || lic.status !== 'active') return { ok: false };
  if (!force && !core.needsRecheck(lic)) return { ok: true };
  const r = await verifyLicense({ productId: cfg.GUMROAD_PRODUCT_ID, key: lic.key, increment: false, endpoint: cfg.LICENSE_VERIFY_URL });
  const t = Date.now();
  if (!r.network) data.license = { ...data.license, lastCheckAt: t };
  else if (r.valid) data.license = { ...data.license, lastOkAt: t, lastCheckAt: t, message: '' };
  else data.license = { ...data.license, status: 'invalid', lastCheckAt: t, message: r.reason };
  changed();
  return { ok: true };
}

function openExternal(url) {
  komadoTest.opened.push(url);
  if (TEST) return;
  shell.openExternal(url);
}

// ---------- IPC ----------
function registerIpc() {
  const on = (ch, fn) => ipcMain.handle(ch, (_e, ...args) => fn(...args));
  on('get-state', () => snapshot());
  on('get-mini-state', () => miniState());
  on('timer-start', (opts) => timerActions.start(opts || {}));
  on('timer-toggle', () => timerActions.toggle());
  on('timer-stop', () => timerActions.stop());
  on('timer-skip', () => timerActions.skip());
  on('timer-set-mode', (mode) => {
    if (!['pomodoro', 'free', 'stopwatch'].includes(mode)) return;
    if (data.timer.status !== 'idle') applyTimer(T.stop(data.timer, data.settings, now()));
    data.timer = T.refreshIdle({ ...data.timer, mode, phase: 'focus' }, data.settings);
    changed();
  });
  on('select-task', (id) => {
    data.currentTaskId = data.tasks.some((t) => t.id === id) ? id : '';
    // 集中が止まっているときは、次に始めるタスクとして小窓にも出す
    if (data.timer.status === 'idle' || data.timer.phase !== 'focus') data.timer = { ...data.timer, taskId: data.currentTaskId };
    changed();
  });
  on('save-task', (t) => saveTask(t || {}));
  on('remove-task', (id) => {
    data.tasks = data.tasks.filter((t) => t.id !== id);
    if (data.currentTaskId === id) data.currentTaskId = '';
    changed();
  });
  on('toggle-task-done', (id) => {
    const t = data.tasks.find((x) => x.id === id);
    if (!t) return;
    t.done = !t.done;
    t.doneAt = t.done ? now() : 0;
    if (t.done && data.currentTaskId === id && data.timer.status === 'idle') data.currentTaskId = '';
    changed();
  });
  on('move-task', (id, delta) => {
    const list = [...data.tasks].sort((a, b) => a.order - b.order);
    const i = list.findIndex((t) => t.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    list.forEach((t, k) => { t.order = k; });
    changed();
  });
  on('clear-done', () => { data.tasks = data.tasks.filter((t) => !t.done); changed(); });
  on('save-project', (p) => saveProject(p || {}));
  on('remove-project', (id) => {
    data.projects = data.projects.filter((p) => p.id !== id);
    for (const t of data.tasks) if (t.projectId === id) t.projectId = '';
    changed();
  });
  on('get-stats', (q) => statsFor(q || { view: 'week' }));
  on('add-session', (s) => addManualSession(s || {}));
  on('remove-session', (id) => { data.sessions = data.sessions.filter((s) => s.id !== id); changed(); });
  on('export-csv', (q) => exportCsv(q || {}));
  on('backup', () => backup());
  on('restore', () => restore());
  on('update-settings', (patch) => updateSettings(patch || {}));
  on('suspend-shortcuts', (on) => { if (on) globalShortcut.unregisterAll(); else registerShortcuts(); return shortcutStatus; });
  on('set-mini', (v) => setMiniVisible(!!v));
  on('mini-drag-start', () => { dragStart = mini && !mini.isDestroyed() ? mini.getPosition() : null; });
  on('mini-drag', (dx, dy) => { if (dragStart && mini && !mini.isDestroyed()) mini.setPosition(Math.round(dragStart[0] + dx), Math.round(dragStart[1] + dy)); });
  on('mini-drag-end', () => {
    if (!mini || mini.isDestroyed()) return;
    const [x, y] = mini.getPosition();
    dragStart = null;
    data.settings.miniX = x;
    data.settings.miniY = y;
    persistSoon();
  });
  on('mini-menu', () => miniMenu());
  on('open-main', (tab) => showMain(tab));
  on('next-stretch', () => { data.stretchSeq = (data.stretchSeq || 0) + 1; changed(); });
  on('activate-license', (key) => activateLicense(key));
  on('recheck-license', () => recheckLicense(true));
  on('deactivate-license', () => { data.license = { ...DEFAULT_LICENSE }; changed(); });
  on('open-purchase', () => cfg.PURCHASE_URL && openExternal(cfg.PURCHASE_URL));
  on('contact', () => openExternal(CONTACT_URL));
  on('hide', () => win?.hide());
}

// ---------- 起動 ----------
app.whenReady().then(() => {
  data = store.load(DATA_FILE());
  if (process.env.KOMADO_SKIP_GUIDE) data.settings.onboarded = true;
  retention = setupRetention({ app, getData: () => data, changed, tag: 'komado', appName: 'Komado', email: CONTACT_URL.replace(/^mailto:([^?]+).*$/, '$1'), tips: TIPS, envPrefix: 'KOMADO' });
  nativeTheme.themeSource = data.settings.theme;
  // 起動していない間に終わったフェーズは、ここでまとめて処理する
  const r = T.tick(data.timer, data.settings, now());
  data.timer = r.timer;
  for (const ev of r.events) if (ev.type === 'session') handleEvent(ev);
  registerIpc();
  createMain();
  buildTray();
  registerShortcuts();
  if (data.settings.miniVisible) createMini();
  syncDim();
  const hidden = process.argv.includes('--hidden');
  if (process.env.KOMADO_SHOW_ON_START || (!hidden && !data.settings.onboarded) || (!hidden && !tray)) {
    win.once('ready-to-show', () => showMain());
  } else if (process.platform === 'darwin') {
    app.dock?.hide();
  }
  setInterval(() => runTick(), TICK_MS);
  setInterval(() => refreshTray(true), 60_000);
  recheckLicense().catch(() => {});
  setInterval(() => recheckLicense().catch(() => {}), 3 * 3_600_000);
  screen.on('display-removed', () => { if (mini && !mini.isDestroyed()) { const p = miniPosition(data.settings.miniSize); mini.setPosition(p.x, p.y); } });
});

app.on('before-quit', () => {
  quitting = true;
  if (data) persistNow();
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', (e) => e.preventDefault());
