import { expect, test, type Page } from '@playwright/test';
import { manyItems, SAMPLE_DISHES, seedState, TWO_CATS } from './helpers';

// 印刷レイアウトの回帰スクリーンショット。基準画像はフォントに依存するので、この開発環境（と同じフォント構成）でだけ有効。
// 更新: npm run e2e:update -- --grep @visual

const PX = { A4portrait: [794, 1123], A4landscape: [1123, 794], A5portrait: [559, 794], A5landscape: [794, 559] } as const;
const profile = { name: '居酒屋さくら', nameEn: 'Izakaya Sakura', open: '11:00', close: '22:00', lastOrder: '21:30', wifiSsid: 'Sakura_Guest', wifiPassword: 'welcome2026', wifiSecurity: 'WPA' };

type Block = Record<string, unknown>;
const tpl = (templateId: string, vars: Record<string, string> = {}, extra: Block = {}): Block => ({ type: 'template', templateId, vars, ...extra });
const doc = (id: string, blocks: Block[], paper = 'A4', orientation = 'portrait', more: Block = {}) => ({
  id,
  name: id,
  blocks,
  langs: ['en', 'zh-Hans', 'zh-Hant', 'ko'],
  paper,
  orientation,
  showShopName: false,
  ...more,
});

async function shootSign(page: Page, draft: ReturnType<typeof doc>, name: string) {
  await seedState(page, '#/signs', profile, { items: [] }, { draft });
  const key = `${draft.paper}${draft.orientation}` as keyof typeof PX;
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize({ width: PX[key][0], height: PX[key][1] });
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.print-target')).toHaveScreenshot(name);
}

test.describe('印刷レイアウト @visual', () => {
  const singles: [string, string, Record<string, string>][] = [
    ['no-shoes', 'sign-prohibit-no-shoes-A4.png', {}],
    ['cash-only', 'sign-caution-cash-only-A4.png', {}],
    ['toilet', 'sign-info-toilet-A4.png', {}],
    ['cards-ok', 'sign-ok-cards-ok-A4.png', {}],
    ['last-order', 'sign-vars-last-order-A4.png', { time: '21:30' }],
  ];
  for (const [id, file, vars] of singles) {
    test(`${id} A4 縦 @visual`, async ({ page }) => {
      await shootSign(page, doc(id, [tpl(id, vars)]), file);
    });
  }

  for (const id of ['no-shoes', 'cards-ok']) {
    test(`${id} A5 横 @visual`, async ({ page }) => {
      await shootSign(page, doc(id, [tpl(id)], 'A5', 'landscape'), `sign-${id}-A5-landscape.png`);
    });
  }

  test('組み合わせ掲示物（温泉）A4 縦 @visual', async ({ page }) => {
    await shootSign(page, doc('onsen', [tpl('wash-before-bath'), tpl('no-towel-in-bath'), tpl('no-tattoo')], 'A4', 'portrait', { showShopName: true }), 'sign-combo-onsen-A4.png');
  });

  test('Wi-Fi QR 入り A4 縦 @visual', async ({ page }) => {
    await shootSign(page, doc('wifi', [tpl('wifi', {}, { wifiQr: true })]), 'sign-wifi-qr-A4.png');
    await expect(page.getByTestId('wifi-qr')).toBeVisible();
  });

  test('面付け 2 面 @visual', async ({ page }) => {
    const docs = [doc('a', [tpl('no-shoes')]), doc('b', [tpl('no-photo')])];
    await seedState(page, '#/signs', profile, { items: [] }, { draft: docs[0], signDocs: docs });
    for (const box of await page.locator('.saved-pick input').all()) await box.check();
    await page.locator('input[name=per-sheet][value="2"]').check();
    await page.getByTestId('batch-preview').click();
    await page.emulateMedia({ media: 'print' });
    await page.setViewportSize({ width: PX.A4landscape[0], height: PX.A4landscape[1] });
    await expect(page.locator('.print-target')).toHaveScreenshot('impose-2up-A4.png');
  });

  test('メニュー印刷 A4（QR 1 枚）@visual', async ({ page }) => {
    const items = SAMPLE_DISHES.map((d) => ({ ja: d.ja, romaji: d.romaji ?? '', en: d.en, price: Number(d.price), allergens: d.allergens ?? [], pictograms: d.pictograms ?? [], category: -1 }));
    await seedState(page, '#/menu', profile, { items });
    await expect(page.locator('.menu-sheet .menu-qr img')).toHaveCount(1);
    await page.emulateMedia({ media: 'print' });
    await page.setViewportSize({ width: PX.A4portrait[0], height: PX.A4portrait[1] });
    await expect(page.locator('.print-target')).toHaveScreenshot('menu-single-qr-A4.png');
  });

  test('メニュー印刷 A4（分割 QR）@visual', async ({ page }) => {
    await seedState(page, '#/menu', profile, { categories: TWO_CATS, items: manyItems(30) });
    expect(await page.locator('.menu-sheet .menu-qr img').count()).toBeGreaterThan(1);
    await page.emulateMedia({ media: 'print' });
    await page.setViewportSize({ width: PX.A4portrait[0], height: PX.A4portrait[1] });
    await expect(page.locator('.print-target')).toHaveScreenshot('menu-split-qr-A4.png');
  });
});
