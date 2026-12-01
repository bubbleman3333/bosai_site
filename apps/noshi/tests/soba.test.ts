import { describe, expect, it } from 'vitest';
import { checkAmount, has4or9, leadDigit, rangeOf, suggestAmount } from '../src/lib/soba.ts';
import { COLORS, MUSUBI, NOSHI_PRESETS, RELIGIONS, SCENES, omotegakiFor, presetForScene, rangeText, sceneById } from '../src/data/scenes.ts';

const codes = (scene: string, n: number) => checkAmount(scene, n).map((x) => x.code);

describe('避ける金額の判定', () => {
  it('4・9 はどの場面でも ng', () => {
    for (const s of SCENES) {
      for (const n of [4000, 9000, 40000, 90000, 14000, 49000, 400000]) expect(codes(s.id, n), `${s.id} ${n}`).toContain('49');
    }
  });
  it('4・9 を含まなければ 49 は出ない', () => {
    for (const n of [1000, 3000, 5000, 10000, 30000, 50000, 100000, 15000, 35000]) expect(codes('kouden', n)).not.toContain('49');
  });
  it('結婚: 偶数は warn、2 万円はペアの説明、8 万円は末広がり、奇数は ok', () => {
    expect(codes('goshugi', 20000)).toContain('even2');
    expect(codes('goshugi', 60000)).toContain('even');
    expect(codes('goshugi', 80000)).toContain('even8');
    expect(codes('goshugi', 80000)).toContain('ok');
    expect(codes('goshugi', 30000)).toEqual(['ok']);
    expect(codes('goshugi', 50000)).toEqual(['ok']);
    expect(codes('goshugi', 100000)).toEqual(['ok']);
    expect(codes('kekkon', 20000)).toContain('even2');
  });
  it('弔事: 偶数は warn（2 万円・6 万円・8 万円）', () => {
    expect(codes('kouden', 20000)).toContain('even2');
    expect(codes('kouden', 60000)).toContain('even');
    expect(codes('kouden', 80000)).toContain('even');
    expect(codes('houji', 2000)).toContain('even2');
    expect(codes('kouden', 10000)).toEqual(['ok']);
  });
  it('出産祝い・お年玉などは偶数でも warn にしない', () => {
    expect(codes('shussan', 20000)).toEqual(['ok']);
    expect(codes('otoshidama', 2000)).toEqual(['ok']);
  });
  it('きりの悪い額・端数・硬貨', () => {
    expect(codes('goshugi', 35000)).toContain('round');
    expect(codes('shussan', 10500)).toContain('odd-yen');
    expect(codes('otoshidama', 500)).toContain('coin');
  });
  it('目安より少ない・かなり多い', () => {
    expect(checkAmount('goshugi', 10000, [30000, 50000]).map((x) => x.code)).toContain('low');
    expect(checkAmount('goshugi', 100000, [30000, 50000]).map((x) => x.code)).toContain('high');
    expect(checkAmount('goshugi', 50000, [30000, 50000]).map((x) => x.code)).toEqual(['ok']);
  });
  it('不正な金額', () => {
    expect(codes('goshugi', 0)).toEqual(['invalid']);
    expect(codes('goshugi', -3000)).toEqual(['invalid']);
    expect(codes('goshugi', 1.5)).toEqual(['invalid']);
  });
  it('leadDigit と has4or9', () => {
    expect(leadDigit(30000)).toBe(3);
    expect(leadDigit(100000)).toBe(1);
    expect(leadDigit(15000)).toBeNull();
    expect(has4or9(40500)).toBe(true);
    expect(has4or9(10000)).toBe(false);
  });
});

describe('目安のデータ', () => {
  it('どの場面も関係が 2 つ以上、範囲は軸の数と同じ、下限 ≦ 上限、目安の額は 4・9 を含まない', () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(12);
    for (const s of SCENES) {
      expect(s.relations.length, s.id).toBeGreaterThanOrEqual(2);
      expect(s.axis.length, s.id).toBeGreaterThanOrEqual(1);
      for (const r of s.relations) {
        expect(r.ranges.length, `${s.id}.${r.id}`).toBe(s.axis.length);
        for (const rg of r.ranges) {
          if (!rg) continue;
          expect(rg[0]).toBeLessThanOrEqual(rg[1]);
          expect(has4or9(rg[0]) || has4or9(rg[1]), `${s.id}.${r.id} ${rg}`).toBe(false);
        }
        expect(r.ranges.some(Boolean), `${s.id}.${r.id}`).toBe(true);
      }
      expect(s.omote.length + omotegakiFor(s.id).length, s.id).toBeGreaterThan(0);
    }
  });
  it('結婚・弔事の目安の額は偶数にならない（2 万円などを除き、奇数か 1・10 万円）', () => {
    for (const s of SCENES.filter((x) => x.even !== 'none'))
      for (const r of s.relations) for (const rg of r.ranges) if (rg) for (const n of rg) expect(codes(s.id, n).filter((c) => c === 'even' || c === '49'), `${s.id} ${n}`).toEqual([]);
  });
  it('rangeOf は軸の範囲外を丸める・軸 1 つは 0 番', () => {
    const g = sceneById('goshugi')!;
    expect(rangeOf(g, 'kyoudai', 1)).toEqual([50000, 100000]);
    expect(rangeOf(g, 'kyoudai', 99)).toEqual([50000, 100000]);
    expect(rangeOf(g, 'nai', 0)).toEqual([30000, 30000]);
    expect(rangeOf(sceneById('senbetsu')!, 'douryou', 3)).toEqual([3000, 5000]);
    expect(rangeOf(sceneById('shussan')!, 'mago', 0)).toBeNull();
  });
  it('suggestAmount は避ける額を選ばない', () => {
    expect(suggestAmount('goshugi', [30000, 50000])).toBe(30000);
    expect(suggestAmount('kouden', [5000, 10000])).toBe(5000);
    expect(suggestAmount('kouden', null)).toBeNull();
  });
  it('rangeText', () => {
    expect(rangeText([30000, 50000])).toBe('3万〜5万円');
    expect(rangeText([3000, 5000])).toBe('3,000〜5,000円');
    expect(rangeText([10000, 10000])).toBe('1万円');
    expect(rangeText([5000, 10000])).toBe('5,000〜1万円');
    expect(rangeText(null)).toBe('—');
  });
});

describe('表書きの選択', () => {
  it('香典: 宗教ごとの候補', () => {
    expect(omotegakiFor('kouden', 'unknown')[0].text).toBe('御霊前');
    expect(omotegakiFor('kouden', 'bukkyou').map((x) => x.text)).toContain('御霊前');
    expect(omotegakiFor('kouden', 'shinshuu')[0].text).toBe('御仏前');
    expect(omotegakiFor('kouden', 'shinshuu').map((x) => x.text)).not.toContain('御霊前');
    expect(omotegakiFor('kouden', 'shintou')[0].text).toBe('御玉串料');
    expect(omotegakiFor('kouden', 'catholic')[0].text).toBe('御花料');
    expect(omotegakiFor('kouden', 'protestant').map((x) => x.text)).not.toContain('御霊前');
  });
  it('法要: 四十九日以降は御仏前（仏式）', () => {
    expect(omotegakiFor('houji', 'bukkyou')[0].text).toBe('御仏前');
    expect(omotegakiFor('houji', 'shintou')[0].text).toBe('御玉串料');
  });
  it('お祝い: 結婚は寿、出産は御出産御祝。結婚では 4 文字の表書きを候補に出さない', () => {
    expect(omotegakiFor('goshugi')[0].text).toBe('寿');
    expect(omotegakiFor('shussan')[0].text).toBe('御出産御祝');
    for (const s of SCENES.filter((x) => x.even === 'kekkon')) for (const r of RELIGIONS) for (const o of omotegakiFor(s.id, r.v)) expect(Array.from(o.text).length, `${s.id} ${o.text}`).not.toBe(4);
  });
  it('宗教で変わらない場面は同じ候補', () => {
    expect(omotegakiFor('shussan', 'shintou')).toEqual(omotegakiFor('shussan'));
  });
  it('水引: 結婚とお見舞い・弔事は結び切り、出産などは蝶結び。弔事はのしなし・香典は薄墨', () => {
    expect(sceneById('goshugi')!.musubi).toBe('musubikiri');
    expect(sceneById('omimai')!.musubi).toBe('musubikiri');
    expect(sceneById('shussan')!.musubi).toBe('chou');
    expect(sceneById('kouden')!.noshi).toBe(false);
    expect(sceneById('kouden')!.usuzumi).toBe(true);
    expect(sceneById('houji')!.usuzumi).toBe(false);
    for (const s of SCENES) {
      if (s.kind === 'chouji') expect(['kokubyaku', 'sougin', 'kiiro']).toContain(s.color);
      expect(MUSUBI[s.musubi]).toBeTruthy();
      expect(COLORS[s.color]).toBeTruthy();
    }
  });
  it('のし紙のプリセット: 弔事・香典返しはのしなし、場面から選べる', () => {
    for (const p of NOSHI_PRESETS) if (['kokubyaku', 'kiiro', 'sougin'].includes(p.color)) expect(p.noshi, p.id).toBe(false);
    expect(presetForScene('goshugi').omote).toBe('寿');
    expect(presetForScene('kouden').noshi).toBe(false);
    expect(presetForScene('nai').id).toBe('oiwai');
  });
});
