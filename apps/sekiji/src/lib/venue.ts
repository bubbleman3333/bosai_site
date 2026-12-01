/**
 * 会場の配置（テーブルと席の座標・上座の順番）。
 * 座標は「上が上座側（高砂・奥・議長席）、下が入口」。単位は円卓の直径をおよそ 2 とした相対値。
 * 上座・下座は一般的な考え方の一例で、会場や地域・会社の慣習で変わる。
 */
import type { Seats, Shape, Side, Venue } from './types.ts';

export type SeatPos = {
  /** 席の座標（会場全体の座標） */
  x: number;
  y: number;
  /** テーブルの中での上座の順番（0 がいちばん上座） */
  rank: number;
};

export type TableGeo = {
  index: number;
  name: string;
  kind: 'round' | 'rect' | 'u';
  cx: number;
  cy: number;
  w: number;
  h: number;
  /** 新郎側・新婦側（左右）。真ん中の列は none */
  side: Side;
  /** テーブルの上座の順番（0 がいちばん上座） */
  rank: number;
  seats: SeatPos[];
};

export type Layout = {
  tables: TableGeo[];
  width: number;
  height: number;
  /** 高砂（メインテーブル）の位置。置かないときは null */
  takasago: { cx: number; cy: number; w: number; h: number } | null;
  /** 会場の左右の真ん中 */
  centerX: number;
};

export const FLOWER_NAMES = ['松', '竹', '梅', '桜', '菊', '椿', '藤', '萩', '蘭', '桐', '楓', '柳', '葵', '桔梗', '牡丹', '百合', '橘', '撫子', '菫', '芙蓉', '柊', '蓮', '紅葉', '杉'];

/** 円卓・長テーブルで一般的な 1 卓の人数 */
export const MAX_PER_TABLE = 12;
export const MAX_TABLES = 30;
/** コの字・会議室・教室型の上限 */
export const MAX_SEATS_SINGLE = 60;

/** テーブル 1 つで全員が座る形（テーブル数を使わない） */
export const isSingle = (s: Shape) => s === 'ko' || s === 'meeting';

export function tableName(v: Venue, i: number): string {
  if (v.naming === 'number') return String(i + 1);
  if (v.naming === 'flower') return FLOWER_NAMES[i] ?? String(i + 1);
  if (v.naming === 'custom') return v.customNames[i]?.trim() || String(i + 1);
  // A〜Z、その次は AA・AB…
  let n = i;
  let s = '';
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

/** テーブル数・人数を範囲に収める */
export function normalizeVenue(v: Venue): Venue {
  const single = isSingle(v.shape);
  const limit = v.shape === 'classroom' ? 8 : MAX_PER_TABLE;
  return {
    ...v,
    tables: single ? 1 : clampInt(v.tables, 1, MAX_TABLES),
    perTable: clampInt(v.perTable, single ? 4 : 1, single ? MAX_SEATS_SINGLE : limit),
    cols: clampInt(v.cols, 0, 8),
  };
}

export const clampInt = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(n) ? n : lo)));

/** 総席数 */
export const capacity = (v: Venue) => normalizeVenue(v).tables * normalizeVenue(v).perTable;

function autoCols(v: Venue): number {
  if (v.cols > 0) return Math.min(v.cols, v.tables);
  if (v.shape === 'kushi') return v.tables;
  if (v.shape === 'long') return Math.min(v.tables, v.perTable > 8 ? 2 : 3);
  if (v.shape === 'classroom') return Math.min(v.tables, v.perTable > 4 ? 2 : 3);
  // 円卓: 2 卓なら 2 列、それ以上は 3〜5 列
  if (v.tables <= 4) return v.tables;
  if (v.tables <= 9) return 3;
  if (v.tables <= 16) return 4;
  return 5;
}

/** 円周上の席（0 番を上＝高砂側にして時計回り） */
function roundSeats(cx: number, cy: number, n: number, r: number): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n + (n % 2 === 0 ? Math.PI / n : 0);
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  });
}

/** 上座の順番: 上（奥）に近い順、同じなら左右の真ん中に近い順、さらに同じなら左（新郎側）から */
function rankBy<T extends { x: number; y: number }>(pts: T[], centerX: number): number[] {
  const order = pts
    .map((p, i) => ({ i, y: round3(p.y), d: round3(Math.abs(p.x - centerX)), x: p.x }))
    .sort((a, b) => a.y - b.y || a.d - b.d || a.x - b.x)
    .map((o) => o.i);
  const rank = new Array<number>(pts.length);
  order.forEach((i, r) => (rank[i] = r));
  return rank;
}
const round3 = (n: number) => Math.round(n * 1000) / 1000;

function sideOf(cx: number, centerX: number): Side {
  if (Math.abs(cx - centerX) < 0.01) return 'none';
  return cx < centerX ? 'groom' : 'bride';
}

export function buildLayout(v0: Venue): Layout {
  const v = normalizeVenue(v0);
  const tables: Omit<TableGeo, 'rank' | 'side' | 'name'>[] = [];
  const top = v.takasago ? 2.4 : 0.6;
  let width = 0;
  let height = 0;

  if (v.shape === 'round') {
    const cols = autoCols(v);
    const r = v.perTable > 10 ? 1.35 : 1.15;
    const step = r * 2 + 1.4;
    for (let i = 0; i < v.tables; i++) {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, v.tables - row * cols);
      const col = i % cols;
      // 端数の行は真ん中寄せ
      const offset = ((cols - inRow) * step) / 2;
      const cx = offset + col * step + step / 2;
      const cy = top + row * step + step / 2;
      const pts = roundSeats(cx, cy, v.perTable, r);
      tables.push({ index: i, kind: 'round', cx, cy, w: r * 1.3, h: r * 1.3, seats: pts.map((p) => ({ ...p, rank: 0 })) });
    }
    width = cols * step;
    height = top + Math.ceil(v.tables / cols) * step;
  } else if (v.shape === 'long' || v.shape === 'classroom') {
    // 長テーブル: 横長の机の上下に座る。教室型: 前を向いて 1 列に座る
    const cols = autoCols(v);
    const both = v.shape === 'long';
    const perRow = both ? Math.ceil(v.perTable / 2) : v.perTable;
    const tw = perRow * 0.8 + 0.2;
    const th = both ? 0.8 : 0.5;
    const stepX = tw + 1.2;
    const stepY = both ? 2.6 : 1.5;
    for (let i = 0; i < v.tables; i++) {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const inRow = Math.min(cols, v.tables - row * cols);
      const offset = ((cols - inRow) * stepX) / 2;
      const cx = offset + col * stepX + stepX / 2;
      const cy = top + row * stepY + stepY / 2;
      const seats: SeatPos[] = [];
      for (let k = 0; k < v.perTable; k++) {
        const upper = both ? k < perRow : false;
        const j = both ? (upper ? k : k - perRow) : k;
        const n = both ? (upper ? perRow : v.perTable - perRow) : perRow;
        const x = cx - ((n - 1) * 0.8) / 2 + j * 0.8;
        const y = both ? (upper ? cy - th / 2 - 0.45 : cy + th / 2 + 0.45) : cy + th / 2 + 0.4;
        seats.push({ x, y, rank: 0 });
      }
      tables.push({ index: i, kind: 'rect', cx, cy, w: tw, h: th, seats });
    }
    width = cols * stepX;
    height = top + Math.ceil(v.tables / cols) * stepY;
  } else if (v.shape === 'kushi') {
    // くし形: 縦長の机を横に並べ、左右に座る
    const perCol = Math.ceil(v.perTable / 2);
    const th = perCol * 0.8 + 0.2;
    const tw = 0.8;
    const stepX = 2.6;
    for (let i = 0; i < v.tables; i++) {
      const cx = i * stepX + stepX / 2;
      const cy = top + 0.4 + th / 2;
      const seats: SeatPos[] = [];
      for (let k = 0; k < v.perTable; k++) {
        const left = k < perCol;
        const j = left ? k : k - perCol;
        const n = left ? perCol : v.perTable - perCol;
        const y = cy - ((n - 1) * 0.8) / 2 + j * 0.8;
        seats.push({ x: left ? cx - tw / 2 - 0.45 : cx + tw / 2 + 0.45, y, rank: 0 });
      }
      tables.push({ index: i, kind: 'rect', cx, cy, w: tw, h: th, seats });
    }
    width = v.tables * stepX;
    height = top + 0.8 + th + 0.6;
  } else if (v.shape === 'ko') {
    // コの字: 奥（上）が閉じ、入口（下）が開く。外側に座る
    const n = v.perTable;
    const topN = Math.max(2, Math.round(n / 3));
    const armN = n - topN;
    const leftN = Math.ceil(armN / 2);
    const rightN = armN - leftN;
    const tw = topN * 0.8 + 1.0;
    const arm = Math.max(leftN, rightN) * 0.8 + 0.4;
    const cx = tw / 2 + 0.9;
    const y0 = top + 0.9;
    const seats: SeatPos[] = [];
    for (let k = 0; k < topN; k++) seats.push({ x: cx - ((topN - 1) * 0.8) / 2 + k * 0.8, y: y0 - 0.45, rank: 0 });
    for (let k = 0; k < leftN; k++) seats.push({ x: cx - tw / 2 - 0.45, y: y0 + 0.6 + k * 0.8, rank: 0 });
    for (let k = 0; k < rightN; k++) seats.push({ x: cx + tw / 2 + 0.45, y: y0 + 0.6 + k * 0.8, rank: 0 });
    tables.push({ index: 0, kind: 'u', cx, cy: y0 + arm / 2, w: tw, h: arm + 0.4, seats });
    width = tw + 1.8;
    height = y0 + arm + 1.2;
  } else {
    // 会議室: 縦長の机。奥（上）の短い辺に 1 人（議長席）、残りは左右
    const n = v.perTable;
    const rest = n - 1;
    const leftN = Math.ceil(rest / 2);
    const rightN = rest - leftN;
    const th = Math.max(leftN, 1) * 0.8 + 0.4;
    const tw = 1.4;
    const cx = tw / 2 + 0.9;
    const cy = top + 0.9 + th / 2;
    const seats: SeatPos[] = [{ x: cx, y: cy - th / 2 - 0.45, rank: 0 }];
    for (let k = 0; k < leftN; k++) seats.push({ x: cx - tw / 2 - 0.45, y: cy - th / 2 + 0.6 + k * 0.8, rank: 0 });
    for (let k = 0; k < rightN; k++) seats.push({ x: cx + tw / 2 + 0.45, y: cy - th / 2 + 0.6 + k * 0.8, rank: 0 });
    tables.push({ index: 0, kind: 'rect', cx, cy, w: tw, h: th, seats });
    width = tw + 1.8;
    height = cy + th / 2 + 1.2;
  }

  const centerX = width / 2;
  // テーブルの上座の順番（奥の行から、真ん中に近い順）
  const tRank = rankBy(tables.map((t) => ({ x: t.cx, y: round3(t.cy) })), centerX);
  const out: TableGeo[] = tables.map((t, i) => {
    const sr = rankBy(t.seats, single(v) ? centerX : t.cx);
    return {
      ...t,
      name: tableName(v, i),
      rank: tRank[i],
      side: isSingle(v.shape) ? 'none' : sideOf(t.cx, centerX),
      seats: t.seats.map((s, k) => ({ ...s, rank: sr[k] })),
    };
  });
  const takasago = v.takasago ? { cx: centerX, cy: 1.1, w: Math.min(width * 0.5, 5), h: 0.9 } : null;
  return { tables: out, width, height: Math.max(height, 3), takasago, centerX };
}
const single = (v: Venue) => isSingle(v.shape);

/** 席の配列を会場の大きさに合わせる（はみ出した人は外し、足りない席は空席で埋める） */
export function fitSeats(seats: Seats, v0: Venue): { seats: Seats; removed: string[] } {
  const v = normalizeVenue(v0);
  const removed: string[] = [];
  const out: Seats = [];
  for (let t = 0; t < v.tables; t++) {
    const row = seats[t] ?? [];
    const r: string[] = [];
    for (let s = 0; s < v.perTable; s++) r.push(row[s] ?? '');
    for (let s = v.perTable; s < row.length; s++) if (row[s]) removed.push(row[s]);
    out.push(r);
  }
  for (let t = v.tables; t < seats.length; t++) for (const g of seats[t]) if (g) removed.push(g);
  return { seats: out, removed };
}

export const emptySeats = (v: Venue): Seats => fitSeats([], v).seats;

/** 招待客の席（テーブル・席の番号）。座っていなければ null */
export function seatOf(seats: Seats, id: string): { t: number; s: number } | null {
  for (let t = 0; t < seats.length; t++) {
    const s = seats[t].indexOf(id);
    if (s >= 0) return { t, s };
  }
  return null;
}
