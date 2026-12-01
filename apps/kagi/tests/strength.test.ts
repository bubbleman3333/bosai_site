import { describe, expect, it } from 'vitest';
import { checkStrength, crackSeconds, findPatterns, formatDuration, naiveEntropy, poolSize, scoreOf, SCENARIOS } from '../src/lib/strength.ts';
import { DEFAULT_PASSWORD, generatePassword, generatePassphrase, DEFAULT_PASSPHRASE } from '../src/lib/password.ts';

const kinds = (pw: string) => checkStrength(pw).patterns.map((m) => m.kind);

describe('エントロピーの計算', () => {
  it('文字の種類の数と見かけのエントロピー', () => {
    expect(poolSize('abc')).toBe(26);
    expect(poolSize('aB3')).toBe(62);
    expect(poolSize('aB3!')).toBe(95);
    expect(poolSize('あa')).toBe(126);
    expect(naiveEntropy('')).toBe(0);
    expect(naiveEntropy('abcdefgh')).toBeCloseTo(8 * Math.log2(26));
    expect(naiveEntropy('𠮷𠮷')).toBeCloseTo(2 * Math.log2(100)); // サロゲートペアは 1 文字
  });

  it('ランダムなパスワードはパターンなしで、見かけと実質がほぼ同じ・強い', () => {
    for (let i = 0; i < 50; i++) {
      const pw = generatePassword({ ...DEFAULT_PASSWORD, length: 20 });
      const s = checkStrength(pw);
      // 偶然 love・test のような短い単語が入ると少し下がるが、大きくは変わらない
      expect(s.bits).toBeGreaterThan(s.naiveBits - 30);
      expect(s.score).toBeGreaterThanOrEqual(3);
    }
    expect(checkStrength('').score).toBe(0);
    expect(checkStrength('').bits).toBe(0);
  });

  it('スコアの境目', () => {
    expect(scoreOf(10)).toBe(0);
    expect(scoreOf(30)).toBe(1);
    expect(scoreOf(50)).toBe(2);
    expect(scoreOf(70)).toBe(3);
    expect(scoreOf(100)).toBe(4);
  });

  it('長いパスフレーズは「強い」以上', () => {
    const s = checkStrength(generatePassphrase({ ...DEFAULT_PASSPHRASE, words: 6 }));
    expect(s.score).toBeGreaterThanOrEqual(3);
  });
});

describe('パターンの検出', () => {
  it('よく使われるパスワード（大文字・記号への置き換え・数字の付け足し）', () => {
    expect(kinds('password')).toContain('common');
    expect(kinds('P@ssw0rd')).toContain('common');
    expect(checkStrength('password').score).toBe(0);
    expect(checkStrength('Password123!').score).toBeLessThanOrEqual(1);
    expect(checkStrength('sakura2024').warnings.join()).toMatch(/よく使われる/);
  });

  it('キーボード配列・連続・繰り返し', () => {
    expect(kinds('qwertyuiop')).toEqual(['common']);
    expect(kinds('poiuytr')).toContain('keyboard');
    expect(findPatterns('xx1qazyy').some((m) => m.kind === 'keyboard' && m.token === '1qaz')).toBe(true);
    expect(kinds('abcdefg')).toContain('sequence');
    expect(kinds('98765')).toContain('sequence');
    expect(kinds('aaaaaaa')).toContain('repeat');
    expect(kinds('xyzxyzxyz').some((k) => k === 'repeat' || k === 'sequence')).toBe(true);
    expect(checkStrength('aaaaaaaaaaaaaaaaaaaa').score).toBe(0);
    expect(checkStrength('abcdefghijklmnop').score).toBeLessThanOrEqual(1);
  });

  it('日付・西暦', () => {
    expect(kinds('19900101')).toContain('date');
    expect(kinds('taro2001')).toContain('year');
    expect(findPatterns('k1990-05-21x').some((m) => m.kind === 'date' && m.token === '1990-05-21')).toBe(true);
    expect(checkStrength('19900101').warnings.join()).toMatch(/日付/);
  });

  it('短い・数字だけの警告と改善案', () => {
    const s = checkStrength('83920');
    expect(s.warnings.join()).toMatch(/8 文字未満/);
    expect(s.warnings.join()).toMatch(/数字だけ/);
    expect(s.suggestions.join()).toMatch(/12 文字以上/);
    const t = checkStrength('qwerty2024');
    expect(t.suggestions.join()).toMatch(/ランダム/);
  });
});

describe('解読時間の目安', () => {
  it('平均は候補の半分を試すまで', () => {
    expect(crackSeconds(1, 1)).toBe(1);
    expect(crackSeconds(11, 1024)).toBe(1);
    expect(SCENARIOS.map((s) => s.id)).toEqual(['online', 'online-fast', 'offline-slow', 'offline-fast']);
  });
  it('日本語の表示', () => {
    expect(formatDuration(0.2)).toBe('一瞬（1 秒未満）');
    expect(formatDuration(45)).toBe('約 45 秒');
    expect(formatDuration(3 * 3600)).toBe('約 3 時間');
    expect(formatDuration(10 * 86400)).toBe('約 10 日');
    expect(formatDuration(31557600 * 250)).toBe('約 250 年');
    expect(formatDuration(31557600 * 3e4)).toBe('約 3 万年');
    expect(formatDuration(31557600 * 5e8)).toBe('約 5 億年');
    expect(formatDuration(Infinity)).toBe('1 京年以上');
  });
});
