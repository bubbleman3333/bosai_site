import { expect, test, type Page } from '@playwright/test';
import { NOW, SAMPLE, TODAY, data, seed, stored, tab, watchExternal } from './helpers.ts';

let external: string[] = [];
test.beforeEach(async ({ page }) => {
  external = [];
  watchExternal(page, external);
  await page.clock.setFixedTime(NOW);
});
// 入力内容を外部に送らない: すべてのテストで localhost 以外への通信は 0 件
test.afterEach(() => {
  expect(external).toEqual([]);
});

const cardBy = (d: { cards: { front: string }[] }, front: string) => d.cards.find((c) => c.front === front) as unknown as { srs: { due: string; interval: number; ease: number; reps: number; lapses: number }; seen: number; ok: number };

async function startStudy(page: Page, mode: string, opts: { reverse?: boolean; deck?: string; cram?: boolean } = {}) {
  await tab(page, '学習');
  if (opts.deck) await page.locator('#study-deck').selectOption({ label: opts.deck });
  await page.locator(`[data-mode="${mode}"]`).click();
  if (opts.reverse) await page.getByTestId('opt-reverse').check();
  if (opts.cram) await page.getByTestId('opt-cram').check();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('study')).toBeVisible();
}

test('デッキ作成 → 貼り付け（TSV）で一括登録 → 学習（評価で次回日が変わる）→ 記録', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('today-left')).toHaveCount(0);
  await page.locator('#new-deck').fill('英単語テスト');
  await page.getByRole('button', { name: '＋ 作る' }).click();
  await expect(page.getByRole('tab', { name: 'カード' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#cards-deck option:checked')).toHaveText(/英単語テスト/);

  // 1 枚は手で追加
  await page.getByTestId('add-front').fill('apple');
  await page.getByTestId('add-back').fill('りんご');
  await page.getByTestId('add-submit').click();
  await expect(page.getByTestId('card-list').locator('li')).toHaveCount(1);
  // 同じ表を入れると重複の注意
  await page.getByTestId('add-front').fill('Apple');
  await expect(page.getByText('同じ表のカードがこのデッキにあります')).toBeVisible();
  await page.getByTestId('add-front').fill('');

  // Excel からのコピー（見出し・タブ・セル内改行・重複）
  await page.locator('#import summary').click();
  await page.getByTestId('import-text').fill('表\t裏\tメモ\napple\tりんご\t\nbook\t本\tThis book is easy.\n"run\nfast"\t速く走る\t\nlibrary\t図書館\t');
  await page.getByTestId('import-preview').click();
  await expect(page.getByTestId('import-summary')).toContainText('4 行を読みました。取り込む: 3 枚（重複 1 枚は外しています）');
  await page.getByTestId('import-go').click();
  await expect(page.getByTestId('card-list').locator('li')).toHaveCount(4);
  let d = await stored(page);
  expect(d.cards.map((c: { front: string }) => c.front)).toEqual(['apple', 'book', 'run\nfast', 'library']);
  expect(cardBy(d, 'book')).toMatchObject({ srs: { due: '' } });

  // 学習: めくる → 評価
  await startStudy(page, 'flip');
  await expect(page.getByTestId('study-pos')).toHaveText('1 / 4');
  await expect(page.getByTestId('face-q')).toHaveText('apple');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('face-a')).toContainText('りんご');
  // 次の間隔の目安がボタンに出る
  await expect(page.locator('[data-rate="4"]')).toContainText('4日後');
  await page.keyboard.press('3');
  await expect(page.getByTestId('last-result')).toHaveText('普通: 次の復習は 明日（12/12）');
  d = await stored(page);
  expect(cardBy(d, 'apple').srs).toMatchObject({ due: '2026-12-12', interval: 1, reps: 1 });

  await page.getByTestId('flash').click();
  await page.locator('[data-rate="4"]').click();
  await expect(page.getByTestId('last-result')).toContainText('4日後（12/15）');
  d = await stored(page);
  expect(cardBy(d, 'book').srs).toMatchObject({ due: '2026-12-15', interval: 4, ease: 2.65 });

  // もう一度: このあとまた出る（並びが 1 枚増える）
  await page.keyboard.press('Space');
  await page.keyboard.press('1');
  await expect(page.getByTestId('last-result')).toHaveText('もう一度: このあとまた出ます');
  await expect(page.getByTestId('study-pos')).toHaveText('4 / 5');
  // 1 つ戻す
  await page.getByTestId('undo').click();
  await expect(page.getByTestId('study-pos')).toHaveText('3 / 4');
  await page.keyboard.press('Space');
  await page.keyboard.press('1');
  await page.keyboard.press('Space');
  await page.keyboard.press('2');
  await expect(page.getByTestId('face-q')).toHaveText(/run\s*fast/);
  await page.keyboard.press('Space');
  await page.keyboard.press('3');
  await expect(page.getByTestId('done-summary')).toContainText('5 回答・覚えていた 60%');
  d = await stored(page);
  expect(cardBy(d, 'run\nfast').srs).toMatchObject({ due: '2026-12-12', ease: 2.3 });
  expect(cardBy(d, 'library').srs).toMatchObject({ due: '2026-12-12', interval: 1, ease: 2.35 });
  expect(d.log[TODAY]).toEqual({ n: 5, ok: 3, fresh: 4 });

  // 記録
  await tab(page, '記録');
  await expect(page.getByTestId('stat-streak')).toContainText('1');
  await expect(page.getByTestId('stat-goal')).toContainText('5/30');
  await expect(page.getByTestId('stat-acc')).toContainText('60%');
  await expect(page.locator('[data-level="learning"] b')).toHaveText('4');
  await expect(page.getByTestId('forecast').locator('[data-date="2026-12-12"]')).toHaveAttribute('data-n', '3');
  await expect(page.getByTestId('forecast').locator('[data-date="2026-12-15"]')).toHaveAttribute('data-n', '1');
  await expect(page.getByTestId('weak-list').locator('li').first()).toContainText('library');
  // ホーム: 今日の分は終わり、連続 1 日
  await tab(page, 'ホーム');
  await expect(page.getByTestId('streak')).toContainText('1');
  await expect(page.getByTestId('today-left')).toContainText('今日の分は終わりました');
});

test('今日の復習: 期限の来たカードが先、新しいカードは 1 日の上限まで', async ({ page }) => {
  await seed(page, data({ cards: [{ front: 'n1', back: '1' }, { front: 'due', back: 'x', due: '2026-12-09', interval: 2 }, { front: 'n2', back: '2' }, { front: 'later', back: 'y', due: '2026-12-20', interval: 9 }, { front: 'n3', back: '3' }], settings: { newPerDay: 2 } }));
  await page.goto('./');
  await expect(page.getByTestId('today-left')).toHaveText('復習 1 枚・新しいカード 2 枚');
  await page.getByTestId('start-all').click();
  await expect(page.getByTestId('study-pos')).toHaveText('1 / 3');
  await expect(page.getByTestId('face-q')).toHaveText('due');
  await page.keyboard.press('Space');
  // 復習のカード（前回 2 日）: 普通 = 3 日後
  await expect(page.locator('[data-rate="3"]')).toContainText('3日後');
  await page.keyboard.press('3');
  expect(cardBy(await stored(page), 'due').srs).toMatchObject({ due: '2026-12-14', interval: 3, reps: 2 });
  await expect(page.getByTestId('face-q')).toHaveText('n1');
});

test('入力して答える: ゆれの許容・おしい・まちがい、Enter で提案の評価', async ({ page }) => {
  await seed(page, data({ cards: [{ front: 'library', back: '図書館' }, { front: 'りんご', back: 'Apple' }, { front: 'begin；start', back: '始める' }] }));
  await page.goto('./');
  await startStudy(page, 'type', { reverse: true });
  // 裏（図書館）を見て表を入力。1 文字ちがいは「おしい」→ 難しい が提案される
  await expect(page.getByTestId('face-q')).toHaveText('図書館');
  await page.getByTestId('type-in').fill('libraly');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('verdict')).toContainText('おしい');
  await expect(page.locator('[data-rate="2"]')).toHaveClass(/suggest/);
  await page.keyboard.press('Enter');
  expect(cardBy(await stored(page), 'library').srs).toMatchObject({ interval: 1, ease: 2.35 });
  // 全角・大文字・空白のゆれは正解
  await expect(page.getByTestId('face-q')).toHaveText('Apple');
  await page.getByTestId('type-in').fill(' リンゴ ');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('verdict')).toHaveText('正解');
  await page.keyboard.press('Enter');
  // 答えが複数（；）ならどちらでも
  await page.getByTestId('type-in').fill('ＳＴＡＲＴ');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('verdict')).toHaveText('正解');
  await page.locator('[data-rate="4"]').click();
  await expect(page.getByTestId('done-summary')).toBeVisible();
});

test('4 択: 同じデッキから重複のない選択肢、選ぶと正誤と評価の提案', async ({ page }) => {
  await seed(page, data({ cards: [{ front: 'apple', back: 'りんご' }, { front: 'book', back: '本' }, { front: 'dog', back: '犬' }, { front: 'cat', back: 'ねこ' }, { front: 'neko', back: 'ネコ' }, { front: 'sun', back: '太陽' }] }));
  await page.goto('./');
  await startStudy(page, 'choice');
  for (let i = 0; i < 6; i++) {
    await expect(page.getByTestId('ratings')).toHaveCount(0);
    const items = page.getByTestId('choices').locator('button.choice');
    await expect(items).toHaveCount(4);
    const texts = (await items.allTextContents()).map((t) => t.replace(/^\d/, '').trim());
    // ねこ と ネコ は同じ答えとみなして重ねない
    const norm = texts.map((t) => t.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)));
    expect(new Set(norm).size).toBe(4);
    await expect(page.getByTestId('choices').locator('[data-correct]')).toHaveCount(1);
    if (i === 0) {
      // まちがいを選ぶ（キーボードの番号でも選べる）
      const wrong = await items.evaluateAll((els) => els.findIndex((e) => !e.hasAttribute('data-correct')));
      await page.keyboard.press(String(wrong + 1));
      await expect(items.nth(wrong)).toHaveClass(/wrong/);
      await expect(page.getByTestId('choices').locator('.right')).toHaveCount(1);
      await expect(page.locator('[data-rate="1"]')).toHaveClass(/suggest/);
      await page.keyboard.press('Enter');
    } else {
      await page.getByTestId('choices').locator('[data-correct]').click();
      await expect(page.locator('[data-rate="3"]')).toHaveClass(/suggest/);
      await page.keyboard.press('Enter');
    }
  }
  await page.keyboard.press('Space');
});

test('赤シート: {{ }} の穴をタップでひとつずつめくる・ヒント・ふりがなと数式の表示', async ({ page }) => {
  await seed(page, data({ cards: [{ front: '日本の首都は{{東京}}、{{沸騰::ふっとう}}は100℃', back: '' }, { front: '水《みず》の化学式', back: 'H_2O' }] }));
  await page.goto('./');
  await startStudy(page, 'cloze');
  const q = page.getByTestId('face-q');
  await expect(q.locator('button.cloze.hidden')).toHaveCount(2);
  await expect(q).not.toContainText('東京');
  await expect(q.locator('.cloze-hint')).toHaveText('ふっとう');
  await q.locator('button.cloze.hidden').first().click();
  await expect(q.locator('.cloze.open')).toHaveText('東京');
  await expect(page.getByTestId('ratings')).toHaveCount(0);
  await q.locator('button.cloze.hidden').first().click();
  await expect(page.getByTestId('ratings')).toBeVisible();
  await page.keyboard.press('3');
  // 穴のないカードは、答えに赤シートをかぶせる
  await expect(q.locator('ruby rt')).toHaveText('みず');
  await page.getByTestId('sheet').click();
  await expect(page.getByTestId('face-a').locator('sub')).toHaveText('2');
  await page.keyboard.press('3');
  await expect(page.getByTestId('done-summary')).toBeVisible();
});

test('めくるモードの穴埋め・苦手だけ・期限前の練習（予定を変えない）・シャッフル', async ({ page }) => {
  await seed(page, SAMPLE);
  await page.goto('./');
  await tab(page, '学習');
  await page.getByTestId('opt-weak').check();
  await expect(page.getByTestId('study-count')).toContainText('復習 1 枚');
  await page.getByTestId('opt-cram').check();
  await expect(page.getByTestId('study-count')).toHaveText('練習するカード 3 枚');
  await page.getByTestId('opt-shuffle').check();
  await page.getByTestId('start').click();
  const before = await stored(page);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Space');
    await expect(page.locator('[data-rate="1"]')).toContainText('練習');
    await page.keyboard.press('4');
  }
  await expect(page.getByTestId('done-summary')).toContainText('3 回答');
  const after = await stored(page);
  expect(after.cards.map((c: { srs: unknown }) => c.srs)).toEqual(before.cards.map((c: { srs: unknown }) => c.srs));
  expect(after.log[TODAY].n).toBe(3);
  // 穴埋めのカードは、めくるモードでは穴を隠して出す
  await page.getByRole('button', { name: '学習の準備にもどる' }).click();
  await page.locator('#study-deck').selectOption({ label: '理科の用語' });
  await page.getByTestId('opt-weak').uncheck();
  await page.getByTestId('opt-shuffle').uncheck();
  await page.locator('[data-mode="flip"]').click();
  await page.getByTestId('start').click();
  await expect(page.getByTestId('face-q').locator('.cloze.hidden')).toHaveCount(1);
  await page.getByTestId('flash').click();
  await expect(page.getByTestId('face-q').locator('.cloze.open sub')).toHaveText('2');
});

test('スワイプで評価（左 = もう一度・右 = 普通）', async ({ page }) => {
  await seed(page, data({ cards: [{ front: 'a', back: '1' }, { front: 'b', back: '2' }] }));
  await page.goto('./');
  await startStudy(page, 'flip');
  const box = (await page.getByTestId('flash').boundingBox())!;
  const swipe = async (dx: number) => {
    const y = box.y + box.height / 2;
    const x = box.x + box.width / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y);
    await page.mouse.move(x + dx, y);
    await page.mouse.up();
  };
  await swipe(120);
  await expect(page.getByTestId('face-a')).toBeVisible();
  await swipe(120);
  await expect(page.getByTestId('last-result')).toContainText('普通');
  await page.getByTestId('flash').click();
  await swipe(-120);
  await expect(page.getByTestId('last-result')).toHaveText('もう一度: このあとまた出ます');
  const d = await stored(page);
  expect(cardBy(d, 'a').srs.due).toBe('2026-12-12');
  expect(cardBy(d, 'b').srs).toMatchObject({ due: TODAY, interval: 0 });
});

test('読み上げ: 端末の音声（英語は en-US・ふりがなは読み）。自動読み上げ', async ({ page }) => {
  await page.addInitScript(() => {
    const calls: { text: string; lang: string }[] = [];
    (window as unknown as { __speak: typeof calls }).__speak = calls;
    class U {
      text: string;
      lang = '';
      rate = 1;
      voice: unknown = null;
      constructor(t: string) {
        this.text = t;
      }
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: U, configurable: true });
    Object.defineProperty(window, 'speechSynthesis', { value: { speak: (u: U) => calls.push({ text: u.text, lang: u.lang }), cancel: () => {}, getVoices: () => [] }, configurable: true });
  });
  await seed(page, data({ cards: [{ front: 'apple', back: '林檎《りんご》' }] }));
  await page.goto('./');
  await startStudy(page, 'flip');
  await page.getByRole('button', { name: '🔊 読み上げ' }).click();
  await page.keyboard.press('Space');
  await page.keyboard.press('v');
  const calls = await page.evaluate(() => (window as unknown as { __speak: unknown[] }).__speak);
  expect(calls).toEqual([
    { text: 'apple', lang: 'en-US' },
    { text: 'りんご', lang: 'ja-JP' },
  ]);
  await tab(page, '設定');
  await page.getByText('カードを出したとき・めくったときに自動で読み上げる').click();
  expect((await stored(page)).settings.autoSpeak).toBe(true);
});

test('カードの編集（画像・タグ・ふりがな）・削除と元に戻す・重複チェック・CSV の書き出し', async ({ page }) => {
  await seed(page, data({ cards: [{ front: 'apple', back: 'りんご' }, { front: 'book', back: '本' }, { front: 'Apple ', back: 'リンゴ' }] }));
  await page.goto('./');
  await tab(page, 'カード');
  await page.getByTestId('dup-check').click();
  await expect(page.getByTestId('dup-box')).toContainText('1 組');
  await page.getByTestId('dup-remove').click();
  await expect(page.getByTestId('card-list').locator('li')).toHaveCount(2);
  await page.getByTestId('toast').getByRole('button', { name: '元に戻す' }).click();
  await expect(page.getByTestId('card-list').locator('li')).toHaveCount(3);
  await page.getByTestId('dup-remove').click();

  await page.getByRole('button', { name: '編集: book' }).click();
  const dlg = page.getByRole('dialog');
  await dlg.getByTestId('edit-back').fill('本《ほん》');
  await dlg.locator('summary').click();
  await dlg.locator('#edit-tags').fill('名詞 #中1');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await dlg.locator('#edit-img').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png });
  await expect(dlg.locator('.img-prev img')).toBeVisible();
  await dlg.getByTestId('edit-submit').click();
  const d = await stored(page);
  const book = d.cards.find((c: { front: string }) => c.front === 'book');
  expect(book).toMatchObject({ back: '本《ほん》', tags: ['名詞', '中1'] });
  expect(book.img).toMatch(/^data:image\/jpeg;base64,/);
  await expect(page.getByRole('button', { name: '編集: book' }).locator('ruby rt')).toHaveText('ほん');

  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-csv').click()]);
  // ファイル名はデッキ名（この自動テストのブラウザは日本語のファイル名を「download」と返すことがあるので中身で確かめる）
  const csv = await (await import('node:fs/promises')).readFile((await dl.path())!, 'utf8');
  expect(csv.startsWith('﻿表,裏,メモ,タグ,デッキ')).toBe(true);
  expect(csv).toContain('book,本《ほん》,,名詞 中1,英単語');
});

test('CSV ファイル（Shift_JIS・引用符・改行）の取り込み', async ({ page }) => {
  await seed(page, data());
  await page.goto('./');
  await tab(page, 'カード');
  await page.locator('#import summary').click();
  // Shift_JIS の「問題,答え」+ 引用符の中のカンマと改行
  const sjis = Buffer.from([0x96, 0xe2, 0x91, 0xe8, 0x2c, 0x93, 0x9a, 0x82, 0xa6, 0x0d, 0x0a, 0x22, 0x61, 0x2c, 0x62, 0x22, 0x2c, 0x22, 0x31, 0x0a, 0x32, 0x22, 0x0d, 0x0a]);
  await page.getByTestId('import-file').setInputFiles({ name: 'q.csv', mimeType: 'text/csv', buffer: sjis });
  await expect(page.getByTestId('import-summary')).toContainText('1 行を読みました');
  await page.getByTestId('import-go').click();
  const d = await stored(page);
  expect(d.cards[0]).toMatchObject({ front: 'a,b', back: '1\n2' });
});

test('バックアップを書き出して、別の端末（新しいブラウザ）で復元する', async ({ page, browser }) => {
  await seed(page, SAMPLE);
  await page.goto('./');
  await tab(page, '設定');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').click()]);
  expect(dl.suggestedFilename()).toBe(`oboeru-backup-${TODAY}.json`);
  const file = (await dl.path())!;

  const ctx = await browser.newContext({ baseURL: page.url().replace(/[^/]*$/, '') });
  const p2 = await ctx.newPage();
  const ext2: string[] = [];
  watchExternal(p2, ext2);
  await p2.goto('./');
  await p2.getByRole('tab', { name: /設定/ }).click();
  await p2.getByTestId('restore').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from('{"foo":1}') });
  await expect(p2.getByRole('alert')).toContainText('バックアップのファイルではない');
  await p2.getByTestId('restore').setInputFiles(file);
  await expect(p2.getByTestId('toast')).toContainText('デッキ 2・カード 9 枚');
  await expect.poll(() => p2.evaluate(() => JSON.parse(localStorage.getItem('oboeru:v1:data') ?? '{"cards":[]}').cards.length)).toBe(9);
  const d = await p2.evaluate(() => JSON.parse(localStorage.getItem('oboeru:v1:data')!));
  expect(d.log['2026-12-10']).toEqual({ n: 18, ok: 15, fresh: 4 });
  // 再読み込みしても残る
  await p2.reload();
  await expect(p2.getByTestId('deck-list').locator('li')).toHaveCount(2);
  expect(ext2).toEqual([]);
  await ctx.close();
});

test('保存: 学習の途中で閉じても、評価したところまで残る。ダークモードの設定も残る', async ({ page }) => {
  await page.goto('./');
  await page.locator('[data-sample="genso"]').click();
  await page.getByTestId('start-all').click();
  await expect(page.getByTestId('study-pos')).toHaveText('1 / 20');
  await page.keyboard.press('Space');
  await page.keyboard.press('3');
  await page.keyboard.press('Space');
  await page.keyboard.press('4');
  await expect(page.getByTestId('study-pos')).toHaveText('3 / 20');
  await tab(page, '設定');
  await page.locator('[data-theme-btn="dark"]').click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByTestId('today-left')).toHaveText('復習 0 枚・新しいカード 18 枚');
  const d = await stored(page);
  expect(d.cards.filter((c: { srs: { last: string } }) => c.srs.last === TODAY)).toHaveLength(2);
});

test('1 日の上限と目標の設定、デッキの名前の変更と削除（元に戻す）', async ({ page }) => {
  await seed(page, SAMPLE);
  await page.goto('./');
  await tab(page, '設定');
  await page.locator('#set-new').fill('1');
  await page.locator('#set-new').blur();
  await page.locator('#set-goal').fill('5');
  await page.locator('#set-goal').blur();
  await tab(page, 'ホーム');
  await expect(page.getByTestId('today-left')).toHaveText('復習 2 枚・新しいカード 1 枚');
  await tab(page, 'カード');
  await page.getByRole('button', { name: '名前・削除' }).click();
  await page.locator('#deck-name').fill('英単語 改');
  await page.getByRole('button', { name: '名前を保存' }).click();
  await expect(page.locator('#cards-deck option:checked')).toHaveText(/英単語 改/);
  page.once('dialog', (dlg) => dlg.accept());
  await page.getByRole('button', { name: '名前・削除' }).click();
  await page.getByRole('button', { name: 'デッキを削除' }).click();
  expect((await stored(page)).cards).toHaveLength(2);
  await page.getByTestId('toast').getByRole('button', { name: '元に戻す' }).click();
  expect((await stored(page)).cards).toHaveLength(9);
});
