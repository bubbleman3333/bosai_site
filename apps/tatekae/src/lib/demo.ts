/** 初めての人向けのサンプル（台湾旅行・4 人・外貨あり） */
import { newId, today } from './id.ts';
import type { Group } from './types.ts';

export function demoGroup(now = Date.now()): Group {
  const m = ['あおい', 'けん', 'みさき', 'りょう'].map((name) => ({ id: newId('m'), name }));
  const [a, k, mi, r] = m.map((x) => x.id);
  const d = today(new Date(now));
  const all = m.map((x) => x.id);
  return {
    id: newId('g'),
    name: '台湾旅行（サンプル）',
    base: 'JPY',
    currencies: [{ code: 'TWD', rate: 4.7 }],
    members: m,
    expenses: [
      { id: newId('e'), payerId: a, amount: 64000, currency: 'JPY', memo: 'ホテル 2 泊', date: d, split: { mode: 'equal', memberIds: all } },
      { id: newId('e'), payerId: k, amount: 2400, currency: 'TWD', memo: '夜市', date: d, split: { mode: 'equal', memberIds: all } },
      { id: newId('e'), payerId: mi, amount: 9000, currency: 'JPY', memo: '空港タクシー', date: d, split: { mode: 'ratio', weights: { [a]: 1, [k]: 1, [mi]: 1, [r]: 0 } } },
      { id: newId('e'), payerId: r, amount: 1800, currency: 'TWD', memo: '小籠包（飲んだ人多め）', date: d, split: { mode: 'ratio', weights: { [a]: 1, [k]: 2, [mi]: 1, [r]: 2 } } },
    ],
    settlements: [],
    unit: 1,
    remainder: 'payer',
    createdAt: now,
    updatedAt: now,
  };
}
