import { expect, test } from '@playwright/test';
import { NAMES, open, pressSpace, fillRoster, tool, ROSTER } from './helpers.ts';

test.describe('ルーレット', () => {
  test('回すと当たりが出て、履歴と抽選の記録に残る。当たりの除外と戻す', async ({ page }) => {
    await open(page);
    await tool(page, 'ルーレット');
    const result = page.getByTestId('roulette-result');
    await page.getByRole('button', { name: '回す' }).click();
    await expect(result.locator('.big-name')).toBeVisible();
    const first = (await result.locator('.big-name').textContent())!;
    expect(['ラーメン', 'カレー', 'お寿司', '焼肉', 'パスタ', 'ハンバーガー']).toContain(first);
    await expect(page.locator('.mini-hist li')).toHaveCount(1);
    // 記録
    await page.getByRole('button', { name: '抽選の記録を保存' }).click();
    const dlg = page.getByRole('dialog', { name: '抽選の記録' });
    await expect(dlg.getByTestId('record-text')).toContainText(`当たり: ${first}`);
    await expect(dlg.getByTestId('record-text')).toContainText('crypto.getRandomValues');
    await expect(dlg.getByTestId('record-text')).toContainText(/入力の指紋: [0-9a-f]{16}/);
    const dl = page.waitForEvent('download');
    await dlg.getByRole('button', { name: 'テキストで保存' }).click();
    expect((await dl).suggestedFilename()).toMatch(/^kujibiki-roulette-\d{8}-\d{6}\.txt$/);
    const dl2 = page.waitForEvent('download');
    await dlg.getByRole('button', { name: '画像で保存' }).click();
    expect((await dl2).suggestedFilename()).toMatch(/\.png$/);
    await page.keyboard.press('Escape');
    await expect(dlg).toBeHidden();

    // 当たりを除外して続ける: 6 回で全部が 1 回ずつ出る
    await page.getByLabel('当たった項目を除外して続ける').check();
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      await pressSpace(page);
      await expect(page.locator('.mini-hist li')).toHaveCount(i + 2);
      seen.push((await result.locator('.big-name').textContent())!);
    }
    expect([...seen].sort()).toEqual(['お寿司', 'カレー', 'ハンバーガー', 'パスタ', 'ラーメン', '焼肉']);
    await expect(page.locator('.item-row.is-out')).toHaveCount(6);
    await pressSpace(page);
    await expect(page.getByRole('status').filter({ hasText: '回せる項目がありません' })).toBeVisible();
    await page.getByRole('button', { name: '除外をすべて戻す（6）' }).click();
    await expect(page.locator('.item-row.is-out')).toHaveCount(0);
  });

  test('項目の編集: 追加・削除・まとめて入力（重み）・名簿から作る・重み 0 は当たらない', async ({ page }) => {
    await open(page);
    await page.getByText('まとめて入力・貼り付け').click();
    await page.getByLabel('項目をまとめて入力').fill('当たり*0\nはずれ\nもう一回,0');
    await page.getByRole('button', { name: 'この内容に置き換える' }).click();
    await expect(page.locator('.item-row')).toHaveCount(3);
    await expect(page.getByLabel('1 番目の重み')).toHaveValue('0');
    for (let i = 0; i < 5; i++) {
      await page.getByRole('button', { name: '回す' }).click();
      await expect(page.getByTestId('roulette-result').locator('.big-name')).toHaveText('はずれ');
    }
    await page.getByRole('button', { name: '＋ 項目を追加' }).click();
    await expect(page.locator('.item-row')).toHaveCount(4);
    await page.getByRole('button', { name: '「はずれ」を削除' }).click();
    await expect(page.locator('.item-row')).toHaveCount(3);
    // 名簿から
    await tool(page, '抽選');
    await fillRoster(page);
    await tool(page, 'ルーレット');
    await page.getByRole('button', { name: '名簿から作る' }).click();
    await expect(page.locator('.item-row')).toHaveCount(8);
    await expect(page.getByLabel('1 番目の項目')).toHaveValue('佐藤');
    // 再読み込みしても残る（端末に保存）
    await page.waitForTimeout(400);
    await page.reload();
    await expect(page.locator('.item-row')).toHaveCount(8);
  });

  test('演出あり（動きを減らさない設定）でも回転して止まる', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'no-preference' });
    const page = await ctx.newPage();
    await open(page);
    await page.getByLabel('回転の長さ').selectOption('3');
    await page.getByRole('button', { name: '回す' }).click();
    await expect(page.getByTestId('roulette-result')).toContainText('回転中');
    await expect(page.getByTestId('roulette-result').locator('.big-name')).toBeVisible({ timeout: 8000 });
    const tr = await page.locator('.wheel > g').getAttribute('transform');
    expect(tr).toMatch(/^rotate\(\d+(\.\d+)? 160 160\)$/);
    await ctx.close();
  });
});

test.describe('抽選', () => {
  test('N 人を重複なしで 1 人ずつ発表・補欠・当選済みの除外', async ({ page }) => {
    await open(page);
    await tool(page, '抽選');
    await fillRoster(page);
    await expect(page.locator('.roster .count')).toHaveText('8 人');
    await page.getByLabel('当選人数').fill('3');
    await page.getByLabel('当選人数').blur();
    await page.getByLabel('補欠の人数').fill('1');
    await page.getByLabel('補欠の人数').blur();
    await page.getByRole('button', { name: '抽選する' }).click();
    for (let i = 1; i <= 4; i++) {
      await page.getByRole('button', { name: new RegExp(`(発表する|次を発表)（${i}/4）`) }).click();
      await expect(page.getByTestId('chusen-list').locator('li')).toHaveCount(i);
    }
    const items = await page.getByTestId('chusen-list').locator('li').allTextContents();
    expect(items[3]).toMatch(/^補欠 1/);
    const names = items.map((t) => t.replace(/^(当選 \d|補欠 1)/, ''));
    expect(new Set(names).size).toBe(4);
    for (const n of names) expect(NAMES).toContain(n);
    // 次の抽選では当選済み 3 人を除く
    await expect(page.getByText('当選済み 3 人（この端末に記録）')).toBeVisible();
    await expect(page.locator('.stage-meta')).toContainText('候補 5 人');
    await page.getByRole('button', { name: 'もう一度抽選する' }).click();
    await page.getByRole('button', { name: '残りをまとめて発表' }).click();
    const items2 = await page.getByTestId('chusen-list').locator('li').allTextContents();
    const winners1 = names.slice(0, 3);
    for (const t of items2.slice(0, 3)) for (const w of winners1) expect(t.endsWith(w)).toBe(false);
    await page.getByRole('button', { name: '当選済みをリセット' }).click();
    await expect(page.locator('.stage-meta')).toContainText('候補 8 人');
  });

  test('景品ごとの抽選（下の賞から発表）と、まとめて発表・記録', async ({ page }) => {
    await open(page);
    await tool(page, '抽選');
    await fillRoster(page);
    await page.getByLabel('景品ごとに抽選する').check();
    await page.getByLabel('景品（1 行に 1 つ。「x2」で 2 人）').fill('1等 旅行券 x1\n2等 お米 x2');
    await page.getByLabel('まとめて').check();
    await page.getByRole('button', { name: '抽選する' }).click();
    const list = page.getByTestId('chusen-list').locator('li');
    await expect(list).toHaveCount(3);
    // 下の賞（2 等）から
    await expect(list.nth(0)).toContainText('2等 お米');
    await expect(list.nth(2)).toContainText('1等 旅行券');
    await page.getByRole('button', { name: '抽選の記録を保存' }).click();
    const rec = page.getByTestId('record-text');
    await expect(rec).toContainText('景品 2 種・計 3 人');
    await expect(rec).toContainText(/1等 旅行券: (佐藤|鈴木|高橋|田中|伊藤|渡辺|山本|中村)/);
  });

  test('人数が足りないとき・名簿が空のときは知らせる', async ({ page }) => {
    await open(page);
    await tool(page, '抽選');
    await page.getByRole('button', { name: '抽選する' }).click();
    await expect(page.getByRole('status').filter({ hasText: '名簿に名前を入れてください' })).toBeVisible();
    await fillRoster(page, '佐藤\n鈴木');
    await page.getByLabel('当選人数').fill('5');
    await page.getByLabel('当選人数').blur();
    await page.getByRole('button', { name: '抽選する' }).click();
    await expect(page.getByRole('status').filter({ hasText: '2 人しかいません' })).toBeVisible();
  });

  test('同じ名前・CSV ファイルの読み込み・名簿の保存と呼び出し', async ({ page }) => {
    await open(page);
    await tool(page, '抽選');
    await fillRoster(page, '佐藤\n佐藤\n鈴木');
    await expect(page.getByText('同じ名前が 1 件あります')).toBeVisible();
    await page.locator('input[type=file]').setInputFiles({ name: 'meibo.csv', mimeType: 'text/csv', buffer: Buffer.from('名前,性別\n田中,男\n伊藤,女\n') });
    await expect(page.getByLabel('名簿（1 行に 1 人）')).toHaveValue('名前,性別\n田中,男\n伊藤,女\n');
    await expect(page.locator('.roster .count')).toHaveText('2 人');
    await page.getByRole('button', { name: '名簿を保存' }).click();
    await page.getByLabel('保存する名前').fill('3年1組');
    await page.getByRole('button', { name: '保存する', exact: true }).click();
    await fillRoster(page, 'X');
    await page.getByLabel('保存した名簿').selectOption('3年1組');
    await page.getByRole('button', { name: '読み込む', exact: true }).click();
    await expect(page.locator('.roster .count')).toHaveText('2 人');
    // ほかのツールでも同じ名簿
    await tool(page, '順番決め');
    await expect(page.locator('.roster .count')).toHaveText('2 人');
  });
});

test.describe('チーム分け', () => {
  test('男女・経験者を均等に、一緒にしたくない組み合わせとリーダー', async ({ page }) => {
    await open(page);
    await tool(page, 'チーム分け');
    await fillRoster(page);
    await page.getByRole('spinbutton', { name: 'チーム数' }).fill('2');
    await page.getByRole('spinbutton', { name: 'チーム数' }).blur();
    await page.getByLabel('リーダー（各チームに 1 人ずつ。任意）').fill('佐藤、鈴木');
    await page.getByLabel('一緒にしたくない組み合わせ（任意）').fill('高橋-山本\n田中-中村');
    for (let rep = 0; rep < 5; rep++) {
      await page.getByRole('button', { name: /チームに分ける|もう一度分ける/ }).click();
      const teams = page.getByTestId('teams').locator('.team');
      await expect(teams).toHaveCount(2);
      const members = await Promise.all([0, 1].map(async (i) => (await teams.nth(i).locator('li').allTextContents()).map((t) => t.replace(/[★]|女|男|経験/g, '').trim())));
      expect(members.flat().sort()).toEqual([...NAMES].sort());
      expect(members[0]).toHaveLength(4);
      // リーダーは別々・先頭
      expect([members[0][0], members[1][0]].sort()).toEqual(['佐藤', '鈴木']);
      const same = (a: string, b: string) => members.some((m) => m.includes(a) && m.includes(b));
      expect(same('高橋', '山本')).toBe(false);
      expect(same('田中', '中村')).toBe(false);
      // 女 4・男 4 → 2 人ずつ、経験者 4 → 2 人ずつ
      for (const t of [0, 1]) await expect(teams.nth(t).locator('.team-sum')).toHaveText('女 2・男 2・経験 2');
    }
    await expect(page.getByRole('button', { name: '抽選の記録を保存' })).toBeVisible();
  });

  test('1 チームの人数で分ける・できない条件はエラー', async ({ page }) => {
    await open(page);
    await tool(page, 'チーム分け');
    await fillRoster(page);
    await page.getByLabel('1 チームの人数で').check();
    await page.getByLabel('1 チームの人数（目安）').fill('3');
    await page.getByLabel('1 チームの人数（目安）').blur();
    await expect(page.getByText('3 チームになります')).toBeVisible();
    await pressSpace(page);
    await expect(page.getByTestId('teams').locator('.team')).toHaveCount(3);
    await page.getByLabel('チーム数で').check();
    await page.getByRole('spinbutton', { name: 'チーム数' }).fill('2');
    await page.getByRole('spinbutton', { name: 'チーム数' }).blur();
    await page.getByLabel('リーダー（各チームに 1 人ずつ。任意）').fill('佐藤、鈴木、高橋');
    await page.getByRole('button', { name: /分ける/ }).click();
    await expect(page.getByRole('alert')).toContainText('リーダーが 3 人');
  });
});

test.describe('あみだくじ', () => {
  test('横線を自動で引き、たどって結果へ。全員の結果は 1 対 1', async ({ page }) => {
    await open(page);
    await tool(page, 'あみだくじ');
    await fillRoster(page, '佐藤\n鈴木\n高橋\n田中');
    await page.getByLabel('結果（1 行に 1 つ。任意）').fill('当たり\n掃除');
    await page.getByRole('button', { name: 'あみだくじを作る' }).click();
    await expect(page.locator('.amida-res')).toHaveText(['？', '？', '？', '？']);
    const before = await page.locator('.amida-svg line').count();
    await page.getByRole('button', { name: '横線を 1 本足す' }).click();
    expect(await page.locator('.amida-svg line').count()).toBeGreaterThanOrEqual(before);
    await page.getByRole('button', { name: '佐藤のくじをたどる' }).click();
    await expect(page.locator('.amida-path')).toHaveCount(1);
    await expect(page.getByTestId('amida-current')).toContainText('佐藤');
    await expect(page.getByRole('button', { name: '横線を 1 本足す' })).toHaveCount(0);
    await page.getByRole('button', { name: '全員の結果を見る' }).click();
    const rows = page.getByTestId('amida-table').locator('tbody tr');
    await expect(rows).toHaveCount(4);
    const res = await rows.locator('td').allTextContents();
    expect([...res].sort()).toEqual(['はずれ', 'はずれ', '当たり', '掃除'].sort());
    await expect(page.locator('.amida-res.open')).toHaveCount(4);
    await page.getByRole('button', { name: '抽選の記録を保存' }).click();
    await expect(page.getByTestId('record-text')).toContainText('佐藤 → ');
  });
});

test.describe('順番決め・席替え', () => {
  test('順番決め: 全員が 1 回ずつ。1 人ずつ発表', async ({ page }) => {
    await open(page);
    await tool(page, '順番決め');
    await fillRoster(page);
    await page.getByRole('button', { name: '順番を決める' }).click();
    const order = await page.getByTestId('order').locator('.order-name').allTextContents();
    expect([...order].sort()).toEqual([...NAMES].sort());
    await page.getByLabel('1 番から 1 人ずつ').check();
    await page.getByRole('button', { name: 'もう一度決める' }).click();
    await page.getByRole('button', { name: '1 番目を発表' }).click();
    await page.getByRole('button', { name: '2 番目を発表' }).click();
    await expect(page.getByTestId('order').locator('li')).toHaveCount(2);
    await page.getByRole('button', { name: '残りをまとめて発表' }).click();
    await expect(page.getByTestId('order').locator('li')).toHaveCount(8);
  });

  test('席替え: 使わない席・前の席の希望・教卓の向き', async ({ page }) => {
    await open(page);
    await tool(page, '席替え');
    await fillRoster(page);
    await page.getByLabel('行（前から後ろ）').fill('3');
    await page.getByLabel('行（前から後ろ）').blur();
    await page.getByLabel('列（左から右）').fill('3');
    await page.getByLabel('列（左から右）').blur();
    await page.getByRole('button', { name: '1 行目 2 列目（使う）' }).click();
    await expect(page.getByRole('button', { name: '1 行目 2 列目（使わない）' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('席 8 ／ 8 人')).toBeVisible();
    await page.getByLabel('前の席にしたい人（任意）').fill('中村');
    await page.getByRole('button', { name: '席替えする' }).click();
    const cells = page.getByTestId('seat-map').locator('.seat');
    await expect(cells).toHaveCount(9);
    const texts = await cells.allTextContents();
    expect(texts[1]).toBe('');
    expect(texts.filter(Boolean).sort()).toEqual([...NAMES].sort());
    expect(texts.slice(0, 6)).toContain('中村');
    await expect(page.locator('.desk')).toBeVisible();
    // 先生から見た向き: 教卓が下に
    await page.getByLabel('教卓を下に（先生から）').check();
    expect(await page.evaluate(() => document.querySelector('.desk')?.previousElementSibling?.classList.contains('seat-grid'))).toBe(true);
  });
});

test.describe('ビンゴ・サイコロ', () => {
  test('ビンゴ: 番号は重複せず、一覧に色がつく。戻す・カード作成', async ({ page }) => {
    await open(page);
    await tool(page, 'ビンゴ');
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) {
      await page.getByRole('button', { name: '番号を引く' }).click();
      await expect(page.locator('.stage-meta')).toHaveText(`${i + 1} / 75 個`);
      seen.add((await page.getByTestId('bingo-last').locator('.ball-num').textContent())!);
    }
    expect(seen.size).toBe(10);
    await expect(page.locator('.bingo-board td.hit')).toHaveCount(10);
    await page.getByRole('button', { name: '1 つ戻す' }).click();
    await expect(page.locator('.bingo-board td.hit')).toHaveCount(9);
    await page.waitForTimeout(400);
    await page.reload();
    await expect(page.locator('.bingo-board td.hit')).toHaveCount(9);
    await page.getByText('ビンゴカードを作る・印刷する').click();
    await page.getByLabel('枚数').fill('3');
    await page.getByLabel('枚数').blur();
    await page.getByRole('button', { name: 'カードを作る' }).click();
    await expect(page.locator('.bingo-card')).toHaveCount(3);
    await expect(page.locator('.bingo-card td.free')).toHaveCount(3);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'リセット（新しいゲーム）' }).click();
    await expect(page.locator('.bingo-board td.hit')).toHaveCount(0);
  });

  test('サイコロ・コイン・数字（重複なし・エラー）', async ({ page }) => {
    await open(page);
    await tool(page, 'サイコロ・数字');
    await page.getByLabel('サイコロの数').fill('3');
    await page.getByLabel('サイコロの数').blur();
    await page.getByRole('button', { name: '振る' }).click();
    await expect(page.getByTestId('dice-out').locator('.die')).toHaveCount(3);
    await expect(page.getByTestId('dice-out')).toContainText('合計');
    await page.getByLabel('面の数').selectOption('20');
    await pressSpace(page);
    await expect(page.locator('.die-num')).toHaveCount(3);
    await page.getByRole('radio', { name: 'コイン' }).check();
    await page.getByLabel('コインの数').fill('10');
    await page.getByLabel('コインの数').blur();
    await page.getByRole('button', { name: '投げる' }).click();
    await expect(page.locator('.coin')).toHaveCount(10);
    await page.getByRole('radio', { name: '数字' }).check();
    await page.getByLabel('最小').fill('1');
    await page.getByLabel('最大').fill('5');
    await page.getByLabel('最大').blur();
    await page.getByLabel('個数').fill('5');
    await page.getByLabel('個数').blur();
    await page.getByLabel('小さい順に並べる').check();
    await page.getByRole('button', { name: '出す' }).click();
    await expect(page.locator('.num-out span')).toHaveText(['1', '2', '3', '4', '5']);
    await page.getByLabel('個数').fill('6');
    await page.getByLabel('個数').blur();
    await page.getByRole('button', { name: '出す' }).click();
    await expect(page.getByRole('alert')).toContainText('5 個まで');
  });
});

test.describe('全体の操作', () => {
  test('全画面（プロジェクター表示）・キーボード操作・ダークモード・効果音の切り替え', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: /^⛶? ?全画面$/ }).click();
    await expect(page.locator('body')).toHaveClass(/projector/);
    await expect(page.locator('.tool-settings')).toBeHidden();
    await expect(page.locator('.tabs')).toBeHidden();
    await expect(page.locator('.wheel')).toBeVisible();
    await page.keyboard.press(' ');
    await expect(page.getByTestId('roulette-result').locator('.big-name')).toBeVisible();
    await page.getByRole('button', { name: '全画面を終わる（Esc）' }).click();
    await expect(page.locator('body')).not.toHaveClass(/projector/);
    // キーボード: F で全画面、Esc で戻る、数字でツール切り替え、? で一覧
    await page.locator('.stage .card-h').click();
    await page.keyboard.press('f');
    await expect(page.locator('body')).toHaveClass(/projector/);
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveClass(/projector/);
    await page.keyboard.press('3');
    await expect(page.getByRole('tab', { name: 'チーム分け' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
    await page.keyboard.press('Escape');
    // タブは矢印キーで移動
    await page.getByRole('tab', { name: 'チーム分け' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'あみだくじ' })).toBeFocused();
    await expect(page.getByRole('tab', { name: 'あみだくじ' })).toHaveAttribute('aria-selected', 'true');
    // 入力中は数字キーで切り替わらない
    await page.getByLabel('名簿（1 行に 1 人）').press('1');
    await expect(page.getByRole('tab', { name: 'あみだくじ' })).toHaveAttribute('aria-selected', 'true');
    // ダークモード
    await page.getByRole('button', { name: /表示: 自動/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: /表示: ライト/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    // 効果音
    const snd = page.getByRole('button', { name: /音オン/ });
    await snd.click();
    await expect(page.getByRole('button', { name: /音オフ/ })).toHaveAttribute('aria-pressed', 'false');
    // 前回のツールで開く
    await page.reload();
    await expect(page.getByRole('tab', { name: 'あみだくじ' })).toHaveAttribute('aria-selected', 'true');
  });

  test('抽選の記録の一覧から開ける・消せる', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: '回す' }).click();
    await expect(page.getByTestId('roulette-result').locator('.big-name')).toBeVisible();
    await tool(page, '順番決め');
    await fillRoster(page, ROSTER);
    await page.getByRole('button', { name: '順番を決める' }).click();
    await page.locator('#history summary').click();
    const items = page.locator('.history-item');
    await expect(items).toHaveCount(2);
    await expect(items.first()).toContainText('順番決め');
    await items.nth(1).click();
    await expect(page.getByTestId('record-text')).toContainText('ルーレット');
    await page.getByRole('button', { name: '閉じる' }).click();
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: '記録をすべて消す' }).click();
    await expect(page.locator('.history-item')).toHaveCount(0);
  });
});
