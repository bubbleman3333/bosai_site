import { afterEach, describe, expect, it, vi } from 'vitest';
import { PAGE_MARGIN_MM, previewZoom, printableArea, setPageSize } from '../lib/paper';

afterEach(() => vi.unstubAllGlobals());

describe('paper', () => {
  it('印字可能領域（余白を除き、1mm の安全幅）', () => {
    expect(printableArea('A4', 'portrait')).toEqual({ w: 210 - PAGE_MARGIN_MM * 2, h: 297 - PAGE_MARGIN_MM * 2 - 1 });
    expect(printableArea('A4', 'landscape')).toEqual({ w: 297 - 24, h: 210 - 24 - 1 });
    expect(printableArea('A5', 'portrait')).toEqual({ w: 148 - 24, h: 210 - 24 - 1 });
    expect(printableArea('A5', 'landscape')).toEqual({ w: 210 - 24, h: 148 - 24 - 1 });
  });

  it('setPageSize は <style id="page-size"> を書き換える。要素がなくても落ちない', () => {
    const el = { textContent: '' };
    vi.stubGlobal('document', { getElementById: (id: string) => (id === 'page-size' ? el : null) });
    setPageSize('A5', 'landscape');
    expect(el.textContent).toBe('@page { size: A5 landscape; margin: 12mm; }');
    vi.stubGlobal('document', { getElementById: () => null });
    expect(() => setPageSize('A4', 'portrait')).not.toThrow();
  });

  it('previewZoom は 1 を超えない', () => {
    expect(previewZoom(10, 1000)).toBe(1);
    expect(previewZoom(186, 460)).toBeCloseTo(460 / (186 * 3.7795));
  });
});
