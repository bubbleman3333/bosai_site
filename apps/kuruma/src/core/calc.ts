/**
 * ガソリン代・割り勘・1 km あたりの単価・通勤・EV の電気代・車種の比較（純粋な関数だけ）。
 * 金額は整数円。距離・燃費・単価は小数を受けつける。
 */

/** 文字や数値から 0 以上の数にする（全角数字・カンマ・空白を許す）。max で頭打ち、digits で小数の桁を丸める */
export function toNum(v: unknown, max = 1e9, digits = 2): number {
  let n: number;
  if (typeof v === 'number') n = v;
  else if (typeof v === 'string') {
    const s = v.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s円]/g, '');
    n = s === '' ? 0 : Number(s);
  } else n = 0;
  if (!Number.isFinite(n) || n < 0) return 0;
  const f = 10 ** digits;
  return Math.min(max, Math.round(n * f) / f);
}
/** 整数円（0 以上） */
export const toYen = (v: unknown, max = 1e10) => Math.round(toNum(v, max, 0));

/** 円未満を四捨五入 */
export const roundYen = (n: number) => Math.round(n + 1e-9);

export type GasInput = {
  /** 片道の距離（km） */
  km: number;
  /** 燃費（km/L）。EV のときは電費（km/kWh） */
  nenpi: number;
  /** 単価（円/L・円/kWh） */
  price: number;
  /** 往復なら true */
  roundTrip: boolean;
  /** 高速代・駐車場など（往復の合計を入れる。円） */
  toll: number;
  parking: number;
};

export type GasResult = {
  /** 走る距離の合計（km） */
  distance: number;
  /** 使う燃料（L・kWh）。小数 2 桁 */
  fuel: number;
  /** 燃料代（円） */
  fuelCost: number;
  /** 燃料代＋高速代＋駐車場（円） */
  total: number;
  /** 1 km あたりの燃料代（円）。小数 2 桁 */
  perKm: number;
};

export function gasCost(i: GasInput): GasResult | null {
  if (!(i.km > 0) || !(i.nenpi > 0) || !(i.price > 0)) return null;
  const distance = i.roundTrip ? i.km * 2 : i.km;
  const fuel = distance / i.nenpi;
  const fuelCost = roundYen(fuel * i.price);
  return {
    distance: Math.round(distance * 100) / 100,
    fuel: Math.round(fuel * 100) / 100,
    fuelCost,
    total: fuelCost + Math.round(i.toll) + Math.round(i.parking),
    perKm: perKm(i.price, i.nenpi),
  };
}

/** 1 km あたりの燃料代（円・小数 2 桁）。単価 ÷ 燃費 */
export function perKm(price: number, nenpi: number): number {
  if (!(price > 0) || !(nenpi > 0)) return 0;
  return Math.round((price / nenpi) * 100) / 100;
}

export type Unit = 1 | 10 | 100;
export type WarikanResult = {
  /** 負担する人数 */
  payers: number;
  /** 1 人あたり（端数を切り捨てた額） */
  each: number;
  /** 運転した人（幹事）の負担。負担する側なら each＋端数、負担しないなら 0 */
  driver: number;
  /** 端数（運転した人・幹事が持つ額） */
  remainder: number;
  /** 割らずにそのまま割った額（参考・小数あり） */
  exact: number;
};

/**
 * 割り勘。total を people 人で割る。unit 円単位で切り捨て、端数は運転した人（幹事）が持つ。
 * driverPays=false のときは運転した人を除いた人数で割り、端数は同乗者のうち集める人（幹事）が持つ（driver には 0）。
 */
export function warikan(total: number, people: number, unit: Unit = 1, driverPays = true): WarikanResult | null {
  const t = Math.round(total);
  const n = Math.floor(people);
  if (!(t > 0) || !(n >= 1)) return null;
  const payers = driverPays ? n : n - 1;
  if (payers < 1) return null;
  const each = Math.floor(t / payers / unit) * unit;
  const remainder = t - each * payers;
  return { payers, each, driver: driverPays ? each + remainder : 0, remainder, exact: t / payers };
}

/** 通勤のガソリン代（月）。片道 km × 2 × 日数 × 1 km あたり。円未満四捨五入 */
export function commute(oneWayKm: number, days: number, price: number, nenpi: number): { monthKm: number; month: number; year: number; perKm: number } | null {
  if (!(oneWayKm > 0) || !(days > 0) || !(price > 0) || !(nenpi > 0)) return null;
  const monthKm = oneWayKm * 2 * days;
  const month = roundYen((monthKm / nenpi) * price);
  return { monthKm: Math.round(monthKm * 10) / 10, month, year: month * 12, perKm: perKm(price, nenpi) };
}

/** 1 年間の燃料代（円）。年間走行距離 ÷ 燃費 × 単価 */
export function annualFuel(annualKm: number, nenpi: number, price: number): number {
  if (!(annualKm > 0) || !(nenpi > 0) || !(price > 0)) return 0;
  return roundYen((annualKm / nenpi) * price);
}

export type PowerType = 'gasoline' | 'diesel' | 'hybrid' | 'ev';
export const POWER_LABEL: Record<PowerType, string> = { gasoline: 'ガソリン車', diesel: 'ディーゼル車', hybrid: 'ハイブリッド車', ev: '電気自動車（EV）' };

export type CarSpec = {
  name: string;
  /** 購入価格（諸費用込みのつもり） */
  price: number;
  /** 乗り終えたときの売却額（残価） */
  residual: number;
  power: PowerType;
  /** 燃費 km/L（EV は km/kWh） */
  nenpi: number;
  /** 単価 円/L（EV は 円/kWh） */
  unitPrice: number;
  /** 税・保険・車検・メンテなど、燃料代以外の年間の費用 */
  fixedYear: number;
};

export type CarTotal = { fuelYear: number; runYear: number; total: number; perMonth: number; perKm: number };

/** years 年乗ったときの総額（購入価格 − 残価 ＋ 年数 ×（燃料代＋固定費）） */
export function carTotal(c: CarSpec, years: number, annualKm: number): CarTotal {
  const fuelYear = annualFuel(annualKm, c.nenpi, c.unitPrice);
  const runYear = fuelYear + Math.round(c.fixedYear);
  const total = Math.round(c.price) - Math.round(c.residual) + runYear * years;
  const months = years * 12;
  return { fuelYear, runYear, total, perMonth: months > 0 ? Math.round(total / months) : 0, perKm: annualKm > 0 && years > 0 ? Math.round((total / (annualKm * years)) * 10) / 10 : 0 };
}

/**
 * 高い車（A）の差額を、毎年の維持費の安さで取り返すまでの年数（残価は考えない）。
 * 取り返せないときは null。A のほうが安いときは 0。
 */
export function breakEvenYears(a: CarSpec, b: CarSpec, annualKm: number): number | null {
  const ta = carTotal(a, 1, annualKm);
  const tb = carTotal(b, 1, annualKm);
  const extra = Math.round(a.price) - Math.round(b.price);
  if (extra <= 0) return 0;
  const save = tb.runYear - ta.runYear;
  if (save <= 0) return null;
  return Math.round((extra / save) * 10) / 10;
}

/** 総額で並べた年ごとの累計（グラフ用）。0 年目は購入価格 */
export function cumulative(c: CarSpec, years: number, annualKm: number): number[] {
  const run = carTotal(c, 1, annualKm).runYear;
  return Array.from({ length: years + 1 }, (_, y) => Math.round(c.price) + run * y);
}
