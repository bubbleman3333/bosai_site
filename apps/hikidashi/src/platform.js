'use strict';
// OS ごとの処理（ネイティブモジュールを使わず、OS に入っているコマンドだけで行う）。
// - 自動貼り付け: 前のアプリに「貼り付け」のキー（Ctrl+V / ⌘V）を送る
// - 前面のアプリ名: 除外アプリの判定に使う
// - ログイン時の自動起動（Linux）
const { execFile, spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function run(cmd, args, { timeout = 2000 } = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout, windowsHide: true }, (err, stdout) => resolve(err ? null : String(stdout)));
  });
}

const hasCommand = (() => {
  const cache = new Map();
  return (name) => {
    if (!cache.has(name)) {
      const r = spawnSync('sh', ['-c', `command -v ${name}`], { encoding: 'utf8' });
      cache.set(name, r.status === 0 && !!r.stdout.trim());
    }
    return cache.get(name);
  };
})();

function linuxSession(env = process.env) {
  return (env.XDG_SESSION_TYPE || (env.WAYLAND_DISPLAY ? 'wayland' : 'x11')).toLowerCase();
}

/**
 * 自動貼り付けができるかどうかと、その方法・説明。
 * { supported, method, note, needsPermission }
 */
function pasteSupport({ platform = process.platform, env = process.env, trusted = null } = {}) {
  if (env.HIKIDASHI_FAKE_PASTE) return { supported: true, method: 'test', note: 'テスト用' };
  if (platform === 'win32') {
    return { supported: true, method: 'sendkeys', note: '選んだ項目を前のアプリに Ctrl+V で貼り付けます。' };
  }
  if (platform === 'darwin') {
    if (trusted === false) {
      return { supported: false, needsPermission: true, method: 'osascript', note: '自動貼り付けには「システム設定 → プライバシーとセキュリティ → アクセシビリティ」で Hikidashi を許可してください。許可するまではコピーだけ行います。' };
    }
    return { supported: true, method: 'osascript', note: '選んだ項目を前のアプリに ⌘V で貼り付けます。' };
  }
  if (platform === 'linux') {
    const session = linuxSession(env);
    if (session === 'wayland') {
      if (hasCommand('wtype')) return { supported: true, method: 'wtype', note: 'wtype で Ctrl+V を送って貼り付けます（Wayland）。' };
      return { supported: false, method: 'none', note: 'Wayland では wtype（sudo apt install wtype など）を入れると自動貼り付けが使えます。入れるまではコピーだけ行います。' };
    }
    if (hasCommand('xdotool')) return { supported: true, method: 'xdotool', note: 'xdotool で Ctrl+V を送って貼り付けます。端末アプリでは Ctrl+Shift+V が必要なため、うまく貼れないことがあります。' };
    return { supported: false, method: 'none', note: 'xdotool（sudo apt install xdotool など）を入れると自動貼り付けが使えます。入れるまではコピーだけ行います。' };
  }
  return { supported: false, method: 'none', note: 'この OS では自動貼り付けに対応していません。コピーだけ行います。' };
}

let winScript = null;
function windowsPasteScript() {
  if (winScript && fs.existsSync(winScript)) return winScript;
  winScript = path.join(os.tmpdir(), 'hikidashi-paste.js');
  fs.writeFileSync(winScript, 'WScript.CreateObject("WScript.Shell").SendKeys("^v");\r\n');
  return winScript;
}

/** 前のアプリに貼り付けのキーを送る。成功したら true。 */
async function sendPasteKeystroke(method) {
  switch (method) {
    case 'sendkeys': return (await run('cscript', ['//nologo', '//E:JScript', windowsPasteScript()])) !== null;
    case 'osascript': return (await run('osascript', ['-e', 'tell application "System Events" to keystroke "v" using command down'])) !== null;
    case 'xdotool': return (await run('xdotool', ['key', '--clearmodifiers', 'ctrl+v'])) !== null;
    case 'wtype': return (await run('wtype', ['-M', 'ctrl', 'v', '-m', 'ctrl'])) !== null;
    case 'test': return true;
    default: return false;
  }
}

// ---------------------------------------------------------------- 前面のアプリ名

let psHelper = null;
const psQueue = [];

function windowsHelper() {
  if (psHelper && !psHelper.killed && psHelper.exitCode === null) return psHelper;
  const script = [
    "$ErrorActionPreference='SilentlyContinue'",
    "Add-Type -Namespace HK -Name W -MemberDefinition '[DllImport(\"user32.dll\")] public static extern IntPtr GetForegroundWindow(); [DllImport(\"user32.dll\")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);'",
    'while ($null -ne ($l = [Console]::In.ReadLine())) { $p = 0; [void][HK.W]::GetWindowThreadProcessId([HK.W]::GetForegroundWindow(), [ref]$p); $n = (Get-Process -Id $p).ProcessName; [Console]::Out.WriteLine("$n"); [Console]::Out.Flush() }',
  ].join('\n');
  psHelper = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  let buf = '';
  psHelper.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      psQueue.shift()?.(line);
    }
  });
  psHelper.on('exit', () => { while (psQueue.length) psQueue.shift()(null); psHelper = null; });
  psHelper.on('error', () => { while (psQueue.length) psQueue.shift()(null); psHelper = null; });
  return psHelper;
}

/** いま前面にあるアプリの名前（分からなければ null）。 */
async function activeAppName({ platform = process.platform, env = process.env } = {}) {
  try {
    if (env.HIKIDASHI_FAKE_ACTIVE_APP !== undefined) return env.HIKIDASHI_FAKE_ACTIVE_APP || null;
    if (platform === 'darwin') {
      const out = await run('sh', ['-c', 'lsappinfo info -only name "$(lsappinfo front)"']);
      const m = out && out.match(/"(?:LSDisplayName|name)"\s*=\s*"([^"]*)"/);
      return m ? m[1] : null;
    }
    if (platform === 'win32') {
      const ps = windowsHelper();
      return await new Promise((resolve) => {
        const timer = setTimeout(() => resolve(null), 3000);
        psQueue.push((v) => { clearTimeout(timer); resolve(v || null); });
        ps.stdin.write('\n');
      });
    }
    if (platform === 'linux' && linuxSession(env) !== 'wayland' && hasCommand('xdotool')) {
      const pid = (await run('xdotool', ['getactivewindow', 'getwindowpid']))?.trim();
      if (!pid || !/^\d+$/.test(pid)) return null;
      return fs.readFileSync(`/proc/${pid}/comm`, 'utf8').trim() || null;
    }
  } catch { /* 分からないときは null */ }
  return null;
}

function stopHelpers() {
  try { psHelper?.kill(); } catch { /* 無視 */ }
}

// ---------------------------------------------------------------- 自動起動（Linux）

function linuxAutostartFile(env = process.env) {
  const dir = env.HIKIDASHI_AUTOSTART_DIR || path.join(env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart');
  return path.join(dir, 'hikidashi.desktop');
}

function setLinuxAutostart(enabled, { exec, env = process.env } = {}) {
  const file = linuxAutostartFile(env);
  if (!enabled) {
    fs.rmSync(file, { force: true });
    return true;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, [
    '[Desktop Entry]', 'Type=Application', 'Name=Hikidashi', 'Comment=クリップボード履歴と定型文',
    `Exec=${exec}`, 'X-GNOME-Autostart-enabled=true', 'Terminal=false', '',
  ].join('\n'));
  return true;
}

function getLinuxAutostart(env = process.env) {
  return fs.existsSync(linuxAutostartFile(env));
}

module.exports = { pasteSupport, sendPasteKeystroke, activeAppName, stopHelpers, setLinuxAutostart, getLinuxAutostart, linuxAutostartFile, hasCommand };
