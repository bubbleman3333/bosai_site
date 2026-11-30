import { Resvg } from '@resvg/resvg-js';
import type { Rasterizer } from '../core/rasterizer';

export const resvgRasterizer: Rasterizer = {
  toPng(svg, outputWidth) {
    const r = new Resvg(svg, { fitTo: { mode: 'width', value: outputWidth }, font: { loadSystemFonts: false } });
    return r.render().asPng();
  },
};
