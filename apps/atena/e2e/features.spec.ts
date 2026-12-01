import { expect, test } from '@playwright/test';
import { MM, addSample, download, printBoxes, sjis, watchExternal } from './helpers.ts';

const CSV = `姓,名,フリガナ,郵便番号,都道府県,市区町村,番地,建物名,会社名,部署,役職,敬称,連名,区分
山田,太郎,ヤマダ タロウ,1020082,東京都,千代田区,一番町12-3,一番町ハイツ301,,,,様,花子,親戚
佐藤,一郎,サトウ イチロウ,530-0001,大阪府,大阪市北区,梅田1-2-34,,,,,,,友人
,,,9800021,宮城県,仙台市青葉区,中央4-6-1,,あおば工務店,総務課,,,,取引先
高橋,健,タカハシ ケン,810-0001,福岡県,福岡市中央区,天神2-8-41,みどりビル5F,みどり商事,営業部,部長,,,取引先
`;

test.beforeEach(async ({ page }) => {
  // window.print() は自動テストでは呼ばない（呼ばれた回数だけ数える）
  await page.addInitScript(() => {
    (window as unknown as { __printed: number }).__printed = 0;
    window.print = () => {
      (window as unknown as { __printed: number }).__printed++;
    };
  });
});

test('CSV（Shift_JIS）を取り込み → 列の対応 → ラベル 12 面の印刷レイアウトが A4 の寸法どおり・外部通信 0 件', async ({ page, context }) => {
  const ext: string[] = [];
  watchExternal(context, ext);
  await page.goto('csv/');
  await page.getByTestId('open-import').click();
  const dialog = page.getByRole('dialog', { name: '住所録の取り込み' });
  await dialog.getByTestId('file').setInputFiles({ name: '住所録.csv', mimeType: 'text/csv', buffer: sjis(CSV) });
  await expect(dialog).toContainText('文字コード: Shift_JIS（自動判定）');
  // 見出しから推定した列
  await expect(dialog.getByTestId('map-sei')).toHaveValue('0');
  await expect(dialog.getByTestId('map-zip')).toHaveValue('3');
  await expect(dialog.getByTestId('map-addr2')).toHaveValue('7');
  await expect(dialog.getByTestId('imp-preview')).toContainText('東京都千代田区一番町12-3');
  await expect(dialog.getByTestId('imp-preview')).toContainText('102-0082');
  await dialog.getByTestId('do-import').click();
  await expect(page.getByTestId('contact-count')).toContainText('4 件');
  // 会社だけの宛先は御中
  await expect(page.getByTestId('contact-list')).toContainText('御中');

  await page.getByRole('tab', { name: '宛名ラベル' }).click();
  await page.getByTestId('preset').selectOption('12');
  await expect(page.getByTestId('label-summary')).toHaveText('A4 1 枚（12 面）');
  await page.emulateMedia({ media: 'print' });
  const pages = await printBoxes(page);
  expect(pages).toHaveLength(1);
  expect(pages[0].w).toBeCloseTo(210, 0);
  expect(pages[0].h).toBeCloseTo(297, 0);
  const c = pages[0].cells;
  expect(c).toHaveLength(12);
  expect(c[0].x).toBeCloseTo(17.35, 0);
  expect(c[0].y).toBeCloseTo(21.6, 0);
  expect(c[0].w).toBeCloseTo(86.4, 0);
  expect(c[0].h).toBeCloseTo(42.3, 0);
  expect(c[1].x).toBeCloseTo(17.35 + 86.4 + 2.5, 0);
  expect(c[2].y).toBeCloseTo(21.6 + 42.3, 0);
  expect(c[0].text).toContain('〒102-0082');
  expect(c[0].text).toMatch(/山田\s*太郎\s*様/);
  expect(c[0].text).toMatch(/花子\s*様/);
  expect(c[2].text).toMatch(/総務課\s*御中/);
  expect(c[3].text).toMatch(/部長\s*高橋\s*健\s*様/);
  expect(c[4].text).toBe('');
  // 印刷には紙面だけ（ヘッダー・説明・フッターは出ない）
  await expect(page.locator('.site-header')).toBeHidden();
  await expect(page.locator('#about')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  // PDF の用紙も A4（@page）
  if (test.info().project.name === 'desktop') {
    const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
    const box = pdf.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/)!;
    expect(Number(box[1])).toBeCloseTo(595.3, 0);
    expect(Number(box[2])).toBeCloseTo(841.9, 0);
  }
  await page.getByTestId('print').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
  expect(ext).toEqual([]);
});

test('ラベル: 開始位置（使いかけのシート）・プリセット・差出人ラベル', async ({ page }) => {
  await page.goto('label-24men/');
  await addSample(page);
  await page.getByRole('tab', { name: '宛名ラベル' }).click();
  await expect(page.getByTestId('preset')).toHaveValue('24');
  await page.getByRole('button', { name: '20 面目から', exact: true }).click();
  // 8 件を 20 面目から → 20〜24 面に 5 件、2 枚目に 3 件
  await expect(page.getByTestId('label-summary')).toHaveText('A4 2 枚（24 面）');
  await page.emulateMedia({ media: 'print' });
  let pages = await printBoxes(page);
  expect(pages).toHaveLength(2);
  expect(pages[0].cells.slice(0, 19).every((c) => c.text === '')).toBe(true);
  expect(pages[0].cells[19].text).toContain('山田');
  expect(pages[1].cells[0].text).toContain('田中');
  expect(pages[1].cells[3].text).toBe('');
  await page.emulateMedia({ media: 'screen' });
  // プレビューの面を押して開始位置を変える
  await page.locator('.pv-scale .cell[data-cell="3"]').click();
  await expect(page.getByRole('button', { name: '3 面目から', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // 差出人ラベル（例の差出人）
  await page.getByRole('radio', { name: '差出人ラベル' }).check();
  await page.getByRole('button', { name: /1 シートぶん/ }).click();
  await page.emulateMedia({ media: 'print' });
  pages = await printBoxes(page);
  expect(pages).toHaveLength(1);
  expect(pages[0].cells[2].text).toContain('小林');
  expect(pages[0].cells[23].text).toContain('TEL');
  await page.emulateMedia({ media: 'screen' });
  // 余白を編集してはみ出すと知らせる
  await page.getByText('用紙の寸法を編集（mm）').click();
  await page.getByLabel('左の余白').fill('30');
  await expect(page.getByRole('alert')).toContainText('右端が用紙からはみ出します');
});

test('封筒（長形3号）: 縦書き・漢数字・郵便番号枠・裏の差出人・テスト印刷', async ({ page }) => {
  await page.goto('nagagata3/');
  await addSample(page);
  await page.getByRole('tab', { name: '封筒・はがき' }).click();
  await expect(page.getByTestId('env')).toHaveValue('naga3');
  await page.getByLabel('封筒の裏（差出人）も印刷する').check();
  await expect(page.getByTestId('env-summary')).toHaveText('長形3号 16 枚');
  await page.emulateMedia({ media: 'print' });
  const pages = await printBoxes(page);
  expect(pages).toHaveLength(16);
  expect(pages[0].w).toBeCloseTo(120, 0);
  expect(pages[0].h).toBeCloseTo(235, 0);
  const first = page.locator('#print-root [data-testid="env-page"]').first();
  // 郵便番号は 7 つの枠に 1 桁ずつ
  await expect(first.locator('[data-zip]')).toHaveText(['1', '0', '2', '0', '0', '8', '2']);
  const zip0 = await first.locator('[data-zip="0"]').evaluate((el, mm) => (el.getBoundingClientRect().left - el.closest('.page')!.getBoundingClientRect().left) / mm, MM);
  expect(zip0).toBeCloseTo(64, 0);
  // 縦書きで、番地は漢数字
  const addr = first.getByTestId('env-addr');
  await expect(addr).toContainText('東京都千代田区一番町一二ー三');
  await expect(addr).toContainText('一番町ハイツ三〇一');
  expect(await addr.locator('.vbox').evaluate((el) => getComputedStyle(el).writingMode)).toBe('vertical-rl');
  await expect(first.getByTestId('env-name')).toContainText('山田　太郎　様');
  await expect(first.getByTestId('env-name')).toContainText('花子　様');
  // 2 枚目は裏（差出人）
  await expect(page.locator('#print-root .page').nth(1)).toHaveAttribute('data-testid', 'env-back');
  await expect(page.locator('#print-root .page').nth(1)).toContainText('小林');
  // 会社宛ては 会社名＋部署＋役職 氏名 様
  await expect(page.locator('#print-root [data-testid="env-page"]').nth(3).getByTestId('env-name')).toContainText('部長　高橋　健　様');
  await page.emulateMedia({ media: 'screen' });

  // 縦中横
  await page.getByTestId('num-mode').selectOption('tcy');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#print-root [data-testid="env-page"]').first().locator('.tcy').first()).toHaveText('12');
  await page.emulateMedia({ media: 'screen' });

  // 位置の補正（全体を右へ 2mm）
  await page.getByTestId('env-dx').fill('2');
  await page.emulateMedia({ media: 'print' });
  const zip0b = await page.locator('#print-root [data-testid="env-page"]').first().locator('[data-zip="0"]').evaluate((el, mm) => (el.getBoundingClientRect().left - el.closest('.page')!.getBoundingClientRect().left) / mm, MM);
  expect(zip0b).toBeCloseTo(66, 0);
  await page.emulateMedia({ media: 'screen' });
  // テスト印刷
  await page.getByTestId('test-print').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __printed: number }).__printed)).toBe(1);
  await expect(page.locator('#print-root [data-testid="test-page"]')).toHaveCount(1);
});

test('はがき: 差出人と差出人の郵便番号枠、横書き', async ({ page }) => {
  await page.goto('hagaki-atena/');
  await addSample(page);
  await page.getByRole('tab', { name: '封筒・はがき' }).click();
  await expect(page.getByTestId('env')).toHaveValue('hagaki');
  await page.emulateMedia({ media: 'print' });
  const pages = await printBoxes(page);
  expect(pages).toHaveLength(8);
  expect(pages[0].w).toBeCloseTo(100, 0);
  expect(pages[0].h).toBeCloseTo(148, 0);
  const first = page.locator('#print-root [data-testid="env-page"]').first();
  await expect(first.locator('[data-zip]')).toHaveCount(14);
  await expect(first.getByTestId('env-sender')).toContainText('小林');
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('radio', { name: '横書き' }).check();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#print-root [data-testid="env-page"]').first().getByTestId('env-addr')).toContainText('東京都千代田区一番町12-3');
});

test('名刺: A4 10 面（91×55mm）・QR コード・両面（裏は左右を入れかえ）', async ({ page, context }) => {
  const ext: string[] = [];
  watchExternal(context, ext);
  await page.goto('meishi/');
  await page.getByTestId('card-name').fill('小林 健一');
  await page.getByTestId('card-company').fill('株式会社あおぞらデザイン');
  await page.getByRole('textbox', { name: '電話', exact: true }).fill('03-0000-0000');
  await page.getByRole('radio', { name: '連絡先（vCard）' }).check();
  await expect(page.locator('.pv-scale [data-testid="card-qr"]').first()).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  let pages = await printBoxes(page);
  expect(pages).toHaveLength(1);
  expect(pages[0].w).toBeCloseTo(210, 0);
  const c = pages[0].cells;
  expect(c).toHaveLength(10);
  expect(c[0]).toMatchObject({ x: expect.closeTo(14, 0), y: expect.closeTo(11, 0), w: expect.closeTo(91, 0), h: expect.closeTo(55, 0) });
  expect(c[9].x).toBeCloseTo(105, 0);
  expect(c[9].y).toBeCloseTo(231, 0);
  expect(c.every((x) => x.text.includes('小林 健一'))).toBe(true);
  await expect(page.locator('#print-root [data-testid="card-qr"]')).toHaveCount(10);
  await page.emulateMedia({ media: 'screen' });
  // 両面: 3 面目から 3 枚 → 裏は列を左右逆に
  await page.getByTestId('card-back').selectOption('en');
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Kenichi Kobayashi');
  await page.getByTestId('card-count').fill('3');
  await page.getByRole('group', { name: '開始位置' }).getByRole('button', { name: '3 面目から', exact: true }).click();
  await expect(page.getByTestId('card-summary')).toHaveText('A4 2 ページ（3 枚）');
  await page.emulateMedia({ media: 'print' });
  pages = await printBoxes(page);
  expect(pages).toHaveLength(2);
  const filled = (i: number) => pages[i].cells.map((x) => (x.text ? 1 : 0));
  expect(filled(0)).toEqual([0, 0, 1, 1, 1, 0, 0, 0, 0, 0]);
  // 表の 3・4・5 面目 → 裏は 4・3・6 面目（2 列を左右逆に）
  expect(filled(1)).toEqual([0, 0, 1, 1, 0, 1, 0, 0, 0, 0]);
  expect(pages[1].cells[2].text).toContain('Kenichi Kobayashi');
  expect(ext).toEqual([]);
});

test('保存と復元: 入力は再読み込みしても残り、JSON の控えから戻せる。元に戻す', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('tab', { name: '住所録' }).click();
  await page.getByRole('button', { name: '＋ 宛先を追加' }).click();
  await page.getByTestId('edit-name').fill('木村 拓也');
  await page.getByTestId('edit-zip').fill('1234');
  await expect(page.getByText('郵便番号は 7 桁です（例: 100-0001）', { exact: true })).toBeVisible();
  await page.getByTestId('edit-zip').fill('１２３４５６７');
  await page.getByTestId('edit-addr1').fill('神奈川県横浜市中区本町1-2-3');
  await page.getByRole('button', { name: '＋ 連名を追加' }).click();
  await page.getByRole('textbox', { name: '連名 1', exact: true }).fill('愛');
  await page.getByTestId('edit-honorific').selectOption('御中');
  await expect(page.getByRole('list', { name: '敬称の注意' })).toContainText('御中');
  await page.getByTestId('edit-honorific').selectOption('様');
  await page.getByRole('tab', { name: '差出人' }).click();
  await page.getByTestId('sender-name').fill('小林 健一');
  await page.reload();
  await page.getByRole('tab', { name: '住所録' }).click();
  await expect(page.getByTestId('contact-list')).toContainText('木村 拓也 様');
  await expect(page.getByTestId('contact-list')).toContainText('連名: 愛 様');
  await page.getByRole('tab', { name: '差出人' }).click();
  await expect(page.getByTestId('sender-name')).toHaveValue('小林 健一');

  // JSON の控え → すべて消す → 取り込みで戻す
  await page.getByRole('tab', { name: '住所録' }).click();
  const json = await download(page, page.getByRole('button', { name: 'JSON で控えを保存' }));
  expect(json.name).toMatch(/^atena-住所録-\d{8}\.json$/);
  const csv = await download(page, page.getByRole('button', { name: 'CSV（Excel 用）で書き出し' }));
  expect([...csv.bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  expect(csv.bytes.toString('utf8')).toContain('木村 拓也,,様,愛,,,,123-4567,神奈川県横浜市中区本町1-2-3');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'すべて消す' }).click();
  await expect(page.getByTestId('contact-count')).toContainText('0 件');
  // 元に戻す（Ctrl + Z）
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('contact-count')).toContainText('1 件');
  await page.keyboard.press('Control+y');
  await expect(page.getByTestId('contact-count')).toContainText('0 件');
  await page.getByTestId('open-import').click();
  await page.getByTestId('file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: json.bytes });
  await expect(page.getByTestId('contact-count')).toContainText('1 件');
  await expect(page.getByTestId('contact-list')).toContainText('木村 拓也 様');
});

test('貼り付け（Excel のタブ区切り）で取り込み、列を選び直せる', async ({ page }) => {
  await page.goto('excel/');
  await page.getByTestId('open-import').click();
  await page.getByTestId('paste').fill('名前\t〒\t所在地\tメモ\n鈴木 美咲\t460-0008\t愛知県名古屋市中区栄3-15-27\tA\n');
  await page.getByRole('button', { name: '貼り付けた内容を読む' }).click();
  await expect(page.getByTestId('map-name')).toHaveValue('0');
  await expect(page.getByTestId('map-zip')).toHaveValue('1');
  await expect(page.getByTestId('map-addr1')).toHaveValue('2');
  await page.getByTestId('map-group').selectOption('3');
  await page.getByTestId('do-import').click();
  await expect(page.getByTestId('contact-list')).toContainText('鈴木 美咲 様');
  await expect(page.getByTestId('contact-list')).toContainText('〒460-0008');
  await expect(page.locator('#grp option')).toContainText(['すべて', 'A']);
});

test('広告は既定で出ない・印刷にも出ない。ダークモードでも紙面は白', async ({ page }) => {
  await page.goto('label/');
  await addSample(page);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.getByRole('tab', { name: '宛名ラベル' }).click();
  const bg = await page.locator('.pv-scale .page').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe('rgb(255, 255, 255)');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe('rgb(255, 255, 255)');
});

test('キーボード: ? で操作一覧、Alt + 数字でタブ、/ で検索', async ({ page }) => {
  await page.goto('./');
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('Alt+4');
  await expect(page.getByRole('tab', { name: '名刺' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Alt+1');
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('/');
  await expect(page.getByLabel('検索')).toBeFocused();
});

test('スマホの幅でも横にはみ出さず、住所録を編集できる', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile');
  await page.goto('jushoroku/');
  await addSample(page);
  for (const t of ['住所録', '宛名ラベル', '封筒・はがき', '名刺', '差出人']) {
    await page.getByRole('tab', { name: t }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), t).toBeLessThanOrEqual(390);
  }
  await page.getByRole('tab', { name: '住所録' }).click();
  await page.getByRole('button', { name: /^渡辺 さくら.* を編集$/ }).click();
  await expect(page.getByTestId('edit-name')).toBeInViewport();
  await page.getByTestId('edit-name').fill('渡辺 さくら子');
  await expect(page.getByTestId('contact-list')).toContainText('渡辺 さくら子 様');
});
