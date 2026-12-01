import { describe, expect, it } from 'vitest';
import { wrapText } from '../src/lib/wrapText';

// 全角 1 文字 = 10、半角 = 5 とする簡易計測
const measure = (s: string) => Array.from(s).reduce((w, c) => w + (/[\x20-\x7e]/.test(c) ? 5 : 10), 0);

describe('wrapText', () => {
  it('幅に収まる文は 1 行', () => {
    expect(wrapText(measure, 'こんにちは', 100)).toEqual(['こんにちは']);
  });

  it('長い文は複数行、どの行も最大幅以下、つなげると元の文', () => {
    const text = '夜が深まるほど考えが冴えてくる人。気づいたことを長文にまとめて投稿し、朝には反応が集まっています。';
    const lines = wrapText(measure, text, 80);
    expect(lines.length).toBeGreaterThan(1);
    lines.forEach((l) => expect(measure(l)).toBeLessThanOrEqual(80));
    expect(lines.join('')).toBe(text);
  });

  it('行頭に「、」「。」が来ない', () => {
    // 幅 40 = 4 文字。5 文字目が「、」になるケース
    const text = 'あいうえ、かきくけ。さしすせ、そ';
    const lines = wrapText(measure, text, 40);
    lines.forEach((l) => {
      expect(l.startsWith('、')).toBe(false);
      expect(l.startsWith('。')).toBe(false);
      expect(measure(l)).toBeLessThanOrEqual(40);
    });
    expect(lines.join('')).toBe(text);
    // 全タイプ文でも行頭禁則が守られる
    for (const w of [60, 90, 120, 150]) {
      const ls = wrapText(measure, '現場に行き、見たものをすぐ言葉にして届ける人。あなたのレポを読んで、救われている人が、じつはたくさんいます。', w);
      ls.forEach((l) => expect(/^[、。]/.test(l)).toBe(false));
    }
  });

  it('空文字は空配列', () => {
    expect(wrapText(measure, '', 100)).toEqual([]);
  });
});

describe('wrapText（英語）', () => {
  const m = (s: string) => s.length * 10;
  it('語の途中で折らない・行末の空白は数えない・つなげると元の文', () => {
    const text = 'Bringing the energy of the venue straight to you';
    const lines = wrapText(m, text, 160);
    expect(lines.join('')).toBe(text);
    for (const l of lines) {
      expect(m(l.trimEnd())).toBeLessThanOrEqual(160);
      expect(/^\S/.test(l)).toBe(true);
    }
    expect(lines[0]).toBe('Bringing the ');
  });
  it('幅より長い 1 語だけは文字単位', () => {
    const lines = wrapText(m, 'Shrine-Builder', 60);
    expect(lines.join('')).toBe('Shrine-Builder');
    lines.forEach((l) => expect(m(l)).toBeLessThanOrEqual(60));
  });
});
