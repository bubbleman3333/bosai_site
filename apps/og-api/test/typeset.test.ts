import satori from 'satori';
import { describe, expect, it } from 'vitest';
import { breakLines, phraseBoundaries, tokenize, typeset, type TextBox } from '../src/core/typeset';
import { graphemes, normalizeText } from '../src/core/typeset/normalize';
import { TITLES, WORDS } from './fixtures/titles';
import { fonts, kinsokuViolations } from './helpers';

const m = fonts.measurer('sans', 700);
const BOX: TextBox = { width: 1040, height: 300, maxFontSize: 76, minFontSize: 36, maxLines: 4, lineHeight: 1.35 };

function inBox(r: ReturnType<typeof typeset>, box: TextBox) {
  expect(r.lines.length).toBeLessThanOrEqual(box.maxLines);
  for (const w of r.widths) expect(w).toBeLessThanOrEqual(box.width);
  expect(r.lines.length * r.fontSize * box.lineHeight).toBeLessThanOrEqual(box.height + 1e-6);
}

describe('組版エンジン', () => {
  it('T1: 短文は 1 行・最大サイズ', () => {
    const r = typeset(TITLES.short, BOX, m);
    expect(r.lines).toEqual(['こんにちは']);
    expect(r.fontSize).toBe(BOX.maxFontSize);
  });

  it('T5: 英単語を途中で切らない', () => {
    for (const width of [400, 500, 600, 700, 900]) {
      const r = typeset(TITLES.next, { ...BOX, width, minFontSize: 40, maxFontSize: 40, maxLines: 10, height: 1000 }, m);
      for (const word of ['Next.js', 'Components', 'Server', 'React']) {
        expect(r.lines.some((l) => l.includes(word)), `${width}: ${r.lines.join('|')}`).toBe(true);
      }
    }
  });

  it('T6: 数字＋単位・通貨を分けない', () => {
    // 枠幅より長いトークン（¥1,280,000 は 40px で約 230px）は分割が仕様なので、それより広い枠で確認
    for (const width of [260, 320, 400, 480, 600]) {
      const r = typeset(TITLES.money, { ...BOX, width, minFontSize: 40, maxFontSize: 40, maxLines: 10, height: 1000 }, m);
      for (const unit of ['2026年', '10月', '¥1,280,000']) expect(r.lines.some((l) => l.includes(unit)), r.lines.join('|')).toBe(true);
    }
  });

  it('T7: 改行位置が文節境界', () => {
    const text = TITLES.weather;
    const gs = graphemes(text);
    const bounds = phraseBoundaries(gs);
    const r = typeset(text, { ...BOX, width: 13 * 40 * 1.02, minFontSize: 40, maxFontSize: 40, maxLines: 3, height: 1000 }, m);
    expect(r.lines.length).toBe(2);
    let pos = 0;
    for (const l of r.lines.slice(0, -1)) {
      pos += graphemes(l).length;
      expect(bounds.has(pos), `境界 ${pos}: ${r.lines.join('|')}`).toBe(true);
    }
  });

  it('T8: 最終行が 3 文字以下にならない（孤立行の回避）', () => {
    const text = 'これは最終行が短くなりやすい文章の例です。';
    for (let chars = 8; chars <= 20; chars++) {
      const r = typeset(text, { width: chars * 40 * 1.011, height: 1000, maxFontSize: 40, minFontSize: 40, maxLines: 10, lineHeight: 1.3 }, m);
      if (r.lines.length > 1) expect(graphemes(r.lines[r.lines.length - 1]).length, r.lines.join('|')).toBeGreaterThanOrEqual(4);
    }
  });

  it('T9: 120 文字は縮小して枠内に収まる', () => {
    const r = typeset(TITLES.t120, BOX, m);
    expect(graphemes(TITLES.t120).length).toBeGreaterThanOrEqual(100);
    expect(r.fontSize).toBeLessThan(BOX.maxFontSize);
    expect(r.truncated).toBe(false);
    inBox(r, BOX);
  });

  it('T10: 200 文字は … で切り詰めて枠内', () => {
    const r = typeset(TITLES.t200, BOX, m);
    expect(r.truncated).toBe(true);
    expect(r.lines[r.lines.length - 1].endsWith('…')).toBe(true);
    inBox(r, BOX);
  });

  it('T11: 空白なしの長い URL も文字単位で分割して収める', () => {
    const r = typeset(TITLES.url, BOX, m);
    inBox(r, BOX);
    expect(r.lines.join('')).toBe(TITLES.url);
  });

  it('T12: 明示改行', () => {
    expect(typeset('一行目\n二行目', BOX, m).lines).toEqual(['一行目', '二行目']);
    expect(typeset('一行目\\n二行目', BOX, m).lines).toEqual(['一行目', '二行目']);
  });

  it('T13: 絵文字は除去され例外にならない', () => {
    const r = typeset(TITLES.emoji, BOX, m);
    expect(r.lines).toEqual(['家族の話']);
  });

  it('T15: ランダム日本語文 200 本 × 枠幅 3 種で禁則違反・はみ出しが 0', () => {
    let seed = 20261130;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const starters = WORDS.filter((w) => !/^[、。」）ーっゃ！？…々・]/.test(w) && w !== '――');
    const boxes: TextBox[] = [
      { width: 1040, height: 300, maxFontSize: 76, minFontSize: 36, maxLines: 4, lineHeight: 1.35 },
      { width: 700, height: 260, maxFontSize: 64, minFontSize: 30, maxLines: 4, lineHeight: 1.4 },
      { width: 420, height: 400, maxFontSize: 56, minFontSize: 24, maxLines: 6, lineHeight: 1.3 },
    ];
    let checked = 0;
    for (let i = 0; i < 200; i++) {
      const n = 4 + Math.floor(rand() * 30);
      const parts = [starters[Math.floor(rand() * starters.length)]];
      for (let k = 1; k < n; k++) parts.push(WORDS[Math.floor(rand() * WORDS.length)]);
      const text = parts.join('');
      for (const box of boxes) {
        const r = typeset(text, box, m);
        expect(kinsokuViolations(r.lines), `${text} @${box.width}: ${r.lines.join('|')}`).toEqual([]);
        inBox(r, box);
        checked++;
      }
    }
    expect(checked).toBe(600);
  });

  it('T16: 計測幅と satori の描画幅の差が 2% 以内', async () => {
    const samples = [
      'こんにちは、世界',
      'Next.js 15 と React Server Components',
      '日本語の文字組み、檸檬と薔薇。',
      '2026年10月の売上は¥1,280,000でした',
      'ファッションチェック（最新版）',
      'TypeScript 入門ガイド',
      '「憂鬱な午後」――と彼は言った',
      'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      'abcdefghijklmnopqrstuvwxyz 0123456789',
      '吾輩は猫である。名前はまだ無い。',
    ];
    for (const raw of samples) {
      const s = normalizeText(raw);
      for (const [key, weight] of [['sans', 700], ['serif', 700], ['sans', 400]] as const) {
        const fs = 64;
        const node = {
          type: 'div',
          props: {
            style: { display: 'flex', width: 2400, height: 100, fontFamily: fonts.cssFamily(key) },
            children: [
              { type: 'div', props: { style: { display: 'flex', fontSize: fs, fontWeight: weight, whiteSpace: 'nowrap', letterSpacing: 0 }, children: s } },
              { type: 'div', props: { style: { display: 'flex', width: 3, height: 10, backgroundColor: '#ff0000' } } },
            ],
          },
        };
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const svg = await satori(node as any, { width: 2400, height: 100, fonts: fonts.satoriFonts });
        const mm = svg.match(/<rect x="([\d.]+)"[^>]*fill="#ff0000"/) ?? svg.match(/<rect[^>]*x="([\d.]+)"[^>]*fill="#f00"/);
        expect(mm, svg.slice(0, 300)).not.toBeNull();
        const drawn = Number(mm![1]);
        const measured = fonts.measurer(key, weight).textEm(s) * fs;
        expect(Math.abs(drawn - measured) / drawn, `${s} (${key} ${weight}) drawn=${drawn} measured=${measured}`).toBeLessThan(0.02);
      }
    }
  });

  it('tokenize: 文節境界に high が付く', () => {
    const toks = tokenize(normalizeText(TITLES.weather), m);
    expect(toks.filter((t) => t.brk === 'high').length).toBeGreaterThan(1);
    const lines = breakLines(toks, 100, m);
    expect(lines.map((l) => l.text).join('')).toBe(TITLES.weather);
  });
});
