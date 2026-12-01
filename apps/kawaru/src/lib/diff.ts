/**
 * 変換前後の差分（Myers の差分アルゴリズム）。
 * まず行ごとに比べ、変わった行のまとまりの中だけ 1 文字ずつ（結合文字・絵文字は 1 文字）比べる。
 * 長い文章でも固まらないよう、比べる量に上限を設け、超えたら行ごとの差分だけにする。
 */
import { graphemes } from './text.ts';

export type Seg = { t: 'eq' | 'del' | 'ins'; s: string };

/** 2 つの配列の差分（編集の手順）。maxD を超えたら null */
export function myers<T>(a: T[], b: T[], maxD = 4000): ('eq' | 'del' | 'ins')[] | null {
  const n = a.length;
  const m = b.length;
  const max = Math.min(n + m, maxD);
  const off = max + 1;
  const v = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];
  let found = false;
  for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      v[off + k] = x;
      if (x >= n && y >= m) {
        found = true;
        break;
      }
    }
    if (found) break;
  }
  if (!found) return null;
  // 後ろからたどる
  const ops: ('eq' | 'del' | 'ins')[] = [];
  let x = n;
  let y = m;
  for (let d = trace.length - 1; d >= 0; d--) {
    const vv = trace[d];
    const k = x - y;
    const prevK = k === -d || (k !== d && vv[off + k - 1] < vv[off + k + 1]) ? k + 1 : k - 1;
    const prevX = vv[off + prevK];
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) {
      ops.push('eq');
      x--;
      y--;
    }
    if (d === 0) break;
    if (x === prevX) {
      ops.push('ins');
      y--;
    } else {
      ops.push('del');
      x--;
    }
  }
  while (x > 0 && y > 0) {
    ops.push('eq');
    x--;
    y--;
  }
  return ops.reverse();
}

function push(out: Seg[], t: Seg['t'], s: string) {
  if (!s) return;
  const last = out[out.length - 1];
  if (last && last.t === t) last.s += s;
  else out.push({ t, s });
}

function charDiff(a: string, b: string, out: Seg[]) {
  const ga = graphemes(a);
  const gb = graphemes(b);
  const ops = ga.length * gb.length <= 4_000_000 ? myers(ga, gb, 2000) : null;
  if (!ops) {
    push(out, 'del', a);
    push(out, 'ins', b);
    return;
  }
  let i = 0;
  let j = 0;
  for (const op of ops) {
    if (op === 'eq') {
      push(out, 'eq', ga[i++]);
      j++;
    } else if (op === 'del') push(out, 'del', ga[i++]);
    else push(out, 'ins', gb[j++]);
  }
}

/** 改行を含めて 1 行ずつに分ける（足しあわせると元に戻る） */
const splitLines = (s: string) => s.match(/[^\n]*\n|[^\n]+$/g) ?? [];

/** 文字単位の差分。行で比べてから、変わった行のまとまりの中だけ文字で比べる */
export function diffText(a: string, b: string): { segs: Seg[]; coarse: boolean } {
  const out: Seg[] = [];
  if (a === b) return { segs: a ? [{ t: 'eq', s: a }] : [], coarse: false };
  const la = splitLines(a);
  const lb = splitLines(b);
  const ops = myers(la, lb, 4000);
  if (!ops) {
    push(out, 'del', a);
    push(out, 'ins', b);
    return { segs: out, coarse: true };
  }
  let i = 0;
  let j = 0;
  let coarse = false;
  let da = '';
  let db = '';
  const flush = () => {
    if (da && db) {
      if (da.length + db.length > 20000) {
        coarse = true;
        push(out, 'del', da);
        push(out, 'ins', db);
      } else charDiff(da, db, out);
    } else if (da) push(out, 'del', da);
    else if (db) push(out, 'ins', db);
    da = '';
    db = '';
  };
  for (const op of ops) {
    if (op === 'eq') {
      flush();
      push(out, 'eq', la[i++]);
      j++;
    } else if (op === 'del') da += la[i++];
    else db += lb[j++];
  }
  flush();
  return { segs: out, coarse };
}

/** 変わった文字の数（追加・削除） */
export function diffStats(segs: Seg[]): { ins: number; del: number } {
  let ins = 0;
  let del = 0;
  for (const s of segs) {
    if (s.t === 'ins') ins += graphemes(s.s).length;
    if (s.t === 'del') del += graphemes(s.s).length;
  }
  return { ins, del };
}

/** 差分を足しあわせて元の文に戻す（テスト用） */
export const sideA = (segs: Seg[]) => segs.filter((s) => s.t !== 'ins').map((s) => s.s).join('');
export const sideB = (segs: Seg[]) => segs.filter((s) => s.t !== 'del').map((s) => s.s).join('');
