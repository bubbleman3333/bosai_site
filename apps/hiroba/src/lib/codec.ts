/**
 * サーバーなしで「配る」「返す」ための符号化。
 *
 * - イベント: EventDef を短い配列にして UTF-8 → （短くなるときだけ）deflate-raw → base64url。
 *   共有 URL は `…/hiroba/#e=HB1.z…`。#ハッシュは HTTP リクエストに含まれないので、内容がサーバーへ送られることはない。
 * - 回答: Answer を同じ方法で「回答コード」`HB1.r…` にする。回答 URL は `…/hiroba/#a=HB1.r…`。
 *   LINE のメッセージをまるごと貼り付けても、中からコードを全部拾えるように、コードは必ず `HB1.` で始める。
 *
 * 取り込むときは中身を信用せず、型と長さの上限を検査してから戻す。
 */
import { isHm, isYmd, toSerial, fromSerial } from './date.ts';
import type { Answer, Candidate, EventDef, Mark, Status } from './types.ts';

export const PREFIX = 'HB1.';
export const LIMITS = {
  title: 60,
  host: 30,
  place: 80,
  memo: 500,
  candidates: 60,
  name: 30,
  diet: 100,
  comment: 200,
  plus: 20,
  fee: 1_000_000,
  /** 符号化した文字列の長さの上限（壊れた・悪意のある URL で端末を固めないため） */
  payload: 20_000,
};

export class CodecError extends Error {}
function fail(msg: string): never {
  throw new CodecError(msg);
}

// ---- 文字列の整え ----

/** 制御文字を除き、前後の空白を落として長さを切る */
export function clean(s: unknown, max: number): string {
  if (typeof s !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim().slice(0, max);
}

// ---- base64url と圧縮 ----

export function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(s: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) fail('使えない文字が入っています');
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  let bin: string;
  try {
    bin = atob(b64);
  } catch {
    fail('途中で切れている可能性があります');
  }
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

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

/** JSON を文字列に。圧縮して短くなるなら z、そうでなければ r（そのまま） */
export async function packString(value: unknown): Promise<string> {
  const raw = new TextEncoder().encode(JSON.stringify(value));
  const z = await pipe(raw, new CompressionStream('deflate-raw'));
  return z.length < raw.length ? `${PREFIX}z${toBase64Url(z)}` : `${PREFIX}r${toBase64Url(raw)}`;
}

export async function unpackString(code: string): Promise<unknown> {
  const s = code.trim();
  if (!s.startsWith(PREFIX)) fail('Hiroba のコードではありません');
  if (s.length > LIMITS.payload) fail('長すぎます');
  const flag = s[PREFIX.length];
  const body = s.slice(PREFIX.length + 1);
  let bytes = fromBase64Url(body);
  if (flag === 'z') {
    try {
      bytes = await pipe(bytes, new DecompressionStream('deflate-raw'), LIMITS.payload * 20);
    } catch (e) {
      if (e instanceof CodecError) throw e;
      fail('途中で切れている可能性があります');
    }
  } else if (flag !== 'r') fail('対応していない形式です');
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    fail('途中で切れている可能性があります');
  }
}

// ---- イベント ----

const OPT_MAYBE = 1;
const OPT_PLUS = 2;
const OPT_DIET = 4;

/** 候補日を「先頭からの日数.開始-終了」の並びにする（例: "0.1900-2100,1.1900-2100,7"） */
export function packCandidates(cands: Candidate[]): [string, string] {
  if (!cands.length) return ['', ''];
  const base = cands[0].date;
  const b = toSerial(base);
  const list = cands
    .map((c) => {
      let s = (toSerial(c.date) - b).toString(36);
      if (c.start) s += `.${c.start.replace(':', '')}${c.end ? `-${c.end.replace(':', '')}` : ''}`;
      return s;
    })
    .join(',');
  return [base.replace(/-/g, ''), list];
}

const hm = (s: string) => `${s.slice(0, 2)}:${s.slice(2, 4)}`;

export function unpackCandidates(base: unknown, list: unknown): Candidate[] {
  if (base === '' && list === '') return [];
  if (typeof base !== 'string' || !/^\d{8}$/.test(base) || typeof list !== 'string') fail('候補日');
  const ymd = `${base.slice(0, 4)}-${base.slice(4, 6)}-${base.slice(6, 8)}`;
  if (!isYmd(ymd)) fail('候補日');
  const b = toSerial(ymd);
  const items = list.split(',');
  if (items.length > LIMITS.candidates) fail('候補が多すぎます');
  return items.map((it) => {
    const m = /^(-?[0-9a-z]{1,4})(?:\.(\d{4})(?:-(\d{4}))?)?$/.exec(it);
    if (!m) fail('候補日');
    const off = parseInt(m[1], 36);
    if (!Number.isFinite(off) || Math.abs(off) > 3660) fail('候補日');
    const c: Candidate = { date: fromSerial(b + off) };
    if (m[2]) {
      c.start = hm(m[2]);
      if (!isHm(c.start)) fail('候補の時刻');
      if (m[3]) {
        c.end = hm(m[3]);
        if (!isHm(c.end)) fail('候補の時刻');
      }
    }
    return c;
  });
}

type PackedEvent = [number, string, 's' | 'a', string, string, string, string, string, string, string, number, number, number];

export function packEvent(d: EventDef): PackedEvent {
  const [base, list] = packCandidates(d.candidates);
  const flags = (d.options.maybe ? OPT_MAYBE : 0) | (d.options.plus ? OPT_PLUS : 0) | (d.options.diet ? OPT_DIET : 0);
  return [1, d.id, d.kind === 'schedule' ? 's' : 'a', d.title, d.host, d.place, d.memo, d.deadline.replace(/-/g, ''), base, list, flags, d.options.fee, Math.floor(d.createdAt / 1000)];
}

const isId = (x: unknown, len: number): x is string => typeof x === 'string' && new RegExp(`^[A-Za-z0-9]{${len}}$`).test(x);
const isStrMax = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max;

export function unpackEvent(raw: unknown): EventDef {
  if (!Array.isArray(raw) || raw.length < 13) fail('イベントの形式');
  const [v, id, kind, title, host, place, memo, deadline, base, list, flags, fee, created] = raw as unknown[];
  if (v !== 1) fail('対応していない版です');
  if (!isId(id, 8)) fail('イベント ID');
  if (kind !== 's' && kind !== 'a') fail('イベントの種類');
  if (!isStrMax(title, LIMITS.title) || !title.trim()) fail('タイトル');
  if (!isStrMax(host, LIMITS.host) || !isStrMax(place, LIMITS.place) || !isStrMax(memo, LIMITS.memo)) fail('説明');
  let dl = '';
  if (deadline !== '') {
    if (typeof deadline !== 'string' || !/^\d{8}$/.test(deadline)) fail('締め切り');
    dl = `${deadline.slice(0, 4)}-${deadline.slice(4, 6)}-${deadline.slice(6, 8)}`;
    if (!isYmd(dl)) fail('締め切り');
  }
  const candidates = unpackCandidates(base, list);
  if (!candidates.length) fail('候補日がありません');
  if (!Number.isSafeInteger(flags) || !Number.isSafeInteger(fee) || (fee as number) < 0 || (fee as number) > LIMITS.fee) fail('設定');
  const f = flags as number;
  return {
    id,
    kind: kind === 's' ? 'schedule' : 'attendance',
    title: clean(title, LIMITS.title),
    host: clean(host, LIMITS.host),
    place: clean(place, LIMITS.place),
    memo: (memo as string).replace(/\r\n?/g, '\n').slice(0, LIMITS.memo),
    deadline: dl,
    candidates,
    options: { maybe: !!(f & OPT_MAYBE), plus: !!(f & OPT_PLUS), diet: !!(f & OPT_DIET), fee: fee as number },
    createdAt: Number.isSafeInteger(created) ? (created as number) * 1000 : 0,
  };
}

export async function encodeEvent(d: EventDef): Promise<string> {
  return packString(packEvent(d));
}

export async function decodeEvent(code: string): Promise<EventDef> {
  return unpackEvent(await unpackString(code));
}

// ---- 回答 ----

const MARK_CH = ['0', '1', '2'];
const STATUS_CH: Record<Status, string> = { yes: 'y', no: 'n', maybe: 'm' };

type PackedAnswer = [string, string, string, string, string, number, string, string, string, string];

export function packAnswer(a: Answer): PackedAnswer {
  const marks = a.marks.map((m) => (m < 0 ? '-' : MARK_CH[m])).join('');
  return [a.eventId, a.rid, a.name, marks, a.status ? STATUS_CH[a.status] : '', a.plus, a.diet, a.comment, a.t.toString(36), a.cv];
}

export function unpackAnswer(raw: unknown): Answer {
  if (!Array.isArray(raw) || raw.length < 9) fail('回答の形式');
  const [eid, rid, name, marks, status, plus, diet, comment, t, cv] = raw as unknown[];
  if (!isId(eid, 8)) fail('イベント ID');
  if (!isId(rid, 6)) fail('回答者 ID');
  if (!isStrMax(name, LIMITS.name) || !name.trim()) fail('名前');
  if (typeof marks !== 'string' || marks.length > LIMITS.candidates || !/^[012-]*$/.test(marks)) fail('○△×');
  if (status !== '' && status !== 'y' && status !== 'n' && status !== 'm') fail('出欠');
  if (!Number.isSafeInteger(plus) || (plus as number) < 0 || (plus as number) > LIMITS.plus) fail('人数');
  if (!isStrMax(diet, LIMITS.diet) || !isStrMax(comment, LIMITS.comment)) fail('コメント');
  if (typeof t !== 'string' || !/^[0-9a-z]{1,8}$/.test(t)) fail('時刻');
  if (cv !== undefined && (typeof cv !== 'string' || !/^[0-9a-z]{0,8}$/.test(cv))) fail('候補日の版');
  return {
    eventId: eid,
    rid,
    name: clean(name, LIMITS.name),
    marks: [...marks].map((c) => (c === '-' ? -1 : Number(c)) as Mark),
    status: status === 'y' ? 'yes' : status === 'n' ? 'no' : status === 'm' ? 'maybe' : null,
    plus: plus as number,
    diet: clean(diet, LIMITS.diet),
    comment: (comment as string).replace(/\r\n?/g, '\n').slice(0, LIMITS.comment),
    t: parseInt(t, 36),
    cv: typeof cv === 'string' ? cv : '',
  };
}

export async function encodeAnswer(a: Answer): Promise<string> {
  return packString(packAnswer(a));
}

export async function decodeAnswer(code: string): Promise<Answer> {
  return unpackAnswer(await unpackString(code));
}

/** 候補 1 件を表すキー（"2026-12-18 19:00-21:00"） */
export function candKey(c: Candidate): string {
  return `${c.date} ${c.start ?? ''}-${c.end ?? ''}`;
}

/** 候補日の並びの版（短いハッシュ）。並びや日時が変わると変わる */
export function candidatesVersion(cands: Candidate[]): string {
  let h = 2166136261;
  for (const ch of cands.map(candKey).join('|')) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(36).slice(0, 6);
}

// ---- URL ----

export type HashData = { type: 'event' | 'answer'; code: string };

/** location.hash から共有データを取り出す（#e=… はイベント、#a=… は回答） */
export function parseHash(hash: string): HashData | null {
  const m = /^#?([ea])=(HB1\.[rz][A-Za-z0-9_-]+)$/.exec(hash);
  if (!m) return null;
  return { type: m[1] === 'e' ? 'event' : 'answer', code: m[2] };
}

export function eventUrl(pageUrl: string, code: string): string {
  return `${pageUrl.split('#')[0].split('?')[0]}#e=${code}`;
}

export function answerUrl(pageUrl: string, code: string): string {
  return `${pageUrl.split('#')[0].split('?')[0]}#a=${code}`;
}

/**
 * 貼り付けられた文章（LINE のメッセージをまとめて貼ったものなど）から、回答コードを全部取り出す。
 * 回答 URL（#a=HB1.…）でも、コードだけでも拾う。イベント URL（#e=…）は除く。
 */
export function extractCodes(text: string): { answers: string[]; events: string[] } {
  const answers: string[] = [];
  const events: string[] = [];
  const re = /(#e=)?(HB1\.[rz][A-Za-z0-9_-]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const list = m[1] ? events : answers;
    if (!list.includes(m[2])) list.push(m[2]);
  }
  return { answers, events };
}

// ---- ID ----

const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export function randomId(len: number): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += ALNUM[b % ALNUM.length];
  return s;
}
