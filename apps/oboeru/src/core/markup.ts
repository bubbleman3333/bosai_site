/**
 * カードの文字の記法を読む（DOM に触れない）。
 * - 穴埋め（赤シート）: {{ことば}}、ヒントつき {{ことば::ヒント}}
 * - ふりがな: 漢字《かんじ》（直前の漢字の並びにつく）、範囲を決めるときは ｜東京都《とうきょうと》
 * - 数式の簡易表記: x^2・x^{10}（上つき）、H_2O・a_{n}（下つき）、sqrt(2)（√）、<= >= != （≤ ≥ ≠）
 * - 改行はそのまま改行
 */

export type Node =
  | { t: 'text'; s: string }
  | { t: 'ruby'; base: string; rt: string }
  | { t: 'sup'; s: string }
  | { t: 'sub'; s: string }
  | { t: 'br' }
  | { t: 'cloze'; i: number; body: Node[]; hint: string; raw: string };

const HAN = /[\p{Script=Han}々〆ヶ]+$/u;

/** 数式の簡易表記を text / sup / sub に分ける */
function mathNodes(s: string): Node[] {
  const out: Node[] = [];
  const re = /\^\{([^}]*)\}|\^(-?[0-9A-Za-z]+)|_\{([^}]*)\}|_([0-9]+)|sqrt\(([^)]*)\)|<=|>=|!=/g;
  let last = 0;
  const pushText = (x: string) => {
    if (!x) return;
    const prev = out[out.length - 1];
    if (prev && prev.t === 'text') prev.s += x;
    else out.push({ t: 'text', s: x });
  };
  for (let m = re.exec(s); m; m = re.exec(s)) {
    pushText(s.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[1] !== undefined || m[2] !== undefined) out.push({ t: 'sup', s: m[1] ?? m[2] });
    else if (m[3] !== undefined || m[4] !== undefined) out.push({ t: 'sub', s: m[3] ?? m[4] });
    else if (m[5] !== undefined) pushText(`√${m[5].length > 1 ? `(${m[5]})` : m[5]}`);
    else pushText(m[0] === '<=' ? '≤' : m[0] === '>=' ? '≥' : '≠');
  }
  pushText(s.slice(last));
  return out;
}

/** ふりがな・数式・改行（穴埋めの中身にも使う） */
function inline(s: string): Node[] {
  const out: Node[] = [];
  let buf = '';
  const flush = () => {
    const parts = buf.split('\n');
    parts.forEach((p, i) => {
      if (i > 0) out.push({ t: 'br' });
      out.push(...mathNodes(p));
    });
    buf = '';
  };
  let i = 0;
  while (i < s.length) {
    const open = s.indexOf('《', i);
    if (open < 0) {
      buf += s.slice(i);
      break;
    }
    const close = s.indexOf('》', open + 1);
    if (close < 0) {
      buf += s.slice(i);
      break;
    }
    const before = s.slice(i, open);
    const rt = s.slice(open + 1, close);
    const bar = Math.max(before.lastIndexOf('｜'), before.lastIndexOf('|'));
    let head: string;
    let base: string;
    if (bar >= 0) {
      head = before.slice(0, bar);
      base = before.slice(bar + 1);
    } else {
      const m = before.match(HAN);
      base = m ? m[0] : '';
      head = before.slice(0, before.length - base.length);
    }
    buf += head;
    if (base && rt) {
      flush();
      out.push({ t: 'ruby', base, rt });
    } else {
      buf += base + (rt ? `《${rt}》` : '《》');
    }
    i = close + 1;
  }
  flush();
  return out.filter((n) => !(n.t === 'text' && n.s === ''));
}

/** 文字を記法のまとまりに分ける */
export function parse(s: string): Node[] {
  const out: Node[] = [];
  let i = 0;
  let n = 0;
  while (i < s.length) {
    const a = s.indexOf('{{', i);
    const b = a < 0 ? -1 : s.indexOf('}}', a + 2);
    if (a < 0 || b < 0) {
      out.push(...inline(s.slice(i)));
      break;
    }
    out.push(...inline(s.slice(i, a)));
    const raw = s.slice(a + 2, b);
    const sep = raw.indexOf('::');
    const body = sep >= 0 ? raw.slice(0, sep) : raw;
    const hint = sep >= 0 ? raw.slice(sep + 2).trim() : '';
    if (body.trim()) out.push({ t: 'cloze', i: n++, body: inline(body), hint, raw: body });
    else out.push({ t: 'text', s: `{{${raw}}}` });
    i = b + 2;
  }
  return out;
}

export const hasCloze = (s: string) => parse(s).some((n) => n.t === 'cloze');

/** 穴埋めの答え（順番どおり） */
export const clozeAnswers = (s: string): string[] => parse(s).flatMap((n) => (n.t === 'cloze' ? [plainOf(n.body)] : []));

function plainOf(nodes: Node[], reading = false): string {
  return nodes
    .map((n) => {
      switch (n.t) {
        case 'text':
          return n.s;
        case 'ruby':
          return reading ? n.rt : n.base;
        case 'sup':
          return `^${n.s}`;
        case 'sub':
          return n.s;
        case 'br':
          return '\n';
        case 'cloze':
          return plainOf(n.body, reading);
      }
    })
    .join('');
}

/** 記法を外した文字（比べる・重複を探す・4 択に使う）。ふりがなは本文、上つきは ^ をつけたまま */
export const plain = (s: string) => plainOf(parse(s));

/** 読み上げ用（ふりがなは読みを使う。上つきは「の」で読む） */
export const speechText = (s: string) =>
  plainOf(parse(s), true)
    .replace(/\^(\d+)/g, 'の$1乗')
    .replace(/√/g, 'ルート');

/** 穴埋めを □ にした文字（ヒントがあれば［ヒント］） */
export function masked(s: string): string {
  return parse(s)
    .map((n) => (n.t === 'cloze' ? (n.hint ? `［${n.hint}］` : '［　］') : plainOf([n])))
    .join('');
}
