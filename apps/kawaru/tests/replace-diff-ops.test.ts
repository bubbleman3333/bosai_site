import { describe, expect, it } from 'vitest';
import { diffStats, diffText, myers, sideA, sideB } from '../src/lib/diff.ts';
import { OPS, OP_MAP, newStep, runSteps, sanitizeStep } from '../src/lib/ops.ts';
import { applyRules, buildRegex, emptyRule, riskyReason, rulesFromTable, unescapeSimple, type Rule } from '../src/lib/replace.ts';

const rule = (r: Partial<Rule>): Rule => ({ ...emptyRule(), ...r });

describe('一括置換', () => {
  it('複数のルールを上から順に（ふつうの文字）', () => {
    const r = applyRules('(株)山田 御中 (株)', [rule({ from: '(株)', to: '株式会社' }), rule({ from: '株式会社山田', to: '山田商事' })]);
    expect(r.text).toBe('山田商事 御中 株式会社');
    expect(r.counts).toEqual([2, 1]);
  });
  it('$ や正規表現の記号（- / も）もふつうの文字として扱う', () => {
    expect(applyRules('2026-12-01 a/b (x)', [rule({ from: '-', to: '/' }), rule({ from: '/', to: '|' }), rule({ from: '(x)', to: '[y]' })]).text).toBe('2026|12|01 a|b [y]');
    expect(applyRules('a.b.c $1', [rule({ from: '.', to: '$&' }), rule({ from: '$1', to: '$$' })]).text).toBe('a$&b$&c $$');
  });
  it('大文字小文字を区別しない・オフのルール・空のルールは飛ばす', () => {
    const r = applyRules('Apple APPLE apple', [rule({ from: 'apple', to: 'りんご', ignoreCase: true }), rule({ from: 'りんご', to: 'x', on: false }), rule({ from: '', to: 'y' })]);
    expect(r.text).toBe('りんご りんご りんご');
    expect(r.counts).toEqual([3, 0, 0]);
  });
  it('\\n で改行に・\\t でタブに（オフならそのまま）', () => {
    expect(applyRules('a、b、c', [rule({ from: '、', to: '\\n' })]).text).toBe('a\nb\nc');
    expect(applyRules('a\nb', [rule({ from: '\\n', to: ',' })]).text).toBe('a,b');
    expect(applyRules('a、b', [rule({ from: '、', to: '\\n' })], { escapes: false }).text).toBe('a\\nb');
    expect(unescapeSimple('\\\\n')).toBe('\\n');
  });
  it('正規表現: グループ・名前つきグループ・$&・Unicode', () => {
    const r = applyRules('2026-12-01 と 2027-01-15', [rule({ from: '(\\d{4})-(\\d{2})-(\\d{2})', to: '$1年$2月$3日', regex: true })]);
    expect(r.text).toBe('2026年12月01日 と 2027年01月15日');
    expect(applyRules('山田太郎', [rule({ from: '(?<sei>山田)(?<mei>太郎)', to: '$<mei> $<sei>', regex: true })]).text).toBe('太郎 山田');
    expect(applyRules('😀a😀', [rule({ from: '.', to: '[$&]', regex: true })]).text).toBe('[😀][a][😀]');
    expect(applyRules('abc', [rule({ from: 'b', to: '$9$', regex: true })]).text).toBe('a$9$c');
  });
  it('正規表現の書き間違いは理由を出して、ほかのルールは続ける', () => {
    const r = applyRules('abc', [rule({ from: '(', to: 'x', regex: true }), rule({ from: 'a', to: 'A' })]);
    expect(r.text).toBe('Abc');
    expect(r.errors[0]).toMatch(/正しくありません/);
    expect(r.errors[1]).toBeNull();
  });
  it('極端に遅くなる書き方は実行しない（ReDoS 対策）', () => {
    for (const p of ['(a+)+$', '(a*)*b', '(\\w+\\s?)*$', '(a|aa)+', '(.*a){2,}', '((ab)+)+', '(a+){3,}']) {
      expect(riskyReason(p), p).not.toBeNull();
      expect(buildRegex(p, false).ok).toBe(false);
    }
    expect(riskyReason('(\\w)\\1+')).not.toBeNull();
    expect(riskyReason('x'.repeat(501))).not.toBeNull();
    // 実行しても固まらない（すぐ返る）
    const t0 = Date.now();
    const r = applyRules('a'.repeat(5000) + '!', [rule({ from: '(a+)+$', to: '', regex: true })]);
    expect(Date.now() - t0).toBeLessThan(500);
    expect(r.errors[0]).toMatch(/遅く/);
  });
  it('ふつうの正規表現は使える', () => {
    for (const p of ['\\d+', '[ぁ-ん]+', '^\\s+|\\s+$', '(?:株式会社|有限会社)', 'colou?r', '(\\d{3})-(\\d{4})', '[\\[\\]()+*]+', '\\(a+\\)+']) {
      expect(riskyReason(p), p).toBeNull();
      expect(buildRegex(p, false).ok, p).toBe(true);
    }
  });
  it('置換の回数には上限がある', () => {
    const r = applyRules('a'.repeat(200_010), [rule({ from: 'a', to: 'b' })]);
    expect(r.counts[0]).toBe(200_000);
    expect(r.errors[0]).toMatch(/止めました/);
    expect(r.text.startsWith('b'.repeat(200_000))).toBe(true);
  });
  it('CSV・TSV からルールを読む', () => {
    expect(rulesFromTable('(株),株式会社\n下さい\tください\n\n消す').map((r) => [r.from, r.to])).toEqual([
      ['(株)', '株式会社'],
      ['下さい', 'ください'],
      ['消す', ''],
    ]);
  });
});

describe('差分', () => {
  it('Myers: 最短の編集', () => {
    expect(myers([...'abc'], [...'abc'])).toEqual(['eq', 'eq', 'eq']);
    expect(myers([...'abc'], [...'axc'])!.filter((x) => x !== 'eq')).toHaveLength(2);
    expect(myers([], [...'ab'])).toEqual(['ins', 'ins']);
    expect(myers([...'ab'], [])).toEqual(['del', 'del']);
  });
  it('足しあわせると変換前と変換後に戻る（行・文字・絵文字・結合文字）', () => {
    const cases: [string, string][] = [
      ['ＡＢＣ\u3000１２３\nｶﾀｶﾅ', 'ABC 123\nカタカナ'],
      ['a\nb\nc\n', 'a\nB\nc'],
      ['', 'new'],
      ['old', ''],
      ['👨‍👩‍👧か\u3099', '👨‍👩‍👦が'],
      ['同じ', '同じ'],
      ['1\n2\n3\n4\n5', '1\n3\n4\n5\n6'],
    ];
    for (const [a, b] of cases) {
      const d = diffText(a, b);
      expect(sideA(d.segs)).toBe(a);
      expect(sideB(d.segs)).toBe(b);
    }
  });
  it('変わった文字だけに印がつく', () => {
    const d = diffText('今日は晴れ', '今日は雨');
    expect(d.segs).toEqual([
      { t: 'eq', s: '今日は' },
      { t: 'del', s: '晴れ' },
      { t: 'ins', s: '雨' },
    ]);
    expect(diffStats(d.segs)).toEqual({ ins: 1, del: 2 });
  });
  it('長い文章でもすぐ終わる', () => {
    const a = Array.from({ length: 3000 }, (_, i) => `行 ${i} の文章です`).join('\n');
    const b = a.replace(/文章/g, '文');
    const t0 = Date.now();
    const d = diffText(a, b);
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(sideB(d.segs)).toBe(b);
  });
});

describe('変換の一覧とレシピ', () => {
  it('id が重ならず、どれも例文で動き、例文が変わる（エラーなし）', () => {
    expect(new Set(OPS.map((o) => o.id)).size).toBe(OPS.length);
    expect(OPS.length).toBeGreaterThanOrEqual(40);
    for (const op of OPS) {
      const r = runSteps(op.sample, [newStep(op.id)]);
      expect(r.results[0].out.error, op.id).toBeUndefined();
      expect(r.text, op.id).not.toBe(op.sample);
    }
  });
  it('どの変換も空文字で落ちない', () => {
    for (const op of OPS) expect(() => runSteps('', [newStep(op.id)]), op.id).not.toThrow();
  });
  it('レシピは上から順に当て、改行は LF にそろえる', () => {
    const r = runSteps('ＡＢＣ\r\nａｂｃ\r\nＡＢＣ', [newStep('hankaku'), newStep('lower'), newStep('dedupe')]);
    expect(r.text).toBe('abc');
    expect(r.results).toHaveLength(3);
    expect(r.results[2].out.note).toMatch(/2 行/);
  });
  it('保存されていた値を検証する（壊れた値・知らない値は既定値に）', () => {
    expect(sanitizeStep({ op: 'nope' })).toBeNull();
    expect(sanitizeStep('x')).toBeNull();
    const s = sanitizeStep({ op: 'wrap', p: { width: 99999, kinsoku: 'yes' } })!;
    expect(s.p.width).toBe(1000);
    expect(s.p.kinsoku).toBe(true);
    const r = sanitizeStep({ op: 'replace', p: { rules: [{ from: 'a', to: 'b', regex: 1 }, { bad: 1 }, null] } })!;
    expect(r.p.rules).toEqual([{ from: 'a', to: 'b', regex: true, ignoreCase: false, on: true }]);
    const sel = sanitizeStep({ op: 'sort', p: { mode: 'evil' } })!;
    expect(sel.p.mode).toBe('aiueo');
  });
  it('変換の例: よく使う組み合わせ', () => {
    const steps = [newStep('hankaku'), newStep('spaces'), newStep('empty-lines')];
    steps[0].p.kana = false;
    expect(runSteps('ＴＥＬ：０３－１２３４\n\n\u3000ｶﾅ\u3000', steps).text).toBe('TEL:03-1234\nｶﾅ');
    expect(OP_MAP.get('mojibake')!.run('縺薙ｓ縺ｫ縺｡縺ｯ', { pattern: 'auto' }).text).toBe('こんにちは');
  });
});
