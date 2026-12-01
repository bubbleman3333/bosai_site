/**
 * 家賃・初期費用・引っ越し・住み続ける費用の計算（DOM に触れない純粋な関数）。
 * 金額は整数円。割合は整数（月数は 1/10 か月単位、% は整数）。円未満は切り捨て。
 */
import { BUSY_PCT, CHUKAI_HALF_M10, CHUKAI_MAX_M10, DISTANCES, LIVING_ITEMS, LOADS, MOVING_BASE, NENSHU_PCTS, SHINSA_MULT, TAX_PCT, TEDORI_RATIOS, type DistanceId, type LoadId, type PeopleId } from './config.ts';
import { daysInMonth, parseYmd, yearDays } from './date.ts';

/** 0 以上の整数にそろえる（NaN・負・小数・巨大な値を丸める） */
export const toYen = (v: unknown, max = 1_000_000_000): number => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[,，円\s]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(max, Math.floor(n));
};
/** 月数（例: 1.5）を 1/10 か月の整数に */
export const toM10 = (v: unknown, max = 240): number => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[,，か月ヶヵ\s]/g, ''));
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(max, Math.round(n * 10));
};
export const m10Label = (m10: number) => `${m10 % 10 === 0 ? m10 / 10 : (m10 / 10).toFixed(1)} か月`;
/** a × num ÷ den の切り捨て（整数のまま） */
export const mulDiv = (a: number, num: number, den: number) => (den <= 0 ? 0 : Math.floor((a * num) / den));
/** 1,000 円単位に丸める（四捨五入） */
export const round1000 = (n: number) => Math.round(n / 1000) * 1000;

// ───────── 家賃の目安 ─────────

export type RentGuide = { id: string; label: string; amount: number };

/** 手取り月収から（管理費込みの家賃の目安） */
export function rentFromTedori(tedori: number, allowance = 0): RentGuide[] {
  return TEDORI_RATIOS.map((r) => ({ id: r.id, label: r.label, amount: mulDiv(toYen(tedori), r.num, r.den) + toYen(allowance) }));
}

/** 年収（額面）から（年収 × % ÷ 12） */
export function rentFromNenshu(nenshu: number, allowance = 0): RentGuide[] {
  return NENSHU_PCTS.map((p) => ({ id: `n${p}`, label: `年収の ${p}%`, amount: mulDiv(toYen(nenshu), p, 1200) + toYen(allowance) }));
}

/** 生活費の内訳から逆算: 手取り − 生活費 − 貯金 ＋ 住宅手当 */
export function rentFromLiving(tedori: number, items: Record<string, number>, saving: number, allowance = 0) {
  const living = Object.values(items).reduce((s, v) => s + toYen(v), 0);
  const rest = toYen(tedori) + toYen(allowance) - living - toYen(saving);
  return { living, rest, ok: rest > 0 };
}

export type Household = 'one' | 'two' | 'family';
export const livingDefaults = (h: Household): Record<string, number> => Object.fromEntries(LIVING_ITEMS.map((i) => [i.id, i[h]]));

/** 家賃から必要な収入の目安（逆算） */
export function needIncome(rent: number) {
  const r = toYen(rent);
  return { tedoriThird: r * 3, tedoriQuarter: r * 4, nenshuShinsa: r * SHINSA_MULT };
}

// ───────── 初期費用 ─────────

export type ChukaiMode = 'max' | 'half' | 'zero' | 'yen';
export type HiwariMethod = 'actual' | 'd30' | 'y365';

export type Bukken = {
  id: string;
  name: string;
  rent: number;
  kanri: number;
  shikiM10: number;
  reikinM10: number;
  chukai: ChukaiMode;
  chukaiYen: number;
  /** 前家賃（翌月分の家賃＋管理費）を払うか */
  mae: boolean;
  /** 入居日（YYYY-MM-DD）。空なら日割りなし */
  moveIn: string;
  hiwari: HiwariMethod;
  /** 保証会社の初回保証料（月額に対する %） */
  hoshoPct: number;
  /** 保証会社の初回保証料（円で指定。0 より大きければ % より優先） */
  hoshoYen: number;
  /** 保証会社の年間の更新料 */
  hoshoRenew: number;
  /** 火災保険（2 年ぶん） */
  kasai: number;
  kagi: number;
  shodoku: number;
  /** その他（クリーニング前払い・サポート料など） */
  other: number;
  /** フリーレント（か月） */
  free: number;
  koushinM10: number;
  cycleY: number;
  jimu: number;
  memo: string;
};

export const monthly = (b: Pick<Bukken, 'rent' | 'kanri'>) => toYen(b.rent) + toYen(b.kanri);

/** 仲介手数料の上限（家賃 × 月数 ×（1 ＋ 消費税率）。円未満切り捨て） */
export function chukaiLimit(rent: number, m10 = CHUKAI_MAX_M10, taxPct = TAX_PCT): number {
  return mulDiv(toYen(rent), m10 * (100 + taxPct), 1000);
}
export function chukaiFee(b: Pick<Bukken, 'rent' | 'chukai' | 'chukaiYen'>): number {
  if (b.chukai === 'max') return chukaiLimit(b.rent, CHUKAI_MAX_M10);
  if (b.chukai === 'half') return chukaiLimit(b.rent, CHUKAI_HALF_M10);
  if (b.chukai === 'yen') return toYen(b.chukaiYen);
  return 0;
}
/** 入力した仲介手数料が上限（1 か月＋税）を超えているか */
export const chukaiOver = (b: Pick<Bukken, 'rent' | 'chukai' | 'chukaiYen'>) => b.chukai === 'yen' && toYen(b.chukaiYen) > chukaiLimit(b.rent);

export type Hiwari = { days: number; dim: number; amount: number; full: boolean };
/**
 * 入居日から月末までの日割り（家賃＋管理費）。1 日入居ならその月は丸ごと 1 か月分（full）。
 * - actual: 月額 × 日数 ÷ その月の日数
 * - d30: 月額 × 日数 ÷ 30（31 日の月でも 30 日を上限）
 * - y365: 月額 × 12 × 日数 ÷ その年の日数（うるう年は 366）
 */
export function hiwari(monthlyYen: number, moveIn: string, method: HiwariMethod = 'actual'): Hiwari | null {
  const d = parseYmd(moveIn);
  if (!d) return null;
  const dim = daysInMonth(d.y, d.m);
  const days = dim - d.d + 1;
  const m = toYen(monthlyYen);
  if (d.d === 1) return { days, dim, amount: m, full: true };
  let amount: number;
  if (method === 'd30') amount = mulDiv(m, Math.min(days, 30), 30);
  else if (method === 'y365') amount = mulDiv(m * 12, days, yearDays(d.y));
  else amount = mulDiv(m, days, dim);
  return { days, dim, amount: Math.min(amount, m), full: false };
}

export type CostLine = { id: string; label: string; amount: number; taxable?: boolean; hint?: string };

/** 保証会社の初回保証料 */
export const hoshoFee = (b: Pick<Bukken, 'rent' | 'kanri' | 'hoshoPct' | 'hoshoYen'>) => (toYen(b.hoshoYen) > 0 ? toYen(b.hoshoYen) : mulDiv(monthly(b), Math.min(300, toYen(b.hoshoPct)), 100));

/** 初期費用の内訳（0 円の項目も返す） */
export function initialCosts(b: Bukken): { lines: CostLine[]; total: number; months: number; hiwari: Hiwari | null } {
  const mon = monthly(b);
  const hw = b.moveIn ? hiwari(mon, b.moveIn, b.hiwari) : null;
  // フリーレントは、まず前家賃・日割りから引くことが多い（契約による）。ここでは月額 × か月数を割引として最後に引く
  const freeYen = Math.min(toYen(b.free, 24), 24) * mon;
  const lines: CostLine[] = [
    { id: 'shiki', label: `敷金（${m10Label(b.shikiM10)}）`, amount: mulDiv(toYen(b.rent), b.shikiM10, 10), hint: '退去時に原状回復費用などを引いて返ってくるお金（預け金）' },
    { id: 'reikin', label: `礼金（${m10Label(b.reikinM10)}）`, amount: mulDiv(toYen(b.rent), b.reikinM10, 10), hint: '大家さんへのお礼で、返ってこないお金' },
    { id: 'chukai', label: b.chukai === 'max' ? '仲介手数料（1 か月＋税）' : b.chukai === 'half' ? '仲介手数料（0.5 か月＋税）' : '仲介手数料', amount: chukaiFee(b), taxable: true },
    { id: 'mae', label: '前家賃（翌月分の家賃＋管理費）', amount: b.mae ? mon : 0 },
    { id: 'hiwari', label: hw ? (hw.full ? '入居月の家賃＋管理費（1 日入居）' : `日割り家賃（${hw.days}/${hw.dim} 日）`) : '日割り家賃（入居日を入れると計算）', amount: hw ? hw.amount : 0 },
    { id: 'hosho', label: toYen(b.hoshoYen) > 0 ? '保証会社の初回保証料' : `保証会社の初回保証料（月額の ${toYen(b.hoshoPct)}%）`, amount: hoshoFee(b) },
    { id: 'kasai', label: '火災保険（2 年）', amount: toYen(b.kasai) },
    { id: 'kagi', label: '鍵交換', amount: toYen(b.kagi), taxable: true },
    { id: 'shodoku', label: '消毒・抗菌', amount: toYen(b.shodoku), taxable: true },
    { id: 'other', label: 'その他（サポート料・クリーニング前払いなど）', amount: toYen(b.other) },
  ];
  if (freeYen > 0) lines.push({ id: 'free', label: `フリーレント（${toYen(b.free, 24)} か月）`, amount: -freeYen });
  const total = Math.max(0, lines.reduce((s, l) => s + l.amount, 0));
  return { lines, total, months: toYen(b.rent) > 0 ? Math.round((total * 10) / toYen(b.rent)) / 10 : 0, hiwari: hw };
}

/** 交渉や見直しで減らせる「かもしれない」項目（断定しない） */
export function savingHints(b: Bukken): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [];
  if (b.reikinM10 > 0) out.push({ id: 'reikin', text: '礼金: 空室が長い物件や閑散期（5〜8 月・11〜12 月ごろ）は、減額に応じてもらえる場合があります。' });
  if (b.chukai === 'max' || chukaiOver(b)) out.push({ id: 'chukai', text: '仲介手数料: 居住用の借主の負担は、承諾がなければ 0.5 か月分＋税までが原則です。1 か月分の場合は、承諾の内容を確かめてみましょう。' });
  if (toYen(b.shodoku) > 0) out.push({ id: 'shodoku', text: '消毒・抗菌: 任意のオプションのことが多く、外せる場合があります。' });
  if (toYen(b.other) > 0) out.push({ id: 'other', text: 'その他（サポート料など）: 加入が必須かどうか、内容を確かめてみましょう。' });
  if (toYen(b.kasai) > 0) out.push({ id: 'kasai', text: '火災保険: 補償の内容が条件を満たせば、自分で選んだ保険にできる場合があります。' });
  if (b.moveIn && !b.moveIn.endsWith('-01')) out.push({ id: 'moveIn', text: '入居日: 家賃の発生日（契約開始日）を調整できると、日割りと前家賃が変わります。' });
  if (toYen(b.free) === 0) out.push({ id: 'free', text: 'フリーレント: 家賃の値下げは難しくても、最初の 1 か月を無料にしてもらえる場合があります。' });
  return out;
}

// ───────── 住む年数での総額 ─────────

/** 期間 m か月のうち、t0, t0+step, … の時点（t < m）で起きる回数 */
export const occurrences = (months: number, t0: number, step: number) => (step <= 0 || t0 >= months ? 0 : Math.floor((months - 1 - t0) / step) + 1);

export type Total = { months: number; initial: number; rentPaid: number; koushin: number; hosho: number; kasai: number; total: number; perMonth: number; renewals: number };

/**
 * 住む年数（か月）での総額。入居月の日割り（または 1 日入居の当月分）は初期費用に含め、そのあとの months か月ぶんの家賃を数える。
 * 前家賃は最初の 1 か月ぶん、フリーレントは初期費用で引いた。更新料は周期ごと（ちょうど満了で退去なら払わない）。
 * 保証会社の更新料は 1 年ごと、火災保険は 2 年ごと。
 */
export function totalCost(b: Bukken, months: number): Total {
  const m = Math.max(0, Math.min(600, Math.floor(months)));
  const init = initialCosts(b);
  const mon = monthly(b);
  // 1 日入居なら、初期費用の「入居月の家賃」が 1 か月目
  const covered = (b.mae ? 1 : 0) + (init.hiwari?.full ? 1 : 0);
  const rentPaid = mon * Math.max(0, m - covered);
  const step = Math.max(1, Math.floor(b.cycleY || 2)) * 12;
  const renewals = occurrences(m, step, step);
  const koushin = renewals * (mulDiv(toYen(b.rent), b.koushinM10, 10) + toYen(b.jimu));
  const hosho = occurrences(m, 12, 12) * toYen(b.hoshoRenew);
  const kasai = occurrences(m, 24, 24) * toYen(b.kasai);
  const total = init.total + rentPaid + koushin + hosho + kasai;
  return { months: m, initial: init.total, rentPaid, koushin, hosho, kasai, total, perMonth: m > 0 ? Math.floor(total / m) : 0, renewals };
}

/** 比較: 総額がいちばん安い物件の id（同額なら先のもの） */
export function cheapest(list: Bukken[], months: number): string | null {
  let best: { id: string; total: number } | null = null;
  for (const b of list) {
    const t = totalCost(b, months).total;
    if (!best || t < best.total) best = { id: b.id, total: t };
  }
  return best?.id ?? null;
}

// ───────── 引っ越し費用 ─────────

export function movingEstimate(o: { distance: DistanceId; people: PeopleId; load: LoadId; busy: boolean }): { min: number; max: number } {
  const di = Math.max(0, DISTANCES.findIndex((d) => d.id === o.distance));
  const [lo, hi] = MOVING_BASE[o.people]?.[di] ?? MOVING_BASE.p1[0];
  const lp = LOADS.find((l) => l.id === o.load)?.pct ?? 100;
  let min = mulDiv(lo, lp, 100);
  let max = mulDiv(hi, lp, 100);
  if (o.busy) {
    min = mulDiv(min, BUSY_PCT[0], 100);
    max = mulDiv(max, BUSY_PCT[1], 100);
  }
  return { min: round1000(min), max: round1000(max) };
}

// ───────── 住み続ける・住み替え ─────────

export type Current = { rent: number; kanri: number; koushinM10: number; cycleY: number; jimu: number; hoshoRenew: number; kasai: number; /** 次の更新まで（か月） */ nextIn: number };

/** 今の部屋に months か月住み続けた費用 */
export function stayCost(c: Current, months: number) {
  const m = Math.max(0, Math.min(600, Math.floor(months)));
  const mon = toYen(c.rent) + toYen(c.kanri);
  const step = Math.max(1, Math.floor(c.cycleY || 2)) * 12;
  const t0 = Math.max(0, Math.floor(c.nextIn));
  const renewals = occurrences(m, t0, step);
  const koushin = renewals * (mulDiv(toYen(c.rent), c.koushinM10, 10) + toYen(c.jimu));
  // 火災保険は契約の更新と同じ時に更新する、保証会社は 1 年ごととみなす
  const kasai = renewals * toYen(c.kasai);
  const hosho = occurrences(m, 12, 12) * toYen(c.hoshoRenew);
  const total = mon * m + koushin + kasai + hosho;
  return { months: m, rent: mon * m, koushin, kasai, hosho, renewals, total };
}

/**
 * 住み替えた場合: 新居の総額（初期費用・更新を含む）＋ 引っ越し費用 ＋ 今の部屋の退去費用。
 * 損益分岐: 新居のほうが月額が安いとき、一時的な費用を何か月で取り戻せるか
 */
export function sumikae(c: Current, nb: Bukken, months: number, moving: number, taikyo: number) {
  const stay = stayCost(c, months);
  const move = totalCost(nb, months);
  const oneTime = move.initial + toYen(moving) + toYen(taikyo);
  const moveTotal = move.total + toYen(moving) + toYen(taikyo);
  const diffMonthly = toYen(c.rent) + toYen(c.kanri) - monthly(nb);
  const breakeven = diffMonthly > 0 ? Math.ceil(oneTime / diffMonthly) : null;
  return { stay, move, moveTotal, oneTime, diff: moveTotal - stay.total, diffMonthly, breakeven };
}

// ───────── 退去費用（原状回復）─────────

/**
 * 経過年数を考えた借主の負担（ガイドラインの考え方: 耐用年数で残存価値 1 円まで直線で減る）。
 * years = 0 の項目は経過年数を考えず、費用 × 負担割合。
 * cost: 張り替えなどの費用、ratioPct: 借主の故意・過失などで負担する範囲（%）、livedMonths: 住んだ月数
 */
export function tenantShare(cost: number, life: number, livedMonths: number, ratioPct = 100): number {
  const c = mulDiv(toYen(cost), Math.min(100, toYen(ratioPct)), 100);
  if (c === 0) return 0;
  if (!life) return c;
  const lifeM = life * 12;
  const lived = Math.max(0, Math.floor(livedMonths));
  if (lived >= lifeM) return 1;
  return Math.max(1, mulDiv(c, lifeM - lived, lifeM));
}
