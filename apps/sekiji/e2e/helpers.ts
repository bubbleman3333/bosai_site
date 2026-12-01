import { expect, type BrowserContext, type Page } from '@playwright/test';

/** テストの「今日」: 2026 年 12 月 1 日（火）10:00（日本時間） */
export const NOW = new Date('2026-12-01T10:00:00+09:00');

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

/** 時刻を固定してから開く */
export async function open(page: Page, path = './') {
  await page.clock.setFixedTime(NOW);
  await page.goto(path);
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(page.getByRole('tablist', { name: '機能' })).toBeVisible();
}

export async function tab(page: Page, name: string) {
  const t = page.getByRole('tab', { name: new RegExp(`^${name}`) });
  await t.click();
  await expect(t).toHaveAttribute('aria-selected', 'true');
}

/** ラジオ（ボタン風）を選ぶ */
export async function pick(page: Page, group: string, label: string) {
  await page.getByRole('group', { name: group, exact: true }).getByRole('radio', { name: label, exact: true }).check();
}

/** mm → CSS px（96dpi） */
export const mm = (x: number) => (x * 96) / 25.4;

/** 架空の招待客 12 人（新郎側 6・新婦側 6）の CSV */
export const CSV = [
  '氏名,よみ,側,グループ,肩書き,出欠,区分,アレルギー,引出物',
  '青葉 一郎,あおば いちろう,新郎,職場,株式会社さくら商事 東日本営業本部 第二営業部 部長,出席,大人,,A',
  '川辺 誠,かわべ まこと,新郎,職場,新郎会社先輩,出席,大人,,B',
  '木島 拓也,きじま たくや,新郎,職場,新郎会社同僚,出席,大人,,B',
  '杉浦 健,すぎうら けん,新郎,友人,新郎大学友人,出席,大人,そば,B',
  '高瀬 亮,たかせ りょう,新郎,友人,新郎大学友人,出席,大人,,B',
  '青葉 茂,あおば しげる,新郎,家族,新郎父,出席,大人,,',
  '日向 典子,ひなた のりこ,新婦,職場,新婦勤務先上司,出席,大人,,A',
  '藤森 彩,ふじもり あや,新婦,職場,新婦会社先輩,出席,大人,えび,B',
  '宮園 結衣,みやぞの ゆい,新婦,友人,新婦大学友人,出席,大人,,B',
  '村井 葵,むらい あおい,新婦,友人,新婦大学友人,未定,大人,,B',
  '白石 ひより,しらいし ひより,新婦,親族,新婦姪,出席,子ども,,C',
  '今井 翔,いまい しょう,新婦,友人,新婦高校友人,欠席,大人,,',
].join('\r\n');

/** CSV を読み込んで、席の配置で自動配置まで済ませる */
export async function setup(page: Page) {
  await open(page);
  await page.getByTestId('csv-file').setInputFiles({ name: 'guests.csv', mimeType: 'text/csv', buffer: Buffer.from('﻿' + CSV) });
  await expect(page.getByTestId('import-msg')).toContainText('12 人');
  await tab(page, '席の配置');
  await page.getByTestId('v-tables').fill('4');
  await page.getByTestId('v-tables').press('Tab');
  await page.getByTestId('v-per').fill('6');
  await page.getByTestId('v-per').press('Tab');
  await page.getByTestId('auto-run').click();
  await expect(page.getByTestId('issues-ok')).toBeVisible();
}
