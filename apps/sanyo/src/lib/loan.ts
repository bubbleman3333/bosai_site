/**
 * ローンの返済（元利均等・元金均等、繰上げ返済、借入可能額の逆算、返済表）。
 * 年利は 10 進の有理数（例 1.5% → 3/2）。月利 = 年利 ÷ 12。
 * 利息は毎月「残高 × 月利」を 1 円未満切り捨て、元利均等の毎月返済額は 1 円未満切り捨て（金融機関の一般的な表示）、最終回で残高を精算する。
 * こうすると返済表の元金の合計は必ず借入額と一致する。
 */
import { divRound, rat, type Rat } from './num.ts';

export type Method = 'equal-payment' | 'equal-principal';
export const METHOD_LABEL: Record<Method, string> = { 'equal-payment': '元利均等', 'equal-principal': '元金均等' };

export type Row = { no: number; payment: number; principal: number; interest: number; balance: number; prepay: number };

/** 月利の分子・分母（年利% / 1200） */
function monthlyRate(annualPct: Rat): { a: bigint; b: bigint } {
  return { a: annualPct.n, b: annualPct.d * 1200n };
}

/** 元利均等の毎月返済額（1 円未満切り捨て）。P·a·X / (b·(X − Y))、X = (b+a)^n, Y = b^n を BigInt で厳密に */
export function equalPayment(principal: number, annualPct: Rat, months: number): number {
  if (months <= 0 || principal <= 0) return 0;
  const { a, b } = monthlyRate(annualPct);
  if (a === 0n) return Number(divRound(BigInt(principal), BigInt(months), 'floor'));
  const X = (b + a) ** BigInt(months);
  const Y = b ** BigInt(months);
  return Number(divRound(BigInt(principal) * a * X, b * (X - Y), 'floor'));
}

/** 毎月返済額から借入可能額を逆算（元利均等）。端数のない計算上の返済額が予算以下になる最大の額（1 円未満切り捨て） */
export function maxPrincipal(payment: number, annualPct: Rat, months: number): number {
  if (months <= 0 || payment <= 0) return 0;
  const { a, b } = monthlyRate(annualPct);
  if (a === 0n) return payment * months;
  const X = (b + a) ** BigInt(months);
  const Y = b ** BigInt(months);
  return Number((BigInt(payment) * b * (X - Y)) / (a * X));
}

export type Prepay = { month: number; amount: number; type: 'shorten' | 'reduce' };

export type Schedule = {
  rows: Row[];
  totalPayment: number;
  totalInterest: number;
  totalPrincipal: number;
  firstPayment: number;
  lastPayment: number;
  months: number;
};

/** 返済表を作る（繰上げ返済は複数可、月の昇順） */
export function schedule(principal: number, annualPct: Rat, months: number, method: Method, prepays: Prepay[] = []): Schedule {
  const rows: Row[] = [];
  if (principal <= 0 || months <= 0) return { rows, totalPayment: 0, totalInterest: 0, totalPrincipal: 0, firstPayment: 0, lastPayment: 0, months: 0 };
  const { a, b } = monthlyRate(annualPct);
  let balance = principal;
  let payment = method === 'equal-payment' ? equalPayment(principal, annualPct, months) : 0;
  let principalEach = Math.floor(principal / months);
  let remaining = months; // 残りの回数（返済額軽減型で再計算に使う）
  const pp = [...prepays].filter((p) => p.amount > 0 && p.month >= 1).sort((x, y) => x.month - y.month);
  for (let no = 1; balance > 0 && no <= 1200; no++) {
    const interest = Number((BigInt(balance) * a) / b);
    let prin: number;
    if (method === 'equal-payment') prin = Math.min(balance, payment - interest);
    else prin = Math.min(balance, principalEach);
    const last = remaining <= 1 || prin >= balance;
    if (last) prin = balance;
    if (prin < 0) prin = 0; // 利息が返済額を上回る（ありえない設定）ときの保護
    balance -= prin;
    let prepay = 0;
    const plan = pp.filter((p) => p.month === no);
    for (const p of plan) {
      const amt = Math.min(balance, p.amount);
      prepay += amt;
      balance -= amt;
    }
    rows.push({ no, payment: prin + interest, principal: prin, interest, balance, prepay });
    remaining--;
    if (prepay > 0 && balance > 0) {
      const reduce = plan.some((p) => p.type === 'reduce');
      if (reduce) {
        // 返済額軽減型: 残りの回数はそのまま、返済額を計算しなおす
        if (method === 'equal-payment') payment = equalPayment(balance, annualPct, remaining);
        else principalEach = Math.floor(balance / remaining);
      } else {
        // 期間短縮型: 返済額（元金均等は毎月の元金）はそのまま。残りの回数は残高がなくなるまで
        remaining = Number.MAX_SAFE_INTEGER;
      }
    }
    if (rows.length > 1200) break;
  }
  const totalPayment = rows.reduce((s, r) => s + r.payment + r.prepay, 0);
  const totalInterest = rows.reduce((s, r) => s + r.interest, 0);
  const totalPrincipal = rows.reduce((s, r) => s + r.principal + r.prepay, 0);
  return { rows, totalPayment, totalInterest, totalPrincipal, firstPayment: rows[0]?.payment ?? 0, lastPayment: rows.at(-1)?.payment ?? 0, months: rows.length };
}

/** 年ごとの合計（返済表の要約） */
export function yearly(rows: Row[]): Array<{ year: number; payment: number; principal: number; interest: number; prepay: number; balance: number }> {
  const out: ReturnType<typeof yearly> = [];
  for (const r of rows) {
    const y = Math.ceil(r.no / 12);
    let cur = out[y - 1];
    if (!cur) out.push((cur = { year: y, payment: 0, principal: 0, interest: 0, prepay: 0, balance: 0 }));
    cur.payment += r.payment;
    cur.principal += r.principal;
    cur.interest += r.interest;
    cur.prepay += r.prepay;
    cur.balance = r.balance;
  }
  return out;
}

/** 返済表の CSV（Excel で開けるよう BOM 付き UTF-8、CRLF） */
export function scheduleCsv(rows: Row[]): string {
  const head = ['回', '年', '月', '返済額', '元金', '利息', '繰上げ返済', '残高'];
  const lines = rows.map((r) => [r.no, Math.ceil(r.no / 12), ((r.no - 1) % 12) + 1, r.payment, r.principal, r.interest, r.prepay, r.balance].join(','));
  return `﻿${[head.join(','), ...lines].join('\r\n')}\r\n`;
}

/** 返済負担率（年間返済額 ÷ 年収） */
export const burdenRatio = (monthlyPayment: number, annualIncome: number): Rat => (annualIncome > 0 ? rat(BigInt(monthlyPayment * 12), BigInt(annualIncome)) : rat(0n));
