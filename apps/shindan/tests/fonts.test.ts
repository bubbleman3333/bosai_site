import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
// @ts-expect-error: JS モジュール（scripts/ は型なし）
import { collectChars } from '../scripts/fontChars.mjs';

const root = resolve(__dirname, '..');

describe('切り出したフォント', () => {
  it('サイト内の全文字が charset.txt にふくまれる（文言を足したら npm run gen:font）', () => {
    const read = (f: string) => readFileSync(resolve(root, 'src/assets/fonts', f), 'utf8').replace(/\n$/, '');
    const charset = new Set([...read('charset.txt'), ...read('charset-legal.txt')]);
    const used: string = collectChars(root);
    const missing = [...used].filter((c) => !charset.has(c));
    expect(missing.join(''), '再生成が必要: npm run gen:font').toBe('');
  });

  it('500・700 の woff2 がある（core は 1 本 130KB 未満）', () => {
    for (const w of [500, 700]) {
      for (const g of ['core', 'legal']) {
        const f = resolve(root, `src/assets/fonts/zen-maru-gothic-${g}-${w}.woff2`);
        expect(readFileSync(f).subarray(0, 4).toString()).toBe('wOF2');
        if (g === 'core') expect(statSync(f).size).toBeLessThan(130 * 1024);
      }
    }
  });

  it('fonts.css が生成済みで、core・legal の 4 面がある', () => {
    const css = readFileSync(resolve(root, 'src/styles/fonts.css'), 'utf8');
    expect(css.match(/@font-face/g)).toHaveLength(4);
    expect(css).toContain('unicode-range');
  });
});
