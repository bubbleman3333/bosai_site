// README 用のスクリーンショットを docs/ に作る。実行: xvfb-run -a node scripts/screenshots.js
// 見本のデータ（3 週間分の記録）を一時フォルダに用意してアプリを起動する。
const { _electron: electron } = require('@playwright/test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs');
const MIN = 60_000;

function seed() {
  const now = new Date();
  const projects = [
    { id: 'p1', name: 'A社 コーポレートサイト', color: '#e8664f', rate: 4000, archived: false },
    { id: 'p2', name: '資格の勉強', color: '#3a7fd0', rate: 0, archived: false },
    { id: 'p3', name: 'ブログ（副業）', color: '#2f9e78', rate: 2500, archived: false },
  ];
  const tasks = [
    { id: 't1', title: 'トップページのデザイン修正', projectId: 'p1', estimateMin: 900, notes: '色味をブランドガイドに合わせる', done: false, doneAt: 0, createdAt: 0, order: 0 },
    { id: 't2', title: '問い合わせフォームの実装', projectId: 'p1', estimateMin: 840, notes: '', done: false, doneAt: 0, createdAt: 0, order: 1 },
    { id: 't3', title: '過去問 第3回', projectId: 'p2', estimateMin: 600, notes: '', done: false, doneAt: 0, createdAt: 0, order: 2 },
    { id: 't4', title: '記事の下書き「在宅ワークの机」', projectId: 'p3', estimateMin: 600, notes: '', done: false, doneAt: 0, createdAt: 0, order: 3 },
    { id: 't5', title: '請求書を送る', projectId: 'p1', estimateMin: 10, notes: '', done: true, doneAt: 1, createdAt: 0, order: 4 },
  ];
  const sessions = [];
  let rnd = 7;
  const rand = () => { rnd = (rnd * 9301 + 49297) % 233280; return rnd / 233280; };
  for (let back = 20; back >= 0; back--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
    if (back > 0 && day.getDay() === 0 && rand() < 0.7) continue;
    const blocks = back === 0 ? 3 : 4 + Math.floor(rand() * 6);
    let h = 9 + Math.floor(rand() * 2), m = rand() < 0.5 ? 0 : 30;
    for (let i = 0; i < blocks; i++) {
      const t = tasks[Math.floor(rand() * 4)];
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m).getTime();
      const end = start + 25 * MIN;
      sessions.push({ id: `s${back}-${i}`, taskId: t.id, projectId: t.projectId, start, end, durationMs: 25 * MIN, mode: 'pomodoro', completed: true });
      m += 30 + (rand() < 0.3 ? 60 : 0);
      if (i === 2) m += 60; // お昼
      h += Math.floor(m / 60); m %= 60;
      if (back === 0 && end > Date.now() - 30 * MIN) sessions.pop();
    }
  }
  return {
    schemaVersion: 1, projects, tasks, sessions, currentTaskId: 't1',
    settings: { onboarded: true, goalMin: 180, sound: 'rain' },
    license: { key: 'DEMO-KEY-0000-0000', status: 'active', lastOkAt: Date.now(), lastCheckAt: Date.now(), email: '', message: '' },
  };
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'komado-shots-'));
  const ud = path.join(dir, 'ud');
  fs.mkdirSync(ud, { recursive: true });
  fs.writeFileSync(path.join(ud, 'komado.json'), JSON.stringify(seed()));
  const app = await electron.launch({ args: [ROOT, '--no-sandbox'], env: { ...process.env, KOMADO_TEST: '1', KOMADO_USER_DATA: ud, KOMADO_SHOW_ON_START: '1', KOMADO_NO_NOTIFY: '1', KOMADO_SKIP_GUIDE: '1' } });
  let page;
  while (!(page = app.windows().find((w) => w.url().endsWith('index.html')))) await new Promise((r) => setTimeout(r, 100));
  await page.waitForSelector('body[data-ready="1"]');
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach((w) => w.webContents.getURL().endsWith('index.html') && w.setSize(980, 700)));
  await page.setViewportSize({ width: 980, height: 700 }).catch(() => {});
  const shot = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, name) }); };

  // タイマー（集中中）
  await page.click('#btn-toggle');
  await app.evaluate(() => globalThis.komadoTest.advance(8 * 60_000 + 23_000));
  await shot('screenshot-timer.png');
  // 小窓
  const mini = app.windows().find((w) => w.url().endsWith('mini.html'));
  await mini.waitForSelector('#disc');
  await mini.waitForTimeout(300);
  await mini.screenshot({ path: path.join(OUT, 'screenshot-mini.png'), omitBackground: true });
  // 休憩
  await app.evaluate(() => globalThis.komadoTest.advance(17 * 60_000));
  await shot('screenshot-break.png');
  await page.click('#btn-stop');
  // タスク
  await page.click('#tab-tasks');
  await shot('screenshot-tasks.png');
  // 記録
  await page.click('#tab-stats');
  await page.waitForSelector('#chart-bars svg');
  await page.click('#stats-prev'); // 先週（1 週間ぶん埋まっている）
  await shot('screenshot-stats.png');
  await page.click('.seg button[data-view="month"]');
  await page.evaluate(() => document.querySelector('main').scrollTo(0, 400));
  await shot('screenshot-stats-month.png');
  // 設定
  await page.click('#tab-settings');
  await shot('screenshot-settings.png');
  // ダーク
  await page.selectOption('[data-setting="theme"]', 'dark');
  await page.click('#tab-stats');
  await page.click('.seg button[data-view="week"]');
  await page.click('#stats-prev');
  await page.evaluate(() => document.querySelector('main').scrollTo(0, 0));
  await shot('screenshot-dark.png');
  await mini.screenshot({ path: path.join(OUT, 'screenshot-mini-dark.png'), omitBackground: true });
  await app.close();
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('screenshots written');
})().catch((e) => { console.error(e); process.exit(1); });
