import { describe, expect, it } from 'vitest';
import {
  AMBIGUOUS,
  ALL_SYMBOLS,
  COMMON_SYMBOLS,
  DEFAULT_PASSPHRASE,
  DEFAULT_PASSWORD,
  DEFAULT_PIN,
  DIGITS,
  LOWER,
  PRESETS,
  UPPER,
  generatePassphrase,
  generatePassword,
  generatePasswords,
  generatePin,
  generatorEntropy,
  hasRepeat,
  hasSequence,
  passphraseEntropy,
  randomString,
  randomStringEntropy,
  validate,
  type PasswordOptions,
} from '../src/lib/password.ts';
import { cryptoSource, randInt, randomBytes, seqSource, shuffle, xorshiftSource } from '../src/lib/rng.ts';
import { ENGLISH_WORDS, ROMAJI_WORDS } from '../src/lib/words.ts';

const opt = (o: Partial<PasswordOptions>): PasswordOptions => ({ ...DEFAULT_PASSWORD, ...o });

/** カイ二乗統計量 */
function chi2(counts: number[]): number {
  const total = counts.reduce((s, x) => s + x, 0);
  const e = total / counts.length;
  return counts.reduce((s, x) => s + (x - e) ** 2 / e, 0);
}
/** 自由度 df のカイ二乗の上側 0.1% 点のおおよその値（Wilson–Hilferty） */
function chi2Crit(df: number, z = 3.09): number {
  return df * (1 - 2 / (9 * df) + z * Math.sqrt(2 / (9 * df))) ** 3;
}

describe('乱数（rng）', () => {
  it('randInt は範囲内で、剰余の偏りを棄却法で捨てる', () => {
    // 2^32 % 3 = 1 なので、0xFFFFFFFF は捨てて次の値を使う
    expect(randInt(3, seqSource([0xffffffff, 5]))).toBe(2);
    for (let i = 0; i < 1000; i++) {
      const v = randInt(7);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(7);
    }
    expect(() => randInt(0)).toThrow();
  });

  it('randInt の一様性（カイ二乗検定。crypto と固定シードの両方）', () => {
    for (const src of [cryptoSource, xorshiftSource(12345)]) {
      for (const n of [10, 62, 94]) {
        const c = new Array(n).fill(0);
        for (let i = 0; i < n * 2000; i++) c[randInt(n, src)]++;
        expect(chi2(c)).toBeLessThan(chi2Crit(n - 1));
      }
    }
  });

  it('shuffle は要素を保ち、randomBytes は長さどおり', () => {
    const a = Array.from({ length: 50 }, (_, i) => i);
    expect(shuffle(a).sort((x, y) => x - y)).toEqual(a);
    expect(randomBytes(17).length).toBe(17);
    const c = new Array(256).fill(0);
    for (const b of randomBytes(256 * 400)) c[b]++;
    expect(chi2(c)).toBeLessThan(chi2Crit(255));
  });
});

describe('パスワード生成', () => {
  it('長さと文字種の条件を、多数回の生成で必ず満たす', () => {
    const cases: Partial<PasswordOptions>[] = [
      {},
      { length: 4 },
      { length: 8, symbols: false },
      { length: 12, upper: false, symbols: false },
      { length: 30, symbolSet: ALL_SYMBOLS, excludeAmbiguous: true },
      { length: 6, digits: true, upper: false, lower: false, symbols: false },
      ...PRESETS.map((p) => p.opts),
    ];
    for (const c of cases) {
      const o = opt(c);
      for (const pw of generatePasswords(o, 300)) {
        expect(pw.length).toBe(o.length);
        if (o.requireEach) {
          if (o.upper) expect(pw).toMatch(/[A-Z]/);
          if (o.lower) expect(pw).toMatch(/[a-z]/);
          if (o.digits) expect(pw).toMatch(/[0-9]/);
          if (o.symbols) expect([...pw].some((ch) => o.symbolSet.includes(ch))).toBe(true);
        }
        if (!o.upper) expect(pw).not.toMatch(/[A-Z]/);
        if (!o.lower) expect(pw).not.toMatch(/[a-z]/);
        if (!o.digits) expect(pw).not.toMatch(/[0-9]/);
        const allowed = (o.upper ? UPPER : '') + (o.lower ? LOWER : '') + (o.digits ? DIGITS : '') + (o.symbols ? o.symbolSet : '');
        for (const ch of pw) expect(allowed).toContain(ch);
        if (o.excludeAmbiguous) for (const ch of pw) expect(AMBIGUOUS).not.toContain(ch);
        if (o.startLetter) expect(pw[0]).toMatch(/[A-Za-z]/);
      }
    }
  });

  it('紛らわしい文字の除外・自由な除外・同じ文字を続けない', () => {
    const o = opt({ length: 64, excludeAmbiguous: true, exclude: 'xyzXYZ', noRepeat: true, symbolSet: ALL_SYMBOLS });
    for (const pw of generatePasswords(o, 200)) {
      expect(pw).not.toMatch(/[0Oo1lI|`'".,;:xyzXYZ]/);
      for (let i = 1; i < pw.length; i++) expect(pw[i]).not.toBe(pw[i - 1]);
    }
  });

  it('各位置の文字が偏らない（カイ二乗検定）', () => {
    const o = opt({ length: 8, upper: false, symbols: false, requireEach: false });
    const set = LOWER + DIGITS;
    for (const pos of [0, 7]) {
      const c = new Array(set.length).fill(0);
      for (let i = 0; i < 36 * 600; i++) c[set.indexOf(generatePassword(o)[pos])]++;
      expect(chi2(c)).toBeLessThan(chi2Crit(set.length - 1));
    }
  });

  it('「必ず含む」でも、条件を満たす中で一様（記号の出る位置が偏らない）', () => {
    const o = opt({ length: 6, symbolSet: '!' });
    const c = new Array(6).fill(0);
    for (let i = 0; i < 6000; i++) {
      const pw = generatePassword(o);
      for (let k = 0; k < 6; k++) if (pw[k] === '!') c[k]++;
    }
    expect(chi2(c)).toBeLessThan(chi2Crit(5));
  });

  it('条件の矛盾は理由つきで知らせる', () => {
    expect(validate(opt({ upper: false, lower: false, digits: false, symbols: false }))).toMatch(/1 つ以上/);
    expect(validate(opt({ length: 3 }))).toMatch(/4 文字以上/);
    expect(validate(opt({ symbols: true, symbolSet: '' }))).toMatch(/記号/);
    expect(validate(opt({ upper: false, lower: false, startLetter: true }))).toMatch(/先頭/);
    expect(() => generatePassword(opt({ upper: false, lower: false, digits: false, symbols: false }))).toThrow();
    expect(validate(DEFAULT_PASSWORD)).toBeNull();
  });

  it('生成方式のエントロピー: 条件なしは 長さ×log2(文字数)、必ず含むときは少し減る', () => {
    const o = opt({ length: 16, requireEach: false, symbolSet: COMMON_SYMBOLS });
    expect(generatorEntropy(o)).toBeCloseTo(16 * Math.log2(26 + 26 + 10 + 12), 6);
    const req = generatorEntropy({ ...o, requireEach: true });
    expect(req).toBeLessThan(generatorEntropy(o));
    expect(req).toBeGreaterThan(generatorEntropy(o) - 1);
    // 小さい例で総当たりと一致（長さ 3・数字と記号 1 種の 11 文字・両方必ず含む）
    const small = opt({ length: 3, upper: false, lower: false, symbols: true, symbolSet: '!', requireEach: true });
    // 11^3 - 10^3（記号なし） - 1（数字なし） = 330
    expect(2 ** generatorEntropy({ ...small, length: 4 })).toBeCloseTo(11 ** 4 - 10 ** 4 - 1, 3);
    expect(generatorEntropy(opt({ upper: false, lower: false, digits: false, symbols: false }))).toBe(0);
  });
});

describe('パスフレーズ・PIN・ランダム文字列', () => {
  it('単語リストは自作で十分な数があり、重複なし・小文字だけ', () => {
    expect(ROMAJI_WORDS.length).toBeGreaterThanOrEqual(256);
    expect(ENGLISH_WORDS.length).toBeGreaterThanOrEqual(256);
    for (const w of [...ROMAJI_WORDS, ...ENGLISH_WORDS]) expect(w).toMatch(/^[a-z]{2,10}$/);
    expect(new Set(ROMAJI_WORDS).size).toBe(ROMAJI_WORDS.length);
  });

  it('パスフレーズ: 単語数・区切り・大文字・数字と記号の追加', () => {
    for (let i = 0; i < 200; i++) {
      const s = generatePassphrase({ ...DEFAULT_PASSPHRASE, words: 4, separator: '-' });
      const parts = s.split('-');
      expect(parts.length).toBe(4);
      for (const p of parts) expect(ROMAJI_WORDS).toContain(p);
      const t = generatePassphrase({ words: 5, list: 'english', separator: '.', capitalize: 'first', addNumber: true, addSymbol: true });
      expect(t.split('.').length).toBe(5);
      expect(t).toMatch(/\d/);
      expect(t).toMatch(/[!#$%&*+=?@]/);
      for (const p of t.split('.')) expect(p[0]).toMatch(/[A-Z]/);
    }
    expect(passphraseEntropy({ ...DEFAULT_PASSPHRASE, words: 5 })).toBeCloseTo(5 * Math.log2(ROMAJI_WORDS.length), 6);
  });

  it('PIN: 桁数どおり、連番・同じ数字の連続・よくある番号を避ける', () => {
    expect(hasSequence('1234')).toBe(true);
    expect(hasSequence('9876')).toBe(true);
    expect(hasSequence('1357')).toBe(false);
    expect(hasRepeat('1112')).toBe(true);
    expect(hasRepeat('1212')).toBe(true);
    expect(hasRepeat('1123')).toBe(false);
    for (const len of [4, 6, 8]) {
      for (let i = 0; i < 300; i++) {
        const p = generatePin({ ...DEFAULT_PIN, length: len });
        expect(p).toMatch(new RegExp(`^\\d{${len}}$`));
        expect(hasSequence(p)).toBe(false);
        expect(hasRepeat(p)).toBe(false);
        expect(['0000', '1234', '2580']).not.toContain(p);
      }
    }
    // 制限なしなら 4 桁の各数字が一様
    const c = new Array(10).fill(0);
    for (let i = 0; i < 5000; i++) for (const d of generatePin({ length: 4, avoidCommon: false, avoidRepeat: false, avoidSequence: false })) c[+d]++;
    expect(chi2(c)).toBeLessThan(chi2Crit(9));
  });

  it('ランダム文字列: 16 進・Base64・URL セーフ・英数字・指定の文字', () => {
    expect(randomString('hex', 16)).toMatch(/^[0-9a-f]{32}$/);
    expect(randomString('base64', 32)).toMatch(/^[A-Za-z0-9+/]{43}=$/);
    expect(randomString('base64url', 32)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomString('alnum', 40)).toMatch(/^[A-Za-z0-9]{40}$/);
    expect(randomString('digits', 12)).toMatch(/^\d{12}$/);
    expect(randomString('custom', 20, 'ab')).toMatch(/^[ab]{20}$/);
    expect(() => randomString('custom', 5, '')).toThrow();
    expect(randomStringEntropy('hex', 32)).toBe(256);
    expect(randomStringEntropy('alnum', 10)).toBeCloseTo(10 * Math.log2(62));
  });
});
