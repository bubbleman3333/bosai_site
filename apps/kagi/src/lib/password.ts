/**
 * パスワード・パスフレーズ・PIN・ランダム文字列の生成。
 * 条件（各文字種を必ず含む・先頭を英字に・連番を避ける など）は「条件に合うまで引き直す」棄却法で満たす。
 * こうすると、条件に合うものの中で完全に一様になる（先に 1 文字ずつ入れる方法より偏りが少ない）。
 */
import { cryptoSource, pick, randInt, randomBytes, type Source } from './rng.ts';
import { bytesToBase64, toHex } from './encoding.ts';
import { wordList, type WordList } from './words.ts';

export const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const LOWER = 'abcdefghijklmnopqrstuvwxyz';
export const DIGITS = '0123456789';
/** ASCII の記号 32 種（空白は含めない） */
export const ALL_SYMBOLS = '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~';
/** 多くのサイトで使える記号（既定） */
export const COMMON_SYMBOLS = '!#$%&*+-=?@_';
/** 紛らわしい文字（数字の 0 と英字の O、1 と l と I、| や引用符など） */
export const AMBIGUOUS = '0Oo1lI|`\'".,;:';

export const MIN_LENGTH = 4;
export const MAX_LENGTH = 128;
export const MAX_COUNT = 500;

export type PasswordOptions = {
  length: number;
  upper: boolean;
  lower: boolean;
  digits: boolean;
  symbols: boolean;
  /** 使う記号（ALL_SYMBOLS の一部） */
  symbolSet: string;
  excludeAmbiguous: boolean;
  /** 選んだ文字種を 1 文字以上ずつ必ず含む */
  requireEach: boolean;
  /** 先頭を英字にする */
  startLetter: boolean;
  /** 同じ文字を続けない（aa のような並び） */
  noRepeat: boolean;
  /** 使わない文字（自由入力） */
  exclude: string;
};

export const DEFAULT_PASSWORD: PasswordOptions = {
  length: 16,
  upper: true,
  lower: true,
  digits: true,
  symbols: true,
  symbolSet: COMMON_SYMBOLS,
  excludeAmbiguous: false,
  requireEach: true,
  startLetter: false,
  noRepeat: false,
  exclude: '',
};

export type Preset = { id: string; label: string; note: string; opts: Partial<PasswordOptions> };

/** サイトの条件の例（一般的なよくある条件。実際の条件は各サイトの案内でお確かめください） */
export const PRESETS: Preset[] = [
  { id: 'standard', label: 'おすすめ（16 文字・記号あり）', note: '多くのサイトで使える標準的な強いパスワード', opts: { length: 16, upper: true, lower: true, digits: true, symbols: true, symbolSet: COMMON_SYMBOLS, requireEach: true, excludeAmbiguous: false, startLetter: false } },
  { id: 'bank', label: '銀行・ネットバンキングの例（英数字 12 文字）', note: '「英字と数字を両方含む 8〜16 文字・記号は使えない」といった条件の例', opts: { length: 12, upper: true, lower: true, digits: true, symbols: false, requireEach: true, excludeAmbiguous: true, startLetter: true } },
  { id: 'office', label: '社内・業務システムの例（英大小・数字・記号を各 1 文字以上）', note: '「12 文字以上で 4 種類の文字をすべて含む」といった条件の例', opts: { length: 14, upper: true, lower: true, digits: true, symbols: true, symbolSet: COMMON_SYMBOLS, requireEach: true, excludeAmbiguous: true, startLetter: true } },
  { id: 'nosymbol', label: '記号なし（英数字 16 文字）', note: '記号が使えないサイト向け。長さで強さを補う', opts: { length: 16, upper: true, lower: true, digits: true, symbols: false, requireEach: true, excludeAmbiguous: true, startLetter: false } },
  { id: 'wifi', label: 'Wi-Fi（WPA2/WPA3 用・20 文字）', note: '手で入力しやすいよう紛らわしい文字を除いた 20 文字', opts: { length: 20, upper: true, lower: true, digits: true, symbols: false, requireEach: true, excludeAmbiguous: true, startLetter: false } },
  { id: 'max', label: 'とても強い（32 文字・記号すべて）', note: 'パスワード管理アプリに保存して使う前提の、長くて複雑なもの', opts: { length: 32, upper: true, lower: true, digits: true, symbols: true, symbolSet: ALL_SYMBOLS, requireEach: true, excludeAmbiguous: false, startLetter: false } },
  { id: 'lower-digits', label: '小文字と数字だけ（20 文字）', note: '大文字が使えない・入力しにくい端末向け', opts: { length: 20, upper: false, lower: true, digits: true, symbols: false, requireEach: true, excludeAmbiguous: true, startLetter: true } },
];

const uniq = (s: string) => Array.from(new Set(Array.from(s))).join('');

export type Pools = { upper: string; lower: string; digits: string; symbols: string };

/** 選んだ文字種ごとの文字（除外を反映） */
export function pools(o: PasswordOptions): Pools {
  const drop = new Set(Array.from((o.excludeAmbiguous ? AMBIGUOUS : '') + o.exclude));
  const f = (s: string) => Array.from(s).filter((c) => !drop.has(c)).join('');
  const sym = uniq(Array.from(o.symbolSet).filter((c) => ALL_SYMBOLS.includes(c)).join(''));
  return {
    upper: o.upper ? f(UPPER) : '',
    lower: o.lower ? f(LOWER) : '',
    digits: o.digits ? f(DIGITS) : '',
    symbols: o.symbols ? f(sym) : '',
  };
}

export function charset(o: PasswordOptions): string {
  const p = pools(o);
  return p.upper + p.lower + p.digits + p.symbols;
}

export const clampLength = (n: number) => Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, Math.round(Number.isFinite(n) ? n : 16)));

/** 条件の矛盾を調べる。問題がなければ null */
export function validate(o: PasswordOptions): string | null {
  const p = pools(o);
  const all = p.upper + p.lower + p.digits + p.symbols;
  if (!all) return '使う文字の種類を 1 つ以上選んでください。';
  if (o.symbols && !p.symbols) return '使う記号を 1 つ以上選んでください。';
  const kinds = [p.upper, p.lower, p.digits, p.symbols].filter(Boolean).length;
  if (o.requireEach && kinds > o.length) return `${kinds} 種類の文字を必ず含めるには、長さを ${kinds} 文字以上にしてください。`;
  if (o.startLetter && !(p.upper + p.lower)) return '先頭を英字にするには、英大文字か英小文字を選んでください。';
  if (o.noRepeat && all.length < 2) return '同じ文字を続けないには、2 種類以上の文字が必要です。';
  return null;
}

function meets(chars: string[], o: PasswordOptions, p: Pools): boolean {
  if (o.requireEach) {
    for (const pool of [p.upper, p.lower, p.digits, p.symbols]) {
      if (pool && !chars.some((c) => pool.includes(c))) return false;
    }
  }
  if (o.noRepeat) for (let i = 1; i < chars.length; i++) if (chars[i] === chars[i - 1]) return false;
  return true;
}

/** パスワードを 1 つ作る。条件が矛盾しているときは Error */
export function generatePassword(opts: PasswordOptions, src: Source = cryptoSource): string {
  const o = { ...opts, length: clampLength(opts.length) };
  const err = validate(o);
  if (err) throw new Error(err);
  const p = pools(o);
  const all = Array.from(p.upper + p.lower + p.digits + p.symbols);
  const letters = Array.from(p.upper + p.lower);
  for (let attempt = 0; attempt < 100000; attempt++) {
    const chars: string[] = [];
    for (let i = 0; i < o.length; i++) chars.push(pick(i === 0 && o.startLetter ? letters : all, src));
    if (meets(chars, o, p)) return chars.join('');
  }
  throw new Error('条件に合うパスワードを作れませんでした。条件をゆるめてください。');
}

export function generatePasswords(o: PasswordOptions, count: number, src: Source = cryptoSource): string[] {
  const n = Math.min(MAX_COUNT, Math.max(1, Math.floor(count) || 1));
  return Array.from({ length: n }, () => generatePassword(o, src));
}

/**
 * 生成方式のエントロピー（ビット）。「この設定で作ったパスワードが何通りあるか」の log2。
 * 条件（必ず含む・先頭英字）で減る分も、包除原理で数えて正確に出す（同じ文字を続けない条件は近似）。
 */
export function generatorEntropy(opts: PasswordOptions): number {
  const o = { ...opts, length: clampLength(opts.length) };
  if (validate(o)) return 0;
  const p = pools(o);
  const sizes = [p.upper, p.lower, p.digits, p.symbols].map((s) => s.length);
  const letterIdx = [0, 1];
  const L = o.length;
  // 包除原理: 選んだ文字種のうち、部分集合 S を「使わない」並びの数を足し引きする
  const active = sizes.map((s, i) => (s > 0 ? i : -1)).filter((i) => i >= 0);
  const subsets = o.requireEach ? 1 << active.length : 1;
  let total = 0;
  for (let mask = 0; mask < subsets; mask++) {
    const missing = new Set(active.filter((_, k) => mask & (1 << k)));
    const n = active.filter((i) => !missing.has(i)).reduce((s, i) => s + sizes[i], 0);
    const first = o.startLetter ? letterIdx.filter((i) => !missing.has(i)).reduce((s, i) => s + sizes[i], 0) : n;
    const count = first * Math.pow(n, L - 1);
    const sign = popcount(mask) % 2 ? -1 : 1;
    total += sign * count;
  }
  if (total <= 0) return 0;
  let bits = Math.log2(total);
  if (o.noRepeat) {
    const n = active.reduce((s, i) => s + sizes[i], 0);
    bits += (L - 1) * Math.log2((n - 1) / n);
  }
  return bits;
}

function popcount(x: number): number {
  let c = 0;
  for (; x; x &= x - 1) c++;
  return c;
}

// ---------- パスフレーズ ----------

export type PassphraseOptions = {
  words: number;
  list: WordList;
  separator: string;
  /** none: そのまま / first: 各単語の先頭を大文字 / one: どれか 1 語だけ大文字 */
  capitalize: 'none' | 'first' | 'one';
  /** 数字を 1 つ足す（ランダムな単語の後ろに 0〜99） */
  addNumber: boolean;
  /** 記号を 1 つ足す */
  addSymbol: boolean;
};

export const DEFAULT_PASSPHRASE: PassphraseOptions = { words: 5, list: 'romaji', separator: '-', capitalize: 'none', addNumber: false, addSymbol: false };
export const PASSPHRASE_SEPARATORS = ['-', '.', '_', ' ', '', '+', '/'] as const;
export const PHRASE_SYMBOLS = '!#$%&*+=?@';

export function generatePassphrase(o: PassphraseOptions, src: Source = cryptoSource): string {
  const list = wordList(o.list);
  const n = Math.min(12, Math.max(2, Math.floor(o.words) || 5));
  const words = Array.from({ length: n }, () => pick(list, src));
  if (o.capitalize === 'first') for (let i = 0; i < n; i++) words[i] = cap(words[i]);
  if (o.capitalize === 'one') {
    const i = randInt(n, src);
    words[i] = words[i].toUpperCase();
  }
  if (o.addNumber) {
    const i = randInt(n, src);
    words[i] += String(randInt(100, src));
  }
  if (o.addSymbol) {
    const i = randInt(n, src);
    words[i] += pick(Array.from(PHRASE_SYMBOLS), src);
  }
  return words.join(o.separator);
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

export function passphraseEntropy(o: PassphraseOptions): number {
  const n = Math.min(12, Math.max(2, Math.floor(o.words) || 5));
  let bits = n * Math.log2(wordList(o.list).length);
  if (o.capitalize === 'one') bits += Math.log2(n);
  if (o.addNumber) bits += Math.log2(n) + Math.log2(100);
  if (o.addSymbol) bits += Math.log2(n) + Math.log2(PHRASE_SYMBOLS.length);
  return bits;
}

// ---------- PIN（暗証番号） ----------

export type PinOptions = { length: number; avoidSequence: boolean; avoidRepeat: boolean; avoidCommon: boolean };
export const DEFAULT_PIN: PinOptions = { length: 4, avoidSequence: true, avoidRepeat: true, avoidCommon: true };

/** よく使われる・推測されやすい PIN の例（自作の短いリスト） */
export const COMMON_PINS = ['0000', '1111', '1234', '1212', '7777', '1004', '2000', '4444', '2222', '6969', '9999', '3333', '5555', '6666', '1122', '1313', '8888', '4321', '2001', '1010', '0123', '2580', '0852', '1357', '2468', '0001', '1001', '5683', '0007', '1984', '1985', '1990', '2020', '2525', '7410', '7890', '9876', '0987', '123456', '654321', '111111', '000000', '121212', '112233', '159753', '147258', '123123', '12345678', '11111111', '00000000', '87654321', '12341234'];

/** 3 けた以上の連番（123・987・890 のような 0 と 9 のつながりは含めない） */
export function hasSequence(pin: string, run = 3): boolean {
  let up = 1;
  let down = 1;
  for (let i = 1; i < pin.length; i++) {
    const d = pin.charCodeAt(i) - pin.charCodeAt(i - 1);
    up = d === 1 ? up + 1 : 1;
    down = d === -1 ? down + 1 : 1;
    if (up >= run || down >= run) return true;
  }
  return false;
}

/** 同じ数字が 3 つ以上続く・全体が同じ数字・2 けたのくり返し（1212・1313） */
export function hasRepeat(pin: string): boolean {
  if (/(\d)\1\1/.test(pin)) return true;
  if (/^(\d)\1+$/.test(pin)) return true;
  if (pin.length >= 4 && /^(\d\d)\1+\d?$/.test(pin)) return true;
  return false;
}

/** 西暦（19xx・20xx）や月日（0101〜1231）に見える 4 けた */
export function looksLikeDate(pin: string): boolean {
  if (pin.length !== 4) return false;
  if (/^(19|20)\d\d$/.test(pin)) return true;
  const m = +pin.slice(0, 2);
  const d = +pin.slice(2);
  return m >= 1 && m <= 12 && d >= 1 && d <= 31;
}

export function pinProblems(pin: string, o: Omit<PinOptions, 'length'>): boolean {
  if (o.avoidSequence && hasSequence(pin)) return true;
  if (o.avoidRepeat && hasRepeat(pin)) return true;
  if (o.avoidCommon && (COMMON_PINS.includes(pin) || looksLikeDate(pin))) return true;
  return false;
}

export function generatePin(o: PinOptions, src: Source = cryptoSource): string {
  const len = Math.min(12, Math.max(4, Math.floor(o.length) || 4));
  for (;;) {
    let s = '';
    for (let i = 0; i < len; i++) s += String(randInt(10, src));
    if (!pinProblems(s, o)) return s;
  }
}

// ---------- ランダム文字列（開発者向け） ----------

export type RandomFormat = 'hex' | 'base64' | 'base64url' | 'alnum' | 'alpha' | 'digits' | 'custom';
export const RANDOM_FORMATS: { id: RandomFormat; label: string; unit: 'bytes' | 'chars' }[] = [
  { id: 'hex', label: '16 進（0-9a-f）', unit: 'bytes' },
  { id: 'base64', label: 'Base64', unit: 'bytes' },
  { id: 'base64url', label: 'Base64（URL セーフ）', unit: 'bytes' },
  { id: 'alnum', label: '英数字（A-Za-z0-9）', unit: 'chars' },
  { id: 'alpha', label: '英字だけ', unit: 'chars' },
  { id: 'digits', label: '数字だけ', unit: 'chars' },
  { id: 'custom', label: '使う文字を指定', unit: 'chars' },
];

/** よく使う形式（API キーなど） */
export const RANDOM_PRESETS: { id: string; label: string; fmt: RandomFormat; size: number }[] = [
  { id: 'api', label: 'API キー（16 進 32 バイト = 64 文字）', fmt: 'hex', size: 32 },
  { id: 'token', label: 'トークン（URL セーフ Base64・32 バイト）', fmt: 'base64url', size: 32 },
  { id: 'secret', label: '秘密鍵・ソルト（Base64・64 バイト）', fmt: 'base64', size: 64 },
  { id: 'id', label: '英数字 12 文字の ID', fmt: 'alnum', size: 12 },
];


export function randomString(fmt: RandomFormat, size: number, custom = '', src: Source = cryptoSource): string {
  const n = Math.min(1024, Math.max(1, Math.floor(size) || 1));
  if (fmt === 'hex') return toHex(randomBytes(n, src));
  if (fmt === 'base64') return bytesToBase64(randomBytes(n, src));
  if (fmt === 'base64url') return bytesToBase64(randomBytes(n, src), { url: true });
  const set = fmt === 'alnum' ? UPPER + LOWER + DIGITS : fmt === 'alpha' ? UPPER + LOWER : fmt === 'digits' ? DIGITS : uniq(custom);
  const chars = Array.from(set);
  if (!chars.length) throw new Error('使う文字を入れてください。');
  let s = '';
  for (let i = 0; i < n; i++) s += pick(chars, src);
  return s;
}

export function randomStringEntropy(fmt: RandomFormat, size: number, custom = ''): number {
  const n = Math.min(1024, Math.max(1, Math.floor(size) || 1));
  if (fmt === 'hex' || fmt === 'base64' || fmt === 'base64url') return n * 8;
  const k = fmt === 'alnum' ? 62 : fmt === 'alpha' ? 52 : fmt === 'digits' ? 10 : Array.from(uniq(custom)).length;
  return k > 1 ? n * Math.log2(k) : 0;
}
