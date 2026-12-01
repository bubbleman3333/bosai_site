/** バイト列と文字列の変換（UTF-8・16 進・Base64）。DOM に触れない */

export const utf8 = (s: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(s);

export function toHex(b: Uint8Array, upper = false): string {
  let s = '';
  for (const x of b) s += x.toString(16).padStart(2, '0');
  return upper ? s.toUpperCase() : s;
}

/** 16 進 → バイト列（空白・コロン・0x は無視）。不正なら null */
export function fromHex(s: string): Uint8Array | null {
  const t = s.replace(/0x/gi, '').replace(/[\s:,-]/g, '');
  if (t.length % 2 || /[^0-9a-f]/i.test(t)) return null;
  const out = new Uint8Array(t.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(t.slice(i * 2, i * 2 + 2), 16);
  return out;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** バイト列 → Base64。url: URL セーフ（+→-、/→_）、pad: = を付ける */
export function bytesToBase64(b: Uint8Array, o: { url?: boolean; pad?: boolean } = {}): string {
  const pad = o.pad ?? !o.url;
  let s = '';
  let i = 0;
  for (; i + 2 < b.length; i += 3) {
    const n = (b[i] << 16) | (b[i + 1] << 8) | b[i + 2];
    s += B64[n >> 18] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + B64[n & 63];
  }
  const rest = b.length - i;
  if (rest === 1) {
    const n = b[i] << 16;
    s += B64[n >> 18] + B64[(n >> 12) & 63] + (pad ? '==' : '');
  } else if (rest === 2) {
    const n = (b[i] << 16) | (b[i + 1] << 8);
    s += B64[n >> 18] + B64[(n >> 12) & 63] + B64[(n >> 6) & 63] + (pad ? '=' : '');
  }
  return o.url ? s.replace(/\+/g, '-').replace(/\//g, '_') : s;
}

export class Base64Error extends Error {}

/**
 * Base64 → バイト列。通常・URL セーフのどちらも、改行・空白・= の省略も受けつける。
 * data:...;base64, の前置きも外す。読めない文字や長さのときは Base64Error。
 */
export function base64ToBytes(input: string): Uint8Array {
  let s = input.trim().replace(/^data:[^,]*;base64,/i, '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  s = s.replace(/=+$/, '');
  const bad = s.match(/[^A-Za-z0-9+/]/);
  if (bad) throw new Base64Error(`Base64 に使えない文字「${bad[0]}」があります`);
  if (s.length % 4 === 1) throw new Base64Error('長さが合いません（途中で切れている可能性があります）');
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let o = 0;
  let acc = 0;
  let bits = 0;
  for (const c of s) {
    acc = (acc << 6) | B64.indexOf(c);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (acc >> bits) & 0xff;
    }
  }
  return out.subarray(0, o);
}

export const textToBase64 = (s: string, url = false) => bytesToBase64(utf8(s), { url });

/** Base64 → 文字列（UTF-8 として読めなければ Base64Error） */
export function base64ToText(s: string): string {
  const b = base64ToBytes(s);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    throw new Base64Error('UTF-8 の文字として読めません（画像などのバイナリの可能性があります）');
  }
}
