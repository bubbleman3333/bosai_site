/** CSV 出力（Pro）。Excel で文字化けしないよう BOM を付ける */
import { toInputString } from './money.ts';
import { categoryOf, guessCategory } from './categories.ts';
import { expenseShares, expenseTotal, nameOf, settlementPlan } from './settle.ts';
import type { Group } from './types.ts';

function cell(v: string | number): string {
  const s = String(v);
  // 数式として解釈されないように（CSV インジェクション対策）
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const row = (cols: Array<string | number>) => cols.map(cell).join(',');

export function expensesCsv(g: Group): string {
  const names = g.members.map((m) => m.name);
  const lines = [row(['日付', 'カテゴリ', 'メモ', '立て替えた人', '金額', '通貨', `基準通貨換算(${g.base})`, ...names.map((n) => `${n}の負担`)])];
  for (const e of g.expenses) {
    let total = '';
    let shares: Record<string, number> = {};
    try {
      total = toInputString(expenseTotal(e, g), g.base);
      shares = expenseShares(e, g);
    } catch {
      /* 換算できないものは空欄 */
    }
    lines.push(
      row([
        e.date,
        categoryOf(e.category ?? guessCategory(e.memo)).label,
        e.memo,
        nameOf(g.members, e.payerId),
        toInputString(e.amount, e.currency),
        e.currency,
        total,
        ...g.members.map((m) => (shares[m.id] ? toInputString(shares[m.id], g.base) : '0')),
      ]),
    );
  }
  lines.push('');
  lines.push(row(['精算', '', '払う人', '受け取る人', `金額(${g.base})`]));
  for (const t of settlementPlan(g).transfers) {
    lines.push(row(['', '', nameOf(g.members, t.from), nameOf(g.members, t.to), toInputString(t.amount, g.base)]));
  }
  return '﻿' + lines.join('\r\n') + '\r\n';
}
