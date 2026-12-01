import { describe, expect, it } from 'vitest';
import { addressToVertical, normalizeZip, toKanjiDigits, toKanjiNumber } from '../src/lib/kanji.ts';
import { birthYearFromAge, etoOf, toshiotoko } from '../src/lib/eto.ts';
import { buildAtena, type AtenaInput } from '../src/lib/atena.ts';
import { otoshidamaFor, OTOSHIDAMA } from '../src/data/otoshidama.ts';

describe('漢数字の変換', () => {
  it('一字ずつ・位取り', () => {
    expect(toKanjiDigits('101')).toBe('一〇一');
    expect(toKanjiDigits(2027)).toBe('二〇二七');
    expect(toKanjiNumber(0)).toBe('〇');
    expect(toKanjiNumber(1)).toBe('一');
    expect(toKanjiNumber(10)).toBe('十');
    expect(toKanjiNumber(12)).toBe('十二');
    expect(toKanjiNumber(20)).toBe('二十');
    expect(toKanjiNumber(92)).toBe('九十二');
    expect(toKanjiNumber(100)).toBe('百');
    expect(toKanjiNumber(105)).toBe('百五');
    expect(toKanjiNumber(1010)).toBe('千十');
    expect(toKanjiNumber(2027)).toBe('二千二十七');
    expect(() => toKanjiNumber(10000)).toThrow();
    expect(() => toKanjiNumber(1.5)).toThrow();
  });
  it('住所を縦書き用に', () => {
    expect(addressToVertical('東京都千代田区丸の内1-2-3')).toBe('東京都千代田区丸の内一ー二ー三');
    expect(addressToVertical('東京都千代田区丸の内1-2-3', { hyphen: 'chome' })).toBe('東京都千代田区丸の内一丁目二番三号');
    expect(addressToVertical('丸の内1-12-3', { hyphen: 'no', num: 'positional' })).toBe('丸の内一の十二の三');
    expect(addressToVertical('大阪市北区梅田２－１５－８')).toBe('大阪市北区梅田二ー一五ー八');
    expect(addressToVertical('ABCビル 10F 1001号室')).toBe('ＡＢＣビル　一〇階　一〇〇一号室');
    expect(addressToVertical('3丁目12番地', { num: 'positional' })).toBe('三丁目十二番地');
    expect(addressToVertical('')).toBe('');
  });
  it('郵便番号', () => {
    expect(normalizeZip('100-0001')).toBe('1000001');
    expect(normalizeZip('１００ー０００１')).toBe('1000001');
    expect(normalizeZip('12345')).toBeNull();
  });
});

describe('干支', () => {
  it('年の干支', () => {
    expect(etoOf(2027).kanshi).toBe('丁未');
    expect(etoOf(2027).shiYomi).toBe('ひつじ');
    expect(etoOf(2026).kanshi).toBe('丙午');
    expect(etoOf(2024).kanshi).toBe('甲辰');
    expect(etoOf(1984).kanshi).toBe('甲子');
    expect(etoOf(2028).shi).toBe('申');
    expect(etoOf(1900).kanshi).toBe('庚子');
    expect(etoOf(2027).yomi).toBe('ひのとひつじ');
  });
  it('年齢から生まれ年', () => {
    const ref = new Date(2026, 11, 1);
    expect(birthYearFromAge(30, ref, true)).toBe(1996);
    expect(birthYearFromAge(30, ref, false)).toBe(1995);
  });
  it('年男・年女（2027 年は未年生まれ）', () => {
    const t = toshiotoko(2027, 100);
    expect(t.map((x) => x.birthYear)).toEqual([2015, 2003, 1991, 1979, 1967, 1955, 1943, 1931]);
    for (const x of t) expect(etoOf(x.birthYear).shi).toBe('未');
  });
});

const base: AtenaInput = {
  kind: 'kojin',
  zip: '100-0001',
  address1: '東京都千代田区千代田1-1',
  address2: '',
  sei: '山田',
  people: [{ mei: '太郎', keisho: '様' }],
  company: '',
  dept: '',
  title: '',
  personName: '',
  num: 'digits',
  hyphen: 'bar',
  sender: { zip: '', address: '', name: '' },
};

describe('宛名', () => {
  it('個人・連名', () => {
    const o = buildAtena({ ...base, people: [{ mei: '太郎', keisho: '様' }, { mei: '花子', keisho: '様' }, { mei: '健', keisho: 'くん' }] });
    expect(o.zip).toBe('1000001');
    expect(o.address1).toBe('東京都千代田区千代田一ー一');
    expect(o.names).toEqual([
      { pre: '', name: '山田　太郎', keisho: '様' },
      { pre: '', name: '花子', keisho: '様' },
      { pre: '', name: '健', keisho: 'くん' },
    ]);
    expect(o.notes.map((n) => n.text).join()).toContain('連名');
  });
  it('5 人以上の連名と、名前の欄の敬称を注意', () => {
    const many = buildAtena({ ...base, people: ['a', 'b', 'c', 'd', 'e'].map((m) => ({ mei: m, keisho: '様' as const })) });
    expect(many.notes.map((n) => n.text).join()).toContain('ご家族様');
    expect(buildAtena({ ...base, people: [{ mei: '太郎様', keisho: '様' }] }).notes.some((n) => n.level === 'warn')).toBe(true);
  });
  it('会社あて: 担当者がいなければ部署に御中、いれば役職＋名前＋様', () => {
    const c = { ...base, kind: 'houjin' as const, company: '株式会社サンプル', dept: '営業部' };
    expect(buildAtena(c).dept).toBe('営業部　御中');
    expect(buildAtena({ ...c, dept: '' }).company).toBe('株式会社サンプル　御中');
    const p = buildAtena({ ...c, title: '部長', personName: '佐藤一郎' });
    expect(p.dept).toBe('営業部');
    expect(p.names).toEqual([{ pre: '部長', name: '佐藤一郎', keisho: '様' }]);
    expect(buildAtena({ ...c, company: '㈱サンプル' }).notes.some((n) => n.text.includes('株式会社'))).toBe(true);
    expect(buildAtena({ ...c, dept: '営業部御中', personName: '佐藤' }).notes.some((n) => n.text.includes('御中'))).toBe(true);
    expect(buildAtena({ ...c, personName: '佐藤部長様' }).notes.some((n) => n.text.includes('部長様'))).toBe(true);
  });
  it('郵便番号の誤り', () => {
    expect(buildAtena({ ...base, zip: '123' }).notes.some((n) => n.level === 'warn')).toBe(true);
  });
});

describe('お年玉の目安', () => {
  it('年齢の区分が切れ目なく、金額は 4・9 を含まない', () => {
    for (let a = 0; a <= 22; a++) expect(otoshidamaFor(a), String(a)).not.toBeNull();
    expect(otoshidamaFor(30)).toBeNull();
    expect(otoshidamaFor(13)!.label).toBe('中学生');
    for (const r of OTOSHIDAMA) for (const v of [r.min, r.max]) expect(String(v)).not.toMatch(/^[49]/);
  });
});
