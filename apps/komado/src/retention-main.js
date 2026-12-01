'use strict';
// リピーター化のメインプロセス側のつなぎ（新しい版の確認・ヒント・ご意見）。状態は data.retention に保存する。
// Hikidashi・Shotdana・Komado に同じものを置いている。アプリごとの違いは setupRetention の引数だけ。
//
// 開発・テスト時（パッケージ化していないとき）だけ、環境変数で差し替えられる:
//   <PREFIX>_RELEASES_URL  確認先（'off' で確認しない）
//   <PREFIX>_NO_OPEN       ブラウザ・メールを実際には開かない（開こうとした URL は globalThis.retentionTest.opened に残る）
const { ipcMain, net, shell } = require('electron');
const R = require('./retention');

/**
 * @param {object} o
 * @param {Electron.App} o.app
 * @param {() => any} o.getData  保存データ（data.retention を読み書きする）
 * @param {() => void} o.changed  保存と画面の更新
 * @param {string} o.tag  Releases のタグの頭（<tag>-v<版>）
 * @param {string} o.appName
 * @param {string} o.email  ご意見の送り先
 * @param {string[]} o.tips
 * @param {string} o.envPrefix  例 'HIKIDASHI'
 */
function setupRetention(o) {
  const dev = !o.app.isPackaged;
  const env = (k) => (dev ? process.env[`${o.envPrefix}_${k}`] : undefined);
  const url = env('RELEASES_URL') || R.RELEASES_URL;
  const noOpen = !!env('NO_OPEN');
  globalThis.retentionTest = { opened: [], checks: 0 };

  const data = () => o.getData();
  const state = () => (data().retention = R.normalizeState(data().retention));
  const set = (patch) => {
    data().retention = { ...state(), ...patch };
    o.changed();
  };
  const open = (u) => {
    globalThis.retentionTest.opened.push(u);
    if (!noOpen) shell.openExternal(u);
  };

  async function check() {
    const s = state();
    if (url === 'off' || !R.shouldCheck(s, Date.now())) return;
    data().retention = { ...s, lastCheckAt: Date.now() };
    globalThis.retentionTest.checks++;
    try {
      const fetchImpl = typeof net?.fetch === 'function' ? (u, init) => net.fetch(u, init) : fetch;
      const latest = await R.fetchLatest({ url, tag: o.tag, userAgent: `${o.appName}-update-check`, fetchImpl });
      data().retention = { ...state(), latest };
    } catch {
      /* つながらないときは黙って次の機会に */
    }
    o.changed();
  }

  /** 画面に渡す分（publicState に入れる） */
  function view() {
    data().retention = R.markLaunch(state(), Date.now());
    const t = R.tipOfDay(data().retention, o.tips, Date.now());
    data().retention = t.state;
    return { updateCheck: t.state.updateCheck, update: R.updateNotice(t.state, o.app.getVersion()), tip: t.tip };
  }

  const actions = {
    'set-update-check': (on) => {
      set({ updateCheck: on === true });
      if (on === true) check();
    },
    'open-update': () => {
      const n = R.updateNotice(state(), o.app.getVersion());
      if (n) open(n.url);
    },
    'skip-update': () => {
      const n = R.updateNotice(state(), o.app.getVersion());
      if (n) set({ skipVersion: n.version });
    },
    'close-tip': () => set({ tipClosedDay: R.dayKey(Date.now()) }),
    'tips-off': () => set({ tipsOff: true }),
    feedback: () => open(R.feedbackUrl(o.email, o.appName, o.app.getVersion(), process.platform)),
  };
  ipcMain.handle('retention', (_e, action, arg) => {
    if (Object.hasOwn(actions, action)) actions[action](arg);
  });

  data().retention = R.markLaunch(state(), Date.now());
  // 起動の直後は避けて少し待ってから（1 日 1 回）。起動しっぱなしでも 1 日 1 回は確かめる
  setTimeout(() => check(), dev ? 500 : 15_000);
  setInterval(() => check(), 3 * 3_600_000);
  return { view, check };
}

module.exports = { setupRetention };
