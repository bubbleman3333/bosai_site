import { expect, test, type Page } from '@playwright/test';
import { day, open, start, watchExternal } from './helpers.ts';

type W = { state: { x: number; z: number; yaw: number; prompt: string | null }; load: (p: string, j: string, t: number) => void; signal: (s: string) => void; unreachable: () => string[]; badStands: () => string[]; spot: (id: string) => { at: { x: number; z: number } } };
declare global {
  interface Window { __genba3d: W }
}
const ready = (page: Page) => expect(page.locator('.gb-fade[data-on]')).toHaveCount(0);
/** 目印まで近道で移り、使う */
async function go(page: Page) {
  await ready(page);
  await page.getByRole('button', { name: '近道' }).click();
  await page.locator('.gb-use').click();
}
const narrow = (page: Page) => page.viewportSize()!.width < 760;
const pick = (page: Page) => page.locator('.gb-talk [data-i="0"]').click();

/** キーだけで、目的のものを使える位置まで歩く */
async function steer(page: Page, id: string) {
  let prompt: string | null = null;
  for (let i = 0; i < 60 && prompt !== id; i++) {
    const s: { prompt: string | null; turn: number } = await page.evaluate((id) => {
      const w = window.__genba3d;
      const a = w.spot(id).at;
      const d = Math.atan2(-(a.x - w.state.x), -(a.z - w.state.z)) - w.state.yaw;
      return { prompt: w.state.prompt, turn: Math.atan2(Math.sin(d), Math.cos(d)) };
    }, id);
    prompt = s.prompt;
    const key = Math.abs(s.turn) > 0.25 ? (s.turn > 0 ? 'ArrowLeft' : 'ArrowRight') : 'w';
    await page.keyboard.down(key);
    await page.waitForTimeout(key === 'w' ? 300 : 90);
    await page.keyboard.up(key);
  }
  return prompt;
}

test('3D: 自宅から電車・ビルのゲート・エレベーターを通って自席へ。会議室で朝会、席で定時、エレベーターで帰る', async ({ page }) => {
  test.setTimeout(150_000);
  const external: string[] = [];
  const errors: string[] = [];
  watchExternal(page, external);
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await start(page, '1 年目', '振込システムの保守', false);
  const place = (p: string) => expect(page.locator(`.gb-3d[data-place="${p}"]`)).toBeVisible();
  for (const [p, scene] of [['home', 'wake'], ['platform', 'platform'], ['train', 'train'], ['lobby', 'gate'], ['office', 'pc']]) {
    await place(p);
    await go(page);
    await expect(page.locator(`[data-scene="${scene}"]`)).toBeVisible();
    await pick(page);
    if (p !== 'office') await go(page);
  }
  // 席に着くと PC が開く
  await expect(page.locator('.gb-pc')).toBeVisible();
  const wait = page.getByRole('button', { name: '15 分待つ' });
  while ((await day(page)).scene !== 'asakai') await wait.click();
  await expect(page.locator('.gb-pc')).toHaveCount(0);
  await expect(page.locator('.gb-goal')).toContainText('会議室');
  await go(page);
  await expect(page.locator('[data-scene="asakai"]')).toBeVisible();
  await pick(page);
  // 席を立って、コーヒーで休憩する
  await go(page);
  await page.getByRole('button', { name: '席を立つ' }).click();
  await page.evaluate(() => (window.__genba3d as unknown as { moveTo: (s: string) => void }).moveTo('coffee'));
  const t0 = (await day(page)).t;
  await page.getByRole('button', { name: /コーヒーで休憩/ }).click();
  expect((await day(page)).t).toBeGreaterThanOrEqual(t0 + 10);
  // 退勤まで
  for (let i = 0; i < 90 && (await day(page)).phase === 'work'; i++) {
    if (await page.locator('.gb-talk [data-i="0"]').count()) await pick(page);
    else if (await page.locator('.gb-pc').count()) await wait.click();
    else if (await page.getByRole('button', { name: '近道' }).isEnabled()) await go(page);
    else await page.waitForTimeout(200);
  }
  await expect(page.locator('.gb-close')).toBeVisible();
  await page.locator('input[name=gb-report][value="0"]').check();
  await page.getByRole('button', { name: '提出して退勤する' }).click();
  await expect(page.locator('.gb-goal')).toContainText('エレベーターで帰る');
  await go(page);
  await expect(page.locator('.gb-result')).toContainText('行動のふりかえり');
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('3D: キーだけで歩いて、枕元から玄関まで行ける。壁は抜けない', async ({ page }) => {
  test.skip(narrow(page), 'キーボードの確認は PC だけ');
  await open(page);
  await start(page, '1 年目', '振込システムの保守', false);
  await page.locator('.gb-3d canvas').hover();
  await page.keyboard.press('e');
  await expect(page.locator('[data-scene="wake"]')).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.locator('.gb-goal')).toContainText('玄関');
  expect(await steer(page, 'door')).toBe('door');
  await page.keyboard.down('w');
  await page.waitForTimeout(1500);
  await page.keyboard.up('w');
  expect((await page.evaluate(() => window.__genba3d.state)).z).toBeLessThan(3.5);
  expect(await steer(page, 'door')).toBe('door');
  await page.keyboard.press('e');
  await expect(page.locator('.gb-3d[data-place="platform"]')).toBeVisible();
});

test('3D: どの場所でも、使えるものに歩いて届き、近道の先が物の中にならない', async ({ page }) => {
  await open(page);
  await start(page, '1 年目', '振込システムの保守', false);
  for (const [place, project] of [['home', 'bank'], ['platform', 'bank'], ['train', 'bank'], ['lobby', 'web'], ['office', 'bank'], ['office', 'maker'], ['office', 'web']]) {
    const bad = await page.evaluate(([p, j]) => {
      const w = window.__genba3d;
      w.load(p, j, 600);
      if (p === 'lobby') w.signal('gate');
      return [...w.unreachable(), ...w.badStands()];
    }, [place, project]);
    expect(bad, place).toEqual([]);
  }
});

test('3D: スマホのスティックで歩ける。画面からはみ出さない', async ({ page }) => {
  test.skip(!narrow(page), 'タッチの確認はスマホだけ');
  await open(page);
  await start(page, '4 年目', '受発注システムの追加開発', false);
  const pad = (await page.locator('.gb-pad').boundingBox())!;
  const before = await page.evaluate(() => window.__genba3d.state);
  await page.mouse.move(pad.x + pad.width / 2, pad.y + pad.height / 2);
  await page.mouse.down();
  await page.mouse.move(pad.x + pad.width - 4, pad.y + pad.height / 2);
  await page.waitForTimeout(900);
  await page.mouse.up();
  const after = await page.evaluate(() => window.__genba3d.state);
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(0.3);
  expect(await page.evaluate(() => document.querySelector('.gb-root-in')!.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
