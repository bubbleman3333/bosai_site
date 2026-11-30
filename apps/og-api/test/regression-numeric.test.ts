import { describe, expect, it } from 'vitest';
import type { FontKey } from '../src/core/fonts';
import { SIZES } from '../src/core/params';
import { TEMPLATES } from '../src/core/templates';
import { typeset, type TextBox } from '../src/core/typeset';
import { graphemes, normalizeText } from '../src/core/typeset/normalize';
import { WORDS } from './fixtures/titles';
import { breakPositions, breaksInsideNoBreakSpan, fonts, kinsokuViolations, makeApp, q } from './helpers';

export const NUMERIC_TITLES = [
  '個人開発で月収10万円を目指すために本当に必要だったこと',
  '売上が前年比120%になった3つの理由',
  '2026年11月30日に開催する第3回オンライン勉強会のお知らせ',
  'フォロワー1万人までにやった100個のこと',
  '年収1,200万円のエンジニアが毎朝5時間かけて続けていること',
  '開発期間3ヶ月・費用50万円以下で作ったサービスが月間10万PVになるまで',
  '数十万円かかると思っていた開発が3日間で終わった話',
  'Next.js 15とReact 19で作る、表示速度0.8秒のブログ',
  '10〜20万円台で買えるおすすめノートPC 5選',
  'iPhone16とPixel 9を2週間使い比べてわかった3つの違い',
];

const FONTS: FontKey[] = ['sans', 'serif', 'rounded'];

function boxesOf() {
  const out: Array<{ id: string; box: TextBox; weight: number }> = [];
  for (const t of TEMPLATES) {
    const present = { subtitle: true, site: true, author: true, date: true, tags: true };
    const r = { theme: t.defaults.theme, accent: '#' + t.defaults.accent, font: t.defaults.font, align: t.defaults.align };
    for (const canvas of [SIZES.og, SIZES.square]) {
      const b = t.layout({ canvas, present, r }).title;
      out.push({ id: `${t.id}-${canvas.height}`, box: b, weight: b.weight });
    }
  }
  return out;
}

describe('回帰: 数字＋単位の途中で改行しない（PLAN-phase2 §A）', () => {
  it('報告された文言で「10万円」が 1 行内（blog・既定）', () => {
    const t = TEMPLATES.find((x) => x.id === 'blog')!;
    const r = { theme: t.defaults.theme, accent: '#39ff14', font: t.defaults.font, align: t.defaults.align };
    const box = t.layout({ canvas: SIZES.og, present: { subtitle: false, site: false, author: false, date: false, tags: false }, r }).title;
    const res = typeset(NUMERIC_TITLES[0], box, fonts.measurer('sans', 700));
    expect(res.lines.some((l) => l.includes('10万円')), res.lines.join('|')).toBe(true);
  });

  it('全文言 × 全テンプレの titleBox × フォント 3 種で、数量表現・英数字の内側で改行しない', () => {
    let n = 0;
    for (const { id, box, weight } of boxesOf()) {
      for (const f of FONTS) {
        const m = fonts.measurer(f, weight);
        for (const title of NUMERIC_TITLES) {
          const res = typeset(title, box, m);
          const text = normalizeText(title, { keepNewlines: true });
          expect(breaksInsideNoBreakSpan(res.lines, text), `${id}/${f}: ${res.lines.join('|')}`).toEqual([]);
          expect(kinsokuViolations(res.lines)).toEqual([]);
          n++;
        }
      }
    }
    expect(n).toBe(TEMPLATES.length * 2 * 3 * NUMERIC_TITLES.length);
  });

  it('狭い枠でも数量表現を分けない（区間より広い枠なら）', () => {
    const m = fonts.measurer('sans', 700);
    // 最長の区間「10〜20万円台」は約 7em。それより狭い枠では文字単位に落とすのが仕様
    for (let chars = 8; chars <= 16; chars++) {
      for (const title of NUMERIC_TITLES) {
        const box: TextBox = { width: chars * 40 * 1.011, height: 2000, maxFontSize: 40, minFontSize: 40, maxLines: 30, lineHeight: 1.3 };
        const res = typeset(title, box, m);
        const text = normalizeText(title, { keepNewlines: true });
        expect(breaksInsideNoBreakSpan(res.lines, text), `${chars}: ${res.lines.join('|')}`).toEqual([]);
      }
    }
  });

  it('枠より長い区間を文字単位に落とすときも、数字の連なりは切らない', () => {
    const m = fonts.measurer('sans', 700);
    // 区間「1,280,000万円以上」（約 8em）は 6em の枠に入らないので割れるが、数字の連なり（約 4.4em）は割らない
    const box: TextBox = { width: 6 * 40 * 1.011, height: 2000, maxFontSize: 40, minFontSize: 40, maxLines: 30, lineHeight: 1.3 };
    const res = typeset('価格は1,280,000万円以上です', box, m);
    expect(res.lines.join('|')).not.toMatch(/[0-9,]\|[0-9,]/);
  });

  it('プロパティ: ランダムな数量表現 300 個 × 枠幅 3 種で分割禁止違反 0（T15 の不変条件も維持）', () => {
    let seed = 777;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
    const prefixes = ['', '', '', '¥', '第', '約', '全', '$'];
    const nums = ['1', '3', '10', '120', '1,200', '0.8', '2026', '５', '数'];
    const places = ['', '', '十', '百', '万', '千万', '億'];
    const units = ['', '円', '%', '年', 'ヶ月', '日', '時間', '個', '人', '回', '倍', '本', 'つ', '選', 'GB', 'px', 'ページ'];
    const suffixes = ['', '', '', '間', '目', '台', '以上', '以下', '前'];
    const fillers = WORDS.filter((w) => !/^[0-9]/.test(w) && !/[0-9]/.test(w));
    const boxes: TextBox[] = [
      { width: 1040, height: 300, maxFontSize: 76, minFontSize: 36, maxLines: 4, lineHeight: 1.35 },
      { width: 700, height: 260, maxFontSize: 64, minFontSize: 30, maxLines: 4, lineHeight: 1.4 },
      { width: 420, height: 400, maxFontSize: 56, minFontSize: 24, maxLines: 6, lineHeight: 1.3 },
    ];
    const m = fonts.measurer('sans', 700);
    let checked = 0;
    for (let i = 0; i < 300; i++) {
      let num = pick(nums);
      let place = pick(places);
      if (num === '数' && !place) place = '十';
      const expr = `${pick(prefixes)}${num}${place}${pick(units)}${pick(suffixes)}`;
      const before = Array.from({ length: 1 + Math.floor(rand() * 8) }, () => pick(fillers)).join('');
      const after = Array.from({ length: 1 + Math.floor(rand() * 8) }, () => pick(fillers)).join('');
      const head = /^[、。」）ーっゃ！？…々・]/.test(before) ? 'ある' + before : before;
      const text = normalizeText(`${head}${expr}${after}`, { keepNewlines: true });
      const exprStart = graphemes(normalizeText(head)).length;
      const exprEnd = exprStart + graphemes(expr).length;
      for (const box of boxes) {
        const res = typeset(text, box, m);
        if (res.truncated) continue;
        for (const b of breakPositions(res.lines, text)) {
          expect(b <= exprStart || b >= exprEnd, `「${expr}」が分割: ${res.lines.join('|')}`).toBe(true);
        }
        expect(breaksInsideNoBreakSpan(res.lines, text), res.lines.join('|')).toEqual([]);
        expect(kinsokuViolations(res.lines)).toEqual([]);
        for (const w of res.widths) expect(w).toBeLessThanOrEqual(box.width);
        expect(res.lines.length * res.fontSize * box.lineHeight).toBeLessThanOrEqual(box.height + 1e-6);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(600);
  });

  it('API: debug=1 で報告文言の lines に「10万円」が 1 行内、&amp; 付き URL も同じ結果', async () => {
    const { get } = await makeApp();
    const qs = q({ template: 'blog', title: NUMERIC_TITLES[0], debug: '1' });
    const j = await (await get(`/api/og?${qs}`)).json();
    expect(j.title.lines.some((l: string) => l.includes('10万円')), j.title.lines.join('|')).toBe(true);
    const j2 = await (await get(`/api/og?${qs.replaceAll('&', '&amp;')}`)).json();
    expect(j2.title).toEqual(j.title);
    expect(j2.template).toBe('blog');
  });
});
