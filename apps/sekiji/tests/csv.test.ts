import { describe, expect, it } from 'vitest';
import { CSV_SAMPLE, exportGuests, importGuests, parseCsv, safeCell, toCsv } from '../src/lib/csv.ts';
import { backupJson, newEvent, parseBackup, sampleEvent, sanitizeEvent } from '../src/lib/store.ts';
import { decodeAuto } from '../src/lib/charset.ts';

let k = 0;
const id = () => `t${++k}`;

describe('CSV', () => {
  it('引用符・改行・カンマ・BOM・タブ区切り', () => {
    expect(parseCsv('﻿a,"b,c","d""e"\r\n"x\ny",z\n')).toEqual([
      ['a', 'b,c', 'd"e'],
      ['x\ny', 'z'],
    ]);
    expect(parseCsv('氏名\tよみ\n青葉\tあおば\n')).toEqual([
      ['氏名', 'よみ'],
      ['青葉', 'あおば'],
    ]);
  });

  it('見出しの言い換え（名前・ふりがな・関係・役職…）と値の読み取り', () => {
    const r = importGuests('名前,フリガナ,新郎新婦,関係,役職,出欠,区分,アレルギー,卓\n青葉 一郎,アオバ イチロウ,新郎,主賓,株式会社さくら商事 部長,出席,大人,,A\n白石 ゆい,シライシ ユイ,新婦,親族,新婦姪,欠席,子ども,卵,B\n,,,,,\n', id);
    expect(r.headerFound).toBe(true);
    expect(r.skipped).toBe(0);
    expect(r.guests).toHaveLength(2);
    expect(r.guests[0]).toMatchObject({ name: '青葉 一郎', yomi: 'あおばいちろう', side: 'groom', group: '主賓', rank: 1, rsvp: 'yes', honor: '様' });
    expect(r.guests[1]).toMatchObject({ side: 'bride', rsvp: 'no', age: 'child', allergy: '卵', rank: 8 });
    expect(r.tables).toEqual(['A', 'B']);
  });

  it('姓と名が別の列・見出しなし', () => {
    const r = importGuests('姓,名\n青葉,一郎\n', id);
    expect(r.guests[0].name).toBe('青葉 一郎');
    const r2 = importGuests('青葉 一郎,あおば,新郎,職場,新郎勤務先上司\n', id);
    expect(r2.headerFound).toBe(false);
    expect(r2.guests[0]).toMatchObject({ name: '青葉 一郎', side: 'groom', title: '新郎勤務先上司', rank: 4 });
  });

  it('書き出し: 見出し・BOM なしの本文・式の無害化・読み戻し', () => {
    const r = importGuests(CSV_SAMPLE, id);
    expect(r.guests).toHaveLength(3);
    r.guests[0].note = '=SUM(A1)';
    const csv = exportGuests(r.guests, () => 'A');
    expect(csv.split('\r\n')[0]).toBe('氏名,よみ,側,グループ,肩書き,敬称,出欠,格,区分,アレルギー,引出物,テーブル,メモ');
    expect(csv).toContain("'=SUM(A1)");
    const back = importGuests(csv, id);
    expect(back.guests.map((g) => g.name)).toEqual(r.guests.map((g) => g.name));
    expect(back.guests[2]).toMatchObject({ honor: 'ちゃん', age: 'child', side: 'bride' });
    expect(safeCell('-1')).toBe("'-1");
    expect(toCsv([['a b ', 'x"y']])).toBe('"a b ","x""y"\r\n');
  });

  it('Shift_JIS の CSV を読める', () => {
    // 「氏名」を Shift_JIS で
    const sjis = new Uint8Array([0x8e, 0x81, 0x96, 0xbc]);
    const d = decodeAuto(sjis);
    expect(d.enc).toBe('shift_jis');
    expect(d.text).toBe('氏名');
  });
});

describe('保存とバックアップ', () => {
  it('JSON バックアップを読み戻すと同じ内容', () => {
    const e = sampleEvent();
    e.seats[0][0] = e.guests[0].id;
    const back = parseBackup(backupJson([e]))!;
    expect(back).toHaveLength(1);
    expect(back[0].guests).toEqual(e.guests.map((g) => ({ ...g, pinned: false })));
    expect(back[0].seats).toEqual(e.seats);
    expect(back[0].venue).toEqual(e.venue);
  });

  it('壊れた値は直す（知らない人の席・二重の着席・範囲外の数値）', () => {
    const e = newEvent();
    const raw = {
      ...e,
      guests: [{ id: 'a', name: '青葉', avoid: ['a', 'zz'] }, { name: '' }],
      seats: [['a', 'zz', 'a']],
      venue: { shape: 'round', tables: 999, perTable: -3 },
      design: { template: 'nope', accent: 'red', scale: 9 },
    };
    const s = sanitizeEvent(raw)!;
    expect(s.guests).toHaveLength(1);
    expect(s.guests[0].avoid).toEqual([]);
    expect(s.venue.tables).toBe(30);
    expect(s.venue.perTable).toBe(1);
    expect(s.seats[0]).toEqual(['a']);
    expect(s.design).toEqual({ template: 'wa-shu', accent: '', scale: 1.3 });
    expect(parseBackup('not json')).toBeNull();
    expect(parseBackup('{"x":1}')).toBeNull();
  });
});
