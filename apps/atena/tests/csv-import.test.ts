import { describe, expect, it } from 'vitest';
import { decodeAuto, detectEncoding, utf8Bom } from '../src/lib/charset.ts';
import { guessDelimiter, parseCsv, toCsv } from '../src/lib/csv.ts';
import { guessMapping, looksLikeHeader, rowsToContacts, splitJoint } from '../src/lib/mapping.ts';
import { contactsFromJson, contactsToCsv } from '../src/lib/contacts.ts';

/** Shift_JIS のバイト列（Node の TextDecoder の表から逆引き） */
function sjisBytes(text: string): Uint8Array {
  const dec = new TextDecoder('shift_jis');
  const map = new Map<string, number[]>();
  for (let b = 0; b < 0x80; b++) map.set(dec.decode(new Uint8Array([b])), [b]);
  for (let l = 0x81; l <= 0xfc; l++) {
    if (l > 0x9f && l < 0xe0) continue;
    for (let t = 0x40; t <= 0xfc; t++) {
      const s = dec.decode(new Uint8Array([l, t]));
      if (!map.has(s)) map.set(s, [l, t]);
    }
  }
  return Uint8Array.from([...text].flatMap((c) => map.get(c) ?? [0x3f]));
}

describe('文字コードの自動判定', () => {
  const text = '氏名,郵便番号,住所\n山田 太郎,102-0082,東京都千代田区一番町12-3\n';
  it('UTF-8（BOM なし）', () => {
    const d = decodeAuto(new TextEncoder().encode(text));
    expect(d.enc).toBe('utf-8');
    expect(d.bom).toBe(false);
    expect(d.text).toBe(text);
  });
  it('UTF-8（BOM 付き・Excel の「CSV UTF-8」）', () => {
    const d = decodeAuto(utf8Bom(text));
    expect(d).toMatchObject({ enc: 'utf-8', bom: true, text });
  });
  it('Shift_JIS（Excel の「CSV（コンマ区切り）」）', () => {
    const b = sjisBytes(text);
    expect(detectEncoding(b)).toBe('shift_jis');
    const d = decodeAuto(b);
    expect(d.text).toBe(text);
    expect(d.lossy).toBe(false);
  });
  it('UTF-16LE（BOM 付き）', () => {
    const u = new Uint8Array(2 + text.length * 2);
    u.set([0xff, 0xfe]);
    for (let i = 0; i < text.length; i++) {
      u[2 + i * 2] = text.charCodeAt(i) & 0xff;
      u[3 + i * 2] = text.charCodeAt(i) >> 8;
    }
    expect(decodeAuto(u)).toMatchObject({ enc: 'utf-16le', text });
  });
});

describe('CSV の読み書き', () => {
  it('引用符の中のカンマ・改行・""', () => {
    expect(parseCsv('a,"b,c","d\n""e"""\r\n1,2,3')).toEqual([
      ['a', 'b,c', 'd\n"e"'],
      ['1', '2', '3'],
    ]);
  });
  it('区切り文字の推定（Excel から貼り付けたタブ区切り）', () => {
    expect(guessDelimiter('氏名\t住所\n山田\t東京都')).toBe('\t');
    expect(parseCsv('氏名\t住所,番地\n山田\t東京都1,2')).toEqual([
      ['氏名', '住所,番地'],
      ['山田', '東京都1,2'],
    ]);
  });
  it('空行は除き、書き出しは往復で同じになる', () => {
    const rows = [['a', 'b,"c"'], ['改行\nあり', '']];
    expect(parseCsv(`\n${toCsv(rows)}\n\n`)).toEqual(rows);
  });
});

describe('列の対応づけ', () => {
  it('見出しから推定する（姓・名、都道府県・市区町村・番地・建物）', () => {
    const h = ['姓', '名', 'フリガナ', '〒', '都道府県', '市区町村', '番地', '建物名', '会社名', '部署', '役職', '敬称', '連名', '区分'];
    const m = guessMapping(h);
    expect(m).toMatchObject({ sei: 0, mei: 1, kana: 2, zip: 3, pref: 4, city: 5, addr1: 6, addr2: 7, company: 8, dept: 9, title: 10, honorific: 11, joint: 12, group: 13 });
  });
  it('「氏名」「住所1」「住所2」「郵便番号」の形', () => {
    expect(guessMapping(['お名前', '郵便番号', '住所1', '住所2'])).toEqual({ name: 0, zip: 1, addr1: 2, addr2: 3 });
  });
  it('見出しの有無', () => {
    expect(looksLikeHeader(['氏名', '郵便番号', '住所'])).toBe(true);
    expect(looksLikeHeader(['山田 太郎', '102-0082', '東京都千代田区'])).toBe(false);
  });
  it('取り込み: 姓名をつなぎ、住所をつなぎ、郵便番号をそろえ、敬称・連名を読む', () => {
    const rows = parseCsv('姓,名,郵便番号,都道府県,市区町村,番地,建物名,会社名,敬称,連名\n山田,太郎,１０２００８２,東京都,千代田区,一番町12-3,ハイツ301,,,花子・一郎 くん\n,,530-0001,大阪府,大阪市北区,梅田1-2,,みどり商事,,\n,,,,,,,,,\n');
    const list = rowsToContacts(rows, guessMapping(rows[0]), true);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ name: '山田 太郎', zip: '102-0082', addr1: '東京都千代田区一番町12-3', addr2: 'ハイツ301', honorific: '様' });
    expect(list[0].joint).toEqual([
      { name: '花子', honorific: '様' },
      { name: '一郎', honorific: 'くん' },
    ]);
    // 会社だけの宛先は「御中」
    expect(list[1]).toMatchObject({ name: '', company: 'みどり商事', honorific: '御中' });
  });
  it('氏名の末尾の敬称は外して敬称の欄へ', () => {
    const list = rowsToContacts([['氏名', '住所'], ['田中和子先生', '札幌市']], { name: 0, addr1: 1 }, true);
    expect(list[0]).toMatchObject({ name: '田中和子', honorific: '先生' });
  });
  it('連名の区切り', () => {
    expect(splitJoint('花子、一郎', '様').map((j) => j.name)).toEqual(['花子', '一郎']);
    expect(splitJoint('', '様')).toEqual([]);
  });
});

describe('書き出しと JSON', () => {
  it('CSV に書き出して取り込み直すと同じ内容になる', () => {
    const rows = parseCsv('氏名,郵便番号,住所1,連名\n山田 太郎,102-0082,東京都千代田区,花子\n');
    const a = rowsToContacts(rows, guessMapping(rows[0]), true);
    const csv = contactsToCsv(a);
    const back = parseCsv(csv);
    const b = rowsToContacts(back, guessMapping(back[0]), true);
    expect(b.map(({ id: _id, ...x }) => x)).toEqual(a.map(({ id: _id, ...x }) => x));
  });
  it('JSON のバックアップ（形が違っても読める）', () => {
    const list = contactsFromJson({ contacts: [{ name: '山田', joint: [{ name: '花子' }], selected: false }, null] });
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: '山田', honorific: '様', selected: false, joint: [{ name: '花子', honorific: '様' }] });
    expect(() => contactsFromJson('x')).toThrow();
  });
});
