import { describe, expect, it } from 'vitest';
import { UI_EN, UI_JA } from '../src/quizzes/ui';
import { OSHIKATSU_EN } from '../src/quizzes/oshikatsu/en';
import { OSHIKATSU_JA } from '../src/quizzes/oshikatsu/ja';
import { switchLangPath } from '../src/components/LangSwitch';
import { parseRoute } from '../src/lib/route';
import { renderTypeHtml } from '../src/lib/ogp';
import { buildStaticPages } from '../src/lib/staticPages';

describe('英語版', () => {
  it('辞書のキー集合が日本語と英語で一致', () => {
    expect(Object.keys(UI_EN).sort()).toEqual(Object.keys(UI_JA).sort());
  });

  it('タイプ ID・質問数・成分・相性のキーが一致', () => {
    expect(OSHIKATSU_EN.types.map((t) => t.id)).toEqual(OSHIKATSU_JA.types.map((t) => t.id));
    expect(OSHIKATSU_EN.questions).toHaveLength(OSHIKATSU_JA.questions.length);
    expect(OSHIKATSU_EN.elements.map((e) => [e.key, e.color])).toEqual(OSHIKATSU_JA.elements.map((e) => [e.key, e.color]));
    expect(Object.keys(OSHIKATSU_EN.pairActivities).sort()).toEqual(Object.keys(OSHIKATSU_JA.pairActivities).sort());
    OSHIKATSU_EN.questions.forEach((q, i) => expect(q.choices.map((c) => c.el)).toEqual(OSHIKATSU_JA.questions[i].choices.map((c) => c.el)));
    OSHIKATSU_EN.types.forEach((t, i) => {
      const j = OSHIKATSU_JA.types[i];
      expect([t.main, t.sub, t.best, t.spark, t.twemoji]).toEqual([j.main, j.sub, j.best, j.spark, j.twemoji]);
    });
  });

  it('名称は計画書の表どおり', () => {
    expect(OSHIKATSU_EN.title).toBe('Fandom Critter Quiz');
    expect(OSHIKATSU_EN.tagline).toBe('What kind of fan creature are you?');
    expect(OSHIKATSU_EN.hashtag).toBe('FandomCritterQuiz');
    expect(OSHIKATSU_EN.elements.map((e) => e.name)).toEqual(['Go', 'Shout', 'Dig', 'Collect']);
    expect(OSHIKATSU_EN.types.map((t) => t.name)).toEqual([
      'Live-Report Parrot', 'Pilgrim Camel', 'Merch-Dash Squirrel', 'Bring-a-Friend Dolphin', 'Slide-Deck Owl', 'Sharing Penguin',
      'Fact-Check Fox', 'Midnight Theory Bat', 'Archive Badger', 'Full-Armor Peacock', 'Show-and-Tell Otter', 'Shrine-Builder Beaver',
    ]);
  });

  it('英語の文言に日本語が混ざっていない', () => {
    const { ui, ...rest } = OSHIKATSU_EN;
    const json = JSON.stringify({ ...rest, ui: { ...ui, formatDate: null } });
    expect(json.match(/[぀-ヿ一-鿿]/g)).toBeNull();
  });

  it('ルート・言語の切り替えパス', () => {
    expect(parseRoute('/en/')).toEqual({ name: 'top', lang: 'en' });
    expect(parseRoute('/en/t/go-say/')).toEqual({ name: 'type', id: 'go-say', lang: 'en' });
    expect(parseRoute('/en/terms/')).toEqual({ name: 'notfound', lang: 'en' });
    expect(switchLangPath('/t/go-say/', '/', 'ja', 'en')).toBe('/en/t/go-say/');
    expect(switchLangPath('/en/pair/go-say_buy-dig/', '/', 'en', 'ja')).toBe('/pair/go-say_buy-dig/');
    expect(switchLangPath('/terms/', '/', 'ja', 'en')).toBe('/en/');
    expect(switchLangPath('/shindan/en/', '/shindan/', 'en', 'ja')).toBe('/shindan/');
  });

  it('英語のタイプページ: lang・og:image・hreflang', () => {
    const tpl = '<html lang="ja"><head><title>x</title><!--SHINDAN_META--></head></html>';
    const html = renderTypeHtml(tpl, OSHIKATSU_EN.types[0], 'https://e.test/', OSHIKATSU_EN);
    expect(html).toContain('<html lang="en"');
    expect(html).toContain('<title>Live-Report Parrot: Traits and Relatable Moments | Fandom Critter Quiz</title>');
    expect(html).toContain('content="https://e.test/og/en/go-say.png"');
    const { files } = buildStaticPages(tpl, 'https://e.test/');
    expect(files['en/t/go-say/index.html']).toContain('<link rel="alternate" hreflang="ja" href="https://e.test/t/go-say/" />');
    expect(files['t/go-say/index.html']).toContain('<link rel="alternate" hreflang="en" href="https://e.test/en/t/go-say/" />');
    expect(files['t/go-say/index.html']).toContain('<link rel="alternate" hreflang="x-default" href="https://e.test/t/go-say/" />');
    expect(files['sitemap.xml']).toContain('hreflang="en" href="https://e.test/en/types/"');
    expect(files['en/terms/index.html']).toBeUndefined();
  });
});

describe('ブラウザ側の診断一覧', () => {
  it('src/quizzes/index.ts の QUIZZES と同じ組が登録されている', async () => {
    const { QUIZZES } = await import('../src/quizzes');
    const { QUIZ_LOADERS, loadQuiz } = await import('../src/quizzes/client');
    expect(QUIZ_LOADERS.map((q) => `${q.slug}:${q.locale}`)).toEqual(QUIZZES.map((q) => `${q.slug}:${q.locale}`));
    for (const q of QUIZZES) expect(await loadQuiz(q.slug, q.locale)).toBe(q);
  });
});
