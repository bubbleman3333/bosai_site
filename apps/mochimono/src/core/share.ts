/**
 * 共有 URL。リストの中身を短い形にして圧縮（deflate-raw）し、URL の # 以降に入れる。
 * # 以降はサーバーに送られないので、サーバーなしで、しかも中身がどこにも送信されずに受け渡せる。
 * 圧縮が使えないブラウザでは圧縮せずに入れる（先頭の 1 文字で見分ける: z = 圧縮、j = そのまま）。
 */
import type { Cat, Item, Kind, List } from './types.ts';

export const SHARE_KEY = 'l';
export const MAX_ITEMS = 400;
const MAX_TEXT = 80;

/** 共有する中身（短いキー） */
type Packed = {
  v: 1;
  t: string;
  k: Kind;
  d?: string;
  c: [string, string][];
  /** [名前, カテゴリの番号, 数量, 単位, チェック(1/0), 期限(日前)?, メモ?, 印?] */
  i: (string | number)[][];
};

export type Shared = { title: string; kind: Kind; date?: string; cats: Cat[]; items: Item[] };

export function pack(list: Pick<List, 'title' | 'kind' | 'date' | 'cats' | 'items'>, withChecks = true): Packed {
  const used = list.cats.filter((c) => list.items.some((i) => i.cat === c.id));
  const idx = new Map(used.map((c, n) => [c.id, n]));
  const p: Packed = {
    v: 1,
    t: list.title,
    k: list.kind,
    c: used.map((c) => [c.id, c.name]),
    i: list.items.slice(0, MAX_ITEMS).map((it) => {
      const row: (string | number)[] = [it.name, idx.get(it.cat) ?? 0, it.qty, it.unit, withChecks && it.done ? 1 : 0];
      if (it.due !== undefined || it.note || it.star) row.push(it.due ?? '');
      if (it.note || it.star) row.push(it.note ?? '');
      if (it.star) row.push(1);
      return row;
    }),
  };
  if (list.date) p.d = list.date;
  return p;
}

const str = (v: unknown, max = MAX_TEXT) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
const int = (v: unknown, min: number, max: number, def: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : def);

/** 受け取った中身を確かめて、安全な形に直す（壊れていれば null） */
export function unpack(raw: unknown): Shared | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<Packed>;
  if (p.v !== 1 || !Array.isArray(p.i) || !Array.isArray(p.c)) return null;
  const cats: Cat[] = p.c
    .filter((c): c is [string, string] => Array.isArray(c) && typeof c[0] === 'string' && typeof c[1] === 'string')
    .slice(0, 40)
    .map(([id, name]) => ({ id: str(id, 24) || 'other', name: str(name, 30) || 'その他' }));
  if (!cats.length) cats.push({ id: 'other', name: 'その他' });
  const items: Item[] = [];
  p.i.slice(0, MAX_ITEMS).forEach((r, n) => {
    if (!Array.isArray(r)) return;
    const name = str(r[0]);
    if (!name) return;
    const cat = cats[int(r[1], 0, cats.length - 1, 0)].id;
    const it: Item = { id: `s${n}`, name, cat, qty: int(r[2], 0, 999, 1), unit: str(r[3], 8), done: r[4] === 1 };
    if (typeof r[5] === 'number' && Number.isFinite(r[5])) it.due = int(r[5], -365, 3650, 0);
    const note = str(r[6], 200);
    if (note) it.note = note;
    if (r[7] === 1) it.star = true;
    items.push(it);
  });
  if (!items.length) return null;
  const out: Shared = { title: str(p.t, 60) || '共有されたリスト', kind: p.k === 'todo' ? 'todo' : 'pack', cats, items };
  if (typeof p.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.d)) out.date = p.d;
  return out;
}

// ---- base64url ----
export function toB64url(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function fromB64url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const res = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

const canCompress = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

/** リスト → URL に入れる文字列 */
export async function encodeShare(list: Pick<List, 'title' | 'kind' | 'date' | 'cats' | 'items'>, withChecks = true): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(pack(list, withChecks)));
  if (canCompress()) {
    try {
      return 'z' + toB64url(await pipe(json, new CompressionStream('deflate-raw')));
    } catch {
      /* 下へ */
    }
  }
  return 'j' + toB64url(json);
}

/** URL の文字列 → リスト（読めなければ null） */
export async function decodeShare(code: string): Promise<Shared | null> {
  try {
    if (!code || code.length > 60000) return null;
    const body = fromB64url(code.slice(1));
    let json: Uint8Array;
    if (code[0] === 'z') {
      if (!canCompress()) return null;
      json = await pipe(body, new DecompressionStream('deflate-raw'));
    } else if (code[0] === 'j') json = body;
    else return null;
    if (json.length > 500_000) return null;
    return unpack(JSON.parse(new TextDecoder().decode(json)));
  } catch {
    return null;
  }
}

/** 共有 URL（https://…/mochimono/#l=…） */
export const shareUrl = (pageUrl: string, code: string) => `${pageUrl.split('#')[0].split('?')[0]}#${SHARE_KEY}=${code}`;

/** location.hash から共有の文字列を取り出す */
export function codeFromHash(hash: string): string | null {
  const m = new RegExp(`^#${SHARE_KEY}=([A-Za-z0-9_-]+)$`).exec(hash);
  return m ? m[1] : null;
}
