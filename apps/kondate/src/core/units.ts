/**
 * 分量の読み取り・家庭の単位での表示・人数換算。DOM に触れない純粋な関数だけ。
 * 体積は mL で持つ（大さじ 15・小さじ 5・カップ 200）。
 */
import { gramsPer, type Food } from '../data/foods.ts';

export const ML = { tbsp: 15, tsp: 5, cup: 200 } as const;
export type SpoonUnit = keyof typeof ML;
export const SPOON_JA: Record<SpoonUnit, string> = { tbsp: '大さじ', tsp: '小さじ', cup: 'カップ' };

/** 数の単位（個・本…）。これ以外の単位も読めるが、ここにあるものは「数」として扱う */
export const COUNT_UNITS = ['個', '本', '枚', '片', 'かけ', '束', '袋', '丁', 'パック', '切れ', '玉', '株', '房', '缶', '尾', '杯', '合', '節', '粒', 'さや', 'カップ分', '箱', '膳', '人分', '包', '個分', '本分', '缶分', '株分'] as const;

export type Amount =
  | { kind: 'vol'; ml: number }
  | { kind: 'mass'; g: number }
  | { kind: 'count'; n: number; unit: string }
  | { kind: 'text'; text: string };

// ---------- 数の表記 ----------

/** 全角数字・記号を半角に */
export function normalizeDigits(s: string): string {
  return s
    .replace(/[０-９．／]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[〜～]/g, '~')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 「1と1/2」「1 1/2」「1/2」「1.5」「½」を数に。読めなければ NaN */
export function parseNumber(s: string): number {
  const t = normalizeDigits(s).replace(/½/g, '1/2').replace(/¼/g, '1/4').replace(/¾/g, '3/4');
  let m = t.match(/^(\d+(?:\.\d+)?)\s*(?:と|\s)\s*(\d+)\/(\d+)$/);
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = t.match(/^(\d+)\/(\d+)$/);
  if (m) return Number(m[2]) === 0 ? NaN : Number(m[1]) / Number(m[2]);
  m = t.match(/^\d+(?:\.\d+)?$/);
  if (m) return Number(t);
  return NaN;
}

/** 1/4 きざみの分数で表す（1.5 → 1と1/2、0.25 → 1/4）。1/4 で表せない値は小数 */
export function fracText(x: number, step = 4): string {
  const q = Math.round(x * step);
  if (Math.abs(q / step - x) > 1e-6 && step === 4) return roundText(x);
  const whole = Math.floor(q / step);
  const rest = q % step;
  if (rest === 0) return String(whole);
  const g = gcd(rest, step);
  const f = `${rest / g}/${step / g}`;
  return whole ? `${whole}と${f}` : f;
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** 見やすく丸めた数（10 以上は整数、1 以上は 0.1、1 未満は 0.01 まで。末尾の 0 は消す） */
export function roundText(x: number): string {
  if (!Number.isFinite(x)) return '—';
  const a = Math.abs(x);
  const v = a >= 10 ? Math.round(x) : a >= 1 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100;
  return String(v);
}

/** 倍率（小数第 2 位まで） */
export function ratioText(x: number): string {
  return Number.isFinite(x) ? String(Math.round(x * 100) / 100) : '—';
}

// ---------- 家庭の単位で表す ----------

/**
 * mL を家庭の計量で表す。
 * - 100 mL 以上: カップ（1/4 きざみ）＋残りを大さじ・小さじで
 * - それ未満: 大さじ＋小さじ（小さじ 1/4 きざみ）。「大さじ1と1/2」「小さじ1/2」のように書く
 * - 小さじ 1/8 未満は「少々」
 */
export function householdVolume(ml: number): string {
  if (!(ml > 0)) return '0';
  if (ml < 0.6) return '少々';
  if (ml >= 100) {
    const quarters = Math.floor(ml / 50 + 1e-9);
    const rest = ml - quarters * 50;
    const cupText = `カップ${fracText(quarters / 4)}`;
    if (rest < 1.25 * 0.5 + 1e-9) return cupText;
    // 残りが 1/4 カップにほぼ届くなら繰り上げ
    if (rest > 50 - 1.25 * 0.5) return `カップ${fracText((quarters + 1) / 4)}`;
    return `${cupText}と${spoonText(rest)}`;
  }
  return spoonText(ml);
}

/** 100 mL 未満を大さじ・小さじで */
function spoonText(ml: number): string {
  let tbsp = Math.floor(ml / 15 + 1e-9);
  let q = Math.round((ml - tbsp * 15) / 1.25); // 小さじ 1/4 の個数（0〜12）
  if (q >= 12) {
    tbsp += 1;
    q = 0;
  }
  if (tbsp === 0 && q === 0) return '少々';
  if (q === 0) return `大さじ${tbsp}`;
  if (q === 6) return tbsp ? `大さじ${tbsp}と1/2` : '大さじ1/2';
  const tsp = `小さじ${fracText(q / 4)}`;
  return tbsp ? `大さじ${tbsp}と${tsp}` : tsp;
}

/** 重さを見やすく（100 g 以上は 5 g、10 g 以上は 1 g、それ未満は 0.5 g きざみ） */
export function gramText(g: number): string {
  if (!(g > 0)) return '0g';
  if (g >= 1000) return `${Math.round(g / 10) / 100}kg`;
  const step = g >= 100 ? 5 : g >= 10 ? 1 : 0.5;
  const v = Math.max(step, Math.round(g / step) * step);
  return `${v}g`;
}

/** 数（個・本）を 1/4 きざみで */
export function countText(n: number, unit: string): string {
  if (!(n > 0)) return `0${unit}`;
  const step = n >= 10 ? 1 : n >= 3 ? 2 : 4;
  const v = Math.max(1 / step, Math.round(n * step) / step);
  return `${fracText(v)}${unit}`;
}

export function amountText(a: Amount): string {
  switch (a.kind) {
    case 'vol':
      return householdVolume(a.ml);
    case 'mass':
      return gramText(a.g);
    case 'count':
      return countText(a.n, a.unit);
    default:
      return a.text;
  }
}

// ---------- 読み取り ----------

/**
 * 分量の文字列を読む。例: 「大さじ1と1/2」「小さじ1/2」「カップ1」「200ml」「150g」「1/2個」「2かけ」「少々」
 * 「1〜2個」のような幅は大きいほうではなく、はじめの数で読む（材料の合計を少なめにしないよう、買い物では幅を残す）。
 */
export function parseAmount(raw: string): Amount {
  const s = normalizeDigits(raw).replace(/cc/gi, 'ml').replace(/ｍｌ|mL|ML|ミリリットル/g, 'ml').replace(/ｇ|グラム/g, 'g');
  if (!s) return { kind: 'text', text: '' };
  let m = s.match(/^(大さじ|小さじ|カップ)\s*([\d./と ]+)$/);
  if (m) {
    const n = parseNumber(m[2]);
    if (Number.isFinite(n)) return { kind: 'vol', ml: n * (m[1] === '大さじ' ? 15 : m[1] === '小さじ' ? 5 : 200) };
  }
  // 「大さじ1と小さじ1」
  m = s.match(/^大さじ\s*([\d./と ]+?)\s*と\s*小さじ\s*([\d./と ]+)$/);
  if (m) {
    const a = parseNumber(m[1]);
    const b = parseNumber(m[2]);
    if (Number.isFinite(a) && Number.isFinite(b)) return { kind: 'vol', ml: a * 15 + b * 5 };
  }
  m = s.match(/^カップ\s*([\d./と ]+?)\s*と\s*(大さじ|小さじ)\s*([\d./と ]+)$/);
  if (m) {
    const a = parseNumber(m[1]);
    const b = parseNumber(m[3]);
    if (Number.isFinite(a) && Number.isFinite(b)) return { kind: 'vol', ml: a * 200 + b * (m[2] === '大さじ' ? 15 : 5) };
  }
  m = s.match(/^([\d./と ]+?)\s*(ml|l|L|リットル)$/);
  if (m) {
    const n = parseNumber(m[1]);
    if (Number.isFinite(n)) return { kind: 'vol', ml: /^(l|L|リットル)$/.test(m[2]) ? n * 1000 : n };
  }
  m = s.match(/^([\d./と ]+?)\s*(g|kg)$/);
  if (m) {
    const n = parseNumber(m[1]);
    if (Number.isFinite(n)) return { kind: 'mass', g: m[2] === 'kg' ? n * 1000 : n };
  }
  m = s.match(/^([\d./と ]+?)\s*(カップ|大さじ|小さじ)$/);
  if (m) {
    const n = parseNumber(m[1]);
    if (Number.isFinite(n)) return { kind: 'vol', ml: n * (m[2] === '大さじ' ? 15 : m[2] === '小さじ' ? 5 : 200) };
  }
  // 「1/2個」「2かけ」「1と1/2本」。幅「1~2個」は最初の数
  m = s.match(/^([\d./と ]+?)(?:~[\d./]+)?\s*([^\d\s./~]{1,4})$/);
  if (m) {
    const n = parseNumber(m[1]);
    if (Number.isFinite(n)) return { kind: 'count', n, unit: m[2] };
  }
  // 「卵 2」のように単位なし
  const n = parseNumber(s);
  if (Number.isFinite(n)) return { kind: 'count', n, unit: '' };
  return { kind: 'text', text: raw.trim() };
}

export function scaleAmount(a: Amount, f: number): Amount {
  switch (a.kind) {
    case 'vol':
      return { kind: 'vol', ml: a.ml * f };
    case 'mass':
      return { kind: 'mass', g: a.g * f };
    case 'count':
      return { kind: 'count', n: a.n * f, unit: a.unit };
    default:
      return a;
  }
}

/** 分量の文字列を f 倍して家庭の単位で返す（読めないもの「少々」「適量」はそのまま） */
export function scaleText(raw: string, f: number): string {
  const a = parseAmount(raw);
  if (a.kind === 'text') return a.text;
  if (f === 1 && a.kind === 'count' && !a.unit) return raw.trim();
  return amountText(scaleAmount(a, f));
}

// ---------- 計量スプーン ⇔ g ----------

export function toGrams(f: Food, unit: SpoonUnit, n: number): number {
  return gramsPer(f, unit) * n;
}

export function fromGrams(f: Food, unit: SpoonUnit, g: number): number {
  return g / gramsPer(f, unit);
}

/** g を、その食品の大さじ・小さじでの家庭の表し方に（粉など、カップの値が違う食品も大さじの密度で） */
export function gramsToHousehold(f: Food, g: number): string {
  return householdVolume((g / f.tbsp) * 15);
}

// ---------- 人数換算（材料の行） ----------

export type IngLine = { name: string; amount: string };

/** 「玉ねぎ 1/2個」「しょうゆ　大さじ2」「・塩 少々」を名前と分量に分ける */
export function splitLine(line: string): IngLine | null {
  const t = line.replace(/^[\s・●○◯\-*＊]+/, '').trim();
  if (!t) return null;
  const m = t.match(/^(.+?)[\s　:：…]+((?:大さじ|小さじ|カップ|少々|適量|ひとつまみ|お好みで|[\d０-９½¼¾]).*)$/);
  if (m) return { name: m[1].trim(), amount: m[2].trim() };
  const m2 = t.match(/^(.+?)((?:大さじ|小さじ|カップ)[\d０-９].*|[\d０-９]+(?:[./／][\d０-９]+)?\s*(?:g|ｇ|ml|mL|cc|個|本|枚|片|かけ|束|袋|丁|パック|切れ|玉|株|房|缶|尾).*)$/);
  if (m2) return { name: m2[1].trim(), amount: m2[2].trim() };
  return { name: t, amount: '' };
}

export function scaleLines(text: string, from: number, to: number): { name: string; before: string; after: string }[] {
  const f = to / from;
  return text
    .split(/\r?\n/)
    .map(splitLine)
    .filter((x): x is IngLine => !!x)
    .map((l) => ({ name: l.name, before: l.amount, after: l.amount ? scaleText(l.amount, f) : '' }));
}

// ---------- 型・電子レンジ・オーブン ----------

export type Shape = 'round' | 'square' | 'rect';

/** 型の面積（cm²）。round は直径、square は一辺、rect は縦×横 */
export function moldArea(shape: Shape, a: number, b = a): number {
  if (shape === 'round') return Math.PI * (a / 2) ** 2;
  if (shape === 'square') return a * a;
  return a * b;
}

/** 型を変えたときの材料の倍率（高さは同じとして面積の比） */
export function moldRatio(from: { shape: Shape; a: number; b?: number }, to: { shape: Shape; a: number; b?: number }): number {
  return moldArea(to.shape, to.a, to.b) / moldArea(from.shape, from.a, from.b);
}

/** 電子レンジ: 同じ仕事をするのに必要な時間はワット数に反比例（目安）。秒で返す */
export function wattSeconds(sec: number, fromW: number, toW: number): number {
  return (sec * fromW) / toW;
}

/** 秒 → 「2分30秒」（10 秒きざみに丸める。1 分未満は 5 秒きざみ） */
export function mmss(sec: number): string {
  const step = sec < 60 ? 5 : 10;
  const s = Math.max(step, Math.round(sec / step) * step);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m ? (r ? `${m}分${r}秒` : `${m}分`) : `${r}秒`;
}

export const cToF = (c: number) => (c * 9) / 5 + 32;
export const fToC = (f: number) => ((f - 32) * 5) / 9;

/** 電気オーブンのレシピをガスオーブンで焼くときの温度の目安（10〜20℃ 下げる） */
export function gasFromElectric(c: number): { low: number; high: number } {
  return { low: c - 20, high: c - 10 };
}
