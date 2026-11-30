import { describe, expect, it } from 'vitest';
import type { FontKey } from '../src/core/fonts';
import { ApiError } from '../src/core/errors';
import { SIZES, parseParams } from '../src/core/params';
import { layout } from '../src/core/render';
import { TEMPLATES, templateIds } from '../src/core/templates';
import { kinsoku, typeset, type TextBox } from '../src/core/typeset';
import { graphemes } from '../src/core/typeset/normalize';
import { TITLES } from './fixtures/titles';
import { fonts, kinsokuViolations } from './helpers';

const m = fonts.measurer('sans', 700);
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof ApiError ? e.code : String(e);
  }
  return 'ok';
};
const P = (q: Record<string, string>) => parseParams(q, templateIds());

describe('境界値: 入力', () => {
  it('文字数 1 / 200 / 201', () => {
    expect(code(() => P({ title: 'あ' }))).toBe('ok');
    expect(code(() => P({ title: 'あ'.repeat(200) }))).toBe('ok');
    expect(code(() => P({ title: 'あ'.repeat(201) }))).toBe('param_too_long');
    // 書記素単位（結合文字・サロゲートペアも 1 文字）
    expect(code(() => P({ title: '𠮷'.repeat(200) }))).toBe('ok');
    expect(code(() => P({ title: 'が'.repeat(200) }))).toBe('ok');
  });

  it('改行 0〜3 個は OK、4 個目以降は invalid_param', () => {
    for (let n = 0; n <= 3; n++) expect(code(() => P({ title: Array(n + 1).fill('行').join('\n') }))).toBe('ok');
    expect(code(() => P({ title: '1\n2\n3\n4\n5' }))).toBe('invalid_param');
    // 連続改行は 1 つに詰めてから数える
    expect(code(() => P({ title: '1\n\n\n\n2' }))).toBe('ok');
  });

  it('空白のみ・絵文字のみ・制御文字のみは title_required', () => {
    for (const t of ['   ', '　　', '🎉🎉', '👨‍👩‍👧', '\u0007\u0008', '\n\n']) {
      expect(code(() => P({ title: t })), JSON.stringify(t)).toBe('title_required');
    }
  });
});

describe('境界値: 組版', () => {
  const fixed = (chars: number, extra: Partial<TextBox> = {}): TextBox => ({
    width: chars * 40 * 1.01 + 0.01,
    height: 1000,
    maxFontSize: 40,
    minFontSize: 40,
    maxLines: 10,
    lineHeight: 1.3,
    balance: false,
    ...extra,
  });

  it('ちょうど枠幅の N 文字は 1 行、N+1 文字で 2 行になる', () => {
    for (const n of [5, 10, 20]) {
      expect(typeset('あ'.repeat(n), fixed(n), m).lines.length).toBe(1);
      expect(typeset('あ'.repeat(n + 1), fixed(n), m).lines.length).toBe(2);
    }
  });

  it('自動縮小: N 文字で最大サイズ、N+1 文字でサイズが下がる', () => {
    const box: TextBox = { width: 10 * 60 * 1.01 + 0.01, height: 100, maxFontSize: 60, minFontSize: 20, maxLines: 1, lineHeight: 1.3 };
    expect(typeset('あ'.repeat(10), box, m).fontSize).toBe(60);
    expect(typeset('あ'.repeat(11), box, m).fontSize).toBeLessThan(60);
  });

  it('maxLines ちょうどは収まり、+1 行ぶんで縮小（最小でも無理なら切り詰め）', () => {
    const box = fixed(10, { maxLines: 3, minFontSize: 40 });
    const a = typeset('あ'.repeat(30), box, m);
    expect(a.lines.length).toBe(3);
    expect(a.truncated).toBe(false);
    const b = typeset('あ'.repeat(31), box, m);
    expect(b.truncated).toBe(true);
    expect(b.lines.length).toBe(3);
    const c = typeset('あ'.repeat(31), { ...box, minFontSize: 30 }, m);
    expect(c.truncated).toBe(false);
    expect(c.fontSize).toBeLessThan(40);
  });

  it('切り詰め時、「…」の直前は行末禁則文字・空白でない', () => {
    const box = fixed(8, { maxLines: 2 });
    for (const t of ['あいうえおかき「くけこさしすせそたちつてと', 'あいうえおかきく けこさしすせそたちつてとなにぬね', 'あいうえおかき（くけこ）さしすせそたちつてと「なに」']) {
      const r = typeset(t, box, m);
      expect(r.truncated).toBe(true);
      const last = graphemes(r.lines[r.lines.length - 1]);
      expect(last[last.length - 1]).toBe('…');
      const before = last[last.length - 2];
      expect(before === ' ' || kinsoku.isLineEndForbidden(before), r.lines.join('|')).toBe(false);
      for (const w of r.widths) expect(w).toBeLessThanOrEqual(box.width);
    }
  });

  it('禁則文字の連続・禁則文字だけの文字列', () => {
    for (const t of ['あいうえお」」。かきくけこさしすせそ', 'あいうえお（（「かきくけこ」））さしすせそ', '、。、。、。、。、。、。、。', '「', '。', 'ーーーーーーーーーーーーーー']) {
      for (const n of [3, 5, 7]) {
        const r = typeset(t, fixed(n), m);
        expect(r.lines.join(''), t).toBe(t.replace(/ /g, ''));
        // 禁則で結合したまとまりが枠幅より長い場合（幅 3 など）や、禁則文字だけの入力は違反が避けられない。
        // その場合でも幅超過は起こさない（下で確認）
        const allForbidden = [...t].every((c) => kinsoku.isLineStartForbidden(c) || kinsoku.isLineEndForbidden(c));
        if (n >= 5 && !allForbidden) expect(kinsokuViolations(r.lines), `${t} @${n}: ${r.lines.join('|')}`).toEqual([]);
        for (const w of r.widths) expect(w).toBeLessThanOrEqual(fixed(n).width + 1e-6);
      }
    }
  });

  it('1 トークンが枠幅超（長い英単語・数字・URL）でも枠内', () => {
    for (const t of ['Supercalifragilisticexpialidocious', '12345678901234567890', TITLES.url, 'Pneumonoultramicroscopicsilicovolcanoconiosis を調べた']) {
      const r = typeset(t, fixed(8), m);
      for (const w of r.widths) expect(w, `${t}: ${r.lines.join('|')}`).toBeLessThanOrEqual(fixed(8).width + 1e-6);
      expect(r.lines.join('').replace(/ /g, '')).toBe(t.replace(/ /g, ''));
    }
  });

  it('全角英数・半角カナ・結合文字・異体字セレクタ・サロゲートペア・ZWJ 絵文字で例外なし', () => {
    const cases = ['ＡＢＣ１２３の全角英数', 'ﾊﾝｶｸｶﾞﾅのテスト', 'がぎぐ', '葛\u{E0100}城市', '𠮷野家と𩸽', '家族👨‍👩‍👧で旅行🇯🇵'];
    for (const t of cases) {
      const r = typeset(t, fixed(6), m);
      expect(r.lines.length, t).toBeGreaterThan(0);
      for (const w of r.widths) expect(w).toBeLessThanOrEqual(fixed(6).width + 1e-6);
    }
    expect(typeset('が', fixed(6), m).lines).toEqual(['が']);
  });

  it('全テンプレ × 全 size × 全 font で幅超過 0・高さ超過 0', () => {
    const fontsList: FontKey[] = ['sans', 'serif', 'rounded'];
    for (const t of TEMPLATES) {
      for (const size of Object.keys(SIZES)) {
        for (const font of fontsList) {
          for (const title of [TITLES.short, TITLES.t120, TITLES.t200, TITLES.url, TITLES.next]) {
            const { ctx } = layout(P({ template: t.id, size, font, title, subtitle: TITLES.weather, site: 's', tag: 'a' }), fonts);
            const b = t.layout({ canvas: ctx.canvas, present: ctx.present, r: ctx.r }).title;
            const label = `${t.id}/${size}/${font}`;
            for (const w of ctx.title.widths) expect(w, label).toBeLessThanOrEqual(b.width);
            expect(ctx.title.lines.length * ctx.title.fontSize * ctx.title.lineHeight, label).toBeLessThanOrEqual(b.height + 1e-6);
            if (ctx.subtitle) for (const w of ctx.subtitle.widths) expect(w, label).toBeLessThanOrEqual(b.width);
          }
        }
      }
    }
  });

  it('balance: 2〜4 行で最短行が最長行の 35% を下回らない（代表 20 本）', () => {
    const texts = [
      'Next.js 15 と React Server Components で作るブログ',
      '今日は良い天気です。明日も晴れるでしょう。',
      '個人開発で月収10万円を目指すために本当に必要だったこと',
      'TypeScript の型パズルを解きながら学ぶ、実践的な設計の考え方',
      '「檸檬」と「薔薇」――日本語の文字組みを、ちゃんと美しく',
      'エンジニアのための確定申告ガイド 2026年版',
      '小さなチームで大きな成果を出すためのドキュメント文化',
      'はじめての Rust：所有権と借用を図で理解する',
      '地方移住して 3 年、フルリモートで働いてわかったこと',
      'デザインシステムを導入して半年、何が変わったか',
      'SQLite は本番で使えるのか？ 実例とベンチマーク',
      '朝 5 時に起きる生活を 100 日続けてみた結果',
      'Web アクセシビリティの基本：まずはここから始めよう',
      '新卒エンジニアに伝えたい、コードレビューの心得',
      'Kubernetes を使わずに小さく始めるコンテナ運用',
      '読みやすい文章を書くための 7 つのチェックリスト',
      '週末だけで作ったサービスが 1 万ユーザーに届くまで',
      'CSS の新機能で、もう JavaScript はいらないかもしれない',
      '日本語の OGP 画像をきれいに作る方法を本気で考えた',
      '育児と仕事を両立するエンジニアの 1 日のスケジュール',
    ];
    const box: TextBox = { width: 1040, height: 400, maxFontSize: 76, minFontSize: 36, maxLines: 4, lineHeight: 1.35 };
    for (const t of texts) {
      for (const w of [1040, 800, 600]) {
        const r = typeset(t, { ...box, width: w }, m);
        if (r.lines.length < 2 || r.truncated) continue;
        const min = Math.min(...r.widths);
        const max = Math.max(...r.widths);
        expect(min / max, `${t} @${w}: ${r.lines.join('|')}`).toBeGreaterThanOrEqual(0.35);
      }
    }
  });
});
