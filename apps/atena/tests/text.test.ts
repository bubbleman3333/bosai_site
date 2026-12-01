import { describe, expect, it } from 'vitest';
import { segLength, toChome, toKanjiNumber, verticalSegments } from '../src/lib/vertical.ts';
import { emLength, fitFontSize, fitLine } from '../src/lib/fit.ts';
import { addressee, checkContacts, checkZip, honorificWarnings, nameLines, normalizeZip, splitName, zipDigits } from '../src/lib/contacts.ts';
import { emptyContact } from '../src/lib/types.ts';
import { makeMatrix, qrPath, vcard } from '../src/lib/qr.ts';
import { record, redo, undo } from '../src/lib/history.ts';

describe('漢数字・縦中横', () => {
  it('漢数字（1 文字ずつ・位取り）', () => {
    expect(toKanjiNumber('105')).toBe('一〇五');
    expect(toKanjiNumber('12', 'ten')).toBe('十二');
    expect(toKanjiNumber('105', 'ten')).toBe('百五');
    expect(toKanjiNumber('2024', 'ten')).toBe('二千二十四');
    expect(toKanjiNumber('10', 'ten')).toBe('十');
  });
  it('住所の番地を漢数字に（ハイフンは縦の「ー」）', () => {
    expect(verticalSegments('一番町12-3')).toEqual([{ t: '一番町一二ー三', tcy: false }]);
    expect(verticalSegments('梅田1-2-34', 'kanji', 'ten')).toEqual([{ t: '梅田一ー二ー三十四', tcy: false }]);
  });
  it('縦中横: 2 桁は横に並べて 1 文字分、1 桁と 3 桁以上は全角で立てる', () => {
    expect(verticalSegments('栄3-15-127', 'tcy')).toEqual([
      { t: '栄3ー', tcy: false },
      { t: '15', tcy: true },
      { t: 'ー１２７', tcy: false },
    ]);
    expect(segLength(verticalSegments('栄3-15-127', 'tcy'))).toBe(8);
  });
  it('全角の数字・英字も扱い、英字は全角にして立てる', () => {
    expect(verticalSegments('Ａ棟１２号', 'tcy')).toEqual([
      { t: 'Ａ棟', tcy: false },
      { t: '12', tcy: true },
      { t: '号', tcy: false },
    ]);
    expect(verticalSegments('B-201', 'zenkaku')).toEqual([{ t: 'Ｂー２０１', tcy: false }]);
  });
  it('丁目・番・号に', () => {
    expect(toChome('千代田区一番町1-2-3')).toBe('千代田区一番町1丁目2番3号');
    expect(toChome('梅田１－２－３４ ビル')).toBe('梅田1丁目2番34号 ビル');
    expect(toChome('梅田1-2')).toBe('梅田1-2');
  });
});

describe('自動縮小', () => {
  it('長さの見積もり（全角 1・半角 0.55）', () => {
    expect(emLength('山田')).toBe(2);
    expect(emLength('12-3')).toBeCloseTo(2.2);
  });
  it('入りきるときは最大のまま、長いと縮む', () => {
    expect(fitFontSize({ lines: [5, 5], boxW: 80, boxH: 40, maxPt: 12 })).toBe(12);
    // 30 文字を幅 78mm に → 78 / (30 × 0.3528) ≈ 7.37 → 7
    expect(fitFontSize({ lines: [30], boxW: 78, boxH: 40, maxPt: 12 })).toBe(7);
    // 行が多いと高さで決まる: 34mm / (8 行 × 1.35 × 0.3528) ≈ 8.9 → 8.5
    expect(fitFontSize({ lines: Array(8).fill(4), boxW: 80, boxH: 34, maxPt: 12 })).toBe(8.5);
  });
  it('縦書きは行の長さを高さで見る・最小値で止める', () => {
    expect(fitFontSize({ lines: [20], boxW: 30, boxH: 100, maxPt: 20, vertical: true })).toBe(14);
    expect(fitFontSize({ lines: [200], boxW: 30, boxH: 100, maxPt: 20, minPt: 6 })).toBe(6);
    expect(fitLine(6, 120, 40)).toBe(40);
    expect(fitLine(12, 120, 40)).toBe(28);
  });
});

describe('敬称・連名・郵便番号', () => {
  it('郵便番号の書式', () => {
    expect(normalizeZip('〒１０２００８２')).toBe('102-0082');
    expect(normalizeZip('102－0082')).toBe('102-0082');
    expect(checkZip('1020082')).toBe('ok');
    expect(checkZip('102')).toBe('short');
    expect(checkZip('10a-0082')).toBe('invalid');
    expect(checkZip('')).toBe('empty');
    expect(zipDigits('102-0082')).toEqual(['1', '0', '2', '0', '0', '8', '2']);
    expect(zipDigits('102')).toEqual([]);
  });
  it('姓と名', () => {
    expect(splitName('山田 太郎')).toEqual({ sur: '山田', given: '太郎' });
    expect(splitName('山田　太郎')).toEqual({ sur: '山田', given: '太郎' });
    expect(splitName('やまだ')).toEqual({ sur: '', given: 'やまだ' });
  });
  it('連名: 同じ姓は省き、名の頭をそろえる。敬称は人ごと', () => {
    const c = emptyContact({ name: '伊藤 誠', joint: [{ name: '由美', honorific: '様' }, { name: '伊藤 翔太', honorific: 'くん' }, { name: '佐々木 恵', honorific: '様' }] });
    expect(nameLines(c)).toEqual([
      { sur: '伊藤', given: '誠', honorific: '様' },
      { sur: '', given: '由美', honorific: '様' },
      { sur: '', given: '翔太', honorific: 'くん' },
      { sur: '佐々木', given: '恵', honorific: '様' },
    ]);
  });
  it('会社宛て: 担当者なしは「御中」、担当者ありは役職＋氏名＋様', () => {
    const a = addressee(emptyContact({ company: 'あおば工務店', dept: '総務課', honorific: '様' }));
    expect(a).toMatchObject({ org: ['あおば工務店', '総務課'], names: [], orgHonorific: '御中' });
    const b = addressee(emptyContact({ name: '高橋 健', company: 'みどり商事', title: '部長' }));
    expect(b).toMatchObject({ org: ['みどり商事'], titleLine: '部長', orgHonorific: '' });
    expect(b.names[0]).toEqual({ sur: '高橋', given: '健', honorific: '様' });
  });
  it('敬称の注意', () => {
    expect(honorificWarnings(emptyContact({ name: '山田 太郎', honorific: '御中' }))[0]).toMatch(/御中/);
    expect(honorificWarnings(emptyContact({ name: '山田様' }))[0]).toMatch(/二重/);
    expect(honorificWarnings(emptyContact({ name: '山田 太郎', title: '部長', honorific: '殿' }))[0]).toMatch(/殿/);
    expect(honorificWarnings(emptyContact({ name: '山田 太郎' }))).toEqual([]);
    const issues = checkContacts([emptyContact({ name: 'A', zip: '123', addr1: '' }), emptyContact({ name: 'B', zip: '123-4567', addr1: 'x' })]);
    expect(issues).toHaveLength(1);
    expect(issues[0].messages).toEqual(['郵便番号は 7 桁です（例: 100-0001）', '住所が空です']);
  });
});

describe('QR コード', () => {
  it('URL から作れて、モジュール数が規格どおり（21 + 4n）', () => {
    const m = makeMatrix('https://example.com/');
    expect((m.size - 21) % 4).toBe(0);
    expect(m.dark.length).toBe(m.size * m.size);
    // 左上の位置検出パターン（7×7 の外枠）
    expect(m.dark[0]).toBe(1);
    expect(m.dark[6]).toBe(1);
    expect(m.dark[7]).toBe(0);
    const p = qrPath(m, 2);
    expect(p.view).toBe(m.size + 4);
    expect(p.d.startsWith('M2 2h7')).toBe(true);
  });
  it('日本語（UTF-8）の vCard も入る', () => {
    const v = vcard({ name: '山田 太郎', company: '株式会社テスト', tel: '03-0000-0000', email: 'a@example.com' });
    expect(v).toContain('N:山田;太郎;;;');
    expect(v).toContain('ORG:株式会社テスト');
    const m = makeMatrix(v);
    expect(m.size).toBeGreaterThan(21);
  });
});

describe('元に戻す', () => {
  it('戻す・やり直す・新しい操作でやり直しは消える', () => {
    let h = record<number>({ past: [], future: [] }, 1);
    h = record(h, 2);
    const u = undo(h, 3)!;
    expect(u.value).toBe(2);
    const r = redo(u.h, 2)!;
    expect(r.value).toBe(3);
    expect(record(u.h, 2).future).toEqual([]);
    expect(undo({ past: [], future: [] }, 1)).toBeNull();
  });
});

import { alignNames, composeContact, composeSender } from '../src/lib/compose.ts';
import { fitWeighted } from '../src/lib/fit.ts';

describe('宛名の組み立て', () => {
  it('連名は名の頭と敬称の位置をそろえる', () => {
    expect(
      alignNames([
        { sur: '伊藤', given: '誠', honorific: '様' },
        { sur: '', given: '由美', honorific: '様' },
        { sur: '', given: '翔太', honorific: 'くん' },
      ]),
    ).toEqual(['伊藤　誠　　様', '　　　由美　様', '　　　翔太　くん']);
  });
  it('会社宛て（担当者なし）は最後の行に御中、担当者ありは役職＋氏名', () => {
    const a = composeContact(emptyContact({ company: 'あおば工務店', dept: '総務課', zip: '9800021', addr1: '仙台市青葉区中央4-6-1' }));
    expect(a).toEqual({ zip: '980-0021', addr: ['仙台市青葉区中央4-6-1'], org: ['あおば工務店'], names: ['総務課　御中'] });
    const b = composeContact(emptyContact({ name: '高橋 健', company: 'みどり商事', title: '部長', addr1: '天神2-8-41', addr2: 'ビル5F' }), { chome: true });
    expect(b.names).toEqual(['部長　高橋　健　様']);
    expect(b.addr).toEqual(['天神2丁目8番41号', 'ビル5F']);
  });
  it('差出人（連名つき）', () => {
    const s = composeSender({ name: '小林 健一', joint: '陽子', company: '', zip: '1500001', addr1: '渋谷区神宮前5-6-7', addr2: '', tel: '03-0000-0000', email: '' });
    expect(s.names).toEqual(['小林　健一', '　　　陽子']);
    expect(s.zip).toBe('150-0001');
    expect(s.tel).toBe('03-0000-0000');
  });
  it('大きさの違う行をまとめて入れる', () => {
    // 氏名（6 文字 × 1.3）と住所（20 文字）: 幅 78mm → 住所で決まる 78/(20×0.3528)=11.05 → 11
    expect(fitWeighted([{ len: 20, scale: 1 }, { len: 6, scale: 1.3 }], 78, 34, 12)).toBe(11);
    expect(fitWeighted([], 10, 10, 12)).toBe(12);
  });
});

import { growScale } from '../src/lib/fit.ts';
describe('氏名を大きく', () => {
  it('住所で基準が決まっても、余裕があれば氏名だけ大きくする（最大 maxPt × 元の倍率まで）', () => {
    const items = [
      { len: 14, scale: 1 },
      { len: 6, scale: 1.3, grow: true },
    ];
    const r = growScale(items, 29, 70, 12, 1.3, 2.4);
    expect(r.base).toBe(5.5);
    expect(r.scale).toBeGreaterThan(1.3);
    expect(r.base * r.scale).toBeLessThanOrEqual(12 * 1.3);
  });
});
describe('氏名を大きく（最小の大きさのとき）', () => {
  it('基準が最小値で止まっているときは、入りきらない倍率を選ばない', () => {
    const r = growScale([{ len: 16, scale: 1 }, { len: 8, scale: 1.3, grow: true }], 29.3, 78.4, 12, 1.3, 2.4, 5, 1.3);
    expect(r.base).toBe(5);
    expect(8 * r.base * r.scale * 0.3528).toBeLessThanOrEqual(29.3);
  });
});
import { splitAddress } from '../src/lib/compose.ts';
describe('長い住所の分け方', () => {
  it('番地の数字の前で分ける', () => {
    expect(splitAddress('東京都千代田区一番町12-3')).toEqual(['東京都千代田区一番町', '12-3']);
    expect(splitAddress('大阪府大阪市北区梅田１－２')).toEqual(['大阪府大阪市北区梅田', '１－２']);
    expect(splitAddress('札幌市')).toBeNull();
    expect(splitAddress('12-3')).toBeNull();
  });
});
