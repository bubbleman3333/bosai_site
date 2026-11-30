import { expect, type Page } from '@playwright/test';

/** PDF のページ数（/Type /Page の出現数。/Pages は除く） */
export function pdfPageCount(buf: Buffer): number {
  return (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
}

/** localStorage を空にしてから開く */
export async function gotoFresh(page: Page, hash: string): Promise<void> {
  await openAndSettle(page);
  await page.evaluate(() => localStorage.clear());
  await page.goto('/' + hash);
  await page.reload();
}

/** 自オリジンを開き、起動直後のデバウンス保存（300ms）が終わるまで待つ。以後の localStorage 操作と競合させないため */
export async function openAndSettle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForTimeout(450);
}

export interface DishInput {
  ja: string;
  romaji?: string;
  en: string;
  price: string;
  allergens?: string[];
  pictograms?: string[];
}

export const SAMPLE_DISHES: DishInput[] = [
  { ja: 'しょうゆらーめん', en: 'Soy Sauce Ramen', price: '900', allergens: ['wheat', 'egg', 'soybean', 'pork'], pictograms: ['pork'] },
  { ja: '海老天ぷら', romaji: 'Ebi Tempura', en: 'Shrimp Tempura', price: '1200', allergens: ['shrimp', 'wheat', 'egg'] },
  { ja: '日本酒（冷）', romaji: 'Nihonshu', en: 'Sake (cold)', price: '700', pictograms: ['alcohol'] },
];

export async function addDishes(page: Page, dishes: DishInput[]): Promise<void> {
  const start = await page.locator('.item-row').count();
  for (let i = 0; i < dishes.length; i++) {
    const d = dishes[i];
    await page.getByTestId('add-item').click();
    const row = page.locator('.item-row').nth(start + i);
    await row.locator('input[name=ja]').fill(d.ja);
    if (d.romaji) await row.locator('input[name=romaji]').fill(d.romaji);
    else await row.getByRole('button', { name: 'かなから自動入力' }).click();
    await row.locator('input[name=en]').fill(d.en);
    await row.locator('input[name=price]').fill(d.price);
    for (const a of d.allergens ?? []) {
      const box = row.locator(`input[data-allergen=${a}]`);
      if (!(await box.isVisible())) await row.locator('summary').first().click();
      await box.check();
    }
    for (const p of d.pictograms ?? []) await row.locator(`input[data-pictogram=${p}]`).check();
  }
}

/** メニューの店名を入れる。第2弾では店舗情報タブに移るので、ここで吸収する */
export async function setShopName(page: Page, name: string, nameEn: string): Promise<void> {
  await page.locator('input[name=shop]').fill(name);
  await page.locator('input[name=shopEn]').fill(nameEn);
}

export async function makeSampleMenu(page: Page): Promise<string> {
  await gotoFresh(page, '#/menu');
  await setShopName(page, '居酒屋さくら', 'Izakaya Sakura');
  await addDishes(page, SAMPLE_DISHES);
  await expect(page.locator('.qr-panel img.qr-img').first()).toHaveAttribute('src', /^data:image\/svg/);
  const href = await page.getByTestId('open-viewer').first().getAttribute('href');
  return href!;
}

/** 自オリジン以外へのリクエストを集める */
export function collectExternal(page: Page): string[] {
  const out: string[] = [];
  page.context().on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'data:' || u.protocol === 'blob:') return;
    if (!['localhost', '127.0.0.1'].includes(u.hostname)) out.push(r.url());
  });
  return out;
}

/** v2 の保存状態を直接入れて開き直す（profile と menu だけ指定） */
export async function seedState(page: Page, hash: string, profile: Record<string, unknown>, menu: Record<string, unknown>): Promise<void> {
  await openAndSettle(page);
  await page.evaluate(
    ([p, m]) => {
      localStorage.clear();
      localStorage.setItem(
        'inbound-signs:state:v2',
        JSON.stringify({ schema: 2, profile: p, menu: { categories: [], fx: null, ...m }, signDocs: [], draft: { blocks: [{ type: 'template', templateId: 'no-shoes', vars: {} }] } }),
      );
    },
    [profile, menu] as const,
  );
  await page.goto('/' + hash);
  await page.reload();
}
