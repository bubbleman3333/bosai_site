/**
 * ハッシュの計算。SHA-1 / SHA-256 / SHA-384 / SHA-512 と HMAC はブラウザの Web Crypto（crypto.subtle）、
 * MD5 は Web Crypto に無いので自前で実装（RFC 1321）。MD5 と SHA-1 は衝突が見つかっており、安全性はない。
 * すべて端末の中で計算し、入力もファイルも外へ送らない。
 */
import { bytesToBase64, toHex, utf8 } from './encoding.ts';

export type Algo = 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512';
export const ALGOS: Algo[] = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
export const HMAC_ALGOS: Exclude<Algo, 'MD5'>[] = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
/** 安全性がない（衝突が見つかっている）もの */
export const WEAK: Algo[] = ['MD5', 'SHA-1'];
/** 16 進での長さ → アルゴリズム（チェックサムの照合で自動判別） */
export const HEX_LEN: Record<number, Algo> = { 32: 'MD5', 40: 'SHA-1', 64: 'SHA-256', 96: 'SHA-384', 128: 'SHA-512' };

// ---------- MD5（RFC 1321） ----------

const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0);

/** 少しずつ入れられる MD5（大きなファイル用） */
export class Md5 {
  private h = new Uint32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]);
  private buf = new Uint8Array(64);
  private bufLen = 0;
  private total = 0;
  private w = new Uint32Array(16);

  update(data: Uint8Array): this {
    let i = 0;
    this.total += data.length;
    if (this.bufLen) {
      const take = Math.min(64 - this.bufLen, data.length);
      this.buf.set(data.subarray(0, take), this.bufLen);
      this.bufLen += take;
      i = take;
      if (this.bufLen === 64) {
        this.block(this.buf, 0);
        this.bufLen = 0;
      }
    }
    for (; i + 64 <= data.length; i += 64) this.block(data, i);
    if (i < data.length) {
      this.buf.set(data.subarray(i), 0);
      this.bufLen = data.length - i;
    }
    return this;
  }

  digest(): Uint8Array {
    const bits = this.total * 8;
    const padLen = this.bufLen < 56 ? 56 - this.bufLen : 120 - this.bufLen;
    const pad = new Uint8Array(padLen + 8);
    pad[0] = 0x80;
    const lo = bits >>> 0;
    const hi = Math.floor(bits / 0x100000000) >>> 0;
    for (let k = 0; k < 4; k++) {
      pad[padLen + k] = (lo >>> (8 * k)) & 0xff;
      pad[padLen + 4 + k] = (hi >>> (8 * k)) & 0xff;
    }
    const t = this.total;
    this.update(pad);
    this.total = t;
    const out = new Uint8Array(16);
    for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) out[k * 4 + j] = (this.h[k] >>> (8 * j)) & 0xff;
    return out;
  }

  private block(d: Uint8Array, o: number) {
    const w = this.w;
    for (let k = 0; k < 16; k++) w[k] = d[o + k * 4] | (d[o + k * 4 + 1] << 8) | (d[o + k * 4 + 2] << 16) | (d[o + k * 4 + 3] << 24);
    let [a, b, c, dd] = this.h;
    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) {
        f = (b & c) | (~b & dd);
        g = i;
      } else if (i < 32) {
        f = (dd & b) | (~dd & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ dd;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~dd);
        g = (7 * i) % 16;
      }
      const tmp = dd;
      dd = c;
      c = b;
      const x = (a + f + K[i] + w[g]) | 0;
      b = (b + ((x << S[i]) | (x >>> (32 - S[i])))) | 0;
      a = tmp;
    }
    this.h[0] = (this.h[0] + a) | 0;
    this.h[1] = (this.h[1] + b) | 0;
    this.h[2] = (this.h[2] + c) | 0;
    this.h[3] = (this.h[3] + dd) | 0;
  }
}

export const md5 = (data: Uint8Array) => new Md5().update(data).digest();

// ---------- まとめ ----------

export async function digest(algo: Algo, data: Uint8Array): Promise<Uint8Array> {
  if (algo === 'MD5') return md5(data);
  return new Uint8Array(await crypto.subtle.digest(algo, data as BufferSource));
}

export const digestText = (algo: Algo, s: string) => digest(algo, utf8(s));

export type OutFormat = 'hex' | 'HEX' | 'base64';
export function formatDigest(b: Uint8Array, f: OutFormat): string {
  return f === 'base64' ? bytesToBase64(b) : toHex(b, f === 'HEX');
}

export async function hmac(algo: Exclude<Algo, 'MD5'>, key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  // 空の鍵は importKey できないので、HMAC の定義どおり 0 で埋めた 1 バイトに置き換える（結果は同じ）
  const k = key.length ? key : new Uint8Array(1);
  const ck = await crypto.subtle.importKey('raw', k as BufferSource, { name: 'HMAC', hash: algo }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', ck, data as BufferSource));
}

/** チェックサムの照合用に値をそろえる（空白・コロン・前置きのファイル名を外し、小文字に） */
export function normalizeChecksum(s: string): string {
  const t = s.trim().split(/\s+/)[0] ?? '';
  return t.replace(/[:-]/g, '').toLowerCase();
}

/** 期待値とくらべる。16 進のほか Base64 でも照合する。アルゴリズムは長さで推定 */
export function compareChecksum(expected: string, results: Partial<Record<Algo, Uint8Array>>): { algo: Algo | null; match: boolean } {
  const raw = expected.trim();
  if (!raw) return { algo: null, match: false };
  const hex = normalizeChecksum(raw);
  const algo = HEX_LEN[hex.length] ?? null;
  if (algo && /^[0-9a-f]+$/.test(hex)) {
    const r = results[algo];
    return { algo, match: !!r && toHex(r) === hex };
  }
  for (const a of ALGOS) {
    const r = results[a];
    if (r && bytesToBase64(r) === raw.split(/\s+/)[0]) return { algo: a, match: true };
  }
  return { algo, match: false };
}

/** ファイルを少しずつ読んで全アルゴリズムのハッシュを出す（MD5 は分割、SHA 系は全体を一度に） */
export async function hashFile(file: Blob, algos: Algo[], onProgress?: (ratio: number) => void): Promise<Partial<Record<Algo, Uint8Array>>> {
  const out: Partial<Record<Algo, Uint8Array>> = {};
  const CHUNK = 4 * 1024 * 1024;
  const m = algos.includes('MD5') ? new Md5() : null;
  const sha = algos.filter((a) => a !== 'MD5');
  const whole = sha.length ? new Uint8Array(file.size) : null;
  for (let pos = 0; pos < file.size; pos += CHUNK) {
    const part = new Uint8Array(await file.slice(pos, pos + CHUNK).arrayBuffer());
    m?.update(part);
    whole?.set(part, pos);
    onProgress?.(Math.min(1, (pos + part.length) / file.size) * (sha.length ? 0.6 : 1));
  }
  if (m) out.MD5 = m.digest();
  for (const [i, a] of sha.entries()) {
    out[a] = await digest(a, whole!);
    onProgress?.(0.6 + (0.4 * (i + 1)) / sha.length);
  }
  onProgress?.(1);
  return out;
}
