import { expect, type Page } from '@playwright/test';

/** PDF のページ数（/Type /Page の出現数。/Pages は除く） */
export function pdfPageCount(buf: Buffer): number {
  return (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
}

/**
 * アプリの起動前に localStorage を用意してから開く。
 * アプリはページを離れるとき（pagehide）に状態を保存するので、起動後に書き換えて再読み込みすると上書きされる。
 * そのため addInitScript で、そのタブで最初の 1 回だけ準備する（以後の再読み込みでは準備し直さない）。
 */
export async function seedStorage(page: Page, hash: string, entries: Record<string, string> = {}): Promise<void> {
  await page.addInitScript((data) => {
    if (sessionStorage.getItem('__e2e_seeded')) return;
    localStorage.clear();
    for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
    sessionStorage.setItem('__e2e_seeded', '1');
  }, entries);
  await page.goto('/' + hash);
}

/** localStorage を空にしてから開く */
export async function gotoFresh(page: Page, hash: string): Promise<void> {
  await seedStorage(page, hash);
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
const TAB_NAME: Record<string, string> = { '#/signs': '掲示物', '#/menu': 'メニュー・アレルゲン', '#/shop': '店舗情報' };

/** 作成画面のタブをリンクで切り替える（同じ文書内のハッシュ移動を page.goto で行うと取りこぼすことがあるため） */
export async function openTab(page: Page, hash: '#/signs' | '#/menu' | '#/shop'): Promise<void> {
  await page.locator('nav.tabs').getByRole('link', { name: TAB_NAME[hash], exact: true }).click();
  await expect(page.locator('nav.tabs a.active')).toHaveText(TAB_NAME[hash]);
}

export async function setShopName(page: Page, name: string, nameEn: string): Promise<void> {
  const back = (new URL(page.url()).hash || '#/menu') as '#/signs' | '#/menu';
  await openTab(page, '#/shop');
  await page.locator('input[name=shop]').fill(name);
  await page.locator('input[name=shopEn]').fill(nameEn);
  await openTab(page, back === '#/signs' ? '#/signs' : '#/menu');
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

/** v2 の保存状態を直接入れて開く（profile と menu だけ指定） */
export async function seedState(
  page: Page,
  hash: string,
  profile: Record<string, unknown>,
  menu: Record<string, unknown>,
  extra: Record<string, unknown> = {},
): Promise<void> {
  const state = {
    schema: 2,
    profile,
    menu: { categories: [], fx: null, ...menu },
    signDocs: [],
    draft: { blocks: [{ type: 'template', templateId: 'no-shoes', vars: {} }] },
    prefs: { singleQr: false },
    ...extra,
  };
  await seedStorage(page, hash, { 'inbound-signs:state:v2': JSON.stringify(state) });
}

/** 画面上の要素（QR）をスクリーンショットし、jsQR で読む */
export async function decodeQrElement(locator: import('@playwright/test').Locator): Promise<string | null> {
  const { PNG } = await import('pngjs');
  const jsQR = (await import('jsqr')).default;
  const png = PNG.sync.read(await locator.screenshot());
  const data = new Uint8ClampedArray(png.data);
  const first = jsQR(data, png.width, png.height);
  if (first) return first.data;
  // 縮小描画の縁のにじみで読めないことがあるので、2 値化して読み直す
  for (let i = 0; i < data.length; i += 4) {
    const v = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114 < 128 ? 0 : 255;
    data[i] = data[i + 1] = data[i + 2] = v;
  }
  const second = jsQR(data, png.width, png.height);
  return second ? second.data : null;
}

const DISHES = ['醤油ラーメン', '味噌ラーメン', '餃子', '鶏の唐揚げ', '枝豆', '刺身盛り合わせ', '焼き鳥', 'だし巻き卵', '海老天ぷら', 'ざるそば', '牛丼', '親子丼', 'カツ丼', '焼きおにぎり', '冷奴'];
const EN = ['Soy Sauce Ramen', 'Miso Ramen', 'Pan-fried Dumplings', 'Japanese Fried Chicken', 'Boiled Green Soybeans', 'Assorted Sashimi', 'Grilled Chicken Skewers', 'Rolled Omelette', 'Shrimp Tempura', 'Cold Soba', 'Beef Bowl', 'Chicken and Egg Bowl', 'Pork Cutlet Bowl', 'Grilled Rice Ball', 'Chilled Tofu'];
/** 現実的なメニュー n 品（料理とドリンクの 2 カテゴリ） */
export function manyItems(n: number, drinksFrom = Math.floor(n * 0.7)) {
  return Array.from({ length: n }, (_, i) => ({
    ja: `${DISHES[i % DISHES.length]}${i >= DISHES.length ? `（${Math.floor(i / DISHES.length) + 1}）` : ''}`,
    romaji: `Item ${i}`,
    en: `${EN[i % EN.length]} #${i + 1}`,
    price: 400 + i * 30,
    allergens: i % 2 ? ['wheat', 'soybean'] : ['egg'],
    pictograms: [],
    category: i < drinksFrom ? 0 : 1,
  }));
}
export const TWO_CATS = [
  { ja: '料理', en: 'Food' },
  { ja: 'ドリンク', en: 'Drinks' },
];
