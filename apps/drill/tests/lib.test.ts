import { describe, expect, it } from 'vitest';
import { addMinutes, handAngles, polar } from '../src/lib/clock.ts';
import { add, commonDenominator, div, formatFrac, frac, isReduced, mul, parseFrac, reduce, sub, toMixed } from '../src/lib/frac.ts';
import { checkField } from '../src/lib/grade.ts';
import { alignRows } from '../src/lib/hissan.ts';
import { contentBox, layoutMasu, layoutSheet, pageSize } from '../src/lib/layout.ts';
import { bestTime, pushMissed, streak, weakTags, type Session } from '../src/lib/records.ts';
import { cleanSeed, createRng, dailySeed, randomSeed } from '../src/lib/rng.ts';
import { decodeShare, defaultSettings, encodeShare, sanitize } from '../src/lib/settings.ts';
import { generate } from '../src/gen/index.ts';

describe('乱数', () => {
  it('同じシードからは同じ列、違うシードからは違う列', () => {
    const a = createRng('hello'), b = createRng('hello'), c = createRng('hellp');
    const xs = Array.from({ length: 10 }, () => a.u32());
    expect(Array.from({ length: 10 }, () => b.u32())).toEqual(xs);
    expect(Array.from({ length: 10 }, () => c.u32())).not.toEqual(xs);
  });
  it('int は範囲内で、ほぼ均等（カイ二乗検定・自由度 9）', () => {
    const r = createRng('chi');
    const N = 50000, k = 10;
    const cnt = new Array(k).fill(0);
    for (let i = 0; i < N; i++) {
      const v = r.int(1, k);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(k);
      cnt[v - 1]++;
    }
    const e = N / k;
    const chi = cnt.reduce((s, c) => s + (c - e) ** 2 / e, 0);
    expect(chi).toBeLessThan(27.88); // p = 0.001
  });
  it('新しいシードは読みやすい 6 文字。日付のシードは日ごとに違う', () => {
    const s = randomSeed();
    expect(s).toMatch(/^[a-hjkmnp-z2-9]{6}$/);
    expect(new Set(Array.from({ length: 200 }, () => randomSeed())).size).toBeGreaterThan(195);
    expect(dailySeed(new Date(2026, 11, 1))).toBe('day-2026-12-01');
    expect(dailySeed(new Date(2026, 11, 2))).not.toBe(dailySeed(new Date(2026, 11, 1)));
    expect(cleanSeed(' a b\tc ')).toBe('abc');
  });
});

describe('分数', () => {
  it('約分・四則・通分・帯分数', () => {
    expect(reduce(frac(6, 8))).toEqual({ n: 3, d: 4 });
    expect(reduce(frac(12, 4))).toEqual({ n: 3, d: 1 });
    expect(add(frac(1, 2), frac(1, 3))).toEqual({ n: 5, d: 6 });
    expect(sub(frac(3, 4), frac(1, 4))).toEqual({ n: 1, d: 2 });
    expect(mul(frac(2, 3), frac(3, 4))).toEqual({ n: 1, d: 2 });
    expect(div(frac(2, 3), frac(4, 9))).toEqual({ n: 3, d: 2 });
    expect(commonDenominator(frac(1, 4), frac(1, 6))).toEqual([{ n: 3, d: 12 }, { n: 2, d: 12 }]);
    expect(toMixed(frac(7, 3))).toEqual({ w: 2, n: 1, d: 3 });
    expect(formatFrac(frac(7, 3), true)).toBe('2と1/3');
    expect(formatFrac(frac(7, 3))).toBe('7/3');
    expect(isReduced(frac(2, 4))).toBe(false);
  });
  it('入力の読み取り（全角・帯分数）', () => {
    expect(parseFrac('３／４')).toEqual({ n: 3, d: 4 });
    expect(parseFrac('1と2/3')).toEqual({ n: 5, d: 3 });
    expect(parseFrac('1 2/3')).toEqual({ n: 5, d: 3 });
    expect(parseFrac('5')).toEqual({ n: 5, d: 1 });
    expect(parseFrac('1/0')).toBeNull();
    expect(parseFrac('abc')).toBeNull();
  });
});

describe('時計の角度', () => {
  it('短い針は分に合わせて進む', () => {
    expect(handAngles(3, 0)).toEqual({ hour: 90, minute: 0 });
    expect(handAngles(12, 0)).toEqual({ hour: 0, minute: 0 });
    expect(handAngles(6, 30)).toEqual({ hour: 195, minute: 180 });
    expect(handAngles(9, 45)).toEqual({ hour: 292.5, minute: 270 });
    expect(handAngles(2, 50).hour).toBeCloseTo(85);
    const p = polar(50, 50, 10, 90);
    expect(p.x).toBeCloseTo(60);
    expect(p.y).toBeCloseTo(50);
  });
  it('○分後の時刻（12 時をまたぐ）', () => {
    expect(addMinutes(11, 40, 30)).toEqual({ h: 12, m: 10 });
    expect(addMinutes(12, 50, 20)).toEqual({ h: 1, m: 10 });
    expect(addMinutes(3, 15, 90)).toEqual({ h: 4, m: 45 });
  });
});

describe('採点', () => {
  it('数: 全角・単位つき・小数の 0 も正解', () => {
    expect(checkField({ answer: '15' }, '１５')).toBe(true);
    expect(checkField({ answer: '15', suffix: 'こ' }, '15こ')).toBe(true);
    expect(checkField({ answer: '3.5' }, '3.50')).toBe(true);
    expect(checkField({ answer: '1000' }, '1,000')).toBe(true);
    expect(checkField({ answer: '15' }, '16')).toBe(false);
    expect(checkField({ answer: '15' }, '')).toBe(false);
    expect(checkField({ answer: '0', label: 'あまり' }, '')).toBe(true);
  });
  it('分数: 約分していないものは ×、帯分数・仮分数はどちらも ○', () => {
    const f = { answer: '1と2/3', kind: 'frac' as const };
    expect(checkField(f, '5/3')).toBe(true);
    expect(checkField(f, '1と2/3')).toBe(true);
    expect(checkField(f, '1 2/3')).toBe(true);
    expect(checkField(f, '10/6')).toBe(false);
    expect(checkField(f, '1と4/6')).toBe(false);
    expect(checkField({ answer: '2', kind: 'frac' }, '2')).toBe(true);
    expect(checkField({ answer: '2', kind: 'frac' }, '4/2')).toBe(false);
    expect(checkField({ answer: '7/3', kind: 'frac' }, '1と4/3')).toBe(false);
  });
  it('記号と通分', () => {
    expect(checkField({ answer: '>', kind: 'cmp' }, '＞')).toBe(true);
    expect(checkField({ answer: '>', kind: 'cmp' }, '<')).toBe(false);
    expect(checkField({ answer: '3/6', kind: 'text' }, '３／６')).toBe(true);
    expect(checkField({ answer: '3/6', kind: 'text' }, '1/2')).toBe(false);
  });
});

describe('紙面のレイアウト', () => {
  it('A4 は 210×297mm、B5 は JIS B5（182×257mm）、横向きは入れ替え', () => {
    expect(pageSize('A4', 'portrait')).toEqual({ w: 210, h: 297 });
    expect(pageSize('A4', 'landscape')).toEqual({ w: 297, h: 210 });
    expect(pageSize('B5', 'portrait')).toEqual({ w: 182, h: 257 });
    expect(contentBox('A4', 'portrait', true).w).toBe(186);
  });
  it('問題はページからはみ出さず、全部の問題がどこかのページに 1 回ずつ入る', () => {
    for (const topic of ['add', 'kuku', 'clock', 'money', 'word', 'frac', 'div'] as const) {
      for (const paper of ['A4', 'B5'] as const) {
        for (const orient of ['portrait', 'landscape'] as const) {
          const s = { ...defaultSettings('lay'), topic, count: 100, paper, orient };
          s.layout = { ...s.layout, div: 'hissan' };
          const ps = generate(s);
          const lay = layoutSheet(ps, paper, orient, true);
          const box = contentBox(paper, orient, true);
          expect(lay.pages.flat()).toEqual(ps.map((_, i) => i));
          expect(lay.rowH * Math.ceil(Math.max(...lay.pages.map((p) => p.length)) / lay.cols)).toBeLessThanOrEqual(box.h + 0.01);
          expect(lay.pages.every((p) => p.length <= lay.cols * lay.rows)).toBe(true);
        }
      }
    }
  });
  it('マス目: 1 列（縦書き）に 1 文字。入りきらない字は次のページ', () => {
    const m = { text: 'あいうえおかきくけこさしすせそ', size: 20, traces: 3, guide: true, dir: 'tate' as const };
    const l = layoutMasu(m, 'A4', 'portrait', true);
    expect(l.cols).toBe(Math.floor(186 / 20));
    expect(l.pages.flat().join('')).toBe(m.text);
    expect(l.pages.length).toBe(Math.ceil(15 / l.cols));
  });
  it('筆算: 小数点の位置をそろえる', () => {
    const [a, b] = alignRows(['2.5', '11.25'], 'point');
    expect(a.map((c) => c.d)).toEqual(['', '2', '5', '']);
    expect(a[1].dot).toBe(true);
    expect(b.map((c) => c.d)).toEqual(['1', '1', '2', '5']);
    expect(b[1].dot).toBe(true);
    const [x] = alignRows(['12'], 'right', 4);
    expect(x.map((c) => c.d)).toEqual(['', '', '1', '2']);
  });
});

describe('設定・共有 URL', () => {
  it('共有 URL から同じ設定に戻る（日本語の文字も）', () => {
    const s = { ...defaultSettings('share1'), topic: 'masu' as const, masu: { text: '山川田', size: 20, traces: 2, guide: false, dir: 'yoko' as const }, paper: 'B5' as const };
    const back = decodeShare(encodeShare(s))!;
    expect(back.topic).toBe('masu');
    expect(back.masu).toEqual(s.masu);
    expect(back.paper).toBe('B5');
    expect(back.seed).toBe('share1');
  });
  it('おかしな値は既定に戻す', () => {
    const s = sanitize({ topic: 'xxx', count: 99999, paper: 'A3', opts: { add: { da: 'ばか', carry: 'none' }, kuku: { dans: [3, 'x', 99] } }, masu: { size: 7, traces: 50 } }, 's');
    expect(s.topic).toBe('add');
    expect(s.count).toBe(200);
    expect(s.paper).toBe('A4');
    expect(s.opts.add.carry).toBe('none');
    expect(s.opts.add.da).toBe(1);
    expect(s.opts.kuku.dans).toEqual([3]);
    expect(s.masu.size).toBe(18);
    expect(s.masu.traces).toBe(8);
    expect(decodeShare('!!!')).toBeNull();
  });
});

describe('記録', () => {
  const day = (d: number, h = 10) => new Date(2026, 10, d, h).getTime();
  const S = (at: number, correct = 10, ms = 60000, tags: Session['tags'] = {}): Session => ({ at, topic: 'add', title: 'T', total: 10, correct, ms, tags });
  it('連続日数: 今日（まだなら昨日）からさかのぼる', () => {
    const rs = [S(day(27)), S(day(28)), S(day(29)), S(day(29, 20)), S(day(30))];
    expect(streak(rs, day(30, 22))).toEqual({ days: 4, today: true });
    expect(streak(rs, day(31 - 30 + 30, 9)).days).toBe(4);
    expect(streak(rs, new Date(2026, 11, 1, 9).getTime())).toEqual({ days: 4, today: false });
    expect(streak(rs, new Date(2026, 11, 2, 9).getTime()).days).toBe(0);
  });
  it('苦手の分析・ベストタイム・まちがえた問題', () => {
    const rs = [S(day(1), 10, 50000, { '7のだん': [1, 4], '2のだん': [5, 5] }), S(day(2), 9, 40000, { '7のだん': [2, 3] }), S(day(3), 10, 45000)];
    const w = weakTags(rs);
    expect(w[0].tag).toBe('7のだん');
    expect(w[0].rate).toBeCloseTo(3 / 7);
    expect(bestTime(rs, 'T')).toBe(45000);
    const p = (k: string) => ({ view: 'expr' as const, fields: [], tag: '', key: k });
    expect(pushMissed([p('a'), p('b')], [p('a'), p('c')]).map((x) => x.key)).toEqual(['b', 'a', 'c']);
  });
});
