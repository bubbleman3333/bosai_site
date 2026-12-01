/** 体重・お世話のチェック・予定・費用の計算（純粋な関数） */
import { addDays, addMonths, diffDays, parts } from './date.ts';
import type { CareItem, CareKind, CheckItem, CostCat, CostRec, IntervalUnit, WeightRec } from './types.ts';
import type { Species } from './age.ts';

// ---- 体重 ----

export const sortWeights = (list: WeightRec[]) => [...list].sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1));

/** 増減の割合（%、小数 1 桁）。前が 0 以下なら null */
export function changePct(prev: number, cur: number): number | null {
  if (!(prev > 0)) return null;
  // 6.25% のような境目を浮動小数の誤差で切り下げないよう、四捨五入の前に少し足す（符号は別に扱う）
  const pct = ((cur - prev) / prev) * 100;
  const r = Math.round(Math.abs(pct) * 10 + 1e-7) / 10;
  return pct < 0 ? -r : r;
}

export type WeightChange = { from: WeightRec; to: WeightRec; diff: number; pct: number | null; days: number };

/**
 * いちばん新しい記録と、その days 日前（以前でいちばん近い記録）とをくらべる。
 * その日より前の記録がなければ、いちばん古い記録とくらべる。記録が 1 件以下なら null。
 */
export function weightChange(list: WeightRec[], days: number): WeightChange | null {
  const s = sortWeights(list);
  if (s.length < 2) return null;
  const to = s[s.length - 1];
  const base = addDays(to.date, -days);
  let from = s[0];
  for (const w of s) if (w.date <= base) from = w;
  if (from === to) from = s[s.length - 2];
  return { from, to, diff: Math.round((to.kg - from.kg) * 100) / 100, pct: changePct(from.kg, to.kg), days: diffDays(from.date, to.date) };
}

/** 1 か月で ±5% をこえる変化（一般的に注意したい目安。診断ではない） */
export const BIG_CHANGE_PCT = 5;
export function isBigChange(c: WeightChange | null): boolean {
  if (!c || c.pct === null || c.days <= 0) return false;
  const perMonth = (Math.abs(c.pct) * 30) / Math.max(c.days, 30);
  return perMonth >= BIG_CHANGE_PCT;
}

// ---- お世話のチェック ----

export const DEFAULT_CHECKS: Record<Species, CheckItem[]> = {
  dog: [
    { id: 'food-am', label: 'ごはん（朝）' },
    { id: 'food-pm', label: 'ごはん（夜）' },
    { id: 'walk', label: '散歩' },
    { id: 'toilet', label: 'トイレ' },
    { id: 'water', label: 'お水' },
  ],
  cat: [
    { id: 'food-am', label: 'ごはん（朝）' },
    { id: 'food-pm', label: 'ごはん（夜）' },
    { id: 'toilet', label: 'トイレそうじ' },
    { id: 'water', label: 'お水' },
    { id: 'play', label: 'あそび・ブラッシング' },
  ],
};

export const MEDICINE_CHECK: CheckItem = { id: 'medicine', label: 'お薬' };

/** その日の項目がすべて済んだか（項目がなければ false） */
export function dayComplete(done: string[] | undefined, items: CheckItem[]): boolean {
  if (!items.length || !done) return false;
  return items.every((i) => done.includes(i.id));
}

/**
 * 連続日数: すべて済んだ日が今日まで（今日がまだなら昨日まで）何日続いているか。
 * best は記録全体での最長。
 */
export function checkStreak(days: Record<string, string[]> | undefined, items: CheckItem[], today: string): { current: number; best: number; todayDone: boolean } {
  const d = days ?? {};
  const todayDone = dayComplete(d[today], items);
  let current = 0;
  let cur = todayDone ? today : addDays(today, -1);
  while (dayComplete(d[cur], items)) {
    current += 1;
    cur = addDays(cur, -1);
  }
  const complete = Object.keys(d)
    .filter((k) => k <= today && dayComplete(d[k], items))
    .sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const k of complete) {
    run = prev && diffDays(prev, k) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return { current, best: Math.max(best, current), todayDone };
}

// ---- 予定（通院・ワクチン・予防） ----

export const CARE_LABEL: Record<CareKind, string> = {
  vaccine: '混合ワクチン',
  rabies: '狂犬病の予防注射',
  filaria: 'フィラリア予防',
  flea: 'ノミ・マダニ予防',
  checkup: '健康診断',
  hospital: '通院',
  trim: 'トリミング・爪切り',
  medicine: 'お薬',
  other: 'そのほか',
};

export const CARE_ICON: Record<CareKind, string> = {
  vaccine: '💉',
  rabies: '💉',
  filaria: '🦟',
  flea: '🐜',
  checkup: '🩺',
  hospital: '🏥',
  trim: '✂️',
  medicine: '💊',
  other: '📌',
};

/** 種類ごとの、はじめの間隔の目安（獣医師の指示があればそちらに合わせて変える） */
export const CARE_DEFAULT: Record<CareKind, { n: number; unit: IntervalUnit; season?: { from: number; to: number } }> = {
  vaccine: { n: 1, unit: 'year' },
  rabies: { n: 1, unit: 'year' },
  filaria: { n: 1, unit: 'month', season: { from: 5, to: 12 } },
  flea: { n: 1, unit: 'month' },
  checkup: { n: 1, unit: 'year' },
  hospital: { n: 0, unit: 'day' },
  trim: { n: 1, unit: 'month' },
  medicine: { n: 1, unit: 'day' },
  other: { n: 0, unit: 'day' },
};

export const careKindsFor = (sp: Species): CareKind[] =>
  sp === 'cat' ? ['vaccine', 'flea', 'filaria', 'checkup', 'hospital', 'trim', 'medicine', 'other'] : ['vaccine', 'rabies', 'filaria', 'flea', 'checkup', 'hospital', 'trim', 'medicine', 'other'];

export const UNIT_LABEL: Record<IntervalUnit, string> = { day: '日', week: '週間', month: 'か月', year: '年' };

export function addInterval(date: string, n: number, unit: IntervalUnit): string {
  if (unit === 'day') return addDays(date, n);
  if (unit === 'week') return addDays(date, n * 7);
  if (unit === 'month') return addMonths(date, n);
  return addMonths(date, n * 12);
}

/** その月が予防の時期の中か（11〜2 月のような年をまたぐ時期にも対応） */
export function inSeason(month: number, s: { from: number; to: number }): boolean {
  return s.from <= s.to ? month >= s.from && month <= s.to : month >= s.from || month <= s.to;
}

/** 時期の外の日付を、次の時期の始まり（その月の 1 日）へ動かす */
export function moveIntoSeason(date: string, s: { from: number; to: number }): string {
  const [y, m] = parts(date);
  if (inSeason(m, s)) return date;
  const year = m < s.from ? y : y + 1;
  return `${year}-${String(s.from).padStart(2, '0')}-01`;
}

/** 次回の日。手で決めた日があればそれ。無ければ前回 + 間隔（時期の外なら次の時期の始まり）。どちらも無ければ null */
export function nextDue(item: Pick<CareItem, 'last' | 'every' | 'next' | 'season'>): string | null {
  if (item.next) return item.next;
  if (!item.last || !(item.every.n > 0)) return null;
  const d = addInterval(item.last, item.every.n, item.every.unit);
  return item.season ? moveIntoSeason(d, item.season) : d;
}

export type DueState = 'over' | 'today' | 'soon' | 'later' | 'none';
export const SOON_DAYS = 7;

export function dueState(due: string | null, today: string): { state: DueState; days: number | null } {
  if (!due) return { state: 'none', days: null };
  const days = diffDays(today, due);
  if (days < 0) return { state: 'over', days };
  if (days === 0) return { state: 'today', days };
  if (days <= SOON_DAYS) return { state: 'soon', days };
  return { state: 'later', days };
}

export function dueText(days: number | null): string {
  if (days === null) return '次回は未定';
  if (days < 0) return `${-days}日すぎています`;
  if (days === 0) return '今日';
  if (days === 1) return 'あした';
  return `あと${days}日`;
}

/** 済んだ: 前回をその日に、手で決めた次回は消す（くり返さないものは次回を空に） */
export function markDone(item: CareItem, date: string): CareItem {
  return { ...item, last: date, next: '', history: [date, ...item.history.filter((h) => h !== date)].slice(0, 50) };
}

/** 次回が近い順（未定は最後） */
export function upcoming(items: CareItem[], today: string): { item: CareItem; due: string | null; state: DueState; days: number | null }[] {
  return items
    .map((item) => {
      const due = nextDue(item);
      return { item, due, ...dueState(due, today) };
    })
    .sort((a, b) => (a.due === b.due ? 0 : a.due === null ? 1 : b.due === null ? -1 : a.due < b.due ? -1 : 1));
}

// ---- 費用 ----

export const COST_LABEL: Record<CostCat, string> = {
  food: 'フード',
  treat: 'おやつ',
  medical: '病院・お薬',
  prevent: 'ワクチン・予防',
  insurance: 'ペット保険',
  trim: 'トリミング',
  goods: '用品・おもちゃ',
  toilet: 'トイレ用品',
  hotel: 'ホテル・シッター',
  other: 'そのほか',
};
export const COST_ORDER: CostCat[] = ['food', 'treat', 'toilet', 'goods', 'medical', 'prevent', 'insurance', 'trim', 'hotel', 'other'];

const sumOf = (l: CostRec[]) => l.reduce((a, c) => a + c.amount, 0);

/** 年の月ごとの合計（12 個）と年の合計 */
export function monthlyTotals(list: CostRec[], year: number, petId?: string): { months: number[]; total: number } {
  const months = Array(12).fill(0) as number[];
  for (const c of list) {
    if (petId && c.petId !== petId) continue;
    const [y, m] = parts(c.date);
    if (y === year) months[m - 1] += c.amount;
  }
  return { months, total: months.reduce((a, b) => a + b, 0) };
}

/** 期間（YYYY-MM か YYYY）のカテゴリ別の合計（多い順） */
export function byCategory(list: CostRec[], period: string, petId?: string): { cat: CostCat; amount: number }[] {
  const m = new Map<CostCat, number>();
  for (const c of list) {
    if (petId && c.petId !== petId) continue;
    if (!c.date.startsWith(period)) continue;
    m.set(c.cat, (m.get(c.cat) ?? 0) + c.amount);
  }
  return [...m].map(([cat, amount]) => ({ cat, amount })).sort((a, b) => b.amount - a.amount);
}

export function periodTotal(list: CostRec[], period: string, petId?: string): number {
  return sumOf(list.filter((c) => (!petId || c.petId === petId) && c.date.startsWith(period)));
}

/** 月の平均（記録のある最初の月から、指定の年の今月まで） */
export function monthlyAverage(list: CostRec[], year: number, uptoMonth: number, petId?: string): number {
  const { months } = monthlyTotals(list, year, petId);
  const first = months.findIndex((v) => v > 0);
  if (first < 0 || uptoMonth <= first) return 0;
  const span = months.slice(first, uptoMonth);
  return Math.round(span.reduce((a, b) => a + b, 0) / span.length);
}

// ---- 年間の費用の目安（シミュレーション） ----

export type SimItem = { id: string; label: string; per: 'month' | 'year'; hint: string };
export const SIM_ITEMS: SimItem[] = [
  { id: 'food', label: 'フード', per: 'month', hint: '1 か月' },
  { id: 'treat', label: 'おやつ', per: 'month', hint: '1 か月' },
  { id: 'toilet', label: 'トイレ用品（シーツ・砂）', per: 'month', hint: '1 か月' },
  { id: 'goods', label: '用品・おもちゃ', per: 'month', hint: '1 か月' },
  { id: 'insurance', label: 'ペット保険', per: 'month', hint: '1 か月' },
  { id: 'trim', label: 'トリミング・シャンプー', per: 'year', hint: '1 年' },
  { id: 'prevent', label: 'ワクチン・フィラリア・ノミダニ', per: 'year', hint: '1 年' },
  { id: 'checkup', label: '健康診断', per: 'year', hint: '1 年' },
  { id: 'medical', label: 'けが・病気のそなえ', per: 'year', hint: '1 年' },
  { id: 'hotel', label: 'ホテル・シッター', per: 'year', hint: '1 年' },
  { id: 'license', label: '登録・狂犬病の注射など', per: 'year', hint: '1 年' },
];

export type SimPreset = 'smallDog' | 'mediumDog' | 'largeDog' | 'cat';
export const SIM_PRESET_LABEL: Record<SimPreset, string> = { smallDog: '小型犬', mediumDog: '中型犬', largeDog: '大型犬', cat: '猫' };

/** 入力の例（あくまで例。地域・体格・フード・保険の種類で大きく変わる） */
export const SIM_PRESETS: Record<SimPreset, Record<string, number>> = {
  smallDog: { food: 4000, treat: 1500, toilet: 1500, goods: 1000, insurance: 2500, trim: 36000, prevent: 25000, checkup: 10000, medical: 20000, hotel: 15000, license: 4000 },
  mediumDog: { food: 6000, treat: 2000, toilet: 1500, goods: 1200, insurance: 3500, trim: 24000, prevent: 30000, checkup: 12000, medical: 25000, hotel: 20000, license: 4000 },
  largeDog: { food: 10000, treat: 2500, toilet: 2000, goods: 1500, insurance: 5000, trim: 30000, prevent: 45000, checkup: 15000, medical: 35000, hotel: 30000, license: 4000 },
  cat: { food: 3500, treat: 1000, toilet: 2000, goods: 800, insurance: 2000, trim: 0, prevent: 12000, checkup: 10000, medical: 20000, hotel: 10000, license: 0 },
};

export function simulate(values: Record<string, number>, years = 1): { monthly: number; yearly: number; total: number; parts: { id: string; label: string; yearly: number }[] } {
  const partsList = SIM_ITEMS.map((i) => {
    const v = Math.max(0, Number(values[i.id]) || 0);
    return { id: i.id, label: i.label, yearly: i.per === 'month' ? v * 12 : v };
  });
  const yearly = partsList.reduce((a, p) => a + p.yearly, 0);
  return { monthly: Math.round(yearly / 12), yearly, total: yearly * Math.max(0, years), parts: partsList };
}
