import type { QuizDefinition, TypeDef } from '../../src/quizzes/types';
import { UI_JA } from '../../src/quizzes/ui';

/** テスト用の小さな診断: 成分 3 つ・質問 6 問・タイプ 6 種 */
const keys = ['red', 'blue', 'green'] as const;
const names: Record<string, string> = { red: 'あか', blue: 'あお', green: 'みどり' };

const types: TypeDef[] = keys.flatMap((m) =>
  keys
    .filter((s) => s !== m)
    .map((s) => {
      const others = keys.filter((k) => k !== m && k !== s);
      return {
        id: `${m}-${s}`,
        main: m,
        sub: s,
        name: `${names[m]}${names[s]}ねこ`,
        emoji: '🐱',
        twemoji: '1f431',
        catch: `${names[m]}と${names[s]}`,
        description: 'テスト用の説明。',
        aruaru: ['あるある1', 'あるある2', 'あるある3'],
        aruaruMore: ['あるある4', 'あるある5'],
        strength: '強み',
        caution: '注意',
        advice: 'アドバイス',
        best: `${s}-${m}`,
        spark: `${m}-${others[0]}` === `${m}-${s}` ? `${s}-${others[0]}` : `${m}-${others[0]}`,
        sparkReason: '刺激',
        affiliate: ['A', 'B', 'C'],
      } satisfies TypeDef;
    }),
);

export const MINI_QUIZ: QuizDefinition = {
  slug: 'mini',
  locale: 'ja',
  title: 'ミニ診断',
  tagline: 'テスト用',
  hashtag: 'ミニ診断',
  meta: '6 問・全 6 タイプ',
  elements: keys.map((k, i) => ({ key: k, name: names[k], meaning: `${names[k]}の意味`, color: ['#FF6B6B', '#5EE6C5', '#8B5CF6'][i] })),
  questions: Array.from({ length: 6 }, (_, i) => ({
    no: i + 1,
    text: `質問${i + 1}`,
    choices: keys.map((k) => ({ el: k, text: `${names[k]}を選ぶ${i + 1}` })),
  })),
  types,
  bestReason: '鏡の関係',
  pairRules: {
    twin: { label: 'ふたご', percent: 88, text: 't' },
    best: { label: '相棒', percent: 100, text: 't' },
    spark: { label: '刺激', percent: 95, text: 't' },
    sameMain: { label: '同じ', percent: 85, text: 't' },
    mentor: { label: '先生', percent: 82, text: 't' },
    sameSub: { label: 'かくれ', percent: 78, text: 't' },
    opposite: { label: '正反対', percent: 72, text: 't' },
  },
  pairActivities: {
    'red|red': 'a', 'red|blue': 'b', 'red|green': 'c', 'blue|blue': 'd', 'blue|green': 'e', 'green|green': 'f',
  },
  filePrefix: 'mini',
  ui: UI_JA,
};
