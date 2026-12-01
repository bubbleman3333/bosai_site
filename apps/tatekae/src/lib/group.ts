/** グループの作成と更新（イミュータブルに返す） */
import { newId } from './id.ts';
import type { Group } from './types.ts';

export function createGroup(name: string, memberNames: string[], base = 'JPY', now = Date.now()): Group {
  return {
    id: newId('g'),
    name: name.trim() || '新しいグループ',
    base,
    currencies: [],
    members: memberNames.map((n) => n.trim()).filter(Boolean).map((n) => ({ id: newId('m'), name: n })),
    expenses: [],
    settlements: [],
    unit: 1,
    remainder: 'payer',
    createdAt: now,
    updatedAt: now,
  };
}

export function touch(g: Group, now = Date.now()): Group {
  return { ...g, updatedAt: now };
}

/** 取り込み: 同じ ID があれば置きかえ、なければ先頭に追加 */
export function upsert(groups: Group[], g: Group): Group[] {
  const i = groups.findIndex((x) => x.id === g.id);
  if (i < 0) return [g, ...groups];
  const next = groups.slice();
  next[i] = { ...g, createdAt: groups[i].createdAt };
  return next;
}

/** 複製（毎月の同居費用など）。メンバー・通貨・端数の設定・定期支出を引き継ぎ、記録は空にする */
export function duplicateGroup(g: Group, name: string, now = Date.now()): Group {
  return {
    ...g,
    id: newId('g'),
    name: name.trim() || `${g.name}（コピー）`,
    expenses: [],
    settlements: [],
    ...(g.recurring ? { recurring: g.recurring.map((r) => ({ ...r, id: newId('r') })) } : {}),
    createdAt: now,
    updatedAt: now,
  };
}
