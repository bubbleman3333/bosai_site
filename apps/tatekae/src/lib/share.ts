/**
 * サーバーなしの共有。グループを短い配列の JSON にし、deflate-raw で圧縮して base64url にする。
 * URL の #ハッシュに入れるので、データがサーバーへ送られることはない（ハッシュは HTTP リクエストに含まれない）。
 * 取り込むときは中身を信用せず、型と上限を検査してから Group に戻す。
 */
import { CATEGORIES } from './categories.ts';
import type { Expense, Group, Recurring, RemainderRule, Split } from './types.ts';

export const HASH_KEY = 'import';
export const FORMAT_VERSION = 1;

/** 取り込みの上限（壊れた・悪意のある URL で端末を固めないため） */
export const LIMITS = { members: 50, expenses: 2000, settlements: 500, currencies: 20, text: 100, payload: 200_000 };

type SplitMode = 'q' | 'a' | 'r';
type SplitData = Array<number | [number, number]>;

type Packed = {
  v: number;
  i: string;
  n: string;
  b: string;
  u: number;
  r: string | number;
  c: Array<[string, number]>;
  m: string[];
  e: Array<[number, number, string, string, string, SplitMode, SplitData, (string | number | null)?, string?]>;
  /** 定期支出: [立替者, 金額, 通貨, メモ, 割り方, データ, 日, 最後の月, カテゴリ] */
  q?: Array<[number, number, string, string, SplitMode, SplitData, number, string, string?]>;
  s: Array<[number, number, number, string]>;
  t: number;
};

function packRule(rule: RemainderRule, idx: Map<string, number>): string | number {
  if (rule === 'payer') return 'p';
  if (rule === 'auto') return 'a';
  return idx.get(rule) ?? 'a';
}

function unpackRule(r: unknown, ids: string[]): RemainderRule {
  if (r === 'p') return 'payer';
  if (typeof r === 'number' && ids[r]) return ids[r];
  return 'auto';
}

function packSplit(sp: Split, at: (id: string) => number): [SplitMode, SplitData] {
  if (sp.mode === 'equal') return ['q', sp.memberIds.map(at)];
  const rec = sp.mode === 'amount' ? sp.shares : sp.weights;
  return [sp.mode === 'amount' ? 'a' : 'r', Object.entries(rec).map(([id, v]) => [at(id), v] as [number, number])];
}

export function pack(g: Group): Packed {
  const idx = new Map(g.members.map((m, i) => [m.id, i]));
  const at = (id: string) => idx.get(id) ?? -1;
  return {
    v: FORMAT_VERSION,
    i: g.id,
    n: g.name,
    b: g.base,
    u: g.unit,
    r: packRule(g.remainder, idx),
    c: g.currencies.map((c) => [c.code, c.rate]),
    m: g.members.map((m) => m.name),
    e: g.expenses.map((e) => {
      const [mode, data] = packSplit(e.split, at);
      const row: Packed['e'][number] = [at(e.payerId), e.amount, e.currency, e.memo, e.date, mode, data];
      if (e.remainder !== undefined || e.category) row.push(e.remainder !== undefined ? packRule(e.remainder, idx) : null);
      if (e.category) row.push(e.category);
      return row;
    }),
    ...(g.recurring?.length
      ? {
          q: g.recurring.map((r) => {
            const [mode, data] = packSplit(r.split, at);
            const row: NonNullable<Packed['q']>[number] = [at(r.payerId), r.amount, r.currency, r.memo, mode, data, r.day, r.lastMonth];
            if (r.category) row.push(r.category);
            return row;
          }),
        }
      : {}),
    s: g.settlements.map((s) => [at(s.from), at(s.to), s.amount, s.date]),
    t: g.updatedAt,
  };
}

const isStr = (x: unknown, max = LIMITS.text): x is string => typeof x === 'string' && x.length <= max;
const isInt = (x: unknown): x is number => Number.isSafeInteger(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isCode = (x: unknown): x is string => typeof x === 'string' && /^[A-Z]{3}$/.test(x);
const isDate = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);

const isCat = (x: unknown): x is string => typeof x === 'string' && CATEGORIES.some((c) => c.id === x);

function unpackSplit(mode: unknown, data: unknown[], mem: (i: unknown) => string): Split {
  if (mode === 'q') return { mode: 'equal', memberIds: data.map((i) => mem(i)) };
  if (mode === 'a' || mode === 'r') {
    const rec: Record<string, number> = {};
    for (const pair of data) {
      if (!Array.isArray(pair) || !isNum(pair[1]) || pair[1] < 0) fail('割り方');
      if (mode === 'a' && !isInt(pair[1])) fail('割り方');
      rec[mem(pair[0])] = pair[1];
    }
    return mode === 'a' ? { mode: 'amount', shares: rec } : { mode: 'ratio', weights: rec };
  }
  fail('割り方');
}

function fail(msg: string): never {
  throw new Error(`共有データを読みこめませんでした（${msg}）`);
}

/** 検査しながら Group に戻す */
export function unpack(raw: unknown, now = Date.now()): Group {
  const p = raw as Partial<Packed>;
  if (!p || typeof p !== 'object') fail('形式');
  if (p.v !== FORMAT_VERSION) fail('対応していない版');
  if (!isStr(p.i, 40) || !isStr(p.n) || !isCode(p.b)) fail('グループ');
  if (!isInt(p.u) || p.u < 1 || p.u > 10000) fail('端数の単位');
  if (!Array.isArray(p.m) || p.m.length > LIMITS.members || !p.m.every((x) => isStr(x))) fail('メンバー');
  if (!Array.isArray(p.c) || p.c.length > LIMITS.currencies) fail('通貨');
  if (!Array.isArray(p.e) || p.e.length > LIMITS.expenses) fail('立替');
  if (!Array.isArray(p.s) || p.s.length > LIMITS.settlements) fail('精算済み');
  const ids = p.m.map((_, i) => `m${i}`);
  const mem = (i: unknown) => {
    if (!isInt(i) || !ids[i]) fail('メンバーの番号');
    return ids[i];
  };
  const currencies = p.c.map((c) => {
    if (!Array.isArray(c) || !isCode(c[0]) || !isNum(c[1]) || c[1] <= 0) fail('通貨');
    return { code: c[0], rate: c[1] };
  });
  const expenses: Expense[] = p.e.map((row, k) => {
    if (!Array.isArray(row) || row.length < 7) fail('立替');
    const [payer, amount, currency, memo, date, mode, data, rule] = row;
    if (!isInt(amount) || amount <= 0 || !isCode(currency) || !isStr(memo) || !isDate(date) || !Array.isArray(data)) fail('立替');
    const split = unpackSplit(mode, data, mem);
    const e: Expense = { id: `e${k}`, payerId: mem(payer), amount, currency, memo, date, split };
    if (rule !== undefined && rule !== null) e.remainder = unpackRule(rule, ids);
    const cat = row[8];
    if (cat !== undefined && isCat(cat)) e.category = cat;
    return e;
  });
  if (p.q !== undefined && (!Array.isArray(p.q) || p.q.length > LIMITS.currencies * 5)) fail('定期支出');
  const recurring: Recurring[] = (p.q ?? []).map((row, k) => {
    if (!Array.isArray(row) || row.length < 8) fail('定期支出');
    const [payer, amount, currency, memo, mode, data, day, last, cat] = row;
    if (!isInt(amount) || amount <= 0 || !isCode(currency) || !isStr(memo) || !Array.isArray(data)) fail('定期支出');
    if (!isInt(day) || day < 1 || day > 28 || typeof last !== 'string' || !/^\d{4}-\d{2}$/.test(last)) fail('定期支出');
    const r: Recurring = { id: `r${k}`, payerId: mem(payer), amount, currency, memo, split: unpackSplit(mode, data, mem), day, lastMonth: last };
    if (cat !== undefined && isCat(cat)) r.category = cat;
    return r;
  });
  const settlements = p.s.map((row, k) => {
    if (!Array.isArray(row) || !isInt(row[2]) || row[2] <= 0 || !isDate(row[3])) fail('精算済み');
    return { id: `s${k}`, from: mem(row[0]), to: mem(row[1]), amount: row[2], date: row[3] };
  });
  return {
    id: p.i,
    name: p.n,
    base: p.b,
    unit: p.u,
    remainder: unpackRule(p.r, ids),
    currencies,
    members: p.m.map((name, i) => ({ id: ids[i], name })),
    expenses,
    settlements,
    ...(recurring.length ? { recurring } : {}),
    createdAt: now,
    updatedAt: isInt(p.t) ? p.t : now,
  };
}

// ---- 圧縮と base64url ----

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream, max = Infinity): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(stream).getReader();
  const chunks: Uint8Array[] = [];
  let len = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    len += value.length;
    if (len > max) {
      await reader.cancel();
      fail('大きすぎます');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(len);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  return out;
}

export function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(s: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) fail('文字');
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encodeGroup(g: Group): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(pack(g)));
  return toBase64Url(await pipe(json, new CompressionStream('deflate-raw')));
}

export async function decodeGroup(payload: string, now = Date.now()): Promise<Group> {
  if (payload.length > LIMITS.payload) fail('大きすぎます');
  let raw: unknown;
  try {
    const bytes = await pipe(fromBase64Url(payload), new DecompressionStream('deflate-raw'), LIMITS.payload * 20);
    raw = JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('共有データ')) throw e;
    fail('URL が途中で切れている可能性があります');
  }
  return unpack(raw, now);
}

/** 共有 URL（ページの URL の #import= に入れる） */
export async function shareUrl(g: Group, pageUrl: string): Promise<string> {
  return `${pageUrl.split('#')[0]}#${HASH_KEY}=${await encodeGroup(g)}`;
}

/** location.hash から共有データを取り出す。なければ null */
export function payloadFromHash(hash: string): string | null {
  const m = /^#?import=([A-Za-z0-9_-]+)$/.exec(hash);
  return m ? m[1] : null;
}
