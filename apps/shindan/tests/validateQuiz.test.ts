import { describe, expect, it } from 'vitest';
import { validateQuiz } from '../src/quizzes/validate';
import { QUIZZES, quizPrefix } from '../src/quizzes';
import type { QuizDefinition } from '../src/quizzes/types';
import { scoreWith } from '../src/lib/scoring';
import { makeEnv } from '../src/lib/quizEnv';
import { parseRoute } from '../src/lib/route';
import { buildStaticPages } from '../src/lib/staticPages';
import { MINI_QUIZ } from './fixtures/miniQuiz';

const clone = (d: QuizDefinition): QuizDefinition => ({ ...structuredClone({ ...d, ui: undefined }), ui: d.ui }) as QuizDefinition;

describe('validateQuiz: 登録されている全診断', () => {
  for (const def of QUIZZES) {
    it(`${def.slug}/${def.locale} が合格`, () => {
      expect(validateQuiz(def)).toEqual([]);
    });
  }
  it('テスト用の miniQuiz も合格', () => {
    expect(validateQuiz(MINI_QUIZ)).toEqual([]);
  });
});

describe('validateQuiz: わざと壊した定義', () => {
  it('選択肢が全成分に 1 つずつでない', () => {
    const d = clone(MINI_QUIZ);
    d.questions[2].choices[1].el = 'red';
    expect(validateQuiz(d).join()).toMatch(/Q3: 選択肢/);
  });
  it('タイプが足りない', () => {
    const d = clone(MINI_QUIZ);
    d.types.pop();
    expect(validateQuiz(d).join()).toMatch(/全組み合わせ/);
  });
  it('best が鏡でない', () => {
    const d = clone(MINI_QUIZ);
    d.types[0].best = d.types[1].id;
    expect(validateQuiz(d).join()).toMatch(/best が鏡タイプでない/);
  });
  it('spark が実在しない・自分と同じ', () => {
    const d = clone(MINI_QUIZ);
    d.types[0].spark = 'nope-nope';
    d.types[1].spark = d.types[1].id;
    const e = validateQuiz(d).join();
    expect(e).toMatch(/spark が実在しない/);
    expect(e).toMatch(/spark が自分か best と同じ/);
  });
  it('空文字', () => {
    const d = clone(MINI_QUIZ);
    d.types[0].advice = ' ';
    expect(validateQuiz(d).join()).toMatch(/advice が空/);
  });
  it('質問数が成分数より少ない・成分が 2 つ', () => {
    const d = clone(MINI_QUIZ);
    d.questions = d.questions.slice(0, 2);
    expect(validateQuiz(d).join()).toMatch(/質問数/);
    const d2 = clone(MINI_QUIZ);
    d2.elements = d2.elements.slice(0, 2);
    expect(validateQuiz(d2).join()).toMatch(/成分は 3 つ以上/);
  });
  it('相性のおすすめが足りない', () => {
    const d = clone(MINI_QUIZ);
    delete d.pairActivities['blue|green'];
    expect(validateQuiz(d).join()).toMatch(/blue\|green/);
  });
});

describe('別の定義（miniQuiz）でも動く', () => {
  const keys = MINI_QUIZ.elements.map((e) => e.key);
  it('採点: 6 問・3 成分、6 タイプすべてに到達', () => {
    const reached = new Set<string>();
    for (const m of keys)
      for (const s of keys) {
        if (m === s) continue;
        const r = scoreWith(keys, [m, m, m, m, s, s], 6);
        expect(r.typeId).toBe(`${m}-${s}`);
        reached.add(r.typeId);
      }
    expect(reached.size).toBe(6);
    // 全部同じ → サブは並び順で決まる
    expect(scoreWith(keys, Array(6).fill('green'), 6).typeId).toBe('green-red');
    expect(() => scoreWith(keys, ['red'], 6)).toThrow();
  });

  it('ルート・パス: /q/mini/ 配下', () => {
    const env = makeEnv(MINI_QUIZ, '/');
    expect(quizPrefix(MINI_QUIZ)).toBe('q/mini/');
    expect(env.path.type('red-blue')).toBe('/q/mini/t/red-blue/');
    expect(env.path.types()).toBe('/q/mini/types/');
    expect(env.storageKey('last')).toBe('shindan:mini:last');
    expect(parseRoute('/q/mini/t/red-blue/')).toEqual({ name: 'type', id: 'red-blue', quiz: 'mini' });
    expect(parseRoute('/q/mini/')).toEqual({ name: 'top', quiz: 'mini' });
    expect(parseRoute('/en/q/mini/types/')).toEqual({ name: 'types', lang: 'en', quiz: 'mini' });
  });

  it('静的ページ出力', () => {
    const tpl = '<html lang="ja"><head><title>x</title><!--SHINDAN_META--></head><body></body></html>';
    const { files } = buildStaticPages(tpl, 'https://example.com/', {}, [MINI_QUIZ]);
    expect(Object.keys(files)).toContain('q/mini/t/red-blue/index.html');
    expect(Object.keys(files)).toContain('q/mini/index.html');
    expect(files['q/mini/t/red-blue/index.html']).toContain('<meta property="og:image" content="https://example.com/og/q/mini/red-blue.png" />');
    expect(files['q/mini/t/red-blue/index.html']).toContain('<title>あかあおねこの特徴とあるある｜ミニ診断</title>');
  });
});
