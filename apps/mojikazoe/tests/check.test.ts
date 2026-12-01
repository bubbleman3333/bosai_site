import { describe, expect, it } from 'vitest';
import { RULES, runChecks, segmentForHighlight, sentenceEnding, sentenceStyle, type RuleId } from '../src/lib/check.ts';

const only = (rule: RuleId, text: string, opts = {}) => runChecks(text, { ...opts, enabled: Object.fromEntries(RULES.map((r) => [r.id, r.id === rule])) });
const hits = (rule: RuleId, text: string, opts = {}) => only(rule, text, opts).map((i) => text.slice(i.start, i.end));

describe('長すぎる文', () => {
  it('上限を超えた文だけを指摘', () => {
    const long = `${'あ'.repeat(81)}。`;
    const text = `短い文。${long}`;
    const r = only('longSentence', text);
    expect(r).toHaveLength(1);
    expect(text.slice(r[0].start, r[0].end)).toBe(long);
    expect(r[0].message).toContain('82 字');
  });
  it('上限は変えられる', () => {
    expect(only('longSentence', `${'あ'.repeat(61)}。`, { maxSentence: 60 })).toHaveLength(1);
    expect(only('longSentence', `${'あ'.repeat(61)}。`, { maxSentence: 80 })).toHaveLength(0);
  });
  it('空白は字数に入れない', () => {
    expect(only('longSentence', `${'あ '.repeat(50)}。`)).toHaveLength(0);
  });
});

describe('同じ文末の連続', () => {
  it('3 回続くと各文末を指摘', () => {
    const t = '晴れです。暑いです。眠いです。';
    expect(hits('sameEnding', t)).toEqual(['です', 'です', 'です']);
  });
  it('2 回までは指摘しない', () => {
    expect(hits('sameEnding', '晴れです。暑いです。眠いでした。')).toEqual([]);
  });
  it('「ました」「ます」を区別する', () => {
    expect(hits('sameEnding', '行きました。見ます。食べました。')).toEqual([]);
  });
  it('文末の取り出し', () => {
    expect(sentenceEnding('行きました')).toBe('ました');
    expect(sentenceEnding('東京タワー')).toBe('ワー');
    expect(sentenceEnding('いいでしょうか')).toBe('でしょうか');
  });
});

describe('「の」の連続', () => {
  it('3 回以上を指摘', () => {
    expect(hits('noChain', '私の友人の家の犬は白い。')).toEqual(['の友人の家の']);
  });
  it('2 回なら指摘しない', () => {
    expect(hits('noChain', '私の友人の家に行く。')).toEqual([]);
  });
  it('「この・その」は数えない', () => {
    expect(hits('noChain', 'この本のその章の話。')).toEqual([]);
  });
  it('読点で区切られていれば別', () => {
    expect(hits('noChain', '東京の大学、横浜の会社の人。')).toEqual([]);
  });
});

describe('重複表現', () => {
  it.each([
    ['まず最初に説明します。', 'まず最初に'],
    ['頭痛が痛いです。', '頭痛が痛'],
    ['違和感を感じた。', '違和感を感じ'],
    ['今現在の状況。', '今現在'],
    ['約10分程度かかる。', '約10分程度'],
    ['第3回目の会議。', '第3回目'],
    ['各部署ごとに集計。', '各部署ごと'],
    ['あとで後で後悔する。', '後で後悔'],
    ['一番ベストな方法。', '一番ベスト'],
  ])('%s', (text, hit) => {
    expect(hits('redundant', text)).toEqual([hit]);
  });
  it('普通の文は指摘しない', () => {
    expect(hits('redundant', '最初に説明します。現在の状況。約10分かかる。')).toEqual([]);
  });
  it('言い換えのヒントがある', () => {
    expect(only('redundant', 'まず最初に')[0].hint).toContain('最初に');
  });
});

describe('ら抜き言葉', () => {
  it.each([
    ['朝早く起きれる。', '起きれ'],
    ['ここから富士山が見れる。', '見れ'],
    ['明日は来れない。', '来れ'],
    ['これなら食べれます。', '食べれ'],
    ['その服は着れなかった。', '着れ'],
    ['たべれる', 'たべれ'],
  ])('%s', (text, hit) => {
    expect(hits('raNuki', text)).toEqual([hit]);
  });
  it.each(['見られる', '来られない', '見れば分かる', '入れる', '忘れる', '流れた', '海れる', 'これを見て'])('正しい形・別の語は指摘しない: %s', (text) => {
    expect(hits('raNuki', text)).toEqual([]);
  });
  it('直し方を示す', () => {
    expect(only('raNuki', '見れる')[0].hint).toContain('見られ');
  });
});

describe('文体の混在', () => {
  it('少ない方（だ・である）を指摘', () => {
    const t = '今日は晴れです。明日は雨だ。週末は出かけます。';
    expect(hits('styleMix', t)).toEqual(['だ']);
  });
  it('少ない方（です・ます）を指摘', () => {
    const t = '結果を示す。考察である。課題が残る。ご覧ください。';
    expect(hits('styleMix', t)).toEqual(['ください']);
  });
  it('統一されていれば指摘しない', () => {
    expect(hits('styleMix', '晴れです。行きます。楽しかったです。')).toEqual([]);
  });
  it('会話文だけの文は判定しない', () => {
    expect(hits('styleMix', '晴れです。「行くぞ。」行きます。')).toEqual([]);
  });
  it('判定', () => {
    expect(sentenceStyle('行きます')).toBe('keitai');
    expect(sentenceStyle('重要である')).toBe('joutai');
    expect(sentenceStyle('東京タワー')).toBe(null);
  });
});

describe('全角・半角', () => {
  it('英数字の混在は少ない方を指摘', () => {
    expect(hits('widthMix', 'ABCとＤＥＦと123')).toEqual(['ＤＥＦ']);
    expect(hits('widthMix', 'ＡＢＣとＤＥＦとxyz')).toEqual(['xyz']);
  });
  it('片方だけなら指摘しない', () => {
    expect(hits('widthMix', 'ABC と 123')).toEqual([]);
  });
  it('半角カナ', () => {
    expect(hits('halfKana', 'これはｶﾀｶﾅです')).toEqual(['ｶﾀｶﾅ']);
  });
  it('句読点の混在', () => {
    expect(hits('punctMix', 'これは、テストです．あれは、何。')).toEqual(['．']);
  });
});

describe('空白', () => {
  it('文中の連続した空白', () => {
    expect(hits('doubleSpace', 'あ  い　　う')).toEqual(['  ', '　　']);
  });
  it('行頭の字下げは指摘しない', () => {
    expect(hits('doubleSpace', '　　字下げ\n  英語')).toEqual([]);
  });
  it('行末の空白', () => {
    expect(hits('trailingSpace', 'あいう  \nえお　\nか')).toEqual(['  ', '　']);
  });
});

describe('読点が多い文', () => {
  it('4 つ以上', () => {
    expect(only('manyCommas', 'あ、い、う、え、お。')).toHaveLength(1);
    expect(only('manyCommas', 'あ、い、う、え。')).toHaveLength(0);
  });
});

describe('括弧の対応', () => {
  it('閉じ忘れ', () => {
    expect(hits('bracket', '「こんにちは。と言った。')).toEqual(['「']);
  });
  it('開き忘れ', () => {
    expect(hits('bracket', 'こんにちは」と言った。')).toEqual(['」']);
  });
  it('入れ子は OK', () => {
    expect(hits('bracket', '「彼は『はい』と言った（たぶん）」')).toEqual([]);
  });
  it('箇条書きの「1)」は指摘しない', () => {
    expect(hits('bracket', '1) 最初\n2) 次')).toEqual([]);
  });
  it('食い違い', () => {
    expect(hits('bracket', '「あ（い」')).toEqual(['（']);
  });
});

describe('runChecks / ハイライト', () => {
  it('空なら何も出さない', () => {
    expect(runChecks('   ')).toEqual([]);
  });
  it('ルールを個別にオフにできる', () => {
    const t = 'まず最初に見れる。';
    expect(runChecks(t).map((i) => i.rule).sort()).toEqual(['raNuki', 'redundant']);
    expect(runChecks(t, { enabled: { raNuki: false } }).map((i) => i.rule)).toEqual(['redundant']);
  });
  it('位置順に並ぶ', () => {
    const r = runChecks('見れる。まず最初に。');
    expect(r[0].rule).toBe('raNuki');
    expect(r[1].rule).toBe('redundant');
  });
  it('ハイライトの分割: 元の文字列に戻せて、重なりは短い方を優先', () => {
    const t = `${'あ'.repeat(80)}まず最初に。`;
    const issues = runChecks(t);
    const segs = segmentForHighlight(t, issues);
    expect(segs.map((s) => s.text).join('')).toBe(t);
    const marked = segs.filter((s) => s.issue);
    expect(marked).toHaveLength(1);
    expect(marked[0].text).toBe('まず最初に');
  });
});
