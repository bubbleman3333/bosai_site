import { expect, test } from '@playwright/test';
import { allowClipboard, open, results, resultsMatching } from './helpers.ts';

test.describe('パスワード生成', () => {
  test('初期状態で 5 個作られ、コピーするとクリップボードに入る', async ({ page, context }) => {
    await allowClipboard(context);
    await open(page);
    const list = await results(page);
    expect(list).toHaveLength(5);
    for (const pw of list) {
      expect(pw).toHaveLength(16);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/\d/);
    }
    await page.getByRole('button', { name: '1 番目のパスワードをコピー' }).click();
    await expect(page.getByRole('status')).toContainText('パスワードをコピーしました');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(list[0]);
    await expect(page.locator('#pw-meter')).toContainText('とても強い');
  });

  test('条件の変更（長さ・記号なし・紛らわしい文字・先頭英字・作る数）と、もう一度作る', async ({ page }) => {
    await open(page);
    await page.getByLabel('長さ', { exact: true }).fill('24');
    await page.getByLabel('長さ', { exact: true }).press('Tab');
    await page.getByLabel('記号', { exact: true }).uncheck();
    await page.getByLabel('紛らわしい文字を除く').check();
    await page.getByLabel('先頭を英字にする').check();
    await page.getByLabel('作る数').fill('20');
    await page.getByLabel('作る数').press('Tab');
    const list = await resultsMatching(page, /^[A-Za-z][A-Za-z0-9]{23}$/, 20);
    for (const pw of list) {
      expect(pw).not.toMatch(/[0Oo1lI]/);
    }
    await page.getByRole('button', { name: 'もう一度作る' }).click();
    await expect.poll(() => results(page)).not.toEqual(list);
    // Alt+N でも作り直す
    const before = await results(page);
    await page.keyboard.press('Alt+n');
    await expect.poll(() => results(page)).not.toEqual(before);
  });

  test('記号を選べる・サイトの条件の例・矛盾した条件はエラー', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: '- と _ だけ' }).click();
    await expect(page.getByRole('button', { name: '記号 -' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: '記号 !' })).toHaveAttribute('aria-pressed', 'false');
    await resultsMatching(page, /^[A-Za-z0-9_-]+$/);
    await page.getByLabel('サイトの条件の例').selectOption('wifi');
    await resultsMatching(page, /^[A-Za-z0-9]{20}$/);
    for (const k of ['英大文字（A〜Z）', '英小文字（a〜z）', '数字（0〜9）']) await page.getByLabel(k).uncheck();
    await expect(page.getByRole('alert')).toContainText('1 つ以上');
    await expect(page.getByTestId('result')).toHaveCount(0);
  });

  test('伏せ字・テキスト保存・印刷用カード', async ({ page }) => {
    await open(page);
    const first = (await results(page))[0];
    await page.getByLabel('伏せ字で表示').check();
    await expect(page.getByTestId('result').first()).not.toContainText(first);
    const dl = page.waitForEvent('download');
    await page.getByRole('button', { name: 'テキストで保存' }).click();
    expect((await dl).suggestedFilename()).toBe('passwords.txt');
    await page.getByRole('button', { name: '印刷用カード' }).click();
    const dlg = page.getByRole('dialog', { name: '印刷用のパスワードカード' });
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('.pc-pw').first()).toHaveText(first);
    await page.evaluate(() => (window.print = () => document.body.setAttribute('data-printed', '1')));
    await dlg.getByRole('button', { name: '印刷する' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-printed', '1');
    await page.keyboard.press('Escape');
    await expect(dlg).toBeHidden();
  });

  test('一括生成のランディングは 100 個・各文字種を含む', async ({ page }) => {
    await open(page, 'password-tairyou/');
    const list = await results(page);
    expect(list).toHaveLength(100);
    expect(new Set(list).size).toBe(100);
    for (const pw of list) expect(pw).toMatch(/^[A-Za-z]/);
  });
});

test.describe('パスフレーズ・PIN・ランダム文字列・ID', () => {
  test('パスフレーズ: 単語数と区切り、数字を足す', async ({ page }) => {
    await open(page, 'oboeyasui/');
    await expect(page.getByRole('tab', { name: 'パスフレーズ' })).toHaveAttribute('aria-selected', 'true');
    await page.getByLabel('単語の数').fill('6');
    await page.getByLabel('単語の数').press('Tab');
    await page.getByLabel('区切り').selectOption('.');
    await page.getByLabel('数字を足す').check();
    await resultsMatching(page, /^([a-z]+\d*\.){5}[a-z]+\d*$/);
    for (const p of await results(page)) expect(p).toMatch(/\d/);
  });

  test('PIN: 桁数を選べて、連番・ゾロ目を含まない', async ({ page }) => {
    await open(page, 'pin/');
    await page.getByRole('radio', { name: '6 桁' }).click();
    await page.getByLabel('作る数').fill('50');
    await page.getByLabel('作る数').press('Tab');
    const list = await resultsMatching(page, /^\d{6}$/, 50);
    for (const p of list) {
      expect(p).not.toMatch(/(\d)\1\1|012|123|234|345|456|567|678|789|987|876|765|654|543|432|321|210/);
    }
  });

  test('ランダム文字列・API キー', async ({ page }) => {
    await open(page, 'api-key/');
    for (const v of await results(page)) expect(v).toMatch(/^[0-9a-f]{64}$/);
    await page.getByRole('button', { name: /トークン（URL セーフ/ }).click();
    await resultsMatching(page, /^[A-Za-z0-9_-]{43}$/);
    await page.getByLabel('文字の種類').selectOption('custom');
    await page.getByLabel('使う文字').fill('XY');
    await resultsMatching(page, /^[XY]+$/);
  });

  test('UUID v4・v7・ULID と読み取り', async ({ page }) => {
    await open(page, 'uuid/');
    for (const v of await results(page)) expect(v).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    await page.getByRole('radio', { name: 'UUID v7（時刻順）' }).click();
    const v7 = await resultsMatching(page, /^[0-9a-f]{8}-[0-9a-f]{4}-7/);
    expect([...v7].sort()).toEqual(v7);
    await page.getByLabel(/UUID・ULID を読み取る/).fill(v7[0]);
    await expect(page.locator('.probe')).toContainText('UUID バージョン 7');
    await page.getByLabel('大文字').check();
    await page.getByLabel('ハイフンあり').uncheck();
    await resultsMatching(page, /^[0-9A-F]{32}$/);
    await page.getByRole('radio', { name: 'ULID' }).click();
    const u = await resultsMatching(page, /^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect([...u].sort()).toEqual(u);
    await page.getByLabel(/UUID・ULID を読み取る/).fill(u[0]);
    await expect(page.locator('.probe')).toContainText('ULID・作成時刻');
  });
});

test.describe('強度チェック', () => {
  test('入力すると判定・パターン・時間の目安が出る。送信しない旨を大きく表示', async ({ page }) => {
    await open(page, 'password-check/');
    await expect(page.getByText('入力したパスワードは送信しません・保存しません。')).toBeVisible();
    const input = page.getByLabel('調べるパスワード');
    await expect(input).toHaveAttribute('type', 'password');
    await input.fill('P@ssw0rd2024');
    await expect(page.locator('#ck-meter')).toContainText('とても弱い');
    await expect(page.locator('.patterns')).toContainText('よく使われる言葉');
    await expect(page.locator('.patterns')).toContainText('西暦');
    await expect(page.getByTestId('crack-offline-fast')).toContainText('一瞬');
    await expect(page.locator('.tip-list')).toContainText('ランダム');
    await page.getByRole('button', { name: '表示' }).click();
    await expect(input).toHaveAttribute('type', 'text');
    await input.fill('t9#Qm2!vXz7@Lk4$Wp8&');
    await expect(page.locator('#ck-meter')).toContainText('とても強い');
    await expect(page.getByTestId('ck-len')).toHaveText('20 文字');
    await expect(page.getByTestId('crack-online')).toContainText('年');
    // 入力は保存しない
    const stored = await page.evaluate(() => JSON.stringify(localStorage));
    expect(stored).not.toContain('t9#Qm2');
    expect(stored).not.toContain('P@ssw0rd');
  });
});

test.describe('ハッシュ・ファイル・HMAC・Base64', () => {
  test('文字列のハッシュ（SHA-256・MD5）と照合', async ({ page }) => {
    await open(page, 'sha256/');
    await page.getByLabel('ハッシュを計算する文字列（UTF-8）').fill('abc');
    await expect(page.getByTestId('digest-SHA-256')).toHaveText('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    await expect(page.getByTestId('digest-MD5')).toHaveText('900150983cd24fb0d6963f7d28e17f72');
    await expect(page.locator('tr[data-algo="MD5"]')).toContainText('安全性なし');
    await page.getByLabel(/照合する値/).fill('900150983CD24FB0D6963F7D28E17F72');
    await expect(page.getByTestId('hs-compare-verdict')).toContainText('一致しました（MD5）');
    await page.getByLabel('表示の形式').selectOption('base64');
    await expect(page.getByTestId('digest-SHA-256')).toHaveText('ungWv48Bz+pBQUDeXa4iI7ADYaOWF3qctBD/YfIAFa0=');
  });

  test('ファイルのハッシュ（端末内）とチェックサムの照合', async ({ page }) => {
    await open(page, 'hash-file/');
    await expect(page.getByText('ファイルはアップロードしません。')).toBeVisible();
    await page.locator('#fh-file').setInputFiles({ name: 'hello.txt', mimeType: 'text/plain', buffer: Buffer.from('hello world\n') });
    await expect(page.getByTestId('file-info')).toContainText('hello.txt（12 バイト）');
    const sha = 'a948904f2f0f479b8f8197694b30184b0d2ed1c1cd2a1ec0fb85d299a192a447';
    await expect(page.getByTestId('digest-SHA-256')).toHaveText(sha);
    await expect(page.getByTestId('digest-MD5')).toHaveText('6f5902ac237024bdd0c176cb93063dc4');
    await page.getByLabel(/照合する値/).fill(`${sha}  hello.txt`);
    await expect(page.getByTestId('fh-compare-verdict')).toContainText('一致しました（SHA-256）');
    await page.getByLabel(/照合する値/).fill(sha.replace(/a$/, 'b').replace(/7$/, '8'));
    await expect(page.getByTestId('fh-compare-verdict')).toContainText('一致しません');
  });

  test('HMAC-SHA256（RFC 4231 の例）と 16 進の鍵', async ({ page }) => {
    await open(page, 'hmac/');
    await page.getByLabel('メッセージ（UTF-8）').fill('what do ya want for nothing?');
    await page.getByLabel('秘密鍵').fill('Jefe');
    await expect(page.getByTestId('hmac-out')).toHaveText('5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
    await page.getByLabel('鍵を 16 進で入れる').check();
    await expect(page.getByRole('alert')).toContainText('16 進');
    await page.getByLabel('秘密鍵').fill('4a656665');
    await expect(page.getByTestId('hmac-out')).toHaveText('5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
  });

  test('Base64 のエンコード・デコードと入れかえ・壊れた入力', async ({ page }) => {
    await open(page, 'base64/');
    await page.getByLabel('変換する文字（UTF-8）').fill('こんにちは');
    await expect(page.getByLabel('結果')).toHaveValue('44GT44KT44Gr44Gh44Gv');
    await page.getByRole('button', { name: '⇅ 入れかえる' }).click();
    await expect(page.getByLabel('結果')).toHaveValue('こんにちは');
    await page.getByLabel('Base64 の文字列').fill('abc*');
    await expect(page.getByRole('alert')).toContainText('使えない文字');
  });
});

test.describe('便利機能', () => {
  test('コピー後にクリップボードを消す設定', async ({ page, context }) => {
    await allowClipboard(context);
    await page.clock.install();
    await open(page);
    await page.getByLabel('コピーしたあと、クリップボードを消す').selectOption('15');
    const v = (await results(page))[0];
    await page.getByRole('button', { name: '1 番目のパスワードをコピー' }).click();
    await expect(page.getByRole('status')).toContainText('15 秒後にクリップボードを消します');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(v);
    await page.clock.runFor(16_000);
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('');
  });

  test('生成履歴は既定でオフ（保存しない）。オンにするとコピーしたものだけ端末に残り、オフで消える', async ({ page, context }) => {
    await allowClipboard(context);
    await open(page);
    await page.getByRole('button', { name: '1 番目のパスワードをコピー' }).click();
    expect(await page.evaluate(() => localStorage.getItem('kagi:v1:history'))).toBeNull();
    const v = (await results(page))[1];
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(v);
    await page.getByLabel(/生成履歴を保存する/).check();
    await page.getByRole('button', { name: '2 番目のパスワードをコピー' }).click();
    await expect(page.locator('.history summary')).toContainText('1 件');
    expect(await page.evaluate(() => localStorage.getItem('kagi:v1:history'))).toContain(v);
    await page.reload();
    await expect(page.locator('.history summary')).toContainText('1 件');
    await page.getByLabel(/生成履歴を保存する/).uncheck();
    expect(await page.evaluate(() => localStorage.getItem('kagi:v1:history'))).toBeNull();
  });

  test('キーボード: Alt+数字でツール切りかえ・矢印でタブ移動・? で一覧', async ({ page }) => {
    await open(page);
    await page.keyboard.press('Alt+4');
    await expect(page.getByRole('tab', { name: '強度チェック' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: '強度チェック' })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'UUID・ULID' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Alt+0');
    await expect(page.getByRole('tab', { name: 'Base64' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
  });

  test('ダークモードの切りかえと、条件の保存（再読み込みで残る）', async ({ page }) => {
    await open(page);
    await page.getByLabel('表示（ダークモード）').selectOption('dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByLabel('長さ', { exact: true }).fill('30');
    await page.getByLabel('長さ', { exact: true }).press('Tab');
    await page.waitForTimeout(300);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByLabel('長さ', { exact: true })).toHaveValue('30');
    await resultsMatching(page, /^.{30}$/);
  });
});
