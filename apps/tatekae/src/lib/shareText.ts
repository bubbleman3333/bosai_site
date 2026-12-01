/** LINE などに貼る短い共有文 */
import { formatMoney } from './money.ts';
import { nameOf, settlementPlan } from './settle.ts';
import type { Group } from './types.ts';

export function shareText(g: Group, url?: string): string {
  const plan = settlementPlan(g);
  const lines = [`【${g.name}】の精算（Tatekae）`, `合計 ${formatMoney(plan.total, g.base)}／${g.members.length}人`];
  if (plan.transfers.length === 0) {
    lines.push(g.expenses.length ? '精算はすべて終わっています🎉' : 'まだ立替の記録がありません');
  } else {
    for (const t of plan.transfers) lines.push(`・${nameOf(g.members, t.from)} → ${nameOf(g.members, t.to)}　${formatMoney(t.amount, g.base)}`);
  }
  if (url) lines.push('', '明細の確認・取り込みはこちら', url);
  return lines.join('\n');
}

export function lineShareUrl(text: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(text)}`;
}

/** PayPay などの送金アプリに貼る短いメモ */
export function transferMemo(g: Group, t: { from: string; to: string; amount: number }): string {
  return `${g.name} の精算 ${formatMoney(t.amount, g.base)}（${nameOf(g.members, t.from)}→${nameOf(g.members, t.to)}）Tatekae`;
}
