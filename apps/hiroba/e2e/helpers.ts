import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

/** テストの「今日」: 2026 年 12 月 1 日（火）10:00（日本時間） */
export const NOW = new Date('2026-12-01T10:00:00+09:00');

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export async function openHome(page: Page, path = './') {
  await page.clock.setFixedTime(NOW);
  await page.goto(path);
  await expect(page.getByRole('heading', { name: 'イベントを作る' })).toBeVisible();
}

/** 日程調整を作る（12 月のカレンダーで日付を選ぶ）。共有 URL を返す */
export async function createSchedule(page: Page, title: string, days: number[], opts: { deadline?: string; invitees?: string; template?: string } = {}) {
  await openHome(page);
  await page.getByRole('button', { name: '＋ イベントを作る' }).click();
  await expect(page.getByRole('heading', { name: 'イベントを作る' })).toBeVisible();
  if (opts.template) await page.getByRole('radio', { name: opts.template }).check();
  await page.getByLabel('タイトル').fill(title);
  for (const d of days) await page.getByRole('button', { name: new RegExp(`^12月${d}日`) }).click();
  if (opts.deadline) await page.getByLabel('回答の締め切り（任意）').fill(opts.deadline);
  if (opts.invitees) await page.getByLabel(/^参加予定者/).fill(opts.invitees);
  await page.getByRole('button', { name: '作成して共有へ' }).click();
  return shareUrl(page);
}

export async function shareUrl(page: Page): Promise<string> {
  const input = page.getByTestId('share-url');
  await expect(input).toHaveValue(/#e=HB1\./);
  return input.inputValue();
}

export type Reply = { code: string; message: string };

/** 参加者として回答する。LINE に送る文面（回答コード入り）を返す */
export async function answer(page: Page, url: string, name: string, marks: Record<string, '○' | '△' | '×'>, extra: { comment?: string; diet?: string; at?: Date } = {}): Promise<Reply> {
  await page.clock.setFixedTime(extra.at ?? NOW);
  await page.goto(url);
  await page.reload();
  await expect(page.locator('#answer-h, #done-h').first()).toBeVisible();
  if (await page.locator('#done-h').isVisible()) await page.getByRole('button', { name: '回答を修正する' }).click();
  await page.getByLabel('お名前').fill(name);
  for (const [date, m] of Object.entries(marks)) {
    const label = m === '○' ? '○ 参加できる' : m === '△' ? '△ 調整すれば' : '× 参加できない';
    await page.getByRole('radio', { name: new RegExp(`^${date.replace(/[()（）]/g, '.')}.*: ${label}$`) }).check();
  }
  if (extra.diet) await page.getByLabel('食事の希望・アレルギー（任意）').fill(extra.diet);
  if (extra.comment) await page.getByLabel('コメント（任意）').fill(extra.comment);
  await page.getByRole('button', { name: /^回答(する|を更新する)$/ }).click();
  await expect(page.getByRole('heading', { name: '回答できました。幹事さんに送ってください' })).toBeVisible();
  const code = (await page.getByTestId('answer-code').textContent())!;
  const href = (await page.getByRole('link', { name: /LINE で幹事に送る/ }).getAttribute('href'))!;
  const message = decodeURIComponent(href.replace('https://line.me/R/share?text=', ''));
  expect(message).toContain(code);
  return { code, message };
}

export async function newPage(browser: Browser, external: string[]): Promise<Page> {
  const ctx = await browser.newContext();
  watchExternal(ctx, external);
  return ctx.newPage();
}

export async function tab(page: Page, name: string) {
  await page.getByRole('tab', { name: new RegExp(name) }).click();
  await expect(page.getByRole('tab', { name: new RegExp(name) })).toHaveAttribute('aria-selected', 'true');
}

export async function importText(page: Page, text: string) {
  await tab(page, '取り込み');
  await page.getByLabel('届いた回答（回答コード・回答 URL・LINE のメッセージ）').fill(text);
  await page.getByRole('button', { name: '取り込む', exact: true }).click();
}
