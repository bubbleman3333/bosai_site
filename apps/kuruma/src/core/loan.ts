/**
 * カーローン（元利均等返済・ボーナス月の加算・据え置き（残価））の計算。純粋な関数だけ。
 * 月々の返済額は円未満を四捨五入し、最終回で端数を調整する（利息は毎回円未満切り捨て）。
 */

export type LoanInput = {
  /** 車両価格など（借りる前の金額） */
  price: number;
  /** 頭金 */
  down: number;
  /** 年利（%） */
  ratePct: number;
  /** 返済回数（月） */
  months: number;
  /** ボーナス月の加算額（1 回あたり。年 2 回） */
  bonus: number;
  /** 最終回に残す額（残価・据え置き）。0 なら通常の元利均等 */
  balloon: number;
};

export type LoanResult = {
  principal: number;
  /** 月々の返済額（最終回以外） */
  monthly: number;
  /** 最終回の返済額（月々の分。据え置きがあればそれを含む） */
  last: number;
  /** ボーナス月の加算額（1 回あたり）と回数 */
  bonus: number;
  bonusCount: number;
  /** ボーナス払いに回した元金 */
  bonusPrincipal: number;
  total: number;
  interest: number;
};

/** 元利均等の 1 回あたりの返済額（円未満四捨五入）。fv は最後に残す額 */
export function pmt(principal: number, rate: number, n: number, fv = 0): number {
  if (n <= 0) return 0;
  if (rate === 0) return Math.round((principal - fv) / n);
  const f = (1 + rate) ** n;
  return Math.round(((principal - fv / f) * rate * f) / (f - 1));
}

/** n 回払いの元利均等の返済を 1 回ずつ進めた合計（利息は毎回切り捨て、最終回で残り（据え置き額を含む）を払う） */
function schedule(principal: number, rate: number, n: number, pay: number): { total: number; last: number } {
  let bal = principal;
  let total = 0;
  let last = 0;
  for (let i = 1; i <= n; i++) {
    const interest = Math.floor(bal * rate);
    if (i === n) {
      last = bal + interest;
      total += last;
      break;
    }
    bal = bal + interest - pay;
    total += pay;
  }
  return { total, last };
}

export function carLoan(i: LoanInput): LoanResult | null {
  const principal = Math.round(i.price) - Math.round(i.down);
  const n = Math.floor(i.months);
  if (!(principal > 0) || !(n >= 1) || n > 120 || !(i.ratePct >= 0) || i.ratePct > 30) return null;
  const balloon = Math.min(Math.max(0, Math.round(i.balloon)), principal);
  const r = i.ratePct / 100 / 12;
  // ボーナス月は年 2 回（返済期間の 6 か月ごと）。加算額の現在価値をボーナス払いの元金にする
  const bonusCount = Math.floor(n / 6);
  const bonus = bonusCount > 0 ? Math.max(0, Math.round(i.bonus)) : 0;
  const r6 = i.ratePct / 100 / 2;
  let bonusPrincipal = 0;
  if (bonus > 0) bonusPrincipal = Math.round(r6 === 0 ? bonus * bonusCount : (bonus * (1 - (1 + r6) ** -bonusCount)) / r6);
  if (bonusPrincipal + balloon >= principal) return null;
  const mPrincipal = principal - bonusPrincipal;
  const monthly = pmt(mPrincipal, r, n, balloon);
  const m = schedule(mPrincipal, r, n, monthly);
  let bonusTotal = 0;
  if (bonus > 0) {
    const b = schedule(bonusPrincipal, r6, bonusCount, bonus);
    bonusTotal = b.total;
  }
  const total = m.total + bonusTotal;
  return { principal, monthly, last: m.last, bonus, bonusCount, bonusPrincipal, total, interest: total - principal };
}

/** 返済額の早見表用: 借入額・年利・年数から月々の返済額（ボーナスなし） */
export const monthlyOf = (principal: number, ratePct: number, years: number) => pmt(principal, ratePct / 100 / 12, years * 12);
