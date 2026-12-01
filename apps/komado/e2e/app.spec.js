// 実際の Electron アプリを起動して操作する。xvfb などのディスプレイが要る。
// 時間はアプリの「テスト用の時計」を早送りして進める（komadoTest.advance）。固定の待ち時間は使わない。
const { test, expect, _electron: electron } = require('@playwright/test');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const MIN = 60_000;
let app, page, dir;

async function mainWindow() {
  await expect.poll(() => app.windows().some((w) => w.url().endsWith('index.html'))).toBe(true);
  return app.windows().find((w) => w.url().endsWith('index.html'));
}
async function miniWindow() {
  await expect.poll(() => app.windows().some((w) => w.url().endsWith('mini.html'))).toBe(true);
  const m = app.windows().find((w) => w.url().endsWith('mini.html'));
  await m.waitForSelector('#disc');
  return m;
}

async function launch(env = {}) {
  app = await electron.launch({
    args: [ROOT, '--no-sandbox'],
    env: {
      ...process.env,
      KOMADO_TEST: '1',
      KOMADO_USER_DATA: path.join(dir, 'userdata'),
      KOMADO_SHOW_ON_START: '1',
      KOMADO_SKIP_GUIDE: '1',
      KOMADO_NO_NOTIFY: '1',
      KOMADO_AUTOSTART_DIR: path.join(dir, 'autostart'),
      KOMADO_RELEASES_URL: 'off', // 新しい版の確認で外に出ない（確かめるテストだけローカルに向ける）
      KOMADO_NO_OPEN: '1',
      ...env,
    },
  });
  page = await mainWindow();
  await page.waitForSelector('body[data-ready="1"]');
  page.on('dialog', (d) => d.accept());
}

async function relaunch(env) {
  await app.close();
  await launch(env);
}

test.beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'komado-e2e-'));
});

test.afterEach(async () => {
  await app?.close().catch(() => {});
  app = null;
  fs.rmSync(dir, { recursive: true, force: true });
});

const advance = (ms) => app.evaluate((_e, ms) => globalThis.komadoTest.advance(ms), ms);
const notifications = () => app.evaluate(() => globalThis.komadoTest.notifications.map((n) => n.title));
const testData = () => app.evaluate(() => JSON.parse(JSON.stringify(globalThis.komadoTest.data())));
const tab = (n) => page.click(`#tab-${n}`);
const dayLabel = (ts) => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()}(${'日月火水木金土'[d.getDay()]})`; };

async function addTask(title, { project, estimate } = {}) {
  await tab('tasks');
  await page.fill('#task-title', title);
  if (project) await page.selectOption('#task-project', { label: project });
  if (estimate) await page.fill('#task-estimate', String(estimate));
  await page.click('#task-form button[type="submit"]');
  await expect(page.locator('#task-list .task', { hasText: title })).toBeVisible();
}

async function addProject(name, rate) {
  await tab('tasks');
  await page.fill('#project-name', name);
  if (rate) await page.fill('#project-rate', String(rate));
  await page.click('#project-form button[type="submit"]');
}

test('タスクを選んでスタート→時間を早送りして完了→集計・タスクの実績・トレイに出る', async () => {
  await launch();
  await addProject('A社 サイト', 3000);
  await expect(page.locator('#project-list .project')).toHaveCount(2);
  await addTask('トップページのデザイン', { project: 'A社 サイト', estimate: 50 });
  await addTask('メール返信');

  await tab('timer');
  await page.selectOption('#task-select', { label: 'トップページのデザイン（見積 50分）' });
  await expect(page.locator('#current-task-info')).toContainText('A社 サイト');
  await page.click('#btn-toggle');
  await expect(page.locator('#btn-toggle')).toHaveText('一時停止');
  await expect(page.locator('#phase-label')).toHaveText('集中');

  await advance(10 * MIN);
  await expect(page.locator('#clock')).toHaveText(/^1[45]:\d\d$/);
  await expect.poll(() => app.evaluate(() => globalThis.komadoTest.trayLabel)).toMatch(/^集中 1[45]:\d\d$/);

  await advance(15 * MIN + 1000);
  await expect(page.locator('#phase-label')).toHaveText('休憩');
  await expect(page.locator('#break-card')).toBeVisible();
  await expect(page.locator('#stretch-title')).not.toHaveText('');
  expect(await notifications()).toContain('5分の休憩にしましょう');
  await expect(page.locator('#today-total')).toHaveText('25分');
  await expect(page.locator('#today-streak')).toHaveText('1日');

  // 休憩を飛ばして、もう 1 回（途中で止める）
  await page.keyboard.press('k');
  await expect(page.locator('#phase-label')).toHaveText('集中');
  await page.keyboard.press('Space');
  await expect(page.locator('#btn-toggle')).toHaveText('一時停止');
  await advance(12 * MIN);
  await page.keyboard.press('x');
  await expect(page.locator('#btn-toggle')).toHaveText('開始');
  await expect(page.locator('#today-total')).toHaveText('37分');

  // タスクの実績
  await tab('tasks');
  await expect(page.locator('#task-list .task', { hasText: 'トップページ' }).locator('.t-time')).toContainText('37分 / 50分');

  // 記録（週・日）
  await tab('stats');
  await expect(page.locator('#st-total')).toHaveText('37分');
  await expect(page.locator('#st-count')).toHaveText('2 回');
  await expect(page.locator('#st-projects li', { hasText: 'A社 サイト' })).toContainText('37分');
  await expect(page.locator('#st-projects li', { hasText: 'A社 サイト' })).toContainText('1,850円');
  await expect(page.locator('#st-tasks li').first()).toContainText('トップページのデザイン');
  await expect(page.locator('#st-list li')).toHaveCount(2);
  await expect(page.locator('#st-list li').first()).toContainText('途中まで');
  await expect(page.locator('#heatmap')).toHaveAttribute('aria-label', /いちばん集中した時間帯/);
  await page.click('.seg button[data-view="day"]');
  await expect(page.locator('#stats-range')).toHaveText(/^\d+\/\d+\(.\)$/);
  await expect(page.locator('#st-total')).toHaveText(/分/);
  await page.keyboard.press('o');
  await expect(page.locator('.seg button[data-view="month"]')).toHaveAttribute('aria-checked', 'true');

  const d = await testData();
  expect(d.sessions).toHaveLength(2);
  expect(d.sessions[0]).toMatchObject({ durationMs: 25 * MIN, completed: true });
  expect(d.sessions.every((s) => s.projectId === d.projects[1].id)).toBe(true);

  // 再起動しても残っている
  await relaunch();
  await expect(page.locator('#today-total')).toHaveText('37分');
});

test('自由な時間とカウントアップ', async () => {
  await launch();
  await page.click('.modes button[data-mode="free"]');
  await expect(page.locator('#free-min-row')).toBeVisible();
  await page.click('.presets button[data-min="15"]');
  await expect(page.locator('#clock')).toHaveText('15:00');
  await page.click('#btn-toggle');
  await advance(15 * MIN + 500);
  await expect(page.locator('#btn-toggle')).toHaveText('開始');
  expect(await notifications()).toContain('時間になりました');

  await page.click('.modes button[data-mode="stopwatch"]');
  await expect(page.locator('#clock')).toHaveText('00:00');
  await page.click('#btn-toggle');
  await advance(3 * MIN + 2000);
  await expect(page.locator('#clock')).toHaveText('03:02');
  await page.click('#btn-stop');
  await expect(page.locator('#today-total')).toHaveText('18分');
  const d = await testData();
  expect(d.sessions.map((s) => s.mode)).toEqual(['free', 'stopwatch']);
});

test('小窓: 表示・クリックで一時停止・ドラッグで移動（位置を保存）・大きさと透明度・M で隠す', async () => {
  await launch();
  const mini = await miniWindow();
  await expect.poll(() => app.evaluate(() => globalThis.komadoTest.miniVisible())).toBe(true);
  await expect(mini.locator('#label')).toHaveText('クリックで開始');

  await mini.click('#disc');
  await expect(mini.locator('#label')).toHaveText('集中');
  await expect(page.locator('#btn-toggle')).toHaveText('一時停止');
  await advance(MIN);
  await expect(mini.locator('#clock')).toHaveText(/^2[34]:\d\d$/);
  await mini.click('#disc');
  await expect(mini.locator('#label')).toHaveText('一時停止');
  await expect(page.locator('#btn-toggle')).toHaveText('再開');

  // ドラッグ（4px 以上動かすとクリックにならない）
  const before = await app.evaluate(() => globalThis.komadoTest.miniBounds());
  await mini.evaluate(() => {
    const disc = document.getElementById('disc');
    const ev = (type, x, y) => disc.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, screenX: x, screenY: y }));
    ev('pointerdown', 500, 500); ev('pointermove', 470, 480); ev('pointermove', 440, 460); ev('pointerup', 440, 460);
  });
  await expect.poll(() => app.evaluate(() => globalThis.komadoTest.data().settings.miniX)).toBe(before.x - 60);
  const after = await app.evaluate(() => globalThis.komadoTest.miniBounds());
  expect(after.y).toBe(before.y - 40);
  await expect(mini.locator('#label')).toHaveText('一時停止'); // ドラッグでは切り替わらない

  // 大きさ・透明度（設定画面から）
  await tab('settings');
  await page.locator('[data-setting="miniSize"]').fill('200');
  await expect.poll(async () => (await app.evaluate(() => globalThis.komadoTest.miniBounds())).width).toBe(200);
  await page.locator('[data-setting="miniOpacity"]').fill('0.5');
  await expect.poll(() => mini.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--opacity').trim())).toBe('0.5');

  // 位置は再起動しても残る
  await relaunch();
  const mini2 = await miniWindow();
  await expect.poll(async () => (await app.evaluate(() => globalThis.komadoTest.miniBounds()))?.x).toBe(before.x - 60);
  await expect(mini2.locator('#label')).toHaveText('一時停止'); // 一時停止のまま引き継ぐ

  // M で隠す・出す
  await page.locator('#tab-timer').focus();
  await page.keyboard.press('m');
  await expect.poll(() => app.evaluate(() => globalThis.komadoTest.miniVisible())).toBe(false);
  await expect(page.locator('#toggle-mini')).toHaveText('小窓を出す');
  await page.click('#toggle-mini');
  await expect.poll(() => app.evaluate(() => globalThis.komadoTest.miniVisible())).toBe(true);
});

test('休憩: 通知・ストレッチ・画面を暗くする・作業に戻る通知・長い休憩・環境音', async () => {
  await launch();
  await tab('settings');
  await page.check('[data-setting="dimOnBreak"]');
  await tab('timer');
  await page.click('.sounds button[data-sound="rain"]');
  await expect(page.locator('.sounds button[data-sound="rain"]')).toHaveAttribute('aria-checked', 'true');
  // 集中しているときだけ鳴る
  await expect.poll(() => page.evaluate(() => window.komadoAudio.state().type)).toBe('none');
  await page.click('#btn-toggle');
  await expect.poll(() => page.evaluate(() => window.komadoAudio.state().type)).toBe('rain');

  await advance(25 * MIN);
  await expect(page.locator('#phase-label')).toHaveText('休憩');
  await expect.poll(() => app.evaluate(() => globalThis.komadoTest.dimCount())).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => window.komadoAudio.state().type)).toBe('none');
  const first = await page.locator('#stretch-title').textContent();
  await page.click('#next-stretch');
  await expect(page.locator('#stretch-title')).not.toHaveText(first);

  await advance(5 * MIN);
  await expect(page.locator('#phase-label')).toHaveText('集中');
  await expect.poll(() => app.evaluate(() => globalThis.komadoTest.dimCount())).toBe(0);
  expect(await notifications()).toEqual(['5分の休憩にしましょう', '休憩おわり']);

  // 4 回目の後は長い休憩。休憩中に飛ばすと暗さも消える
  for (let i = 0; i < 3; i++) {
    await page.click('#btn-toggle');
    await advance(25 * MIN);
    await expect(page.locator('#phase-label')).toHaveText(/休憩/);
    if (i < 2) { await advance(5 * MIN); await expect(page.locator('#phase-label')).toHaveText('集中'); }
  }
  await expect(page.locator('#phase-label')).toHaveText('長い休憩');
  await expect(page.locator('#cycle-dots i.on')).toHaveCount(4);
  await page.click('#btn-skip');
  await expect(page.locator('#phase-label')).toHaveText('集中');
  await expect.poll(() => app.evaluate(() => globalThis.komadoTest.dimCount())).toBe(0);
  await expect(page.locator('#today-total')).toHaveText('1時間40分');
});

test('バックアップを書き出して、消したデータを復元できる', async () => {
  await launch();
  await addTask('残したいタスク');
  await tab('stats');
  await page.locator('details.manual summary').click();
  await page.fill('#manual-min', '45');
  await page.click('#manual-form button[type="submit"]');
  await expect(page.locator('#st-list li', { hasText: '45分' })).toBeVisible();

  const file = path.join(dir, 'backup.json');
  await app.evaluate((_e, f) => { globalThis.komadoTest.nextSavePath = f; }, file);
  await tab('settings');
  await page.click('#backup');
  await expect(page.locator('#data-msg')).toContainText('書き出しました');
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(json.app).toBe('komado');
  expect(json.data.tasks[0].title).toBe('残したいタスク');
  expect(json.data.license).toBeUndefined(); // ライセンスキーは含めない

  // 消す
  await tab('tasks');
  await page.locator('#task-list .task', { hasText: '残したいタスク' }).locator('[data-act="remove"]').click();
  await expect(page.locator('#task-empty')).toBeVisible();
  await tab('stats');
  await page.locator('#st-list [data-sremove]').first().click();
  await expect(page.locator('#st-list')).toContainText('この期間の記録はありません');

  // 壊れたファイルは読み込まない
  const bad = path.join(dir, 'bad.json');
  fs.writeFileSync(bad, '{"hello": 1}');
  await app.evaluate((_e, f) => { globalThis.komadoTest.nextOpenPath = f; }, bad);
  await tab('settings');
  await page.click('#restore');
  await expect(page.locator('#data-msg')).toContainText('Komado のバックアップではありません');

  // 戻す
  await app.evaluate((_e, f) => { globalThis.komadoTest.nextOpenPath = f; }, file);
  await page.click('#restore');
  await expect(page.locator('#data-msg')).toContainText('戻しました（タスク 1 件・記録 1 件');
  await tab('tasks');
  await expect(page.locator('#task-list .task', { hasText: '残したいタスク' })).toBeVisible();
  await expect(page.locator('#today-total')).toHaveText('45分');
  expect(fs.readdirSync(path.join(dir, 'userdata', 'backups')).some((f) => f.startsWith('before-restore-'))).toBe(true);
});

test('無料版の上限（プロジェクト 3 つ・集計は直近 7 日・CSV なし）と、Pro で解除', async () => {
  // Gumroad の代わりに手元のサーバーで応答する
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const key = new URLSearchParams(body).get('license_key');
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(key === 'GOOD-KEY-1234' ? { success: true, uses: 1, purchase: { email: 'buyer@example.com' } } : { success: false, message: 'ライセンスキーが見つかりません' }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/verify`;
  try {
    await launch({ KOMADO_GUMROAD_PRODUCT_ID: 'test-product', KOMADO_LICENSE_VERIFY_URL: url });
    await addProject('二つ目');
    await addProject('三つ目');
    await expect(page.locator('#project-list .project')).toHaveCount(3);
    await addProject('四つ目');
    await expect(page.locator('#project-error')).toContainText('3 つまで');
    await expect(page.locator('#project-list .project')).toHaveCount(3);

    // 10 日前と今日の記録
    const now = await app.evaluate(() => globalThis.komadoTest.now());
    const iso = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    await tab('stats');
    await page.locator('details.manual summary').click();
    for (const [date, min] of [[iso(now - 10 * 86_400_000), 120], [iso(now), 30]]) {
      await page.fill('#manual-date', date);
      await page.fill('#manual-time', '00:05');
      await page.fill('#manual-min', String(min));
      await page.click('#manual-form button[type="submit"]');
      await expect(page.locator('#manual-min')).toHaveValue('');
    }
    // 10 日前は無料版では見られない（記録は残っている）
    await page.click('.seg button[data-view="day"]');
    await page.click('#stats-today');
    await expect(page.locator('#st-total')).toHaveText('30分');
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#stats-range')).toHaveText(dayLabel(now - 10 * 86_400_000));
    await expect(page.locator('#stats-lock')).toBeVisible();
    await expect(page.locator('#st-total')).toHaveText('0分');
    await expect(page.locator('#csv-billing')).toBeDisabled();
    await expect(page.locator('#csv-pro')).toBeVisible();

    // 間違ったキー → 正しいキー
    await tab('settings');
    await page.fill('#lic-key', 'BAD');
    await page.click('#lic-activate');
    await expect(page.locator('#license-msg')).toContainText('見つかりません');
    await page.fill('#lic-key', 'GOOD-KEY-1234');
    await page.click('#lic-activate');
    await expect(page.locator('#license-msg')).toContainText('Pro 版を有効にしました');
    await expect(page.locator('#pro-badge')).toBeVisible();

    await addProject('四つ目', 5000);
    await expect(page.locator('#project-list .project')).toHaveCount(4);

    await tab('stats');
    await expect(page.locator('#stats-range')).toHaveText(dayLabel(now - 10 * 86_400_000));
    await expect(page.locator('#stats-lock')).toBeHidden();
    await expect(page.locator('#st-total')).toHaveText('2時間');
    await page.click('#stats-today');
    await expect(page.locator('#st-total')).toHaveText('30分');
    await expect(page.locator('#csv-billing')).toBeEnabled();
    const csvFile = path.join(dir, 'bill.csv');
    await app.evaluate((_e, f) => { globalThis.komadoTest.nextSavePath = f; }, csvFile);
    await page.click('#csv-billing');
    await expect(page.locator('#csv-msg')).toContainText('書き出しました');
    const csv = fs.readFileSync(csvFile, 'utf8');
    expect(csv.startsWith('﻿期間,')).toBe(true);
    expect(csv).toContain('プロジェクトなし,0.50,0:30,0,0');
    expect(csv).toContain('合計,0.50,0:30,,0');
  } finally {
    server.close();
  }
});

test('Pro の受付が準備中のときは「準備中」と表示する', async () => {
  await launch({ KOMADO_GUMROAD_PRODUCT_ID: '' });
  await tab('settings');
  await expect(page.locator('#license-area')).toContainText('準備中');
  await expect(page.locator('#lic-key')).toHaveCount(0);
});

test('キーボードだけで操作: タスク作成→選択→開始→止める、ヘルプ、タブ移動', async () => {
  await launch();
  await page.locator('#tab-timer').focus();
  await page.keyboard.press('n');
  await expect(page.locator('#task-title')).toBeFocused();
  await page.keyboard.type('キーボードのタスク');
  await page.keyboard.press('Enter');
  await expect(page.locator('#task-list .task', { hasText: 'キーボードのタスク' })).toBeVisible();
  await page.keyboard.type('二つ目');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape'); // 入力欄から抜ける
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#task-list .task').first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#task-list .task', { hasText: 'キーボードのタスク' })).toBeFocused();
  await page.keyboard.press('Enter'); // このタスクで開始
  await expect(page.locator('#panel-timer')).toBeVisible();
  await expect(page.locator('#btn-toggle')).toHaveText('一時停止');
  const d = await testData();
  expect(d.tasks.find((t) => t.id === d.timer.taskId).title).toBe('キーボードのタスク');
  await advance(2 * MIN);
  await page.locator('#tab-timer').focus();
  await page.keyboard.press('x');
  await expect(page.locator('#today-total')).toHaveText('2分');

  await page.keyboard.press('2');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('c'); // 完了
  await expect(page.locator('#task-list .task')).toHaveCount(1);

  await page.keyboard.press('Shift+?');
  await expect(page.locator('#help')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#help')).toBeHidden();
  await page.keyboard.press('3');
  await expect(page.locator('#panel-stats')).toBeVisible();
  await page.keyboard.press('4');
  await expect(page.locator('#panel-settings')).toBeVisible();
});

test('初回ガイド・ダークモード・自動起動・お問い合わせ・ショートカット', async () => {
  await launch({ KOMADO_SKIP_GUIDE: '' });
  await expect(page.locator('#guide')).toBeVisible();
  for (let i = 0; i < 4; i++) await page.click('#guide-next');
  await expect(page.locator('#guide-next')).toHaveText('はじめる');
  await page.click('#guide-next');
  await expect(page.locator('#guide')).toBeHidden();
  await expect.poll(() => app.evaluate(() => globalThis.komadoTest.data().settings.onboarded)).toBe(true);

  await tab('settings');
  await page.selectOption('[data-setting="theme"]', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(22, 26, 33)');

  await page.check('[data-setting="openAtLogin"]');
  const desktop = path.join(dir, 'autostart', 'komado.desktop');
  await expect.poll(() => fs.existsSync(desktop)).toBe(true);
  expect(fs.readFileSync(desktop, 'utf8')).toContain('--hidden');
  await page.uncheck('[data-setting="openAtLogin"]');
  await expect.poll(() => fs.existsSync(desktop)).toBe(false);

  await page.click('#contact');
  await expect.poll(() => app.evaluate(() => globalThis.komadoTest.opened)).toEqual([expect.stringMatching(/^mailto:keizaburo\.takashiba@gmail\.com\?subject=/)]);
  const opened = await app.evaluate(() => globalThis.komadoTest.opened[0]);
  expect(decodeURIComponent(opened)).toContain('【お問い合わせ】Komado');

  // ショートカットの変更（キーを押して登録）
  await page.locator('[data-capture="shortcutToggle"]').click();
  await expect(page.locator('#sc-toggle')).toContainText('新しいキー');
  await page.keyboard.press('Control+Alt+KeyJ');
  await expect.poll(() => app.evaluate(() => globalThis.komadoTest.data().settings.shortcutToggle)).toBe('CommandOrControl+Alt+J');
  await expect(page.locator('#sc-toggle')).toContainText('Ctrl + Alt + J');
});

test('新しい版のお知らせ（ローカルの確認先）・3 日後からのヒント・ご意見の送り先', async () => {
  const releases = [
    { tag_name: 'komado-v99.0.0', html_url: 'https://github.com/bubbleman3333/bosai_site/releases/tag/komado-v99.0.0', draft: false, prerelease: false },
    { tag_name: 'komado-v100.0.0', html_url: 'https://example.com/pre', draft: false, prerelease: true },
    { tag_name: 'hikidashi-v200.0.0', html_url: 'https://example.com/hikidashi', draft: false, prerelease: false },
  ];
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push({ headers: req.headers, method: req.method });
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(releases));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/releases`;
  // 初回起動から 5 日たったことにする
  fs.mkdirSync(path.join(dir, 'userdata'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'userdata', 'komado.json'), JSON.stringify({ schemaVersion: 1, retention: { firstLaunchAt: Date.now() - 5 * 86_400_000 } }));
  try {
    await launch({ KOMADO_RELEASES_URL: url });
    await expect(page.locator('#rt-update')).toBeVisible();
    await expect(page.locator('#rt-update-text')).toContainText('v99.0.0');
    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe('GET');
    expect(requests[0].headers['user-agent']).toBe('Komado-update-check');
    await page.locator('#rt-update-open').click();
    await expect.poll(() => app.evaluate(() => globalThis.retentionTest.opened.at(-1))).toBe(releases[0].html_url);
    await page.locator('#rt-update-skip').click();
    await expect(page.locator('#rt-update')).toBeHidden();

    await expect(page.locator('#rt-tip')).toBeVisible();
    await expect(page.locator('#rt-tip-text')).not.toHaveText('');
    await page.locator('#rt-tip-off').click();
    await expect(page.locator('#rt-tip')).toBeHidden();

    await tab('settings');
    await expect(page.locator('#rt-update-check')).toBeChecked();
    await page.locator('#rt-feedback').click();
    await expect.poll(() => app.evaluate(() => globalThis.retentionTest.opened.at(-1))).toMatch(/^mailto:[^?]+\?subject=/);
    const mail = await app.evaluate(() => globalThis.retentionTest.opened.at(-1));
    expect(decodeURIComponent(mail)).toContain('【ご意見】Komado');
    await page.locator('#rt-update-check').uncheck();

    // 再起動: 24 時間たっていないので問い合わせない。オフ・ヒントを表示しないも残る
    await relaunch({ KOMADO_RELEASES_URL: url });
    await page.waitForTimeout(1200);
    expect(requests).toHaveLength(1);
    await expect(page.locator('#rt-update')).toBeHidden();
    await expect(page.locator('#rt-tip')).toBeHidden();
    await tab('settings');
    await expect(page.locator('#rt-update-check')).not.toBeChecked();
  } finally {
    server.close();
  }
});
