/**
 * 文字コードの変換（Shift_JIS・EUC-JP・Windows-1252 の符号化）。
 * ブラウザ（と Node）の TextDecoder は各文字コードを読めるが書き出せないので、
 * 読み出しの表を逆引きして符号化の表を作る（初めて使うときに 1 回だけ）。外部の表は読まない。
 */

export type Encoding = 'utf-8' | 'shift_jis' | 'euc-jp' | 'windows-1252' | 'utf-16be' | 'utf-16le';

export const ENCODING_LABEL: Record<Encoding, string> = {
  'utf-8': 'UTF-8',
  shift_jis: 'Shift_JIS',
  'euc-jp': 'EUC-JP',
  'windows-1252': 'Latin-1（Windows-1252）',
  'utf-16be': 'UTF-16BE',
  'utf-16le': 'UTF-16LE',
};

type Table = Map<number, number[]>;
const tables = new Map<string, Table>();

function put(t: Table, s: string, bytes: number[]) {
  if (s.length === 0 || s === '\ufffd') return;
  const cp = s.codePointAt(0)!;
  if (s.length !== String.fromCodePoint(cp).length) return;
  if (!t.has(cp)) t.set(cp, bytes);
}

function sjisTable(): Table {
  let t = tables.get('sjis');
  if (t) return t;
  t = new Map();
  const dec = new TextDecoder('shift_jis');
  for (let b = 0; b < 0x80; b++) put(t, dec.decode(new Uint8Array([b])), [b]);
  for (let b = 0xa1; b <= 0xdf; b++) put(t, dec.decode(new Uint8Array([b])), [b]);
  // 0xED・0xEE（NEC 選定 IBM 拡張）は符号化では使わない（WHATWG と同じ。IBM 拡張の 0xFA〜0xFC を使う）
  const leads = [...range(0x81, 0x9f), ...range(0xe0, 0xec), ...range(0xef, 0xfc)];
  for (const l of leads) {
    for (const tr of [...range(0x40, 0x7e), ...range(0x80, 0xfc)]) put(t, dec.decode(new Uint8Array([l, tr])), [l, tr]);
  }
  // WHATWG の符号化と同じ追加の対応
  if (!t.has(0xa5)) t.set(0xa5, [0x5c]);
  if (!t.has(0x203e)) t.set(0x203e, [0x7e]);
  tables.set('sjis', t);
  return t;
}

function eucTable(): Table {
  let t = tables.get('euc');
  if (t) return t;
  t = new Map();
  const dec = new TextDecoder('euc-jp');
  for (let b = 0; b < 0x80; b++) put(t, dec.decode(new Uint8Array([b])), [b]);
  for (let b = 0xa1; b <= 0xdf; b++) put(t, dec.decode(new Uint8Array([0x8e, b])), [0x8e, b]);
  for (const l of range(0xa1, 0xfe)) for (const tr of range(0xa1, 0xfe)) put(t, dec.decode(new Uint8Array([l, tr])), [l, tr]);
  tables.set('euc', t);
  return t;
}

function cp1252Table(): Table {
  let t = tables.get('1252');
  if (t) return t;
  t = new Map();
  const dec = new TextDecoder('windows-1252');
  for (let b = 0; b < 256; b++) put(t, dec.decode(new Uint8Array([b])), [b]);
  tables.set('1252', t);
  return t;
}

function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}

export type EncodeResult = { bytes: Uint8Array; /** 書き出せなかった文字 */ missing: string[]; /** 書き出せなかった文字の位置（バイト列の中の位置） */ missingAt: number[] };

/** 文字列をバイト列にする。表に無い文字は missing に入れ、バイト列には ? (0x3F) を入れる */
export function encode(text: string, enc: Encoding): EncodeResult {
  if (enc === 'utf-8') return { bytes: new TextEncoder().encode(text), missing: [], missingAt: [] };
  if (enc === 'utf-16be' || enc === 'utf-16le') {
    const out = new Uint8Array(text.length * 2);
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      const hi = c >> 8;
      const lo = c & 0xff;
      out[i * 2] = enc === 'utf-16be' ? hi : lo;
      out[i * 2 + 1] = enc === 'utf-16be' ? lo : hi;
    }
    return { bytes: out, missing: [], missingAt: [] };
  }
  const t = enc === 'shift_jis' ? sjisTable() : enc === 'euc-jp' ? eucTable() : cp1252Table();
  const out: number[] = [];
  const missing: string[] = [];
  const missingAt: number[] = [];
  for (const ch of text) {
    const b = t.get(ch.codePointAt(0)!);
    if (b) out.push(...b);
    else {
      missing.push(ch);
      missingAt.push(out.length);
      out.push(0x3f);
    }
  }
  return { bytes: Uint8Array.from(out), missing, missingAt };
}

/** バイト列を文字列にする。fatal のときは読めないバイトがあると null */
export function decode(bytes: Uint8Array, enc: Encoding, fatal = false): string | null {
  try {
    return new TextDecoder(enc, { fatal }).decode(bytes);
  } catch {
    return null;
  }
}

/** Shift_JIS の 2 バイト文字で、JIS 第 1 水準の漢字か（よく使う漢字かの目安） */
export function isLevel1Kanji(ch: string): boolean {
  const b = sjisTable().get(ch.codePointAt(0)!);
  if (!b || b.length !== 2) return false;
  const code = (b[0] << 8) | b[1];
  return code >= 0x889f && code <= 0x9872;
}

/** その文字が Shift_JIS で書き出せるか */
export const inSjis = (ch: string) => sjisTable().has(ch.codePointAt(0)!);

export type ByteFormat = 'hex' | 'percent' | 'escape' | 'decimal';

export function formatBytes(bytes: Uint8Array, fmt: ByteFormat): string {
  const hex = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');
  const arr = Array.from(bytes);
  if (fmt === 'percent') return arr.map((b) => `%${hex(b)}`).join('');
  if (fmt === 'escape') return arr.map((b) => `\\x${hex(b)}`).join('');
  if (fmt === 'decimal') return arr.join(' ');
  return arr.map(hex).join(' ');
}

/** 「E3 81 82」「%E3%81%82」「\xE3\x81\x82」「0xE3,0x81」などからバイト列を取り出す。読めないときは null */
export function parseBytes(src: string): Uint8Array | null {
  const s = src.replace(/0x/gi, ' ').replace(/\\x/gi, ' ').replace(/%/g, ' ').replace(/[,;:\-_]/g, ' ').trim();
  if (!s) return new Uint8Array();
  const parts = s.split(/\s+/);
  const out: number[] = [];
  for (const p of parts) {
    if (!/^[0-9a-f]+$/i.test(p) || p.length % 2 !== 0) return null;
    for (let i = 0; i < p.length; i += 2) out.push(parseInt(p.slice(i, i + 2), 16));
  }
  return Uint8Array.from(out);
}
