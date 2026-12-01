/**
 * 文字コード: 読み込み時の自動判別（BOM・UTF-8・Shift_JIS・EUC-JP）と、Shift_JIS での書き出し。
 * TextDecoder は Shift_JIS を読めるが書けないので、読み出しの表を逆引きして符号化の表を作る（初回に 1 回だけ）。
 */

export type ReadEnc = 'utf-8' | 'shift_jis' | 'euc-jp' | 'utf-16le' | 'utf-16be';
export const READ_ENCODINGS: [ReadEnc | 'auto', string][] = [
  ['auto', '自動'],
  ['utf-8', 'UTF-8'],
  ['shift_jis', 'Shift_JIS'],
  ['euc-jp', 'EUC-JP'],
  ['utf-16le', 'UTF-16LE'],
];

export type Decoded = { text: string; enc: ReadEnc; bom: boolean; lossy: boolean };

function tryDecode(bytes: Uint8Array, enc: string, fatal: boolean): string | null {
  try {
    return new TextDecoder(enc, { fatal }).decode(bytes);
  } catch {
    return null;
  }
}

/** UTF-16 の BOM なしを推定（ASCII 文字の 0x00 が交互に並ぶ） */
function guessUtf16(bytes: Uint8Array): ReadEnc | null {
  const n = Math.min(bytes.length, 400);
  if (n < 4) return null;
  let evenZero = 0;
  let oddZero = 0;
  for (let i = 0; i < n; i++) if (bytes[i] === 0) (i % 2 === 0 ? evenZero++ : oddZero++);
  if (oddZero > n / 4 && evenZero < n / 50) return 'utf-16le';
  if (evenZero > n / 4 && oddZero < n / 50) return 'utf-16be';
  return null;
}

/** BOM → UTF-16 の形 → UTF-8 として正しいか → Shift_JIS → EUC-JP の順に見分ける */
export function decodeAuto(bytes: Uint8Array, force?: ReadEnc): Decoded {
  let enc: ReadEnc | null = force ?? null;
  let bom = false;
  if (!enc) {
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) enc = 'utf-8';
    else if (bytes[0] === 0xff && bytes[1] === 0xfe) enc = 'utf-16le';
    else if (bytes[0] === 0xfe && bytes[1] === 0xff) enc = 'utf-16be';
    else enc = guessUtf16(bytes);
  }
  if (!enc) {
    for (const e of ['utf-8', 'shift_jis', 'euc-jp'] as const) {
      if (tryDecode(bytes, e, true) !== null) {
        enc = e;
        break;
      }
    }
  }
  const use = enc ?? 'utf-8';
  bom = (use === 'utf-8' && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) || (use === 'utf-16le' && bytes[0] === 0xff && bytes[1] === 0xfe) || (use === 'utf-16be' && bytes[0] === 0xfe && bytes[1] === 0xff);
  const strict = tryDecode(bytes, use, true);
  let text = strict ?? tryDecode(bytes, use, false) ?? '';
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
    bom = true;
  }
  return { text, enc: use, bom, lossy: strict === null };
}

let sjis: Map<number, number[]> | null = null;
function sjisTable(): Map<number, number[]> {
  if (sjis) return sjis;
  const t = new Map<number, number[]>();
  const dec = new TextDecoder('shift_jis');
  const put = (s: string, b: number[]) => {
    if (!s || s === '�') return;
    const cp = s.codePointAt(0)!;
    if (s.length !== String.fromCodePoint(cp).length) return;
    if (!t.has(cp)) t.set(cp, b);
  };
  for (let b = 0; b < 0x80; b++) put(dec.decode(new Uint8Array([b])), [b]);
  for (let b = 0xa1; b <= 0xdf; b++) put(dec.decode(new Uint8Array([b])), [b]);
  const leads: number[] = [];
  for (let l = 0x81; l <= 0x9f; l++) leads.push(l);
  for (let l = 0xe0; l <= 0xec; l++) leads.push(l);
  for (let l = 0xef; l <= 0xfc; l++) leads.push(l);
  for (const l of leads) {
    for (let tr = 0x40; tr <= 0xfc; tr++) if (tr !== 0x7f) put(dec.decode(new Uint8Array([l, tr])), [l, tr]);
  }
  if (!t.has(0xa5)) t.set(0xa5, [0x5c]);
  if (!t.has(0x203e)) t.set(0x203e, [0x7e]);
  // よく混ざる文字の言い換え（Shift_JIS に無い形 → ある形）
  const alias: [number, number][] = [
    [0x2212, 0xff0d], // − → －
    [0x301c, 0xff5e], // 〜 → ～
    [0x2016, 0x2225], // ‖ → ∥
    [0x00a2, 0xffe0],
    [0x00a3, 0xffe1],
    [0x00ac, 0xffe2],
    [0x2014, 0x2015], // — → ―
  ];
  for (const [from, to] of alias) if (!t.has(from) && t.has(to)) t.set(from, t.get(to)!);
  sjis = t;
  return t;
}

export type SjisResult = { bytes: Uint8Array; missing: string[] };

/** Shift_JIS（Windows の CP932 と同じ範囲）で書き出す。表せない文字は「?」にして missing に入れる */
export function encodeSjis(text: string): SjisResult {
  const t = sjisTable();
  const out: number[] = [];
  const missing: string[] = [];
  for (const ch of text) {
    const b = t.get(ch.codePointAt(0)!);
    if (b) for (const x of b) out.push(x);
    else {
      if (!missing.includes(ch)) missing.push(ch);
      out.push(0x3f);
    }
  }
  return { bytes: Uint8Array.from(out), missing };
}

export const inSjis = (ch: string) => sjisTable().has(ch.codePointAt(0)!);

export function utf8(text: string, bom: boolean): Uint8Array {
  const b = new TextEncoder().encode(text);
  if (!bom) return b;
  const out = new Uint8Array(b.length + 3);
  out.set([0xef, 0xbb, 0xbf]);
  out.set(b, 3);
  return out;
}

export const ENC_LABEL: Record<ReadEnc, string> = { 'utf-8': 'UTF-8', shift_jis: 'Shift_JIS', 'euc-jp': 'EUC-JP', 'utf-16le': 'UTF-16LE', 'utf-16be': 'UTF-16BE' };
