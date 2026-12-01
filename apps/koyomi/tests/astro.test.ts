import { describe, expect, it } from 'vitest';
import { lunarMonths, sekkiOfYear } from '../src/lib/astro.ts';
import { fromISO, toISO, toSerial } from '../src/lib/date.ts';
import { LUNAR_MONTHS, SEKKI_DAYS } from '../src/data/kyureki.ts';
import { kyureki, rokuyou, sekki } from '../src/lib/koyomi.ts';

const s = (iso: string) => fromISO(iso)!;

describe('旧暦の表（src/data/kyureki.ts）は天文計算と一致する', () => {
  const months = lunarMonths(toSerial(2025, 11, 1), toSerial(2029, 6, 30));
  it('月の始まりと番号・閏月', () => {
    expect(months.map((m) => `${toISO(m.start)}:${m.leap ? 'L' : ''}${m.month}`)).toEqual(LUNAR_MONTHS);
  });
  it('二十四節気', () => {
    const all: string[] = [];
    for (let y = 2025; y <= 2029; y++) for (const x of sekkiOfYear(y)) all.push(`${toISO(x.serial)}:${x.name}`);
    expect(all).toEqual(SEKKI_DAYS);
  });
  it('朔の時刻は日付の境目（0 時）から 10 分以上離れている（計算の誤差で日付が変わらない）', () => {
    for (const m of months) expect(Math.min(m.hours, 24 - m.hours)).toBeGreaterThan(10 / 60);
  });
  it('節気の時刻は日付の境目から 10 分以上離れている（2026〜2028 年）', () => {
    for (let y = 2026; y <= 2028; y++) for (const x of sekkiOfYear(y)) expect(Math.min(x.hours, 24 - x.hours), `${y} ${x.name}`).toBeGreaterThan(10 / 60);
  });
});

describe('既知の日付と一致する', () => {
  it('旧正月（旧暦 1 月 1 日）: 2026/2/17・2027/2/7（日本時間。中国の 2/6 と違う）・2028/1/27', () => {
    for (const d of ['2026-02-17', '2027-02-07', '2028-01-27']) expect(kyureki(s(d))).toEqual({ month: 1, day: 1, leap: false });
  });
  it('中秋の名月（旧暦 8 月 15 日）: 2026/9/25・2027/9/15・2028/10/3', () => {
    for (const d of ['2026-09-25', '2027-09-15', '2028-10-03']) expect(kyureki(s(d))).toEqual({ month: 8, day: 15, leap: false });
  });
  it('2028 年は閏 5 月がある（2028/6/23 から）。2026・2027 年は閏月なし', () => {
    expect(kyureki(s('2028-06-23'))).toEqual({ month: 5, day: 1, leap: true });
    expect(LUNAR_MONTHS.filter((x) => x.includes(':L')).map((x) => x.slice(0, 4))).toEqual(['2028']);
  });
  it('国立天文台の暦要項の節気の日付（2026 雨水 2/19・白露 9/7、2027 霜降 10/24・立冬 11/8、2028 大雪 12/6）', () => {
    expect(sekki(s('2026-02-19'))).toBe('雨水');
    expect(sekki(s('2026-09-07'))).toBe('白露');
    expect(sekki(s('2027-10-24'))).toBe('霜降');
    expect(sekki(s('2027-11-08'))).toBe('立冬');
    expect(sekki(s('2028-12-06'))).toBe('大雪');
  });
  it('春分・秋分（節気）は祝日の春分の日・秋分の日と同じ日', () => {
    for (const d of ['2026-03-20', '2027-03-21', '2028-03-20']) expect(sekki(s(d))).toBe('春分');
    for (const d of ['2026-09-23', '2027-09-23', '2028-09-22']) expect(sekki(s(d))).toBe('秋分');
  });
});

describe('六曜', () => {
  it('旧暦の月の 1 日は決まった六曜（1・7 月=先勝、2・8 月=友引、3・9 月=先負、4・10 月=仏滅、5・11 月=大安、6・12 月=赤口）', () => {
    const first = ['先勝', '友引', '先負', '仏滅', '大安', '赤口'];
    for (const x of LUNAR_MONTHS) {
      const [iso, m] = x.split(':');
      const n = Number(m.replace('L', ''));
      if (s(iso) < s('2026-01-01')) continue;
      expect(rokuyou(s(iso)), x).toBe(first[(n - 1) % 6]);
    }
  });
  it('月の中では 先勝→友引→先負→仏滅→大安→赤口 の順に 1 日ずつ進む', () => {
    const order = ['先勝', '友引', '先負', '仏滅', '大安', '赤口'];
    for (let d = s('2026-01-01'); d < s('2028-12-31'); d++) {
      if (kyureki(d + 1)!.day === 1) continue;
      expect(order.indexOf(rokuyou(d + 1)!)).toBe((order.indexOf(rokuyou(d)!) + 1) % 6);
    }
  });
  it('具体例: 2026/1/1 は大安（旧 11/13）、2027/2/7 は先勝（旧 1/1）', () => {
    expect(kyureki(s('2026-01-01'))).toEqual({ month: 11, day: 13, leap: false });
    expect(rokuyou(s('2026-01-01'))).toBe('大安');
    expect(rokuyou(s('2027-02-07'))).toBe('先勝');
  });
  it('表の範囲外は null', () => {
    expect(rokuyou(s('2024-01-01'))).toBeNull();
  });
});
