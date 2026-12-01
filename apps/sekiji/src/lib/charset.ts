/**
 * 文字コードの自動判定（BOM → UTF-16 の形 → UTF-8 として正しいか → Shift_JIS → EUC-JP）。
 * Excel（Windows）が書き出す CSV は Shift_JIS、「CSV UTF-8」は BOM 付き UTF-8。
 */
export type Enc = 'utf-8' | 'shift_jis' | 'euc-jp' | 'utf-16le' | 'utf-16be';
export const ENC_LABEL: Record<Enc, string> = { 'utf-8': 'UTF-8', shift_jis: 'Shift_JIS', 'euc-jp': 'EUC-JP', 'utf-16le': 'UTF-16LE', 'utf-16be': 'UTF-16BE' };

export type Decoded = { text: string; enc: Enc; bom: boolean; lossy: boolean };

function tryDecode(bytes: Uint8Array, enc: string, fatal: boolean): string | null {
  try {
    return new TextDecoder(enc, { fatal }).decode(bytes);
  } catch {
    return null;
  }
}

function guessUtf16(bytes: Uint8Array): Enc | null {
  const n = Math.min(bytes.length, 400);
  if (n < 4) return null;
  let even = 0;
  let odd = 0;
  for (let i = 0; i < n; i++) if (bytes[i] === 0) (i % 2 === 0 ? even++ : odd++);
  if (odd > n / 4 && even < n / 50) return 'utf-16le';
  if (even > n / 4 && odd < n / 50) return 'utf-16be';
  return null;
}

export function detectEncoding(bytes: Uint8Array): Enc {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return 'utf-8';
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
  const u16 = guessUtf16(bytes);
  if (u16) return u16;
  for (const e of ['utf-8', 'shift_jis', 'euc-jp'] as const) if (tryDecode(bytes, e, true) !== null) return e;
  return 'utf-8';
}

export function decodeAuto(bytes: Uint8Array, force?: Enc): Decoded {
  const enc = force ?? detectEncoding(bytes);
  const strict = tryDecode(bytes, enc, true);
  let text = strict ?? tryDecode(bytes, enc, false) ?? '';
  let bom = (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) || (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
    bom = true;
  }
  return { text, enc, bom, lossy: strict === null };
}

/** UTF-8（BOM 付き。Excel でダブルクリックしても文字化けしない） */
export function utf8Bom(text: string): Uint8Array {
  const b = new TextEncoder().encode(text);
  const out = new Uint8Array(b.length + 3);
  out.set([0xef, 0xbb, 0xbf]);
  out.set(b, 3);
  return out;
}
