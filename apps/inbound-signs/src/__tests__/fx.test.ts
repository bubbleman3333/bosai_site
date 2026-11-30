import { describe, expect, it } from 'vitest';
import { convert, defaultCurrency, formatFx, normalizeFx, round6 } from '../lib/fx';

describe('fx', () => {
  it('1,000 円 ÷ 155 = 6.45（USD、小数 2 桁）', () => {
    expect(convert(1000, 155)).toBeCloseTo(6.4516, 3);
    expect(formatFx(1000, { code: 'USD', yenPerUnit: 155 }, 'en')).toBe('$6.45');
  });

  it('KRW・VND は整数', () => {
    expect(formatFx(1000, { code: 'KRW', yenPerUnit: 0.108 }, 'ko')).toBe('₩9,259');
    expect(formatFx(1000, { code: 'VND', yenPerUnit: 0.006 }, 'en')).toMatch(/^₫166,667$/);
  });

  it('レート 0・負・NaN・文字列・範囲外は無効。日付が不正なら null', () => {
    for (const y of [0, -1, NaN, '155', 1e6, 0.00001]) {
      expect(normalizeFx({ asOf: '2026-11-30', rates: [{ code: 'USD', yenPerUnit: y }] })).toBeNull();
    }
    expect(normalizeFx({ asOf: '2026-13-01', rates: [{ code: 'USD', yenPerUnit: 155 }] })).toBeNull();
    expect(normalizeFx({ asOf: '2026-11-30', rates: 'x' })).toBeNull();
    expect(normalizeFx(null)).toBeNull();
  });

  it('4 つ目の通貨・許可リスト外・重複は捨てる。有効数字 6 桁に丸める', () => {
    const fx = normalizeFx({
      asOf: '2026-11-30',
      rates: [
        { code: 'USD', yenPerUnit: 155.123456789 },
        { code: 'XXX', yenPerUnit: 1 },
        { code: 'USD', yenPerUnit: 150 },
        null,
        { code: 'EUR', yenPerUnit: 165 },
        { code: 'KRW', yenPerUnit: 0.108 },
        { code: 'TWD', yenPerUnit: 4.8 },
      ],
    });
    expect(fx).toEqual({
      asOf: '2026-11-30',
      rates: [
        { code: 'USD', yenPerUnit: 155.123 },
        { code: 'EUR', yenPerUnit: 165 },
        { code: 'KRW', yenPerUnit: 0.108 },
      ],
    });
    expect(round6(1234567.89)).toBe(1234570);
  });

  it('通貨の初期値は言語から。設定がなければ先頭', () => {
    const fx = { asOf: '2026-11-30', rates: [{ code: 'USD' as const, yenPerUnit: 155 }, { code: 'KRW' as const, yenPerUnit: 0.108 }] };
    expect(defaultCurrency('ko', fx)).toBe('KRW');
    expect(defaultCurrency('en', fx)).toBe('USD');
    expect(defaultCurrency('zh-Hans', fx)).toBe('USD');
    expect(defaultCurrency('ja', fx)).toBe('USD');
  });
});
