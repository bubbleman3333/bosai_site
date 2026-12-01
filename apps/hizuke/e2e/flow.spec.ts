import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { big, box, fact, open, pick, setDate, tab, toggle } from './helpers.ts';

test.describe('日数計算', () => {
  test('入力→結果・当日を含む・入れかえ・逆向き', async ({ page }) => {
    await open(page);
    await expect(big(page)).toHaveText('あと30日');
    await setDate(page, '終了日', '2027/3/31');
    await expect(big(page)).toHaveText('あと120日');
    await expect(fact(page, '年・月・日')).toContainText('3か月30日');
    await expect(fact(page, '週と日')).toContainText('17週1日');
    await toggle(page, '当日を含む（両端を含む）');
    await expect(big(page)).toHaveText('121日間');
    await page.getByRole('button', { name: '⇅ 入れかえ' }).click();
    await toggle(page, '当日を含む（両端を含む）');
    await expect(big(page)).toHaveText('120日前');
    await expect(fact(page, '営業日（土日祝を除く）')).toContainText(/\d+日/);
  });

  test('日付の入力: 和暦・月日だけ・言葉・矢印キー・不正な日付', async ({ page }) => {
    await open(page);
    await setDate(page, '終了日', 'R8.12.24');
    await expect(big(page)).toHaveText('あと23日');
    await setDate(page, '終了日', '1225');
    await expect(big(page)).toHaveText('あと24日');
    await setDate(page, '終了日', '明日');
    await expect(big(page)).toHaveText('あと1日');
    const end = box(page, '終了日');
    await end.focus();
    await page.keyboard.press('ArrowUp');
    await expect(big(page)).toHaveText('あと2日');
    await page.keyboard.press('Shift+ArrowUp');
    await expect(big(page)).toHaveText('あと9日');
    await page.keyboard.press('PageUp');
    await expect(end).toHaveValue('2027/01/10');
    await page.getByRole('button', { name: '終了日を 1 日前へ' }).click();
    await expect(end).toHaveValue('2027/01/09');
    await end.fill('2026/2/30');
    await expect(page.getByRole('alert')).toContainText('という日付はありません');
    await expect(end).toHaveAttribute('aria-invalid', 'true');
    await end.fill('2026/12/25');
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.locator('#nissu-b-info')).toContainText('金曜日');
  });

  test('候補ボタン（大みそか・年度末）', async ({ page }) => {
    await open(page);
    await page.getByRole('group', { name: '終了日の候補' }).getByRole('button', { name: '年度末（3/31）' }).click();
    await expect(box(page, '終了日')).toHaveValue('2027/03/31');
    await page.getByRole('group', { name: '開始日の候補' }).getByRole('button', { name: '今年の元日' }).click();
    await expect(big(page)).toHaveText('454日');
    await expect(page.locator('.result-sub').first()).toContainText('両端を含めると 455 日間');
  });
});

test.describe('共有 URL・履歴・コピー', () => {
  test('URL に状態が入り、開き直すと同じ結果', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page);
    await setDate(page, '終了日', '2027/1/1');
    await toggle(page, '当日を含む（両端を含む）');
    await expect(page).toHaveURL(/t=nissu/);
    await expect(page).toHaveURL(/b=2027-01-01/);
    await expect(page).toHaveURL(/inc=1/);
    await page.getByRole('button', { name: /URL をコピー/ }).click();
    await expect(page.getByRole('status').filter({ hasText: 'URL をコピーしました' })).toBeVisible();
    const url = await page.evaluate(() => navigator.clipboard.readText());
    expect(url).toContain('/bosai_site/hizuke/?t=nissu');
    const page2 = await context.newPage();
    await page2.clock.setFixedTime(new Date('2026-12-05T10:00:00+09:00'));
    await page2.goto(url);
    await expect(big(page2)).toHaveText('32日間');
  });

  test('別のツールの共有 URL（ランディングページでも）', async ({ page }) => {
    await open(page, 'nissu/?t=wareki&q=S64.1.8');
    await expect(page.getByRole('tab', { name: '和暦⇔西暦' })).toHaveAttribute('aria-selected', 'true');
    await expect(big(page)).toHaveText('1989年1月8日（日）');
  });

  test('結果のコピーと履歴（残る・開き直せる・消せる）', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page, 'nanichigo/');
    await page.getByRole('button', { name: 'コピー', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: '結果をコピーしました' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('2026年12月1日（火）の100日後は 2027年3月11日（木）');
    await box(page, '日数・期間').fill('30');
    await page.getByRole('button', { name: '履歴に残す' }).click();
    await page.reload();
    await page.getByRole('button', { name: /^履歴（/ }).click();
    const dialog = page.getByRole('dialog', { name: '計算履歴' });
    await expect(dialog.locator('.history-item')).toHaveCount(2);
    await expect(dialog.locator('.history-item').first()).toContainText('30日後は 2026年12月31日');
    await dialog.locator('.history-item').nth(1).click();
    await expect(dialog).toBeHidden();
    await expect(big(page)).toHaveText('2027年3月11日（木）');
    await page.keyboard.press('Alt+KeyH');
    await page.getByRole('button', { name: '履歴をすべて消す' }).click();
    await expect(page.getByRole('dialog').getByText('まだありません')).toBeVisible();
  });

  test('戻るボタン・リセット', async ({ page }) => {
    await open(page, 'nanichigo/');
    await box(page, '日数・期間').fill('7');
    await expect(big(page)).toHaveText('2026年12月8日（火）');
    await page.getByRole('button', { name: /リセット/ }).click();
    await expect(big(page)).toHaveText('2027年3月11日（木）');
  });
});

test.describe('何日後・何日前', () => {
  test('100 日後・月末の扱い・基準日を 1 日目・営業日・前', async ({ page }) => {
    await open(page, 'nanichigo/');
    await expect(big(page)).toHaveText('2027年3月11日（木）');
    await setDate(page, '基準日', '2026/1/31');
    await box(page, '日数・期間').fill('1');
    await pick(page, 'か月');
    await expect(big(page)).toHaveText('2026年2月28日（土）');
    await expect(page.getByText('月末にしました')).toBeVisible();
    await setDate(page, '基準日', '2026/12/1');
    await pick(page, '日');
    await box(page, '日数・期間').fill('100');
    await toggle(page, '基準日を 1 日目に数える');
    await expect(big(page)).toHaveText('2027年3月10日（水）');
    await toggle(page, '基準日を 1 日目に数える');
    await toggle(page, '営業日で数える（土日祝を除く）');
    await box(page, '日数・期間').fill('5');
    await expect(big(page)).toHaveText('2026年12月8日（火）');
    await toggle(page, '営業日で数える（土日祝を除く）');
    await pick(page, '前');
    await box(page, '日数・期間').fill('30');
    await expect(big(page)).toHaveText('2026年11月1日（日）');
    await page.getByRole('group', { name: 'よく使う日数' }).getByRole('button', { name: '1年前' }).click();
    await expect(big(page)).toHaveText('2025年12月1日（月）');
  });

  test('一覧表と、− ＋ ボタン', async ({ page }) => {
    await open(page, 'nanichigo/');
    await expect(page.locator('.quick-table tr').filter({ hasText: '1000日後' })).toContainText('2029年8月27日');
    await page.getByRole('button', { name: '日数・期間を増やす' }).click();
    await expect(big(page)).toHaveText('2027年3月12日（金）');
  });
});

test.describe('営業日', () => {
  test('○営業日後（GW をまたぐ）・会社の休み・URL に設定が入る', async ({ page }) => {
    await open(page, 'eigyoubi/');
    await setDate(page, '基準日', '2026/4/30');
    await expect(big(page)).toHaveText('2026年5月12日（火）');
    await page.getByText('期間中の祝日・会社の休み').click();
    await expect(page.locator('.mini-list')).toContainText('2026年5月6日（水） 振替休日');
    await setDate(page, '基準日', '2026/12/25');
    await box(page, '営業日数').fill('3');
    await expect(big(page)).toHaveText('2026年12月30日（水）');
    await page.locator('.biz-settings summary').click();
    await page.getByRole('button', { name: '年末年始（12/29〜1/3）' }).click();
    await expect(big(page)).toHaveText('2027年1月5日（火）');
    await expect(page).toHaveURL(/bz=/);
    await page.reload();
    await expect(big(page)).toHaveText('2027年1月5日（火）');
  });

  test('営業日数を数える・定休日・独自の休み', async ({ page }) => {
    await open(page, 'eigyoubi/');
    await pick(page, '営業日数を数える');
    await expect(big(page)).toHaveText('23営業日');
    await expect(fact(page, '12月の最終営業日')).toContainText('2026年12月31日（木）');
    await page.locator('.biz-settings summary').click();
    await page.locator('.wd-opt', { hasText: '水' }).click();
    await expect(big(page)).toHaveText('18営業日');
    await setDate(page, '休みの日を追加', '2026/12/25');
    await box(page, '名前（任意）').fill('創立記念日');
    await page.getByRole('button', { name: '追加', exact: true }).click();
    await expect(big(page)).toHaveText('17営業日');
    await expect(page.locator('.closed-list')).toContainText('創立記念日');
    await page.getByRole('button', { name: '創立記念日を削除' }).click();
    await expect(big(page)).toHaveText('18営業日');
  });
});

test.describe('期限・締め切り', () => {
  test('14 日以内・休みなら翌営業日・プリセット・カウントダウン', async ({ page }) => {
    await open(page, 'kigen/');
    await expect(big(page)).toHaveText('2026年12月15日（火）');
    await expect(page.getByTestId('countdown')).toHaveText('あと14日');
    await setDate(page, /^起算日/, '2026/12/6');
    await expect(big(page)).toHaveText('2026年12月20日（日）');
    await pick(page, '翌営業日');
    await expect(big(page)).toHaveText('2026年12月21日（月）');
    await expect(page.getByText('は日曜のため、翌営業日にしました')).toBeVisible();
    await page.getByRole('button', { name: '翌月末' }).click();
    await expect(big(page)).toHaveText('2027年2月1日（月）');
    await pick(page, '前営業日');
    await expect(big(page)).toHaveText('2027年1月29日（金）');
    await pick(page, 'そのまま');
    await expect(big(page)).toHaveText('2027年1月31日（日）');
    await page.getByRole('button', { name: '3 か月以内' }).click();
    await setDate(page, /^起算日/, '2026/11/30');
    await expect(big(page)).toHaveText('2027年2月28日（日）');
    await page.getByRole('combobox', { name: '期限の決め方' }).selectOption('before');
    await setDate(page, /^期日/, '2026/12/31');
    await box(page, '数').fill('30');
    await expect(big(page)).toHaveText('2026年12月1日（火）');
    await expect(page.getByTestId('countdown')).toHaveText('今日が締め切りです');
  });

  test('.ics をダウンロード（通知つき）', async ({ page }) => {
    await open(page, 'kigen/');
    await box(page, '予定の名前（カレンダー用・任意）').fill('Tax return');
    await page.getByRole('combobox', { name: 'カレンダーの通知' }).selectOption('3');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /カレンダーに追加/ }).click()]);
    expect(dl.suggestedFilename()).toBe('Tax return_20261215.ics');
    const text = readFileSync((await dl.path())!, 'utf8');
    expect(text).toContain('BEGIN:VCALENDAR');
    expect(text).toContain('DTSTART;VALUE=DATE:20261215');
    expect(text).toContain('SUMMARY:Tax return');
    expect(text).toContain('TRIGGER:-P2DT15H');
    expect(text).toMatch(/URL:http:\/\/localhost:\d+\/bosai_site\/hizuke\/kigen\/\?t=kigen/);
  });
});

test.describe('年齢・学年', () => {
  test('満年齢・数え年・学年（早生まれ）・干支・星座・入学年', async ({ page }) => {
    await open(page, 'nenrei/');
    await expect(page.getByText('生年月日を入力すると')).toBeVisible();
    await setDate(page, '生年月日', '2019/4/1');
    await expect(big(page)).toHaveText('満7歳');
    await expect(fact(page, '学年')).toContainText('小学 2 年生（早生まれ）');
    await expect(fact(page, '干支')).toContainText('亥（いのしし）');
    await expect(fact(page, '星座')).toContainText('おひつじ座');
    await expect(page.locator('.milestones tr', { hasText: '小学校入学' })).toContainText('2025年（令和7年）4月');
    await setDate(page, '生年月日', '2019/4/2');
    await expect(fact(page, '学年')).toContainText('小学 1 年生');
    await setDate(page, '生年月日', 'H2.5.3');
    await expect(big(page)).toHaveText('満36歳');
    await expect(page.locator('.result-sub').first()).toContainText('数え年 37歳');
    await expect(fact(page, '次の誕生日')).toContainText('あと153日（37歳）');
    await setDate(page, 'いつの時点の年齢？（基準日）', '2000/1/1');
    await expect(big(page)).toHaveText('満9歳');
  });

  test('年齢早見表の年ごとのページは、その年の大みそか時点', async ({ page }) => {
    await open(page, 'nenrei-hayamihyou/2030/');
    await expect(box(page, 'いつの時点の年齢？（基準日）')).toHaveValue('2030/12/31');
    await expect(page.locator('table.hayami tr', { hasText: '2000年' })).toContainText('30歳');
  });
});

test.describe('和暦⇔西暦', () => {
  test('変換・改元日・存在しない年・元号ボタン', async ({ page }) => {
    await open(page, 'wareki/');
    await expect(big(page)).toHaveText('2026年12月1日（火）');
    const q = box(page, '和暦または西暦');
    await q.fill('1989');
    await expect(big(page)).toHaveText('昭和64年／平成元年');
    await q.fill('令和元年5月1日');
    await expect(big(page)).toHaveText('2019年5月1日（水）');
    await q.fill('2019/4/30');
    await expect(big(page)).toHaveText('平成31年4月30日（火）');
    await q.fill('S64.1.8');
    await expect(page.getByText('昭和は1月7日までです。この日は平成元年1月8日です')).toBeVisible();
    await q.fill('平成32年');
    await expect(big(page)).toHaveText('2020年');
    await expect(page.getByText('平成32年は存在しません')).toBeVisible();
    await expect(fact(page, 'ほかの元号で数えると')).toContainText('昭和95年相当');
    await q.fill('50');
    await page.getByRole('button', { name: '昭和（S）' }).click();
    await expect(q).toHaveValue('昭和50');
    await expect(big(page)).toHaveText('1975年');
    await q.fill('あいう');
    await expect(page.getByText('読み取れませんでした')).toBeVisible();
  });
});

test.describe('時間計算', () => {
  test('時刻の差（日付またぎ）・勤務時間・時給・足し算', async ({ page }) => {
    await open(page, 'jikan/');
    await expect(big(page)).toHaveText('8時間');
    await box(page, '開始').fill('22:00');
    await box(page, '終了').fill('6:00');
    await box(page, '休憩（分）').fill('0');
    await expect(big(page)).toHaveText('8時間');
    await expect(page.getByText('日付をまたいだ').first()).toBeVisible();
    await expect(fact(page, 'うち深夜（22〜5 時）')).toContainText('7時間');
    await page.getByRole('button', { name: '開始を 15 分後へ' }).click();
    await expect(big(page)).toHaveText('7時間45分');

    await pick(page, '勤務時間の合計・時給');
    await page.getByRole('button', { name: '＋ 同じ時間で 1 日追加' }).click();
    await page.getByRole('button', { name: '＋ 同じ時間で 1 日追加' }).click();
    await box(page, '3 日目の終了').fill('20:00');
    await box(page, '時給（円・任意）').fill('1200');
    await expect(big(page)).toHaveText('26時間');
    await expect(fact(page, '給与の目安')).toContainText('31,200円');
    await toggle(page, '深夜・時間外の割増（各 25%）を含める');
    await expect(fact(page, '時間外（1 日 8 時間超）')).toContainText('2時間');
    await expect(fact(page, '給与の目安')).toContainText('31,800円');
    await box(page, '2 日目の開始').fill('x');
    await expect(page.locator('.work-row').nth(1)).toContainText('要確認');
    await page.getByRole('button', { name: '2 日目を削除' }).click();
    await expect(big(page)).toHaveText('18時間');

    await pick(page, '時間の足し算');
    await box(page, '時間を 1 行に 1 つ（引くときは −）').fill('1:30\n45分\n2.5\n-0:15');
    await expect(big(page)).toHaveText('4時間30分');
  });
});

test.describe('祝日カレンダー', () => {
  test('一覧・連休・年の切り替え・.ics', async ({ page }) => {
    await open(page, 'shukujitsu/');
    await expect(big(page)).toHaveText('祝日・休日 18日');
    await expect(page.locator('.hol-table')).toContainText('国民の休日');
    await expect(page.locator('.lw-list').first()).toContainText('5連休 9/19（土）〜9/23（水）');
    await expect(page.locator('table.month td.is-today')).toHaveText('1');
    await page.getByRole('button', { name: '2027年 ▶' }).click();
    await expect(box(page, '年')).toHaveValue('2027');
    await expect(big(page)).toHaveText('祝日・休日 17日');
    await box(page, '年').fill('2019');
    await expect(page.locator('.lw-list').first()).toContainText('10連休');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /カレンダーに追加/ }).click()]);
    const text = readFileSync((await dl.path())!, 'utf8');
    expect(text.match(/BEGIN:VEVENT/g)?.length).toBe(22);
    expect(text).toContain('SUMMARY:天皇の即位の日');
  });

  test('年ごとのページは、その年で開く', async ({ page }) => {
    await open(page, 'shukujitsu/2028/');
    await expect(box(page, '年')).toHaveValue('2028');
    await expect(page.getByText('春分の日・秋分の日は予測です').first()).toBeVisible();
  });
});

test.describe('表示とキーボード', () => {
  test('ダークモード・文字サイズ・月曜始まりが保存される', async ({ page }) => {
    await open(page, 'shukujitsu/');
    await page.getByRole('button', { name: '表示の設定' }).click();
    const dlg = page.getByRole('dialog', { name: '表示の設定' });
    await dlg.getByRole('radio', { name: 'ダーク' }).check();
    await dlg.getByRole('radio', { name: '特大' }).check();
    await dlg.getByRole('switch', { name: 'カレンダーを月曜始まりにする' }).click();
    await page.keyboard.press('Escape');
    await expect(dlg).toBeHidden();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-font', 'xl');
    await expect(page.locator('table.month').first().locator('th').first()).toHaveText('月');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-font', 'xl');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(16, 21, 28)');
    await page.keyboard.press('Alt+KeyT');
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
  });

  test('ショートカットとタブのキーボード操作', async ({ page }) => {
    await open(page);
    await page.keyboard.press('Alt+Digit5');
    await expect(page.getByRole('tab', { name: '年齢・学年' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: '年齢・学年' })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: '和暦⇔西暦' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('End');
    await expect(page.getByRole('tab', { name: '祝日カレンダー' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(page.getByRole('tab', { name: '日数計算' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog', { name: 'キーボードショートカット' })).toBeVisible();
    await page.keyboard.press('Escape');
    await tab(page, '期限・締め切り');
    await expect(page.getByRole('heading', { name: '期限・締め切り', level: 2 })).toBeVisible();
  });

  test('外部への通信が 0 件（広告オフ）', async ({ page }) => {
    const external: string[] = [];
    page.on('request', (r) => {
      if (!r.url().startsWith('http://localhost') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) external.push(r.url());
    });
    for (const p of ['./', 'nenrei/?t=nenrei&birth=1990-05-03', 'shukujitsu/', 'kigen/']) await open(page, p);
    expect(external).toEqual([]);
    await expect(page.locator('.ad-slot')).toHaveCount(0);
  });
});
