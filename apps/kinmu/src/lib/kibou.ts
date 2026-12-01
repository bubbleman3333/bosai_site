/**
 * 希望休の受付（サーバーを使わない）。
 * 1) 作る人: 受付用の URL（#kibou=… に月とメンバー名だけを入れる。# より後ろはサーバーに届かない）を配る
 * 2) メンバー: その URL を開いて自分の名前と希望日を選び、出てきた「返信用の文字列」を LINE やメールで返す
 * 3) 作る人: 返ってきた文字列をまとめて貼り付けて取り込む
 */
import type { Sheet } from './types.ts';

export type KibouRequest = {
  v: 1;
  /** シフト表の名前 */
  t: string;
  y: number;
  m: number;
  /** メンバー名 */
  n: string[];
  /** 希望できる勤務パターン [記号, 名前] */
  p: [string, string][];
  /** 締め切りなどのメモ */
  memo: string;
};

export type KibouReply = {
  v: 1;
  y: number;
  m: number;
  /** メンバー名 */
  n: string;
  /** 休み希望の日 */
  o: number[];
  /** 勤務の希望（記号 → 日） */
  s: Record<string, number[]>;
  /** ひとこと */
  c?: string;
};

export const REPLY_PREFIX = 'KINMU1:';

export function b64urlEncode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function makeRequest(s: Sheet, memo = ''): KibouRequest {
  return {
    v: 1,
    t: s.title.slice(0, 60),
    y: s.year,
    m: s.month,
    n: s.members.map((m) => m.name.slice(0, 30)),
    p: s.patterns.filter((p) => p.kind === 'work' || p.kind === 'night').map((p) => [p.short, p.name]),
    memo: memo.slice(0, 200),
  };
}

export const requestHash = (r: KibouRequest) => `#kibou=${b64urlEncode(JSON.stringify(r))}`;

export function parseRequestHash(hash: string): KibouRequest | null {
  const m = /^#?kibou=([A-Za-z0-9_-]+)$/.exec(hash.trim());
  if (!m) return null;
  try {
    const r = JSON.parse(b64urlDecode(m[1])) as KibouRequest;
    if (r.v !== 1 || !Array.isArray(r.n) || !Number.isInteger(r.y) || !Number.isInteger(r.m) || r.m < 1 || r.m > 12) return null;
    return { v: 1, t: String(r.t ?? ''), y: r.y, m: r.m, n: r.n.map(String), p: Array.isArray(r.p) ? r.p.map(([a, b]) => [String(a), String(b)] as [string, string]) : [], memo: String(r.memo ?? '') };
  } catch {
    return null;
  }
}

const listDays = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b).join(', ') : 'なし');

/** 返信用の文字列（人が読める部分 + 取り込み用の 1 行） */
export function replyText(r: KibouReply): string {
  const lines = [`【希望】${r.y}年${r.m}月 ${r.n}`, `休み希望: ${listDays(r.o)}`];
  for (const [k, ds] of Object.entries(r.s)) if (ds.length) lines.push(`${k} 希望: ${listDays(ds)}`);
  if (r.c) lines.push(`ひとこと: ${r.c}`);
  lines.push(REPLY_PREFIX + b64urlEncode(JSON.stringify(r)));
  return lines.join('\n');
}

export type ParsedReply = { name: string; off: number[]; shifts: Record<string, number[]>; comment: string; y?: number; m?: number };

const daysIn = (s: string) =>
  (s.match(/\d{1,2}(?:\s*[-〜~]\s*\d{1,2})?/g) ?? []).flatMap((t) => {
    const [a, b] = t.split(/\s*[-〜~]\s*/).map(Number);
    if (b === undefined) return [a];
    const out: number[] = [];
    for (let d = Math.min(a, b); d <= Math.max(a, b) && out.length < 31; d++) out.push(d);
    return out;
  });

/**
 * 貼り付けられた文字列から希望を読み取る。
 * - 「KINMU1:…」の行（返信用の文字列）
 * - 手書きの「山田 3,7,15」「佐藤: 10-12」（名前のあとの数字を休み希望として読む）
 */
export function parseReplies(text: string): ParsedReply[] {
  const out: ParsedReply[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let skipHuman = false;
  for (const line of lines) {
    const code = line.indexOf(REPLY_PREFIX);
    if (code >= 0) {
      try {
        const r = JSON.parse(b64urlDecode(line.slice(code + REPLY_PREFIX.length).trim())) as KibouReply;
        if (r.v === 1 && typeof r.n === 'string') {
          // 直前に読んだ人が読める部分（同じ人）は置き換える
          const prev = out[out.length - 1];
          if (prev && prev.name === r.n && skipHuman) out.pop();
          out.push({
            name: r.n,
            off: (r.o ?? []).filter((d) => Number.isInteger(d)),
            shifts: Object.fromEntries(Object.entries(r.s ?? {}).map(([k, v]) => [k, (v ?? []).filter((d) => Number.isInteger(d))])),
            comment: String(r.c ?? ''),
            y: r.y,
            m: r.m,
          });
        }
      } catch {
        /* 壊れた行は飛ばす */
      }
      skipHuman = false;
      continue;
    }
    // 返信用の文字列の見出し行（【希望】2027年1月 山田）→ 次の行と KINMU1 行で読むので、ここでは名前だけ覚える
    const head = /^【希望】\s*\d{4}年\d{1,2}月\s*(.+)$/.exec(line);
    if (head) {
      out.push({ name: head[1].trim(), off: [], shifts: {}, comment: '' });
      skipHuman = true;
      continue;
    }
    if (skipHuman) {
      const last = out[out.length - 1];
      const off = /^休み希望[:：]\s*(.*)$/.exec(line);
      if (off) last.off = daysIn(off[1]);
      const sh = /^(.+?)\s*希望[:：]\s*(.*)$/.exec(line);
      if (sh && !off) last.shifts[sh[1]] = daysIn(sh[2]);
      const c = /^ひとこと[:：]\s*(.*)$/.exec(line);
      if (c) last.comment = c[1];
      continue;
    }
    // 手書き: 名前 + 日付
    const hm = /^([^\d:：,、\s][^:：\d]*?)\s*[:：\s]\s*([\d,、\s\-〜~日]+)$/.exec(line);
    if (hm) out.push({ name: hm[1].trim(), off: daysIn(hm[2]), shifts: {}, comment: '' });
  }
  return out;
}

export type ApplyResult = { sheet: Sheet; applied: string[]; unknown: string[]; wrongMonth: string[] };

/** 読み取った希望をシフト表の「希望」に入れる（同じ人の既存の希望は置き換える） */
export function applyReplies(s: Sheet, replies: ParsedReply[]): ApplyResult {
  const wishes = { ...s.wishes };
  const applied: string[] = [];
  const unknown: string[] = [];
  const wrongMonth: string[] = [];
  const n = wishes[s.members[0]?.id]?.length ?? 0;
  const norm = (x: string) => x.replace(/[\s　]/g, '');
  for (const r of replies) {
    if (r.y && r.m && (r.y !== s.year || r.m !== s.month)) {
      wrongMonth.push(r.name);
      continue;
    }
    const m = s.members.find((x) => norm(x.name) === norm(r.name));
    if (!m) {
      unknown.push(r.name);
      continue;
    }
    const row = new Array<string>(n).fill('');
    for (const [short, ds] of Object.entries(r.shifts)) {
      const p = s.patterns.find((x) => x.short === short || x.name === short);
      if (!p) continue;
      for (const d of ds) if (d >= 1 && d <= n) row[d - 1] = p.id;
    }
    for (const d of r.off) if (d >= 1 && d <= n) row[d - 1] = 'off';
    wishes[m.id] = row;
    applied.push(m.name);
  }
  return { sheet: { ...s, wishes }, applied, unknown, wrongMonth };
}
