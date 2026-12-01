import { describe, expect, it } from 'vitest';
import { answers, judge, levenshtein, normalize } from '../src/core/answer.ts';
import { makeChoices } from '../src/core/choices.ts';
import { findDuplicates, detectDelim, importText, isHeader, parseDelimited, rowsToCards, toCsv, csvCell, splitTags } from '../src/core/csv.ts';
import { addDays, diffDays, intervalLabel } from '../src/core/date.ts';
import { clozeAnswers, hasCloze, masked, parse, plain, speechText } from '../src/core/markup.ts';
import { layout, origin, SIZES, A4 } from '../src/core/print.ts';
import { buildQueue, counts, isWeak } from '../src/core/queue.ts';
import { addSample, SAMPLES, sampleRows } from '../src/core/samples.ts';
import { EASE_MAX, EASE_MIN, isDue, level, newSrs, nextInterval, previews, review } from '../src/core/srs.ts';
import { accuracy, bestStreak, distribution, forecast, history, streak, weakRanking } from '../src/core/stats.ts';
import { applyRating, backupJson, emptyData, readBackup, repair } from '../src/core/store.ts';
import type { Card, Srs } from '../src/core/types.ts';

const T = '2026-12-11';
let n = 0;
const card = (o: Partial<Card> = {}): Card => ({ id: `c${n++}`, deck: 'd1', front: 'f', back: 'b', note: '', tags: [], created: n, srs: newSrs(), seen: 0, ok: 0, ...o });
const srs = (o: Partial<Srs>): Srs => ({ ...newSrs(), ...o });
/** 決まった並びの乱数 */
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('間隔反復（次回日・易しさ係数）', () => {
  it('新しいカード: もう一度=今日・難しい=1日・普通=1日・簡単=4日', () => {
    const s = newSrs();
    expect(previews(s)).toEqual({ 1: 0, 2: 1, 3: 1, 4: 4 });
    expect(review(s, 3, T)).toMatchObject({ due: '2026-12-12', interval: 1, reps: 1, ease: 2.5, lapses: 0, last: T });
    expect(review(s, 4, T)).toMatchObject({ due: '2026-12-15', interval: 4, ease: 2.65 });
    const again = review(s, 1, T);
    expect(again).toMatchObject({ due: T, interval: 0, reps: 0, lapses: 0, ease: 2.3 });
  });
  it('2 回目: 難しい=2日・普通=3日・簡単=6日', () => {
    const s = srs({ due: T, interval: 1, reps: 1, last: '2026-12-10' });
    expect(previews(s)).toEqual({ 1: 0, 2: 2, 3: 3, 4: 6 });
  });
  it('3 回目以降: 普通は 前回×係数、難しいは ×1.2、簡単は ×係数×1.3（前回より必ず長い）', () => {
    const s = srs({ due: T, interval: 10, reps: 3, ease: 2.5 });
    expect(nextInterval(s, 3)).toBe(25);
    expect(nextInterval(s, 2)).toBe(12);
    // 簡単は係数 +0.15 のあと ×1.3
    expect(nextInterval(s, 4)).toBe(Math.round(10 * 2.65 * 1.3));
    const r = review(s, 3, T);
    expect(r.due).toBe(addDays(T, 25));
    expect(diffDays(T, r.due)).toBe(25);
    // 間隔 2 日・係数が低くても前回より長くなる
    expect(nextInterval(srs({ interval: 2, reps: 2, ease: 1.3 }), 2)).toBe(3);
    expect(nextInterval(srs({ interval: 2, reps: 2, ease: 1.3 }), 3)).toBe(3);
  });
  it('忘れた（もう一度）: 忘れた回数 +1、続けての回数 0、係数 −0.2、今日もう一度', () => {
    const s = srs({ due: T, interval: 30, reps: 5, ease: 2.5, lapses: 1, last: '2026-11-11' });
    expect(review(s, 1, T)).toEqual({ due: T, interval: 0, ease: 2.3, reps: 0, lapses: 2, last: T });
    // 忘れたあとは新しいカードと同じ足場から
    expect(nextInterval(review(s, 1, T), 3)).toBe(1);
  });
  it('係数の境界: 1.3 より下がらない・3.0 より上がらない', () => {
    expect(review(srs({ ease: 1.35, reps: 3, interval: 5 }), 1, T).ease).toBe(EASE_MIN);
    expect(review(srs({ ease: 1.3, reps: 3, interval: 5 }), 2, T).ease).toBe(EASE_MIN);
    expect(review(srs({ ease: 2.95, reps: 3, interval: 5 }), 4, T).ease).toBe(EASE_MAX);
    expect(review(srs({ ease: 3, reps: 3, interval: 5 }), 4, T).ease).toBe(EASE_MAX);
  });
  it('間隔の上限は 3650 日', () => {
    expect(nextInterval(srs({ ease: 3, reps: 20, interval: 3000 }), 4)).toBe(3650);
  });
  it('月末・年末をまたいで次回日を数える', () => {
    expect(review(srs({ reps: 3, interval: 10, ease: 2.5 }), 3, '2026-12-20').due).toBe('2027-01-14');
    expect(review(newSrs(), 3, '2028-02-28').due).toBe('2028-02-29');
  });
  it('習熟度: 未学習・覚えはじめ・定着中・定着', () => {
    expect(level(newSrs())).toBe('new');
    expect(level(srs({ last: T, interval: 3, reps: 1 }))).toBe('learning');
    expect(level(srs({ last: T, interval: 10, reps: 2 }))).toBe('young');
    expect(level(srs({ last: T, interval: 21, reps: 3 }))).toBe('mature');
  });
  it('間隔のラベル', () => {
    expect([0, 1, 5, 45, 400, 3650].map(intervalLabel)).toEqual(['今日', '明日', '5日後', '2か月後', '1.1年後', '10年後']);
  });
});

describe('今日の復習の抽出', () => {
  const cards = [
    card({ id: 'old', srs: srs({ due: '2026-12-01', interval: 3, reps: 2, last: '2026-11-28' }) }),
    card({ id: 'today', srs: srs({ due: T, interval: 5, reps: 2, last: '2026-12-06' }) }),
    card({ id: 'later', srs: srs({ due: '2026-12-12', interval: 5, reps: 2, last: '2026-12-07' }) }),
    card({ id: 'n1' }),
    card({ id: 'n2' }),
    card({ id: 'n3' }),
    card({ id: 'other', deck: 'd2', srs: srs({ due: T, interval: 1, reps: 1, last: '2026-12-10' }) }),
  ];
  it('期限が今日まで（過ぎたものを含む）の復習が先、新しいカードは上限まで', () => {
    const q = buildQueue(cards, { decks: ['d1'], today: T, newLimit: 2, reviewLimit: 100 });
    expect(q.map((c) => c.id)).toEqual(['old', 'today', 'n1', 'n2']);
    expect(isDue(cards[2], T)).toBe(false);
  });
  it('今日すでに学んだ分を上限から引く・復習の上限', () => {
    expect(buildQueue(cards, { decks: ['d1'], today: T, newLimit: 2, newDone: 2, reviewLimit: 1 }).map((c) => c.id)).toEqual(['old']);
    expect(buildQueue(cards, { decks: ['d1'], today: T, newLimit: 2, newDone: 5, reviewLimit: 10, reviewDone: 10 })).toEqual([]);
  });
  it('デッキを指定しなければ全部', () => {
    expect(buildQueue(cards, { today: T, newLimit: 0, reviewLimit: 100 }).map((c) => c.id)).toEqual(['old', 'today', 'other']);
  });
  it('数: 期限・新規・今日の分', () => {
    expect(counts(cards, { decks: ['d1'], today: T, newLimit: 2, reviewLimit: 100 })).toEqual({ total: 6, due: 2, fresh: 3, dueToday: 2, newToday: 2 });
  });
  it('シャッフルしても同じカードの組', () => {
    const q = buildQueue(cards, { decks: ['d1'], today: T, newLimit: 3, reviewLimit: 100, shuffle: true, rng: seeded(7) });
    expect(q.map((c) => c.id).sort()).toEqual(['n1', 'n2', 'n3', 'old', 'today']);
  });
  it('苦手だけ・期限前も（練習）', () => {
    const weak = card({ id: 'weak', srs: srs({ due: T, interval: 1, reps: 1, lapses: 2, ease: 2.1, last: '2026-12-10' }) });
    const weakLater = card({ id: 'weakLater', srs: srs({ due: '2026-12-20', interval: 9, reps: 1, lapses: 1, last: '2026-12-10' }) });
    const all = [...cards, weak, weakLater];
    expect(isWeak(weak)).toBe(true);
    expect(isWeak(cards[3])).toBe(false);
    expect(buildQueue(all, { decks: ['d1'], today: T, newLimit: 9, reviewLimit: 99, weakOnly: true }).map((c) => c.id)).toEqual(['weak']);
    expect(buildQueue(all, { decks: ['d1'], today: T, newLimit: 0, reviewLimit: 99, weakOnly: true, cram: true }).map((c) => c.id)).toEqual(['weak', 'weakLater']);
    expect(buildQueue(all, { decks: ['d1'], today: T, newLimit: 0, reviewLimit: 0, cram: true })).toHaveLength(8);
  });
});

describe('CSV / TSV / 貼り付けの取り込み', () => {
  it('区切りの推測: タブ・カンマ・セミコロン（引用符の中は数えない）', () => {
    expect(detectDelim('apple\tりんご\nbook\t本')).toBe('\t');
    expect(detectDelim('apple,りんご\nbook,本')).toBe(',');
    expect(detectDelim('a;b\nc;d')).toBe(';');
    expect(detectDelim('"a,b,c"\tx\n"d,e"\ty')).toBe('\t');
  });
  it('引用符・"" のエスケープ・セルの中の改行とカンマ・CRLF・BOM', () => {
    const t = '﻿表,裏\r\n"say ""hi""","あいさつ, こんにちは"\r\n"line1\nline2",2行\r\n\r\n';
    expect(parseDelimited(t)).toEqual([
      ['表', '裏'],
      ['say "hi"', 'あいさつ, こんにちは'],
      ['line1\nline2', '2行'],
    ]);
  });
  it('Excel からのコピー（タブ・セル内改行は引用符）', () => {
    const t = 'apple\tりんご\n"run\nfast"\t"速く\n走る"\tmemo\n';
    expect(importText(t)).toEqual([
      { front: 'apple', back: 'りんご', note: '', tags: [] },
      { front: 'run\nfast', back: '速く\n走る', note: 'memo', tags: [] },
    ]);
  });
  it('タブの中のカンマは区切らない', () => {
    expect(importText('a, b\tc, d')).toEqual([{ front: 'a, b', back: 'c, d', note: '', tags: [] }]);
  });
  it('見出しの行を見つけて列の名前で読む（順番がちがっても）', () => {
    expect(isHeader(['表', '裏'])).toBe(true);
    expect(isHeader(['apple', 'りんご'])).toBe(false);
    const rows = parseDelimited('答え,問題,タグ,メモ\nりんご,apple,英語 果物,例\n');
    expect(rowsToCards(rows)).toEqual([{ front: 'apple', back: 'りんご', note: '例', tags: ['英語', '果物'] }]);
    expect(rowsToCards(parseDelimited('front,back\nq,a'))).toEqual([{ front: 'q', back: 'a', note: '', tags: [] }]);
  });
  it('空の行と、表も裏も空の行は飛ばす・最後の改行なし', () => {
    expect(importText('a,1\n,\n\nb,2')).toHaveLength(2);
  });
  it('タグの区切り（空白・カンマ・読点・#）', () => {
    expect(splitTags('#英語 単語、英語,中1')).toEqual(['英語', '単語', '中1']);
  });
  it('書き出し: BOM・見出し・数式の注入対策・読み戻せる', () => {
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('a,b')).toBe('"a,b"');
    const csv = toCsv([{ front: 'say "hi"', back: '行1\n行2', note: '', tags: ['a', 'b'], deck: 'D', due: T, interval: 3 }]);
    expect(csv.startsWith('﻿表,裏,メモ,タグ')).toBe(true);
    expect(importText(csv)).toEqual([{ front: 'say "hi"', back: '行1\n行2', note: '', tags: ['a', 'b'] }]);
  });
  it('重複チェック（記法・全角半角・大文字小文字・空白をそろえる）', () => {
    const g = findDuplicates([{ front: 'Apple' }, { front: 'ａｐｐｌｅ ' }, { front: '漢字《かんじ》' }, { front: '漢字' }, { front: 'book' }]);
    expect(g.map((x) => x.length)).toEqual([2, 2]);
  });
});

describe('記法（穴埋め・ふりがな・数式）', () => {
  it('{{ }} の穴埋め・ヒント', () => {
    const s = '水は {{100}}℃ で{{沸騰::ふっとう}}する';
    expect(hasCloze(s)).toBe(true);
    expect(clozeAnswers(s)).toEqual(['100', '沸騰']);
    expect(masked(s)).toBe('水は ［　］℃ で［ふっとう］する');
    expect(plain(s)).toBe('水は 100℃ で沸騰する');
    const nodes = parse(s);
    expect(nodes.filter((x) => x.t === 'cloze').map((x) => (x as { i: number }).i)).toEqual([0, 1]);
  });
  it('閉じていない・空の {{ }} はそのまま', () => {
    expect(hasCloze('a {{ b')).toBe(false);
    expect(plain('a {{}} b')).toBe('a {{}} b');
  });
  it('ふりがな: 直前の漢字・｜で範囲指定・かなには付けない', () => {
    expect(parse('東京《とうきょう》へ')).toEqual([{ t: 'ruby', base: '東京', rt: 'とうきょう' }, { t: 'text', s: 'へ' }]);
    expect(parse('お｜茶の水《おちゃのみず》')).toEqual([{ t: 'text', s: 'お' }, { t: 'ruby', base: '茶の水', rt: 'おちゃのみず' }]);
    expect(plain('かな《よみ》')).toBe('かな《よみ》');
    expect(speechText('猿《さる》も木《き》から')).toBe('さるもきから');
  });
  it('数式: 上つき・下つき・√・不等号', () => {
    expect(parse('x^2+H_2O')).toEqual([{ t: 'text', s: 'x' }, { t: 'sup', s: '2' }, { t: 'text', s: '+H' }, { t: 'sub', s: '2' }, { t: 'text', s: 'O' }]);
    expect(parse('a^{10}')).toEqual([{ t: 'text', s: 'a' }, { t: 'sup', s: '10' }]);
    expect(plain('sqrt(2) <= 2')).toBe('√2 ≤ 2');
    expect(plain('snake_case')).toBe('snake_case');
    expect(speechText('x^2')).toBe('xの2乗');
  });
  it('改行', () => {
    expect(parse('a\nb')).toEqual([{ t: 'text', s: 'a' }, { t: 'br' }, { t: 'text', s: 'b' }]);
  });
});

describe('入力の判定（ゆれの許容）', () => {
  it('全角半角・大文字小文字・空白・カタカナとひらがな・句読点', () => {
    expect(normalize('Ａｐｐｌｅ ')).toBe('apple');
    expect(judge('APPLE', 'apple')).toBe('exact');
    expect(judge('りんご', 'リンゴ')).toBe('exact');
    expect(judge('さっぽろし。', '札幌市《さっぽろし》')).toBe('wrong');
    expect(judge('札幌市', '札幌市')).toBe('exact');
  });
  it('答えが複数（；・／）なら、どれでも正解。かっこの中は省いてよい', () => {
    expect(answers('始める；始まる')).toEqual(['始める；始まる', '始める', '始まる']);
    expect(judge('始まる', '始める；始まる')).toBe('exact');
    expect(judge('なぜなら', 'なぜなら；〜なので')).toBe('exact');
    expect(judge('富士山', '富士山（3776m）')).toBe('exact');
  });
  it('1 文字ちがい（4 文字以上）は「おしい」、短い答えは厳密', () => {
    expect(judge('libraly', 'library')).toBe('close');
    expect(judge('bok', 'book')).toBe('close');
    expect(judge('cat', 'car')).toBe('wrong');
    expect(levenshtein('kitten', 'sitting')).toBe(3);
  });
  it('ゆるめ: 長音・小さい字・濁点、きびしい: そのまま', () => {
    expect(judge('ばっぐ', 'バック')).toBe('close');
    expect(normalize('ガッコー', 'loose')).toBe(normalize('かつこ', 'loose'));
    expect(judge('Apple', 'apple', 'strict')).toBe('wrong');
    expect(judge('apple', 'apple', 'strict')).toBe('exact');
    expect(judge('', 'apple')).toBe('wrong');
  });
});

describe('4 択の選択肢', () => {
  it('正解 1 つ＋重複のない 3 つ（ゆれをそろえて同じものも除く）', () => {
    const pool = ['本', 'ほん', 'りんご', 'リンゴ', '学校', '学校', '友だち', '', '水'];
    for (let s = 1; s < 30; s++) {
      const c = makeChoices('りんご', pool, 4, seeded(s));
      expect(c).toHaveLength(4);
      expect(c.filter((x) => x.correct)).toHaveLength(1);
      const keys = c.map((x) => normalize(plain(x.text)));
      expect(new Set(keys).size).toBe(4);
      expect(keys.filter((k) => k === 'りんご')).toHaveLength(1);
    }
  });
  it('候補が足りなければ少ない数で', () => {
    expect(makeChoices('a', ['a', 'b'], 4)).toHaveLength(2);
  });
});

describe('印刷の面付け（A4・両面）', () => {
  it('名刺サイズは 2 列 × 5 行で用紙の中央', () => {
    const s = SIZES.meishi;
    const o = origin('meishi');
    expect(o.x * 2 + s.cols * s.w).toBeCloseTo(A4.w);
    expect(o.y * 2 + s.rows * s.h).toBeCloseTo(A4.h);
    for (const k of Object.keys(SIZES) as (keyof typeof SIZES)[]) {
      expect(SIZES[k].cols * SIZES[k].w).toBeLessThanOrEqual(A4.w - 10);
      expect(SIZES[k].rows * SIZES[k].h).toBeLessThanOrEqual(A4.h - 10);
    }
  });
  it('表と裏のページが交互、裏は左右反転で同じ行（長辺とじで重なる）', () => {
    const items = Array.from({ length: 13 }, (_, i) => i);
    const sheets = layout(items, 'meishi');
    expect(sheets.map((x) => x.side)).toEqual(['front', 'back', 'front', 'back']);
    expect(sheets[0].cells).toHaveLength(10);
    expect(sheets[2].cells).toHaveLength(3);
    for (const [f, b] of [[sheets[0], sheets[1]], [sheets[2], sheets[3]]]) {
      for (const cf of f.cells) {
        const cb = b.cells.find((x) => x.item === cf.item)!;
        expect(cb.row).toBe(cf.row);
        expect(cb.col).toBe(1 - cf.col);
        // 裏から透かすと同じ位置: 裏の x は 用紙の幅 − 表の右端
        expect(cb.x).toBeCloseTo(A4.w - (cf.x + SIZES.meishi.w));
        expect(cb.y).toBeCloseTo(cf.y);
      }
    }
  });
  it('3 列のとき、真ん中の列は動かない', () => {
    const sheets = layout([0, 1, 2], 'small');
    expect(sheets[1].cells.map((c) => c.col)).toEqual([2, 1, 0]);
  });
  it('片面だけ', () => {
    expect(layout([1, 2, 3], 'large', false).map((x) => x.side)).toEqual(['front']);
    expect(layout([], 'large')).toEqual([]);
  });
});

describe('記録（連続日数・正答率・分布・予定・苦手）', () => {
  const log = { '2026-12-08': { n: 5, ok: 4, fresh: 1 }, '2026-12-09': { n: 3, ok: 3, fresh: 0 }, '2026-12-10': { n: 2, ok: 1, fresh: 0 }, '2026-12-01': { n: 1, ok: 1, fresh: 1 } };
  it('今日まだでも昨日まで続いていれば継続', () => {
    expect(streak(log, T)).toEqual({ days: 3, todayDone: false });
    expect(streak({ ...log, [T]: { n: 1, ok: 1, fresh: 0 } }, T)).toEqual({ days: 4, todayDone: true });
    expect(streak(log, '2026-12-12')).toEqual({ days: 0, todayDone: false });
    expect(streak({}, T).days).toBe(0);
  });
  it('月をまたぐ連続・いちばん長い連続', () => {
    const l = { '2026-11-29': { n: 1, ok: 1, fresh: 0 }, '2026-11-30': { n: 1, ok: 1, fresh: 0 }, '2026-12-01': { n: 1, ok: 1, fresh: 0 }, '2026-12-03': { n: 1, ok: 1, fresh: 0 } };
    expect(streak(l, '2026-12-02').days).toBe(3);
    expect(bestStreak(l)).toBe(3);
    expect(bestStreak(log)).toBe(3);
  });
  it('正答率（直近の日数）', () => {
    expect(accuracy(log, T, 7)).toBe(80);
    expect(accuracy({}, T, 7)).toBeNull();
  });
  it('分布・予定（期限切れは今日）・履歴', () => {
    const cs = [card(), card({ srs: srs({ last: T, due: '2026-12-01', interval: 3, reps: 1 }) }), card({ srs: srs({ last: T, due: '2026-12-13', interval: 30, reps: 4 }) }), card({ srs: srs({ last: T, due: '2027-03-01', interval: 90, reps: 4 }) })];
    expect(distribution(cs)).toEqual({ new: 1, learning: 1, young: 0, mature: 2 });
    const f = forecast(cs, T, 7);
    expect(f[0]).toEqual({ date: T, n: 1 });
    expect(f[2]).toEqual({ date: '2026-12-13', n: 1 });
    expect(f.reduce((a, x) => a + x.n, 0)).toBe(2);
    expect(history(log, T, 4).map((x) => x.n)).toEqual([5, 3, 2, 0]);
  });
  it('苦手ランキング: 忘れた回数 → 正答率', () => {
    const a = card({ id: 'a', seen: 10, ok: 9, srs: srs({ last: T, lapses: 1, reps: 1, interval: 1 }) });
    const b = card({ id: 'b', seen: 4, ok: 1, srs: srs({ last: T, lapses: 3, reps: 1, interval: 1 }) });
    const c = card({ id: 'c', seen: 4, ok: 2, srs: srs({ last: T, lapses: 1, reps: 1, interval: 1 }) });
    const good = card({ id: 'g', seen: 3, ok: 3, srs: srs({ last: T, reps: 3, interval: 9 }) });
    expect(weakRanking([a, b, c, good, card()]).map((x) => x.id)).toEqual(['b', 'c', 'a']);
  });
});

describe('保存・評価の反映・バックアップ', () => {
  it('評価で次回日・回数・日ごとの記録が変わる。練習（cram）は予定を変えない', () => {
    const d = { ...emptyData(), decks: [{ id: 'd1', name: 'D', created: 0 }], cards: [card({ id: 'x' })] };
    const a = applyRating(d, 'x', 3, T);
    expect(a.cards[0].srs.due).toBe('2026-12-12');
    expect(a.cards[0]).toMatchObject({ seen: 1, ok: 1 });
    expect(a.log[T]).toEqual({ n: 1, ok: 1, fresh: 1 });
    const b = applyRating(a, 'x', 1, T, true);
    expect(b.cards[0].srs).toEqual(a.cards[0].srs);
    expect(b.log[T]).toEqual({ n: 2, ok: 1, fresh: 1 });
  });
  it('壊れた値を直す（デッキのないカード・変な係数・日付）', () => {
    const r = repair({ decks: [{ id: 'd1', name: '' }], cards: [{ id: 'a', deck: 'd1', front: 'x', srs: { ease: 99, due: 'x', interval: -3 } }, { id: 'b', deck: 'none' }, null], log: { bad: {}, [T]: { n: 2, ok: 5 } }, settings: { newPerDay: -1, theme: 'x' } });
    expect(r.decks[0].name).toBe('無題のデッキ');
    expect(r.cards).toHaveLength(1);
    expect(r.cards[0].srs).toMatchObject({ ease: 3, due: '', interval: 0 });
    expect(r.log).toEqual({ [T]: { n: 2, ok: 2, fresh: 0 } });
    expect(r.settings).toMatchObject({ newPerDay: 0, theme: 'auto' });
    expect(repair(null)).toEqual(emptyData());
  });
  it('バックアップの書き出しと読み戻し', () => {
    const { data } = addSample(emptyData(), 'genso', 1000);
    const back = readBackup(backupJson(data))!;
    expect(back.cards).toHaveLength(data.cards.length);
    expect(back.decks[0].sample).toBe('genso');
    expect(readBackup('{"foo":1}')).toBeNull();
    expect(readBackup('not json')).toBeNull();
  });
  it('サンプルデッキ: すべて表と裏（または穴埋め）があり、同じものは二度追加しない', () => {
    for (const s of SAMPLES) {
      const rows = sampleRows(s);
      expect(rows.length).toBeGreaterThanOrEqual(15);
      for (const r of rows) expect(r.front && (r.back || hasCloze(r.front))).toBeTruthy();
      expect(findDuplicates(rows)).toEqual([]);
    }
    expect(sampleRows(SAMPLES.find((s) => s.id === 'todoufuken')!)).toHaveLength(47);
    const a = addSample(emptyData(), 'eitango');
    const b = addSample(a.data, 'eitango');
    expect(b.data.decks).toHaveLength(1);
    expect(b.deckId).toBe(a.deckId);
  });
});
