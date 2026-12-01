/**
 * UUID（v4・v7。RFC 9562）と ULID の生成・読み取り。乱数は crypto.getRandomValues。
 * v7 と ULID は同じミリ秒の中でも並び順が生成順になるよう、カウンター（増やし方）を持つ。
 */
import { cryptoSource, randomBytes, type Source } from './rng.ts';
import { toHex } from './encoding.ts';

const fmtUuid = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

export function uuidV4(src: Source = cryptoSource): string {
  const b = randomBytes(16, src);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return fmtUuid(toHex(b));
}

/** 時刻順に並ぶ UUID v7 を作る関数（同じミリ秒では 12 ビットの rand_a を 1 ずつ増やす） */
export function makeUuidV7(now: () => number = Date.now, src: Source = cryptoSource) {
  let lastMs = -1;
  let counter = 0;
  return (): string => {
    let ms = Math.max(now(), lastMs);
    if (ms === lastMs) {
      counter++;
      if (counter > 0xfff) {
        ms = lastMs + 1;
        counter = randomBytes(2, src)[0] & 0x7f; // 上位に余裕を残す
      }
    } else counter = ((randomBytes(2, src)[0] << 4) | (randomBytes(1, src)[0] & 0x0f)) & 0x7ff;
    lastMs = ms;
    const b = randomBytes(16, src);
    // 48 ビットのミリ秒（ビッグエンディアン）
    let t = ms;
    for (let i = 5; i >= 0; i--) {
      b[i] = t % 256;
      t = Math.floor(t / 256);
    }
    b[6] = 0x70 | ((counter >> 8) & 0x0f);
    b[7] = counter & 0xff;
    b[8] = (b[8] & 0x3f) | 0x80;
    return fmtUuid(toHex(b));
  };
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type UuidInfo = { version: number; variant: string; time?: number };

/** UUID を読み取る（版・バリアント・v1/v6/v7 は時刻）。書式が違えば null */
export function parseUuid(s: string): UuidInfo | null {
  const t = s.trim().replace(/^urn:uuid:/i, '').replace(/^\{|\}$/g, '');
  if (!UUID_RE.test(t)) return null;
  const h = t.replace(/-/g, '').toLowerCase();
  const version = parseInt(h[12], 16);
  const v = parseInt(h[16], 16);
  const variant = v < 8 ? 'NCS（古い形式）' : v < 12 ? 'RFC 9562（標準）' : v < 14 ? 'Microsoft（古い形式）' : '予約';
  const info: UuidInfo = { version, variant };
  if (version === 7) info.time = parseInt(h.slice(0, 12), 16);
  if (version === 1 || version === 6) {
    const ts = version === 1 ? h.slice(13, 16) + h.slice(8, 12) + h.slice(0, 8) : h.slice(0, 12) + h.slice(13, 16);
    // 1582-10-15 からの 100 ナノ秒単位
    info.time = Number(BigInt('0x' + ts) / 10000n) - 12219292800000;
  }
  if (h === '0'.repeat(32)) info.variant = 'Nil UUID';
  return info;
}

// ---------- ULID ----------

export const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const ULID_RE = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i;

function encodeTime(ms: number): string {
  let s = '';
  let t = ms;
  for (let i = 0; i < 10; i++) {
    s = CROCKFORD[t % 32] + s;
    t = Math.floor(t / 32);
  }
  return s;
}

/** 生成順に並ぶ ULID を作る関数（同じミリ秒では乱数部分を 1 増やす。仕様の monotonic） */
export function makeUlid(now: () => number = Date.now, src: Source = cryptoSource) {
  let lastMs = -1;
  let rand: number[] = [];
  return (): string => {
    let ms = now();
    if (ms <= lastMs) {
      ms = lastMs;
      let i = 15;
      while (i >= 0 && rand[i] === 31) rand[i--] = 0;
      if (i < 0) {
        ms = lastMs + 1;
        rand = fresh(src);
      } else rand[i]++;
    } else rand = fresh(src);
    lastMs = ms;
    return encodeTime(ms) + rand.map((d) => CROCKFORD[d]).join('');
  };
}

function fresh(src: Source): number[] {
  const b = randomBytes(10, src);
  // 80 ビット → 5 ビットずつ 16 けた
  const out: number[] = [];
  let acc = 0;
  let bits = 0;
  for (const x of b) {
    acc = (acc << 8) | x;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out.push((acc >> bits) & 31);
    }
    acc &= (1 << bits) - 1;
  }
  return out;
}

/** ULID の時刻（ミリ秒）。書式が違えば null */
export function ulidTime(s: string): number | null {
  const t = s.trim().toUpperCase().replace(/[IL]/g, '1').replace(/O/g, '0');
  if (!ULID_RE.test(t)) return null;
  let ms = 0;
  for (const c of t.slice(0, 10)) ms = ms * 32 + CROCKFORD.indexOf(c);
  return ms;
}

export type IdKind = 'uuid4' | 'uuid7' | 'ulid';
export const ID_KINDS: { id: IdKind; label: string }[] = [
  { id: 'uuid4', label: 'UUID v4（ランダム）' },
  { id: 'uuid7', label: 'UUID v7（時刻順）' },
  { id: 'ulid', label: 'ULID' },
];

export type IdFormat = { upper: boolean; hyphen: boolean; braces: boolean };

export function formatId(id: string, kind: IdKind, f: IdFormat): string {
  if (kind === 'ulid') return f.upper ? id : id.toLowerCase();
  let s = f.hyphen ? id : id.replace(/-/g, '');
  if (f.upper) s = s.toUpperCase();
  return f.braces ? `{${s}}` : s;
}
