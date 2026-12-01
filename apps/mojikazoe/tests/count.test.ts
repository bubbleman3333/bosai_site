import { describe, expect, it } from 'vitest';
import { computeStats, formatMinutes, graphemes, sjisBytes, splitSentences, utf8Bytes } from '../src/lib/count.ts';
import { describeGenkou, layoutGenkou } from '../src/lib/genkou.ts';
import { evaluatePreset, findPreset, halfUnitLength, measure, PRESETS, xWeightedLength, countHashtags } from '../src/lib/presets.ts';
import { evaluateTarget, isValidTarget, targetLabel, targetRange } from '../src/lib/target.ts';

describe('computeStats: 文字数', () => {
  it('空文字はすべて 0', () => {
    const s = computeStats('');
    expect([s.total, s.noSpace, s.lines, s.paragraphs, s.words, s.sentences, s.bytesUtf8]).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
  it('空白・改行あり／なしを分けて数える', () => {
    const s = computeStats('あい う\nえ　お');
    expect(s.total).toBe(8);
    expect(s.noNewline).toBe(7);
    expect(s.noSpace).toBe(5);
    expect(s.spaces).toBe(2);
  });
  it('CRLF も 1 改行として数える', () => {
    const s = computeStats('あ\r\nい\rう');
    expect(s.total).toBe(5);
    expect(s.lines).toBe(3);
  });
  it('絵文字・国旗・合成文字は見た目どおり 1 文字', () => {
    expect(computeStats('👨‍👩‍👧🇯🇵が').total).toBe(3);
    expect(computeStats('が').total).toBe(1);
    expect(graphemes('𠮷野家')).toHaveLength(3);
  });
  it('行数・段落・空行', () => {
    const s = computeStats('一行目\n\n三行目\n四行目\n');
    expect(s.lines).toBe(5);
    expect(s.paragraphs).toBe(3);
    expect(s.blankLines).toBe(2);
  });
  it('全角換算・半角換算', () => {
    const s = computeStats('ab あい');
    expect(s.fullWidthEq).toBe(3);
    expect(s.halfWidthUnits).toBe(7);
  });
  it('単語数（日本語は分かち書き、英語は単語）', () => {
    expect(computeStats('Hello world, this is a test.').words).toBe(6);
    expect(computeStats('東京の大学で勉強する。').words).toBeGreaterThanOrEqual(5);
  });
  it('文の数', () => {
    expect(computeStats('今日は晴れ。明日は雨？\nたぶん！').sentences).toBe(3);
  });
  it('読む時間・話す時間（500 字／分・300 字／分）', () => {
    const s = computeStats('あ'.repeat(600));
    expect(s.readMinutes).toBeCloseTo(1.2);
    expect(s.speakMinutes).toBeCloseTo(2);
  });
});

describe('バイト数', () => {
  it('UTF-8', () => {
    expect(utf8Bytes('aあ😀é')).toBe(1 + 3 + 4 + 2);
  });
  it('Shift_JIS 換算: ASCII と半角カナは 1、ほかは 2', () => {
    expect(sjisBytes('aｱあ漢')).toBe(1 + 1 + 2 + 2);
  });
});

describe('formatMinutes', () => {
  it('秒・分・時間', () => {
    expect(formatMinutes(0)).toBe('0 秒');
    expect(formatMinutes(0.5)).toBe('約 30 秒');
    expect(formatMinutes(2.5)).toBe('約 2 分 30 秒');
    expect(formatMinutes(3)).toBe('約 3 分');
    expect(formatMinutes(2.995)).toBe('約 3 分');
    expect(formatMinutes(75)).toBe('約 1 時間 15 分');
  });
});

describe('splitSentences', () => {
  it('句点・感嘆符・疑問符と改行で分ける', () => {
    expect(splitSentences('はい。いいえ！本当？\n次').map((s) => s.text)).toEqual(['はい。', 'いいえ！', '本当？', '次']);
  });
  it('かぎ括弧の中の句点では分けない', () => {
    expect(splitSentences('「行くぞ。」と彼は言った。次の文。').map((s) => s.text)).toEqual(['「行くぞ。」と彼は言った。', '次の文。']);
  });
  it('文末の閉じ括弧と連続する記号は同じ文に含める', () => {
    expect(splitSentences('（注意。）本当に！？ほう').map((s) => s.text)).toEqual(['（注意。）本当に！？', 'ほう']);
  });
  it('小数点や URL のピリオドでは分けない。英文は「. 」で分ける', () => {
    expect(splitSentences('円周率は3.14です。See example.com now. Next').map((s) => s.text)).toEqual(['円周率は3.14です。', 'See example.com now.', 'Next']);
  });
  it('位置（start/end）が元の文字列と一致する', () => {
    const t = '一つ目。 二つ目。\n三つ目';
    for (const s of splitSentences(t)) expect(t.slice(s.start, s.end)).toBe(s.text);
  });
});

describe('原稿用紙換算', () => {
  it('空は 0 枚', () => {
    expect(layoutGenkou('').pages).toBe(0);
  });
  it('20 字ちょうどは 1 行、21 字は 2 行', () => {
    expect(layoutGenkou('あ'.repeat(20)).lineCount).toBe(1);
    expect(layoutGenkou('あ'.repeat(21)).lineCount).toBe(2);
  });
  it('400 字ちょうどで 1 枚、401 字で 2 枚', () => {
    expect(layoutGenkou('あ'.repeat(400)).pages).toBe(1);
    const r = layoutGenkou('あ'.repeat(401));
    expect(r.pages).toBe(2);
    expect(r.lastPageLines).toBe(1);
  });
  it('改行ごとに新しい行。空行も 1 行', () => {
    const r = layoutGenkou('あいう\n\nえお');
    expect(r.lineCount).toBe(3);
  });
  it('行頭禁則: 21 字目の「。」は前の行の最後のマスにぶら下げる', () => {
    const r = layoutGenkou(`${'あ'.repeat(20)}。`);
    expect(r.lineCount).toBe(1);
    expect(r.hangs).toBe(1);
    expect(r.lines[0][19]).toBe('あ。');
  });
  it('行頭禁則: 「。」」が続いても両方ぶら下げる', () => {
    const r = layoutGenkou(`「${'あ'.repeat(19)}。」次`);
    expect(r.lineCount).toBe(2);
    expect(r.lines[0][19]).toBe('あ。」');
    expect(r.lines[1][0]).toBe('次');
  });
  it('行末禁則: 開き括弧が行末のマスに来たら次の行へ送る', () => {
    const r = layoutGenkou(`${'あ'.repeat(19)}「い」`);
    expect(r.lines[0][19]).toBe('');
    expect(r.lines[1][0]).toBe('「');
  });
  it('段落の頭を 1 字下げ（かぎ括弧で始まる段落は下げない）', () => {
    expect(layoutGenkou('あ'.repeat(20), { indent: true }).lineCount).toBe(2);
    expect(layoutGenkou('「あ」', { indent: true }).lines[0][0]).toBe('「');
  });
  it('半角英数字は 2 字で 1 マス（オプション）', () => {
    expect(layoutGenkou('2026').lines[0].filter(Boolean)).toEqual(['20', '26']);
    expect(layoutGenkou('2026', { halfPair: false }).lines[0].filter(Boolean)).toHaveLength(4);
  });
  it('マス目の数（列・行）を変えられる', () => {
    expect(layoutGenkou('あ'.repeat(41), { cols: 20, rows: 10 }).lineCount).toBe(3);
    expect(layoutGenkou('あ'.repeat(201), { cols: 20, rows: 10 }).pages).toBe(2);
  });
  it('表示', () => {
    expect(describeGenkou(layoutGenkou('あ'.repeat(400)), 20)).toBe('1 枚ちょうど');
    expect(describeGenkou(layoutGenkou('あ'.repeat(460)), 20)).toBe('1 枚と 3 行');
    expect(describeGenkou(layoutGenkou('あ'.repeat(30)), 20)).toBe('2 行（1 枚目の途中）');
  });
});

describe('X の重み付け', () => {
  it('日本語は 2、英数字は 1（全角 140・半角 280）', () => {
    expect(xWeightedLength('あ'.repeat(140))).toBe(280);
    expect(xWeightedLength('a'.repeat(280))).toBe(280);
    expect(xWeightedLength('あa')).toBe(3);
  });
  it('URL は長さに関係なく 23', () => {
    expect(xWeightedLength('https://example.com/very/long/path?query=1')).toBe(23);
    expect(xWeightedLength('見て https://a.jp です')).toBe(4 + 1 + 23 + 1 + 4);
  });
  it('絵文字は 2（合成された絵文字も 2）', () => {
    expect(xWeightedLength('😀')).toBe(2);
    expect(xWeightedLength('👨‍👩‍👧')).toBe(2);
  });
  it('改行と半角スペースは 1、全角スペースは 2', () => {
    expect(xWeightedLength('a\nb c')).toBe(5);
    expect(xWeightedLength('　')).toBe(2);
  });
  it('一般句読点（‐ – — “ ” ‘ ’）は 1', () => {
    expect(xWeightedLength('“—”')).toBe(3);
  });
});

describe('プリセット', () => {
  it('すべて id が一意で上限が正', () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    for (const p of PRESETS) expect(p.limit).toBeGreaterThan(0);
  });
  it('X: 残りと超過', () => {
    const x = findPreset('x')!;
    const ok = evaluatePreset('あ'.repeat(100), x);
    expect(ok.remaining).toBe(80);
    expect(ok.over).toBe(false);
    expect(ok.usedLabel).toBe('200（全角換算 100 字）');
    const ng = evaluatePreset('あ'.repeat(141), x);
    expect(ng.over).toBe(true);
    expect(ng.remaining).toBe(-2);
  });
  it('Google 広告見出しは半角 30（全角 15）', () => {
    const p = findPreset('gads-headline')!;
    expect(evaluatePreset('あ'.repeat(15), p).over).toBe(false);
    expect(evaluatePreset('あ'.repeat(16), p).over).toBe(true);
    expect(halfUnitLength('ab\nあ')).toBe(4);
  });
  it('ES は 9 割未満だと under', () => {
    const p = findPreset('es-400')!;
    expect(evaluatePreset('あ'.repeat(300), p).under).toBe(true);
    expect(evaluatePreset('あ'.repeat(380), p).under).toBe(false);
    expect(evaluatePreset('', p).under).toBe(false);
  });
  it('chars は改行も 1 字', () => {
    expect(measure('あ\nい', 'chars')).toBe(3);
  });
  it('ハッシュタグの数', () => {
    expect(countHashtags('#旅行 #カフェ　＃東京 本文#ではない')).toBe(3);
  });
});

describe('目標文字数', () => {
  it('〜字以内: 9 割未満は under、超えたら over', () => {
    const t = { mode: 'max' as const, a: 400 };
    expect(evaluateTarget(0, t).state).toBe('empty');
    expect(evaluateTarget(300, t).state).toBe('under');
    expect(evaluateTarget(300, t).message).toContain('あと 60 字');
    expect(evaluateTarget(360, t).state).toBe('ok');
    expect(evaluateTarget(400, t).state).toBe('ok');
    const over = evaluateTarget(412, t);
    expect(over.state).toBe('over');
    expect(over.message).toContain('12 字オーバー');
    expect(over.progress).toBe(1);
  });
  it('範囲指定（逆順に入れても）', () => {
    const t = { mode: 'range' as const, a: 1600, b: 1200 };
    expect(targetRange(t)).toEqual({ min: 1200, max: 1600 });
    expect(targetLabel(t)).toBe('1,200〜1,600 字');
    expect(evaluateTarget(1199, t).state).toBe('under');
    expect(evaluateTarget(1200, t).state).toBe('ok');
    expect(evaluateTarget(1601, t).state).toBe('over');
  });
  it('程度（±10%）', () => {
    const t = { mode: 'approx' as const, a: 2000 };
    expect(targetRange(t)).toEqual({ min: 1800, max: 2200 });
    expect(targetLabel(t)).toBe('2,000 字程度（±10%）');
  });
  it('不正な値', () => {
    expect(isValidTarget({ mode: 'max', a: 0 })).toBe(false);
    expect(isValidTarget({ mode: 'range', a: 10 })).toBe(false);
    expect(isValidTarget({ mode: 'max', a: Number.NaN })).toBe(false);
    expect(isValidTarget({ mode: 'range', a: 10, b: 20 })).toBe(true);
  });
});
