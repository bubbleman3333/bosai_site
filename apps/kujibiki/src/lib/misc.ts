/** 席替え・ビンゴ・サイコロ・コイン・数字の乱数（DOM に触れない純粋な関数） */
import { cryptoSource, randInt, randRange, shuffle, type Source } from './rng.ts';
import { nameKey } from './roster.ts';

/* ---------- 席替え ---------- */

export type SeatLayout = { rows: number; cols: number; /** 使わない席（"行:列"） */ blocked: string[] };
export type SeatResult = { grid: Array<Array<string | null>>; overflow: string[]; error?: string };

export const seatKey = (r: number, c: number) => `${r}:${c}`;

/**
 * 座席表に名前を並べる。行 0 が前（教卓側）。
 * front に入れた人（目が悪い・配慮が必要など）は前から frontRows 行の中にランダムに置く。
 * 席より人が多いときは overflow に入れて知らせる。空いた席は null。
 * fillFront（既定）では、人より席が多いとき前の席から詰めて使う（どの席に誰が座るかはランダム）。
 */
export function assignSeats(names: string[], layout: SeatLayout, front: string[] = [], frontRows = 2, src: Source = cryptoSource, fillFront = true): SeatResult {
  const rows = Math.max(1, Math.min(20, Math.floor(layout.rows)));
  const cols = Math.max(1, Math.min(20, Math.floor(layout.cols)));
  const blocked = new Set(layout.blocked);
  const seats: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!blocked.has(seatKey(r, c))) seats.push([r, c]);
  // 人より席が多いときは、前から詰めた席だけを使う（後ろの席が空く）
  if (fillFront && names.length < seats.length) seats.length = names.length;
  const grid: Array<Array<string | null>> = Array.from({ length: rows }, () => new Array<string | null>(cols).fill(null));
  const frontSet = new Set(front.map(nameKey));
  const pri = shuffle(names.filter((n) => frontSet.has(nameKey(n))), src);
  const others = shuffle(names.filter((n) => !frontSet.has(nameKey(n))), src);
  const frontSeats = shuffle(seats.filter(([r]) => r < frontRows), src);
  const used = new Set<string>();
  const place = (name: string, [r, c]: [number, number]) => {
    grid[r][c] = name;
    used.add(seatKey(r, c));
  };
  const overflow: string[] = [];
  for (const n of pri) {
    const s = frontSeats.find(([r, c]) => !used.has(seatKey(r, c)));
    if (s) place(n, s);
    else others.unshift(n);
  }
  const restSeats = shuffle(seats.filter(([r, c]) => !used.has(seatKey(r, c))), src);
  others.forEach((n, i) => {
    if (i < restSeats.length) place(n, restSeats[i]);
    else overflow.push(n);
  });
  return { grid, overflow, error: overflow.length ? `席が ${overflow.length} 人分たりません（席を増やすか、使わない席を減らしてください）` : undefined };
}

/* ---------- ビンゴ ---------- */

export const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;
export const bingoLetter = (n: number) => BINGO_LETTERS[Math.min(4, Math.floor((n - 1) / 15))];

/** まだ出ていない番号から 1 つ（max は 75 が標準）。全部出たら null */
export function drawBingo(called: number[], max = 75, src: Source = cryptoSource): number | null {
  const set = new Set(called);
  const left: number[] = [];
  for (let i = 1; i <= max; i++) if (!set.has(i)) left.push(i);
  if (!left.length) return null;
  return left[randInt(left.length, src)];
}

/** ビンゴカード 1 枚（5×5、列ごとに B:1-15 I:16-30 N:31-45 G:46-60 O:61-75、真ん中は FREE = 0） */
export function bingoCard(src: Source = cryptoSource): number[][] {
  const cols = [0, 1, 2, 3, 4].map((c) =>
    shuffle(
      Array.from({ length: 15 }, (_, i) => c * 15 + i + 1),
      src,
    ).slice(0, 5),
  );
  return Array.from({ length: 5 }, (_, r) => cols.map((col, c) => (r === 2 && c === 2 ? 0 : col[r])));
}

/** カードのうち、呼ばれた番号で揃った列の数（縦・横・斜め） */
export function bingoLines(card: number[][], called: Set<number>): number {
  const hit = (r: number, c: number) => card[r][c] === 0 || called.has(card[r][c]);
  let lines = 0;
  for (let i = 0; i < 5; i++) {
    if ([0, 1, 2, 3, 4].every((j) => hit(i, j))) lines++;
    if ([0, 1, 2, 3, 4].every((j) => hit(j, i))) lines++;
  }
  if ([0, 1, 2, 3, 4].every((j) => hit(j, j))) lines++;
  if ([0, 1, 2, 3, 4].every((j) => hit(j, 4 - j))) lines++;
  return lines;
}

/* ---------- サイコロ・コイン・数字 ---------- */

export const DICE_SIDES = [4, 6, 8, 10, 12, 20, 100] as const;

export function rollDice(count: number, sides: number, src: Source = cryptoSource): number[] {
  const c = Math.max(1, Math.min(20, Math.floor(count)));
  return Array.from({ length: c }, () => randRange(1, sides, src));
}

/** true = 表 */
export function flipCoins(count: number, src: Source = cryptoSource): boolean[] {
  const c = Math.max(1, Math.min(100, Math.floor(count)));
  return Array.from({ length: c }, () => randInt(2, src) === 0);
}

export type NumberOpts = { min: number; max: number; count: number; unique: boolean; sort: boolean };

/** 数字の乱数。unique で重複なし（範囲の数を超える個数はエラー） */
export function randomNumbers(o: NumberOpts, src: Source = cryptoSource): { values: number[]; error?: string } {
  if (!Number.isFinite(o.min) || !Number.isFinite(o.max)) return { values: [], error: '最小と最大を数字で入れてください' };
  const lo = Math.ceil(Math.min(o.min, o.max));
  const hi = Math.floor(Math.max(o.min, o.max));
  const span = hi - lo + 1;
  const count = Math.max(1, Math.min(1000, Math.floor(o.count || 1)));
  if (span < 1) return { values: [], error: '範囲に整数がありません' };
  if (Math.abs(lo) > 1e15 || Math.abs(hi) > 1e15) return { values: [], error: '±1000 兆の範囲で入れてください' };
  if (o.unique && count > span) return { values: [], error: `重複なしでは ${span} 個までです` };
  let values: number[];
  if (o.unique) {
    const seen = new Set<number>();
    values = [];
    // 範囲が小さいときはシャッフル、大きいときは重複を引き直す
    if (span <= 5000) values = shuffle(Array.from({ length: span }, (_, i) => lo + i), src).slice(0, count);
    else
      while (values.length < count) {
        const v = lo + randInt(span, src);
        if (!seen.has(v)) {
          seen.add(v);
          values.push(v);
        }
      }
  } else values = Array.from({ length: count }, () => lo + randInt(span, src));
  if (o.sort) values.sort((a, b) => a - b);
  return { values };
}

/* ---------- 抽選（景品つき） ---------- */

export type Prize = { name: string; count: number };

/** 「1等 温泉旅行 x1」「2等 お米 ×3」「参加賞*5」の行を読む（個数が無ければ 1） */
export function parsePrizes(text: string): Prize[] {
  const out: Prize[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.normalize('NFKC').match(/^(.*?)[\s　]*[x×*][\s　]*(\d+)\s*(?:名|人|本|個|本)?$/i) || line.normalize('NFKC').match(/^(.*?)[\s　]+(\d+)\s*(?:名|人|本|個)$/);
    if (m && m[1].trim()) out.push({ name: m[1].trim().slice(0, 60), count: Math.max(1, Math.min(500, Number(m[2]))) });
    else out.push({ name: line.slice(0, 60), count: 1 });
  }
  return out;
}
