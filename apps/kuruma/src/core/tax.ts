/**
 * 自動車税（種別割）・軽自動車税（種別割）・自動車重量税・自賠責・維持費の合計（純粋な関数だけ）。
 * 表の値は config.ts。年度で変わることがあるので、画面では必ず「目安」「最新は公式で」と書く。
 */
import { DEFAULTS, JIBAISEKI_24, JIDOUSHA_ZEI, JUKA_YEARS, JURYO_ZEI, KEI_NEW_FROM, KEI_ZEI, KENSA_TESURYO, ZEI_NEW_FROM, type JuryoAge, type ZeiClass } from './config.ts';
import type { PowerType } from './calc.ts';

export type CarKind = 'futsu' | 'kei' | 'keiKamotsu';
export const KIND_LABEL: Record<CarKind, string> = { futsu: '普通自動車・小型自動車（乗用）', kei: '軽自動車（乗用）', keiKamotsu: '軽自動車（貨物）' };

/** 'YYYY-MM' を数に（比べやすく）。正しくなければ NaN */
const ym = (s: string) => {
  const m = /^(\d{4})-(\d{2})$/.exec(s);
  if (!m) return NaN;
  const mm = Number(m[2]);
  return mm >= 1 && mm <= 12 ? Number(m[1]) * 12 + (mm - 1) : NaN;
};
export const isYm = (s: unknown): s is string => typeof s === 'string' && !Number.isNaN(ym(s));

/** 排気量（cc）から区分。0 以下・未入力は null。境界はその区分に入る（1000cc は 1 リットル以下） */
export function zeiClass(cc: number): ZeiClass | null {
  if (!(cc > 0)) return null;
  return JIDOUSHA_ZEI.find((c) => cc <= c.maxCc) ?? null;
}

/** 年度（4 月始まり）。2026-05 → 2026、2027-02 → 2026 */
export function fiscalYear(today: string): number {
  const [y, m] = today.split('-').map(Number);
  return m >= 4 ? y : y - 1;
}

/**
 * 重課の対象か。初回登録（最初の新規検査）の年月から years 年を経過した月の属する年度の「翌年度」から重課。
 * つまり fy 年度に重課 ⇔ 初回登録が (fy − years) 年 3 月以前。電気・ハイブリッドは対象外。
 */
export function isJuka(power: PowerType, firstReg: string, fy: number): boolean {
  if (power === 'ev' || power === 'hybrid') return false;
  const years = power === 'diesel' ? JUKA_YEARS.diesel : JUKA_YEARS.gasoline;
  const r = ym(firstReg);
  if (Number.isNaN(r)) return false;
  return r <= ym(`${fy - years}-03`);
}

export type ZeiResult = {
  amount: number;
  /** 表のどの列か */
  column: 'new' | 'old' | 'juka';
  classLabel: string;
  /** 説明（画面に出す） */
  why: string;
};

/**
 * 自動車税（種別割）・軽自動車税（種別割）の年税額（自家用）。
 * EV は普通車なら「1 リットル以下」の区分。firstReg は初回新規登録（軽は最初の新規検査）の年月 YYYY-MM。
 */
export function yearlyTax(o: { kind: CarKind; cc: number; power: PowerType; firstReg: string; fy: number }): ZeiResult | null {
  if (!isYm(o.firstReg)) return null;
  const juka = isJuka(o.power, o.firstReg, o.fy);
  if (o.kind === 'kei' || o.kind === 'keiKamotsu') {
    const t = o.kind === 'kei' ? KEI_ZEI.jouyou : KEI_ZEI.kamotsu;
    const isNew = ym(o.firstReg) >= ym(KEI_NEW_FROM);
    const column = juka ? 'juka' : isNew ? 'new' : 'old';
    const amount = t.yen[column === 'new' ? 0 : column === 'old' ? 1 : 2];
    const why = juka ? '最初の新規検査から 13 年を経過しているため重課' : isNew ? '2015 年 4 月以降に最初の新規検査' : '2015 年 3 月以前に最初の新規検査';
    return { amount, column, classLabel: t.label, why };
  }
  const cls = o.power === 'ev' ? JIDOUSHA_ZEI[0] : zeiClass(o.cc);
  if (!cls) return null;
  const isNew = ym(o.firstReg) >= ym(ZEI_NEW_FROM);
  const column = juka ? 'juka' : isNew ? 'new' : 'old';
  const amount = cls.yen[column === 'new' ? 0 : column === 'old' ? 1 : 2];
  const why = juka
    ? `新規登録から ${o.power === 'diesel' ? 11 : 13} 年を経過しているため重課`
    : isNew
      ? '2019 年 10 月 1 日以降に初回新規登録（引き下げ後の税額）'
      : '2019 年 9 月 30 日以前に初回新規登録';
  return { amount, column, classLabel: o.power === 'ev' ? `電気自動車（${cls.label}の区分）` : cls.label, why };
}

/**
 * 普通車を年度の途中で新規登録したときの、その年度の自動車税（月割）。
 * 登録した月の翌月から 3 月までの月数 × 年税額 ÷ 12、100 円未満切り捨て。軽自動車には月割がない（null）。
 */
export function tsukiwari(yearly: number, regMonth: number, kind: CarKind): { months: number; amount: number } | null {
  if (kind !== 'futsu' || !(yearly > 0) || !(regMonth >= 1 && regMonth <= 12)) return null;
  // 4 月登録 → 11 か月、12 月 → 3 か月、2 月 → 1 か月、3 月 → 0 か月（翌年度から 1 年分）
  const m = regMonth === 3 ? 0 : regMonth > 3 ? 15 - regMonth : 3 - regMonth;
  return { months: m, amount: Math.floor((yearly * m) / 12 / 100) * 100 };
}

/** 自動車重量税（2 年分の継続検査）。乗用は車両重量（トン）0.5 トンごと */
export function juryoZei(kind: CarKind, weightT: number, age: JuryoAge): number | null {
  const i = ['eco', 'n', 'y13', 'y18'].indexOf(age);
  if (i < 0) return null;
  if (kind !== 'futsu') return JURYO_ZEI.kei[i];
  if (!(weightT > 0)) return null;
  const halfTons = Math.ceil(Math.round(weightT * 1000) / 500);
  return halfTons * JURYO_ZEI.futsuPerHalfTon[i];
}

export const jibaiseki24 = (kind: CarKind) => (kind === 'futsu' ? JIBAISEKI_24.futsu : JIBAISEKI_24.kei);

export type IjiInput = {
  kind: CarKind;
  /** 年税額（自動車税・軽自動車税） */
  tax: number;
  /** 2 年ごとの重量税・自賠責・検査手数料・整備費用 */
  juryo: number;
  jibaiseki: number;
  tesuryo: number;
  seibi: number;
  /** 年額 */
  hoken: number;
  maint: number;
  /** 月額 */
  parking: number;
  other: number;
  loan: number;
  /** 燃料代（年）の計算 */
  annualKm: number;
  nenpi: number;
  unitPrice: number;
};

export type IjiLine = { id: string; label: string; year: number; note?: string };
export type IjiResult = { lines: IjiLine[]; year: number; month: number; perKm: number; shaken: number };

/** 維持費の合計（年・月・1 km あたり）。2 年ごとの費用は半分にして 1 年分にする */
export function ijiTotal(i: IjiInput): IjiResult {
  const half = (n: number) => Math.round(Math.round(n) / 2);
  const fuel = i.annualKm > 0 && i.nenpi > 0 && i.unitPrice > 0 ? Math.round((i.annualKm / i.nenpi) * i.unitPrice) : 0;
  const shaken = Math.round(i.juryo) + Math.round(i.jibaiseki) + Math.round(i.tesuryo) + Math.round(i.seibi);
  const lines: IjiLine[] = [
    { id: 'tax', label: i.kind === 'futsu' ? '自動車税（種別割）' : '軽自動車税（種別割）', year: Math.round(i.tax) },
    { id: 'shaken', label: '車検（重量税・自賠責・手数料・整備）の 1 年分', year: half(shaken), note: `2 年ごとに ${shaken.toLocaleString('ja-JP')} 円` },
    { id: 'hoken', label: '任意保険', year: Math.round(i.hoken) },
    { id: 'fuel', label: '燃料代', year: fuel, note: i.annualKm > 0 ? `年 ${i.annualKm.toLocaleString('ja-JP')} km` : undefined },
    { id: 'parking', label: '駐車場', year: Math.round(i.parking) * 12 },
    { id: 'maint', label: 'メンテナンス（オイル・タイヤなど）', year: Math.round(i.maint) },
    { id: 'other', label: '高速代・洗車・その他', year: Math.round(i.other) * 12 },
    { id: 'loan', label: 'ローンの返済', year: Math.round(i.loan) * 12 },
  ];
  const year = lines.reduce((s, l) => s + l.year, 0);
  return { lines, year, month: Math.round(year / 12), perKm: i.annualKm > 0 ? Math.round((year / i.annualKm) * 10) / 10 : 0, shaken };
}

/** 画面の初期値（普通車 1.5 リットル・ガソリン） */
export const ijiDefaults = (kind: CarKind) => ({
  hoken: DEFAULTS.hokenYear,
  maint: kind === 'futsu' ? DEFAULTS.maintYear : 20000,
  seibi: kind === 'futsu' ? DEFAULTS.seibi : 40000,
  tesuryo: KENSA_TESURYO,
});
