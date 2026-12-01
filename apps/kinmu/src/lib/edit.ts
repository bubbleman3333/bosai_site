/**
 * シフト表の編集（範囲への割り当て・固定・希望・コピー・貼り付け）。シートを壊さず新しいシートを返す。
 * 範囲は「メンバーの行番号 r」と「日の番号 c（0 始まり）」の長方形。
 */
import type { Sheet } from './types.ts';

export type Rect = { r0: number; c0: number; r1: number; c1: number };

export const norm = (x: Rect): Rect => ({ r0: Math.min(x.r0, x.r1), r1: Math.max(x.r0, x.r1), c0: Math.min(x.c0, x.c1), c1: Math.max(x.c0, x.c1) });

function eachCell(s: Sheet, rect: Rect, f: (mid: string, c: number) => void) {
  const r = norm(rect);
  for (let i = r.r0; i <= r.r1; i++) {
    const m = s.members[i];
    if (!m) continue;
    for (let c = r.c0; c <= r.c1; c++) if (c >= 0 && c < (s.cells[m.id]?.length ?? 0)) f(m.id, c);
  }
}

const cloneRows = (o: Record<string, unknown[]>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.slice()]));

/** 範囲にパターンを入れる（'' で消す）。autoLock なら入れたセルを固定し、消したセルは固定を外す */
export function assign(s: Sheet, rect: Rect, patternId: string, autoLock: boolean): Sheet {
  const cells = cloneRows(s.cells) as Sheet['cells'];
  const locks = cloneRows(s.locks) as Sheet['locks'];
  eachCell(s, rect, (mid, c) => {
    cells[mid][c] = patternId;
    if (autoLock) locks[mid][c] = !!patternId;
    else if (!patternId) locks[mid][c] = false;
  });
  return { ...s, cells, locks };
}

/** 範囲の固定を切り替える（1 つでも固定されていなければ全部固定、全部固定なら全部解除） */
export function toggleLock(s: Sheet, rect: Rect): Sheet {
  let all = true;
  eachCell(s, rect, (mid, c) => {
    if (!s.locks[mid][c]) all = false;
  });
  const locks = cloneRows(s.locks) as Sheet['locks'];
  eachCell(s, rect, (mid, c) => (locks[mid][c] = !all));
  return { ...s, locks };
}

export function setLocks(s: Sheet, value: boolean): Sheet {
  const locks = Object.fromEntries(s.members.map((m) => [m.id, s.cells[m.id].map((v) => value && !!v)]));
  return { ...s, locks };
}

/** 範囲の希望休を切り替える */
export function toggleWishOff(s: Sheet, rect: Rect): Sheet {
  let all = true;
  eachCell(s, rect, (mid, c) => {
    if (s.wishes[mid][c] !== 'off') all = false;
  });
  const wishes = cloneRows(s.wishes) as Sheet['wishes'];
  eachCell(s, rect, (mid, c) => (wishes[mid][c] = all ? '' : 'off'));
  return { ...s, wishes };
}

/** 範囲のパターン id を 2 次元配列で取り出す */
export function copyRect(s: Sheet, rect: Rect): string[][] {
  const r = norm(rect);
  const out: string[][] = [];
  for (let i = r.r0; i <= r.r1; i++) {
    const m = s.members[i];
    if (!m) continue;
    out.push(s.cells[m.id].slice(r.c0, r.c1 + 1));
  }
  return out;
}

/** (r, c) を左上にして貼り付ける。はみ出す部分は捨てる */
export function pasteAt(s: Sheet, r: number, c: number, data: string[][], autoLock: boolean): Sheet {
  const ids = new Set(s.patterns.map((p) => p.id));
  const cells = cloneRows(s.cells) as Sheet['cells'];
  const locks = cloneRows(s.locks) as Sheet['locks'];
  data.forEach((row, i) => {
    const m = s.members[r + i];
    if (!m) return;
    row.forEach((v, j) => {
      const d = c + j;
      if (d >= cells[m.id].length || (v && !ids.has(v))) return;
      cells[m.id][d] = v;
      if (autoLock) locks[m.id][d] = !!v;
    });
  });
  return { ...s, cells, locks };
}

/** 表の文字（記号・名前）をパターン id に（Excel などからの貼り付け用。わからない文字は null） */
export function textToPattern(s: Sheet, text: string): string | null {
  const t = text.trim();
  if (!t) return '';
  const p = s.patterns.find((x) => x.short === t) ?? s.patterns.find((x) => x.name === t);
  return p ? p.id : null;
}

/** タブ区切り（Excel・スプレッドシートのコピー）を 2 次元配列のパターン id に */
export function parseTsv(s: Sheet, text: string): { data: string[][]; unknown: number } {
  let unknown = 0;
  const rows = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n');
  const data = rows.map((line) =>
    line.split('\t').map((x) => {
      const id = textToPattern(s, x);
      if (id === null) {
        unknown++;
        return '';
      }
      return id;
    }),
  );
  return { data, unknown };
}

/** パターン id の 2 次元配列をタブ区切りの文字（記号）に */
export function toTsv(s: Sheet, data: string[][]): string {
  const pm = new Map(s.patterns.map((p) => [p.id, p.short]));
  return data.map((row) => row.map((v) => pm.get(v) ?? '').join('\t')).join('\n');
}

/** 自動作成の結果を入れる（固定セルはそのまま） */
export function applySolved(s: Sheet, cells: Sheet['cells']): Sheet {
  const next = cloneRows(s.cells) as Sheet['cells'];
  for (const m of s.members) {
    const row = cells[m.id];
    if (!row) continue;
    for (let i = 0; i < next[m.id].length; i++) if (!(s.locks[m.id][i] && s.cells[m.id][i])) next[m.id][i] = row[i] ?? '';
  }
  return { ...s, cells: next };
}

/** 固定していないセルを消す */
export function clearUnlocked(s: Sheet): Sheet {
  const cells = Object.fromEntries(s.members.map((m) => [m.id, s.cells[m.id].map((v, i) => (s.locks[m.id][i] ? v : ''))]));
  return { ...s, cells };
}
