import { describe, expect, it } from 'vitest';
import { CUSTOM_MAX, defaultSignDoc, MAX_BLOCKS, normalizeSignDoc, templateBlock } from '../lib/signDoc';
import { SIGN_PRESETS } from '../data/presets';
import { SIGNS } from '../data/signs';

const tpl = (id: string, vars: Record<string, unknown> = {}) => ({ type: 'template', templateId: id, vars });

describe('normalizeSignDoc', () => {
  it('未知のテンプレート ID を捨てる。ブロックが 0 なら null', () => {
    const d = normalizeSignDoc({ blocks: [tpl('nope'), tpl('toilet')] });
    expect(d?.blocks).toEqual([templateBlock('toilet')]);
    expect(normalizeSignDoc({ blocks: [tpl('nope')] })).toBeNull();
    expect(normalizeSignDoc({ blocks: 'x' })).toBeNull();
    expect(normalizeSignDoc(null)).toBeNull();
  });

  it(`${MAX_BLOCKS + 1} ブロック目以降を切る`, () => {
    const d = normalizeSignDoc({ blocks: ['toilet', 'no-photo', 'no-video', 'cash-only', 'no-tipping'].map((id) => tpl(id)) });
    expect(d?.blocks).toHaveLength(MAX_BLOCKS);
  });

  it('自由記入: 長さ制限、日本語が空なら捨てる、種別の既定は info、未知の言語は捨てる', () => {
    const d = normalizeSignDoc({
      blocks: [
        { type: 'custom', kind: 'prohibit', text: { ja: 'あ'.repeat(100), en: ' Hello ', xx: 'bad' } },
        { type: 'custom', kind: 'evil', text: { ja: '  ', en: 'only en' } },
        { type: 'custom', kind: 'evil', text: { ja: '本日貸切' } },
      ],
    });
    expect(d?.blocks).toHaveLength(2);
    expect(d?.blocks[0]).toEqual({ type: 'custom', kind: 'prohibit', text: { ja: 'あ'.repeat(CUSTOM_MAX), en: 'Hello' } });
    expect(d?.blocks[1]).toEqual({ type: 'custom', kind: 'info', text: { ja: '本日貸切' } });
  });

  it('変数は文字列だけ・40 文字まで。wifiQr は wifi テンプレートだけ', () => {
    const d = normalizeSignDoc({
      blocks: [tpl('last-order', { time: '21:30', n: 5, 'bad key!': 'x', long: 'x'.repeat(50) }), { ...tpl('wifi'), wifiQr: true }, { ...tpl('toilet'), wifiQr: true }],
    });
    expect(d?.blocks[0]).toEqual(templateBlock('last-order', { time: '21:30', long: 'x'.repeat(40) }));
    expect(d?.blocks[1]).toMatchObject({ templateId: 'wifi', wifiQr: true });
    expect(d?.blocks[2]).not.toHaveProperty('wifiQr');
  });

  it('言語・用紙・ID・名前の正規化', () => {
    const d = normalizeSignDoc({ id: 'ok-id_1', name: ' 入口 ', blocks: [tpl('toilet')], langs: ['ja', 'ko', 'xx', 'en', 'ko'], paper: 'B5', orientation: 'landscape', showShopName: 'yes' });
    expect(d).toMatchObject({ id: 'ok-id_1', name: '入口', langs: ['en', 'ko'], paper: 'A4', orientation: 'landscape', showShopName: false });
    expect(normalizeSignDoc({ id: '../evil', blocks: [tpl('toilet')] })?.id).not.toBe('../evil');
    expect(normalizeSignDoc({ blocks: [tpl('toilet')] })?.langs).toEqual(defaultSignDoc().langs);
  });
});

describe('プリセット', () => {
  it('6 個あり、すべて既知のテンプレートで 4 ブロック以内', () => {
    expect(SIGN_PRESETS).toHaveLength(6);
    for (const p of SIGN_PRESETS) {
      expect(p.templates.length).toBeLessThanOrEqual(MAX_BLOCKS);
      for (const t of p.templates) expect(SIGNS.some((s) => s.id === t)).toBe(true);
    }
  });
});
