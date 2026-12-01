import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { encodeSjis, utf8 } from '../src/lib/charset.ts';
import { readXlsx } from '../src/lib/xlsx.ts';
import { download, grid, headers, openFiles, rowCells, size, tab, watchExternal } from './helpers.ts';

const SJIS_CSV = '会員番号,氏名,住所,電話,金額\r\nA-001,山田　太郎,東京都千代田区千代田1-1,03-1234-5678,"1,200"\r\nA-002,佐藤花子,大阪府大阪市北区梅田3-1-1,06-1111-2222,300\r\nA-003,ｽｽﾞｷ ｲﾁﾛｳ,"神奈川県横浜市中区本町6-50\r\n2階",045-333-4444,50\r\nA-002,佐藤花子,大阪府大阪市北区梅田3-1-1,06-1111-2222,300\r\n';
const XLSX = readFileSync(new URL('./fixtures/meibo.xlsx', import.meta.url));

test.describe('読み込み → 編集 → 書き出し', () => {
  test('Shift_JIS の CSV（引用符・セル内改行）を読み、列削除・重複削除・並べ替え・元に戻すをして、BOM 付き CSV で保存', async ({ page }) => {
    const ext: string[] = [];
    watchExternal(page, ext);
    await page.goto('./');
    await openFiles(page, [{ name: '会員.csv', buffer: Buffer.from(encodeSjis(SJIS_CSV).bytes), mimeType: 'text/csv' }]);
    await expect(size(page)).toContainText('4 行 × 5 列');
    await expect(size(page)).toContainText('Shift_JIS');
    expect(await headers(page)).toEqual(['会員番号', '氏名', '住所', '電話', '金額']);
    expect(await rowCells(page, 3)).toEqual(['A-003', 'ｽｽﾞｷ ｲﾁﾛｳ', '神奈川県横浜市中区本町6-50 ⏎ 2階', '045-333-4444', '50']);

    // 列を削除
    await tab(page, '列');
    await page.getByTestId('col-order').getByRole('checkbox', { name: '電話' }).check();
    await page.getByRole('button', { name: /チェックした列を削除/ }).click();
    expect(await headers(page)).toEqual(['会員番号', '氏名', '住所', '金額']);
    // 重複行の削除
    await tab(page, '行');
    await expect(page.getByTestId('dup-count')).toContainText('1');
    await page.getByRole('button', { name: '重複行を削除' }).click();
    await expect(size(page)).toContainText('3 行 × 4 列');
    await expect(page.getByTestId('toast')).toContainText('重複していた 1 行');
    // 並べ替え（「1,200」も数として、小さい順）
    await page.getByTestId('sort-col').selectOption('金額');
    await page.getByRole('button', { name: '並べ替える' }).click();
    expect((await rowCells(page, 1))[0]).toBe('A-003');
    expect((await rowCells(page, 3))[0]).toBe('A-001');
    // 元に戻す・やり直す（キーボード）
    await grid(page).focus();
    await page.keyboard.press('Control+z');
    expect((await rowCells(page, 1))[0]).toBe('A-001');
    expect((await rowCells(page, 3))[0]).toBe('A-003');
    await page.keyboard.press('Control+z');
    await expect(size(page)).toContainText('4 行 × 4 列');
    await page.keyboard.press('Control+y');
    await expect(size(page)).toContainText('3 行 × 4 列');

    // 書き出し（Excel 用 CSV）
    await tab(page, '書き出し');
    await expect(page.getByTestId('export-preview')).toHaveValue(/^会員番号,氏名,住所,金額\r?\n/);
    const f = await download(page, page.getByTestId('download'));
    expect(f.name).toBe('会員.csv');
    expect([...f.bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = f.bytes.subarray(3).toString('utf8');
    expect(text).toBe('会員番号,氏名,住所,金額\r\nA-001,山田　太郎,東京都千代田区千代田1-1,"1,200"\r\nA-002,佐藤花子,大阪府大阪市北区梅田3-1-1,300\r\nA-003,ｽｽﾞｷ ｲﾁﾛｳ,"神奈川県横浜市中区本町6-50\r\n2階",50\r\n');

    // Shift_JIS でも保存（往復で同じ）
    await page.getByRole('radio', { name: 'CSV（Shift_JIS・古いシステム用）' }).check();
    const sj = await download(page, page.getByTestId('download'));
    expect(new TextDecoder('shift_jis').decode(sj.bytes)).toBe(text);
    expect(ext).toEqual([]);
  });

  test('Excel（openpyxl で作った .xlsx・2 シート）を読み、Excel で書き出したファイルを読み直す', async ({ page }) => {
    const ext: string[] = [];
    watchExternal(page, ext);
    await page.goto('csv-excel/');
    await openFiles(page, [{ name: 'meibo.xlsx', buffer: XLSX }]);
    await expect(page.getByRole('button', { name: 'meibo（名簿）', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'meibo（部署）', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'meibo（名簿）', exact: true }).click();
    await expect(size(page)).toContainText('4 行 × 6 列');
    expect(await rowCells(page, 1)).toEqual(['1001', '山田 太郎', '東京都千代田区千代田1-1', '2020/04/01', '300000', '0123']);
    // ランディングの初期設定で Excel が選ばれている
    await expect(page.getByRole('tab', { name: '書き出し' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('radio', { name: 'Excel（.xlsx）' })).toBeChecked();
    const f = await download(page, page.getByTestId('download'));
    expect(f.name).toBe('meibo（名簿）.xlsx');
    const back = readXlsx(new Uint8Array(f.bytes));
    expect(back[0].rows[0]).toEqual(['社員番号', '氏名', '住所', '入社日', '給与', '郵便番号']);
    expect(back[0].rows[1]).toEqual(['1001', '山田 太郎', '東京都千代田区千代田1-1', '2020/04/01', '300000', '0123']);
    expect(back[0].rows[4][2]).toBe('北海道札幌市中央区北1条西2丁目\n第2ビル');
    expect(ext).toEqual([]);
  });

  test('Excel からのコピー（TSV）を貼り付けて読み込み、セルをダブルクリックで直す', async ({ page }) => {
    await page.goto('./');
    await page.getByTestId('paste').fill('名前\t点数\n山田\t80\n佐藤\t95\n');
    await page.getByRole('button', { name: '表として読み込む' }).click();
    await expect(size(page)).toContainText('2 行 × 2 列');
    await grid(page).locator('tbody tr[aria-rowindex="2"] td').nth(1).dblclick();
    const input = page.getByRole('textbox', { name: '1 行目「点数」を編集' });
    await input.fill('85');
    await input.press('Enter');
    expect(await rowCells(page, 1)).toEqual(['山田', '85']);
    await tab(page, '手順・レシピ');
    await expect(page.getByTestId('steps')).toContainText('セルを編集: 1 行目「点数」');
  });

  test('住所と氏名の分割・整形・置換（例のデータ）', async ({ page }) => {
    await page.goto('juusho-bunkatsu/');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await expect(page.getByRole('tab', { name: '分割・結合' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('split-col')).toHaveValue('住所');
    await expect(page.getByRole('radio', { name: /^住所/ })).toBeChecked();
    await expect(page.getByRole('region', { name: '分けた結果の例' })).toContainText('大阪市北区');
    await page.getByRole('button', { name: '分ける', exact: true }).click();
    expect(await headers(page)).toEqual(['会員番号', '氏名', 'フリガナ', '郵便番号', '都道府県', '市区町村', '町域・番地', '住所_要確認', '電話', '入会日', '年会費']);
    expect((await rowCells(page, 1)).slice(3, 7)).toEqual(['100-0001', '東京都', '千代田区', '千代田１－１']);
    expect((await rowCells(page, 6)).slice(4, 7)).toEqual(['三重県', '四日市市', '諏訪町1-5']);
    // 氏名
    await page.getByTestId('split-col').selectOption('氏名');
    await page.getByRole('radio', { name: /^氏名/ }).check();
    await page.getByRole('button', { name: '分ける', exact: true }).click();
    expect((await headers(page)).slice(1, 4)).toEqual(['姓', '名', '氏名_要確認']);
    expect((await rowCells(page, 2)).slice(1, 3)).toEqual(['佐藤', '花子']);
    // 整形（名簿の定番）でフリガナの半角カナを全角に
    await tab(page, '整形');
    await page.getByRole('button', { name: '名簿の定番' }).click();
    await page.getByRole('button', { name: '整える', exact: true }).click();
    expect((await rowCells(page, 1))[4]).toBe('ヤマダ タロウ');
    expect((await rowCells(page, 1))[8]).toBe('千代田1-1');
    // 置換（正規表現）
    await tab(page, '置換');
    await page.getByLabel('正規表現').check();
    await page.getByTestId('find').fill('^(\\d+)-');
    await page.getByTestId('replace').fill('($1) ');
    await page.getByRole('group', { name: '対象の列' }).getByRole('checkbox', { name: '電話' }).check();
    await expect(page.getByTestId('find-count')).toContainText('7');
    await page.getByRole('button', { name: 'すべて置換' }).click();
    expect((await rowCells(page, 1))[10]).toBe('(03) 1234-5678');
  });

  test('VLOOKUP（キーで横に結合）・縦に結合・差分', async ({ page }) => {
    await page.goto('vlookup/');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await expect(page.getByRole('tab', { name: '複数の表' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('join-left')).toHaveValue('会員番号');
    await page.getByRole('button', { name: '横に結合する' }).click();
    await expect(page.getByTestId('toast')).toContainText('キーが一致した行: 3、見つからなかった行: 1');
    expect(await headers(page)).toEqual(['会員番号', '氏名', '電話', '年会費', '所属', '担当']);
    expect((await rowCells(page, 3)).slice(4)).toEqual(['', '']);

    await page.goto('csv-ketsugou/');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await page.getByRole('button', { name: '縦に結合する' }).click();
    expect(await headers(page)).toEqual(['元のファイル', '日付', '店舗', '商品', '金額', '担当']);
    await expect(size(page)).toContainText('4 行 × 6 列');

    await page.goto('csv-sabun/');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await page.getByRole('button', { name: '名簿_旧（例）', exact: true }).click();
    await tab(page, '複数の表');
    await expect(page.getByTestId('diff-key')).toHaveValue('会員番号');
    await page.getByRole('button', { name: '差分を出す' }).click();
    await expect(page.getByTestId('toast')).toContainText('追加 1・削除 1・変更 2・同じ 1');
    expect(await rowCells(page, 1)).toEqual(['変更', '電話', 'A-002', '佐藤 花子', '06-1111-2222 → 06-1111-9999', '5000']);
    await expect(grid(page).locator('tbody tr[data-st="追加"]')).toHaveCount(1);
  });

  test('集計とピボット', async ({ page }) => {
    await page.goto('csv-shukei/');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await expect(page.getByTestId('stats')).toContainText('金額');
    await expect(page.getByTestId('pv-row')).toHaveValue('店舗');
    await expect(page.getByTestId('pv-val')).toHaveValue('数量');
    await page.getByTestId('pv-val').selectOption('金額');
    const pv = page.getByTestId('pivot');
    await expect(pv.locator('tbody tr', { hasText: '渋谷店' })).toContainText('9150');
    await expect(pv.locator('tbody tr.total')).toContainText('17250');
    await page.getByRole('button', { name: '新しい表として開く' }).click();
    await expect(size(page)).toContainText('4 行 × 2 列');
  });

  test('レシピを保存して、別のファイルに使う（再読み込み後も残る）', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await tab(page, '行');
    await page.getByRole('button', { name: '空の行を削除' }).click();
    await page.getByRole('button', { name: '重複行を削除' }).click();
    await tab(page, '列');
    await page.getByTestId('col-order').getByRole('checkbox', { name: 'フリガナ' }).check();
    await page.getByRole('button', { name: /チェックした列を削除/ }).click();
    await tab(page, '手順・レシピ');
    await expect(page.getByTestId('steps').locator('li')).toHaveCount(3);
    await page.getByTestId('recipe-name').fill('名簿の掃除');
    await page.getByRole('button', { name: '保存', exact: true }).click();
    await page.reload();
    const csv = '会員番号,氏名,フリガナ,住所\nB-1,a,ア,x\n,,,\nB-1,a,ア,x\nB-2,b,イ,y\n';
    await openFiles(page, [{ name: '来月.csv', buffer: Buffer.from(utf8(csv, false)) }]);
    await tab(page, '手順・レシピ');
    await page.getByTestId('recipes').getByRole('button', { name: 'この表に使う' }).click();
    await expect(page.getByTestId('toast')).toContainText('レシピ「名簿の掃除」を使いました');
    expect(await headers(page)).toEqual(['会員番号', '氏名', '住所']);
    await expect(size(page)).toContainText('2 行 × 3 列');
  });

  test('JSON・Markdown・SQL・HTML の書き出しのプレビューとコピー', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('sql-insert/');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await page.getByLabel('テーブル名').fill('sales');
    await page.getByLabel('1 つの INSERT に入れる行数').selectOption('1');
    await expect(page.getByTestId('export-preview')).toHaveValue(/^INSERT INTO "sales" \("日付", "店舗", "商品", "数量", "単価", "金額"\) VALUES \('2026\/11\/01', '渋谷店', 'コーヒー豆', 3, 1200, 3600\);/);
    await page.getByRole('button', { name: 'コピー', exact: true }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('INSERT INTO "sales"');
    await page.getByRole('radio', { name: 'JSON' }).check();
    const json = JSON.parse(await page.getByTestId('export-preview').inputValue());
    expect(json[0]).toEqual({ 日付: '2026/11/01', 店舗: '渋谷店', 商品: 'コーヒー豆', 数量: 3, 単価: 1200, 金額: 3600 });
    await page.getByRole('radio', { name: 'Markdown の表' }).check();
    await expect(page.getByTestId('export-preview')).toHaveValue(/^\| 日付 +\| 店舗 +\| 商品 +\| +数量 \|/);
    await page.getByRole('radio', { name: 'HTML の表' }).check();
    await expect(page.getByTestId('export-preview')).toHaveValue(/<th scope="col">日付<\/th>/);
  });

  test('大きなファイル（5 万行）も見えている行だけ描き、最後の行までスクロールできる', async ({ page }) => {
    const lines = ['id,name,value'];
    for (let i = 1; i <= 50000; i++) lines.push(`${i},名前${i},${i * 3}`);
    await page.goto('./');
    await openFiles(page, [{ name: 'big.csv', buffer: Buffer.from(lines.join('\n')) }]);
    await expect(size(page)).toContainText('50,000 行 × 3 列');
    const n = await grid(page).locator('tbody tr:not(.spacer)').count();
    expect(n).toBeLessThan(120);
    await grid(page).evaluate((el) => (el.scrollTop = el.scrollHeight));
    await expect(grid(page).locator('tbody tr[aria-rowindex="50001"]')).toBeVisible();
    expect(await rowCells(page, 50000)).toEqual(['50000', '名前50000', '150000']);
  });

  test('キーボード: ? で一覧、Alt+9 で書き出し、Ctrl+S で保存。テーマはダークにでき、再読み込みでも残る', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: '例を入れる' }).click();
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Alt+9');
    await expect(page.getByRole('tab', { name: '書き出し' })).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('tab', { name: '書き出し' }).press('ArrowLeft');
    await expect(page.getByRole('tab', { name: '手順・レシピ' })).toBeFocused();
    const [d] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Control+s')]);
    expect(d.suggestedFilename()).toBe('会員名簿（例）.csv');
    await page.getByLabel('画面の色').selectOption('dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('読めないファイルはわかる言葉で知らせる', async ({ page }) => {
    await page.goto('./');
    await openFiles(page, [{ name: 'old.xls', buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0]) }]);
    await expect(page.getByTestId('error')).toContainText('古い Excel（.xls）は読めません');
  });
});
