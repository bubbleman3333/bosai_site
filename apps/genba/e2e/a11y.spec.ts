import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fillSheet, open, openLong, passScenes, show, start, tab, toClose } from './helpers.ts';

async function check(page: Page, label: string, include?: string) {
  let b = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  if (include) b = b.include(include);
  const r = await b.analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 説明の各タブ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await check(page, '1 日の流れ');
    for (const t of ['人とレベル', '現場と仕事', '記録']) {
      await tab(page, t);
      await check(page, t);
    }
    for (const p of ['ai/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });

  test(`axe（${scheme}）: ゲームの画面（準備・場面・5 種類の仕事・退勤・結果・月末）`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await openLong(page);
    await check(page, '準備', '.gb-root');
    await page.getByRole('button', { name: 'ページにもどる' }).click();
    for (const [project, ids] of [['振込システムの保守', ['bank-test', 'bank-log', 'bank-review']], ['受発注システムの追加開発', ['maker-extract', 'maker-est']]] as const) {
      await open(page);
      await start(page, '10 年目', project);
      await check(page, '場面', '.gb-root');
      await passScenes(page);
      // 月を進めなくても全種類を見られるよう、保存した仕事を入れかえて開きなおす
      await page.goBack();
      await page.evaluate((ids) => {
        const s = JSON.parse(localStorage.getItem('genba:save')!);
        s.day.tasks = ids.map((id: string) => ({ ...s.day.tasks[0], id, status: 'todo', opened: false, results: id === 'bank-test' ? [0, 1, 2, 3].map(() => ({ judge: '', proof: false })) : [] }));
        s.day.current = null;
        s.day.scene = null;
        s.day.plan = [];
        localStorage.setItem('genba:save', JSON.stringify(s));
      }, ids as unknown as string[]);
      await page.reload();
      await openLong(page);
      await page.getByRole('button', { name: 'つづきから', exact: true }).click();
      await check(page, 'チャット', '.gb-root');
      await show(page, '仕事');
      await check(page, 'チケット', '.gb-root');
      for (const id of ids) {
        await page.locator(`[data-ticket="${id}"]`).click();
        await page.getByRole('button', { name: /相談する/ }).click();
        if (id === 'bank-review') {
          await page.locator('.gb-line').nth(2).click();
          await page.locator('.gb-reasons button').first().click();
          await page.locator('.gb-line').nth(4).click();
        }
        if (id === 'bank-log') await page.locator('.gb-line').nth(7).click();
        await check(page, id, '.gb-root');
        await page.locator('.gb-back').click();
      }
    }
    await toClose(page);
    await check(page, '退勤', '.gb-root');
    await fillSheet(page);
    await page.getByRole('button', { name: '提出して退勤する' }).click();
    await check(page, '結果', '.gb-root');
    await page.getByRole('button', { name: '月末へ（給与明細）' }).click();
    await check(page, '月末', '.gb-root');
  });

  test(`axe（${scheme}）: ストーリー（場面・結果・仕事・明細・メニュー・結末）`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await page.getByTestId('play').click();
    await page.getByRole('button', { name: 'メニュー' }).click();
    await check(page, 'メニュー', '.gb-root');
    await page.getByLabel('3D を使わずに、絵で遊ぶ').check();
    await page.getByLabel(/時間に制限/).uncheck();
    await page.getByRole('button', { name: 'つづける' }).click();
    const seen = new Set<string>();
    for (let i = 0; i < 140 && !(await page.locator('.gs-end').count()); i++) {
      const id = `${await page.locator('.gs').getAttribute('data-beat')}`;
      const ph = `${await page.locator('.gs').getAttribute('data-phase')}`;
      if (['start-beat', 'keireki-out', 'job-log-beat'].includes(`${id}-${ph}`) || (ph === 'slip' && !seen.has(ph))) await check(page, id + ph, '.gb-root');
      seen.add(ph);
      await page.locator(ph === 'beat' ? '.gs-pick [data-i="0"]' : '.gs-next').click();
    }
    await check(page, '結末', '.gb-root');
  });

  test(`axe（${scheme}）: 3D の画面（歩く・会話・PC）`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await start(page, '10 年目', '予約サービスの開発', false);
    await expect(page.locator('.gb-use')).toBeVisible();
    await check(page, '歩く', '.gb-root');
    await page.locator('.gb-use').click();
    await check(page, '会話', '.gb-root');
    await page.locator('.gb-talk [data-i="0"]').click();
    await page.getByRole('button', { name: '近道' }).click();
    await page.locator('.gb-use').click();
    await page.locator('.gb-talk [data-i="0"]').click();
    await expect(page.locator('.gb-pc')).toBeVisible();
    await check(page, 'PC', '.gb-root');
  });
}
