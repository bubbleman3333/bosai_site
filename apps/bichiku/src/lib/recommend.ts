import { GUIDE } from './guidelines';
import { categoryById } from './categories';
import { daysUntil } from './expiry';
import type { CategoryId, Household, Item } from './types';

export interface Requirement {
  category: CategoryId;
  label: string;
  unit: string;
  required: number;
  /** 計算式の説明（画面に出す） */
  formula: string;
  sources: string[];
}

export interface StockStatus extends Requirement {
  /** 期限切れを除いた在庫量 */
  have: number;
  shortage: number;
  /** 0〜1 */
  ratio: number;
}

const clampInt = (n: unknown): number => {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) && v > 0 ? v : 0;
};

export const normalizeHousehold = (h: Partial<Household>): Household => ({
  adults: clampInt(h.adults),
  children: clampInt(h.children),
  infants: clampInt(h.infants),
  elderly: clampInt(h.elderly),
  pets: clampInt(h.pets),
  days: clampInt(h.days) || 7,
});

export const totalPeople = (h: Household): number => h.adults + h.children + h.infants + h.elderly;

/** 乳幼児を除く人数（通常の食事・トイレ・ボンベの対象） */
export const eatingPeople = (h: Household): number => h.adults + h.children + h.elderly;

/**
 * 世帯構成から推奨備蓄量を計算する。対象者がいないカテゴリは返さない。
 * 端数は切り上げ（備蓄は足りない側に倒さない）。
 */
export function recommend(input: Partial<Household>): Requirement[] {
  const h = normalizeHousehold(input);
  const people = totalPeople(h);
  const eaters = eatingPeople(h);
  const d = h.days;
  const out: Requirement[] = [];
  const push = (category: CategoryId, required: number, formula: string, sources: readonly string[]) => {
    const c = categoryById(category);
    out.push({ category, label: c.label, unit: c.unit, required: Math.ceil(required), formula, sources: [...sources] });
  };

  if (people > 0) {
    const w = GUIDE.waterLitersPerPersonDay;
    push('water', w.value * people * d, `${w.value}L × ${people}人 × ${d}日`, w.sources);
  }
  if (eaters > 0) {
    const m = GUIDE.mealsPerPersonDay;
    push('staple', m.value * eaters * d, `${m.value}食 × ${eaters}人 × ${d}日`, m.sources);
    const t = GUIDE.toiletUsesPerPersonDay;
    push('toilet', t.value * eaters * d, `${t.value}回 × ${eaters}人 × ${d}日`, t.sources);
    const g = GUIDE.gasCansPerPersonWeek;
    push('gas', (g.value * eaters * d) / 7, `${g.value}本 × ${eaters}人 × ${d}日 ÷ 7日`, g.sources);
  }
  if (h.infants > 0) {
    const mk = GUIDE.milkFeedsPerInfantDay;
    push('milk', mk.value * h.infants * d, `${mk.value}回分 × ${h.infants}人 × ${d}日（概算）`, mk.sources);
    const dp = GUIDE.diapersPerInfantDay;
    push('diaper', dp.value * h.infants * d, `${dp.value}枚 × ${h.infants}人 × ${d}日（概算）`, dp.sources);
  }
  if (h.elderly > 0) {
    const md = GUIDE.medicineMinDays;
    const days = Math.max(d, md.value);
    push('medicine', h.elderly * days, `${h.elderly}人 × ${days}日分（最低${md.value}日）`, md.sources);
  }
  if (h.pets > 0) {
    const p = GUIDE.petMinDays;
    const days = Math.max(d, p.value);
    push('petFood', h.pets * days, `${h.pets}頭 × ${days}日分（最低${p.value}日）`, p.sources);
    push('petWater', h.pets * days, `${h.pets}頭 × ${days}日分（最低${p.value}日）`, p.sources);
  }
  return out;
}

/** 品目の量（個数 × 1個あたり） */
export const itemAmount = (i: Pick<Item, 'count' | 'perUnit'>): number =>
  Math.max(0, Number(i.count) || 0) * Math.max(0, Number(i.perUnit) || 0);

/** 推奨量と在庫を突き合わせる。期限切れの品目は在庫に数えない。 */
export function stockStatus(household: Partial<Household>, items: Item[], today: string): StockStatus[] {
  return recommend(household).map((r) => {
    const have = items
      .filter((i) => i.category === r.category)
      .filter((i) => !i.expiry || daysUntil(i.expiry, today) >= 0)
      .reduce((sum, i) => sum + itemAmount(i), 0);
    const rounded = Math.round(have * 100) / 100;
    const shortage = Math.max(0, Math.ceil(r.required - rounded));
    return { ...r, have: rounded, shortage, ratio: r.required > 0 ? Math.min(1, rounded / r.required) : 1 };
  });
}
