import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { NOW, answer, createSchedule, importText, newPage, tab, watchExternal } from './helpers.ts';

test('幹事が作成 → 別のブラウザで 3 人が回答 → 幹事が取り込み → 集計・決定・.ics・CSV（外部通信 0 件）', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const external: string[] = [];
  watchExternal(page, external);
  const url = await createSchedule(page, '忘年会の日程調整', [18, 19, 25], { deadline: '2026-12-10', invitees: '佐藤\n鈴木\n高橋\n田中' });
  expect(url).toMatch(/^http:\/\/localhost:\d+\/bosai_site\/hiroba\/#e=HB1\.[rz][A-Za-z0-9_-]+$/);
  // 案内文（LINE）に URL と締め切りが入る
  const invite = decodeURIComponent((await page.getByRole('link', { name: /LINE で送る/ }).getAttribute('href'))!);
  expect(invite).toContain(url);
  expect(invite).toContain('回答の締め切り: 12/10（木）');
  await expect(page.locator('.qr img')).toBeVisible();

  // 参加者 3 人（それぞれ別のブラウザコンテキスト）
  const p1 = await newPage(browser, external);
  const sato = await answer(p1, url, '佐藤', { '12/18（金）': '○', '12/19（土）': '○', '12/25（金）': '×' }, { diet: 'えびアレルギー' });
  const p2 = await newPage(browser, external);
  const suzuki = await answer(p2, url, '鈴木', { '12/18（金）': '○', '12/19（土）': '△', '12/25（金）': '○' });
  const p3 = await newPage(browser, external);
  const takahashi = await answer(p3, url, '高橋', { '12/18（金）': '×', '12/19（土）': '○', '12/25（金）': '○' }, { comment: '遅れて参加します' });
  await expect(p1.getByText('回答コード', { exact: true })).toBeVisible();

  // 幹事: LINE のメッセージをまとめて貼る（同じものが 2 回入っていても 1 人）
  await importText(page, [sato.message, suzuki.message, takahashi.message, sato.code].join('\n\n'));
  await expect(page.locator('.merge-result')).toContainText('3 人を追加・0 人を更新');
  await expect(page.locator('.answer-list li')).toHaveCount(3);

  // 佐藤さんが回答し直す → 上書き
  const sato2 = await answer(p1, url, '佐藤', { '12/18（金）': '○', '12/19（土）': '○', '12/25（金）': '○' }, { at: new Date(NOW.getTime() + 60_000) });
  expect(sato2.code).not.toBe(sato.code);
  await importText(page, `${sato2.message}\n${sato.message}`);
  await expect(page.locator('.merge-result')).toContainText('0 人を追加・1 人を更新');
  await expect(page.locator('.merge-result')).toContainText('取り込み済みの回答より古いため');
  await expect(page.locator('.answer-list li')).toHaveCount(3);

  // 集計: 12/25 は全員 ○（○3）、12/19 は ○2 △1、12/18 は ○2 ×1
  await tab(page, '集計');
  const first = page.locator('.rank li').first();
  await expect(first).toContainText('12/25（金）');
  await expect(first).toContainText('全員 ○');
  await expect(first).toContainText('○ 3');
  const second = page.locator('.rank li').nth(1);
  await expect(second).toContainText('12/19（土）');
  await expect(second).toContainText('△ 1');
  const table = page.getByTestId('tally-table');
  await expect(table.locator('tbody tr')).toHaveCount(3);
  await expect(table.locator('tbody tr').filter({ hasText: '佐藤' }).locator('td.mk2')).toHaveCount(3);
  await expect(table.locator('thead th', { hasText: '12/25' })).toContainText('全員○');
  // 点数順（○2・△1）: 12/25 が 6 点、12/19 が 5 点
  await page.getByRole('radio', { name: '点数（○2・△1）' }).check();
  await expect(page.locator('.rank li').first()).toContainText('6 点');
  await expect(page.locator('.rank li').nth(1)).toContainText('5 点');

  // 参加者タブ: 未回答者（田中）とリマインド
  await tab(page, '参加者');
  await expect(page.getByTestId('unanswered')).toHaveText('田中');
  await expect(page.locator('pre.msg').first()).toContainText('まだの方: 田中さん');
  await expect(page.locator('pre.msg').first()).toContainText('締め切りは 12/10（木）（あと 9 日）です。');

  // 決定
  await tab(page, '集計');
  await page.getByRole('button', { name: 'この日に決定: 12/19（土） 19:00〜21:00' }).click();
  await expect(page.getByRole('tab', { name: /決定/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('announce')).toContainText('日時: 2026年12月19日（土） 19:00〜21:00');
  await expect(page.getByTestId('announce')).toContainText('参加予定: 2 名（佐藤、高橋）');

  const [ics] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'カレンダーに追加（.ics）' }).click()]);
  expect(ics.suggestedFilename()).toBe('hiroba_2026-12-19.ics');
  const icsText = readFileSync((await ics.path())!, 'utf8');
  expect(icsText).toContain('DTSTART:20261219T100000Z');
  expect(icsText).toContain('DTEND:20261219T120000Z');
  expect(icsText).toContain('SUMMARY:忘年会の日程調整');

  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV', exact: true }).click()]);
  expect(csv.suggestedFilename()).toMatch(/^hiroba_[A-Za-z0-9]{8}\.csv$/);
  const csvText = readFileSync((await csv.path())!, 'utf8');
  expect(csvText.charCodeAt(0)).toBe(0xfeff);
  const lines = csvText.slice(1).trim().split('\r\n');
  expect(lines[0]).toBe('名前,12/18（金） 19:00〜21:00,12/19（土） 19:00〜21:00,12/25（金） 19:00〜21:00,出欠,食事の希望・アレルギー,コメント,回答日時');
  expect(lines.find((l) => l.startsWith('鈴木'))).toContain('鈴木,○,△,○,未定');
  expect(lines.find((l) => l.startsWith('高橋'))).toContain('高橋,×,○,○,参加,,遅れて参加します');

  // 保存されていて、開き直しても残る
  await page.reload();
  await expect(page.getByTestId('announce')).toContainText('2026年12月19日');

  expect(external).toEqual([]);
});

test('回答 URL を幹事の端末で開くと取り込まれる・ほかの端末では案内が出る', async ({ page, browser }) => {
  const url = await createSchedule(page, '打ち合わせ', [8, 9]);
  const p = await newPage(browser, []);
  const r = await answer(p, url, '山本', { '12/8（火）': '○', '12/9（水）': '×' });
  const answerUrl = r.message.split('\n').find((l) => l.includes('#a='))!;
  expect(answerUrl).toMatch(/\/bosai_site\/hiroba\/#a=HB1\./);
  await page.goto(answerUrl);
  await expect(page.getByRole('status')).toContainText('山本 さんの回答を追加しました');
  await expect(page.getByRole('tab', { name: /取り込み/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.answer-list li')).toContainText('山本');
  expect(page.url()).not.toContain('#a=');
  // 参加者の端末で回答 URL を開いても取り込めない（案内）
  await p.goto(answerUrl);
  await expect(p.getByRole('heading', { name: 'この端末にはないイベントへの回答です' })).toBeVisible();
});

test('出欠確認: 参加・不参加・同伴・会費の集金', async ({ page, browser }) => {
  await page.goto('./');
  await page.getByRole('button', { name: /出欠確認/ }).click();
  await page.getByLabel('タイトル').fill('新年会');
  await page.getByLabel('日付').fill('2027-01-15');
  await page.getByLabel('会費（1 人・円。任意）').fill('5000');
  await page.getByRole('button', { name: '作成して共有へ' }).click();
  const url = await page.getByTestId('share-url').inputValue();
  const replies: string[] = [];
  for (const [name, st, plus] of [['A子', '参加', 1], ['B太', '不参加', 0], ['C美', '参加', 0]] as const) {
    const p = await newPage(browser, []);
    await p.goto(url);
    await expect(p.getByText('2027年1月15日（金） 19:00〜21:00')).toBeVisible();
    await p.getByLabel('お名前').fill(name);
    await p.getByRole('radio', { name: st, exact: true }).check();
    for (let i = 0; i < plus; i++) await p.getByRole('button', { name: '1 人増やす' }).click();
    await p.getByRole('button', { name: '回答する' }).click();
    replies.push((await p.getByTestId('answer-code').textContent())!);
  }
  await importText(page, replies.join(' '));
  await tab(page, '集計');
  await expect(page.locator('.stat').first()).toContainText('2 人');
  await expect(page.locator('.stat').nth(1)).toContainText('3 人');
  await tab(page, '参加者');
  await page.getByRole('checkbox', { name: /A子/ }).check();
  await expect(page.getByTestId('fee-total')).toContainText('集金済み 1 / 2 人・10,000円 / 15,000円');
  await expect(page.getByRole('tabpanel').getByRole('link', { name: 'Tatekae（たてかえ）' })).toHaveAttribute('href', '/bosai_site/tatekae/');
});
