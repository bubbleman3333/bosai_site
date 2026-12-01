/** テキストファイルの読みこみ（文字コードの自動判別）と保存用のバイト列づくり。ブラウザの中だけで行う */
import { decode, encode, type Encoding } from './charset.ts';
import { detectEol } from './text.ts';

export type ReadEnc = 'utf-8' | 'shift_jis' | 'euc-jp' | 'utf-16le' | 'utf-16be';
export const READ_ENCODINGS: [ReadEnc, string][] = [
  ['utf-8', 'UTF-8'],
  ['shift_jis', 'Shift_JIS'],
  ['euc-jp', 'EUC-JP'],
  ['utf-16le', 'UTF-16LE'],
  ['utf-16be', 'UTF-16BE'],
];

export type Decoded = { text: string; enc: ReadEnc; bom: boolean; eol: 'crlf' | 'lf' | 'cr'; lossy: boolean };

/** BOM → UTF-8 として正しいか → Shift_JIS → EUC-JP の順に見分ける */
export function decodeAuto(bytes: Uint8Array, force?: ReadEnc): Decoded {
  let enc: ReadEnc | null = force ?? null;
  let bom = false;
  if (!enc) {
    if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
      enc = 'utf-8';
      bom = true;
    } else if (bytes[0] === 0xff && bytes[1] === 0xfe) {
      enc = 'utf-16le';
      bom = true;
    } else if (bytes[0] === 0xfe && bytes[1] === 0xff) {
      enc = 'utf-16be';
      bom = true;
    }
  }
  if (!enc) {
    for (const e of ['utf-8', 'shift_jis', 'euc-jp'] as const) {
      if (decode(bytes, e, true) !== null) {
        enc = e;
        break;
      }
    }
  }
  const use = enc ?? 'utf-8';
  const strict = decode(bytes, use, true);
  let text = strict ?? decode(bytes, use, false)!;
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
    bom = true;
  }
  return { text, enc: use, bom, eol: detectEol(text), lossy: strict === null };
}

export type SaveEnc = 'utf-8' | 'utf-8-bom' | 'shift_jis';
export type SaveEol = 'lf' | 'crlf';

/** 保存するバイト列。Shift_JIS で表せない文字は ? にして数を返す */
export function toFileBytes(text: string, enc: SaveEnc, eol: SaveEol): { bytes: Uint8Array; missing: number } {
  const t = eol === 'crlf' ? text.replace(/\r?\n/g, '\r\n') : text.replace(/\r\n/g, '\n');
  const e: Encoding = enc === 'shift_jis' ? 'shift_jis' : 'utf-8';
  const r = encode(t, e);
  if (enc !== 'utf-8-bom') return { bytes: r.bytes, missing: r.missing.length };
  const out = new Uint8Array(r.bytes.length + 3);
  out.set([0xef, 0xbb, 0xbf]);
  out.set(r.bytes, 3);
  return { bytes: out, missing: 0 };
}

/** 保存するファイル名（元の名前があれば「-kawaru」を足す） */
export function saveName(original: string | null): string {
  if (!original) return 'kawaru.txt';
  const m = original.match(/^(.*?)(\.[^.]+)?$/)!;
  return `${m[1] || 'kawaru'}-kawaru${m[2] ?? '.txt'}`;
}
