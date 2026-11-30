import { describe, expect, it } from 'vitest';
import { parseParams } from '../src/core/params';
import { layout } from '../src/core/render';
import { TEMPLATES, templateIds } from '../src/core/templates';
import { NUMERIC_TITLES, TITLES } from './fixtures/titles';
import { fonts } from './helpers';
import { compareSnapshot, renderHalf } from './snapshot-helpers';

const FULL = {
  subtitle: '禁則処理・文節改行・自動縮小を URL ひとつで。',
  site: 'kumihan.dev',
  author: '山田 太郎',
  date: '2026年11月30日',
  tag: 'Next.js,組版',
};

/** 画像スナップショット（約 20 枚、600px 幅） */
export const IMAGE_CASES: Array<{ name: string; q: Record<string, string>; watermark?: boolean }> = [
  ...TEMPLATES.flatMap((t) => [
    { name: `${t.id}-short`, q: { template: t.id, title: 'こんにちは、世界' } },
    { name: `${t.id}-long`, q: { template: t.id, title: TITLES.t120, ...FULL } },
  ]),
  { name: 'blog-twitter', q: { template: 'blog', size: 'twitter', title: TITLES.next, ...FULL } },
  { name: 'blog-square', q: { template: 'blog', size: 'square', title: TITLES.next, ...FULL } },
  { name: 'blog-light', q: { template: 'blog', theme: 'light', title: NUMERIC_TITLES[0], ...FULL } },
  { name: 'paper-dark', q: { template: 'paper', theme: 'dark', title: NUMERIC_TITLES[2], ...FULL } },
  { name: 'blog-palette-ai', q: { template: 'blog', palette: 'ai', title: NUMERIC_TITLES[3], ...FULL } },
  { name: 'paper-sakura-bg2', q: { template: 'paper', palette: 'sakura', bg2: 'f7d6e0', title: '桜の季節に読みたい、やさしい日本語の本 10 選', ...FULL } },
  { name: 'minimal-watermark', q: { template: 'minimal', title: NUMERIC_TITLES[5] }, watermark: true },
];

describe('画像スナップショット（ピクセル差分 0.5% 以下）', () => {
  for (const c of IMAGE_CASES) {
    it(c.name, async () => {
      const r = compareSnapshot(c.name, await renderHalf(c.q, c.watermark));
      expect(r.status === 'match' || r.status === 'updated', `${c.name}: ${r.status} (${(r.ratio * 100).toFixed(2)}%) → test/__diff__/ を確認`).toBe(true);
    });
  }
});

describe('構造スナップショット（組版結果）', () => {
  const texts = [
    ...NUMERIC_TITLES,
    TITLES.short,
    TITLES.next,
    TITLES.money,
    TITLES.weather,
    TITLES.t120,
    TITLES.t200,
    TITLES.url,
    '「檸檬」と「薔薇」――憂鬱な午後に、ファッションチェックをしよう！（2026年版）',
    'Web アクセシビリティの基本：まずはここから始めよう',
    'TypeScript の型パズルを解きながら学ぶ、実践的な設計の考え方',
    'はじめての Rust：所有権と借用を図で理解する',
    '一行目\n二行目\n三行目',
    '週末だけで作ったサービスが 1 万ユーザーに届くまで',
    'SQLite は本番で使えるのか？ 実例とベンチマーク',
    '読みやすい文章を書くための 7 つのチェックリスト',
    'エンジニアのための確定申告ガイド 2026年版',
    'CSS の新機能で、もう JavaScript はいらないかもしれない',
    '地方移住して 3 年、フルリモートで働いてわかったこと',
    '新卒エンジニアに伝えたい、コードレビューの心得',
    '小さなチームで大きな成果を出すためのドキュメント文化',
  ];
  it('代表 30 文言 × blog/paper/news の lines と fontSize', () => {
    expect(texts.length).toBe(30);
    const out: Record<string, unknown> = {};
    for (const t of texts) {
      for (const template of ['blog', 'paper', 'news']) {
        const { ctx } = layout(parseParams({ template, title: t }, templateIds()), fonts);
        out[`${template}: ${t.slice(0, 24)}`] = { fontSize: ctx.title.fontSize, lines: ctx.title.lines };
      }
    }
    expect(out).toMatchSnapshot();
  });
});
