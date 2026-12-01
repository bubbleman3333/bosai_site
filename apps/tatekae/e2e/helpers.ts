import { expect, type Page } from '@playwright/test';

/** トップからグループを作る */
export async function createGroup(page: Page, name: string, members: string[]) {
  await page.goto('./');
  const form = page.locator('form').filter({ has: page.getByLabel('グループ名') });
  if (!(await form.isVisible())) await page.getByRole('button', { name: '＋ 新しいグループを作る' }).click();
  await page.getByLabel('グループ名', { exact: true }).fill(name);
  for (let i = 0; i < members.length; i++) {
    if (i >= 2) await page.getByRole('button', { name: '＋ メンバーを追加' }).click();
    await page.getByLabel(`メンバー ${i + 1} の名前`).fill(members[i]);
  }
  await page.getByRole('button', { name: 'グループを作る' }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

type ExpenseInput = {
  memo: string;
  amount: string;
  payer: string;
  currency?: string;
  /** 均等割りの対象（未指定なら全員） */
  only?: string[];
  ratio?: Record<string, string>;
  amounts?: Record<string, string>;
};

export async function addExpense(page: Page, e: ExpenseInput) {
  await page.getByRole('button', { name: '立替を記録' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '立替を記録' })).toBeVisible();
  await page.getByLabel('なにに払った？').fill(e.memo);
  await page.getByLabel('金額', { exact: true }).fill(e.amount);
  if (e.currency) await page.getByLabel('通貨').selectOption(e.currency);
  await page.getByRole('radio', { name: e.payer, exact: true }).check();
  if (e.only) {
    await page.getByRole('button', { name: '全員はずす' }).click();
    for (const n of e.only) await page.getByRole('checkbox', { name: n, exact: true }).check();
  }
  if (e.ratio) {
    await page.getByRole('radio', { name: '比率指定' }).check();
    for (const [n, v] of Object.entries(e.ratio)) await page.getByLabel(`${n} の比率`).fill(v);
  }
  if (e.amounts) {
    await page.getByRole('radio', { name: '金額指定' }).check();
    for (const [n, v] of Object.entries(e.amounts)) await page.getByLabel(`${n} の金額`).fill(v);
  }
  await page.getByRole('button', { name: '記録する' }).click();
  await expect(page.getByRole('status')).toContainText('立替を記録しました');
}

export async function openTab(page: Page, name: '記録' | '精算' | '集計' | '設定') {
  await page.getByRole('navigation', { name: 'グループのメニュー' }).getByRole('link', { name: new RegExp(`^${name}`) }).click();
}

/** 精算の送金一覧を「A→B 金額」の配列で */
export async function transfers(page: Page): Promise<string[]> {
  return page.locator('.transfer').evaluateAll((els) =>
    els.map((el) => {
      const [from, to] = [...el.querySelectorAll('.tf-name')].map((n) => n.textContent);
      return `${from}→${to} ${el.querySelector('.tf-amount')?.textContent}`;
    }),
  );
}
