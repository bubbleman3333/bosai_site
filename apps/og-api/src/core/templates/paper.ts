import { alpha, ensureContrast, isDark } from '../color';
import { box } from '../h';
import { bgFill, bgMid, inkColors, joinDot, line, root, textBlock, watermark } from './shared';
import type { TemplateCtx, TemplateDef } from './types';

const PX = 96;
const PY = 84;
const SEAL_H = 44;
const SEAL_GAP = 30;
const FOOT_H = 34;
const FOOT_GAP = 30;
const SUB_FS = 28;
const SUB_LH = 1.6;
const SUB_GAP = 18;

function palette(ctx: TemplateCtx) {
  const r = ctx.r;
  const bg = r.bg ?? (r.theme === 'dark' ? '#1b1a17' : '#f6f1e7');
  const mid = bgMid(bg, r.bg2);
  const dark = isDark(mid);
  const { text: ink, muted } = inkColors(ctx, r.bg2 ? [bg, r.bg2] : [bg], { text: dark ? '#efe8da' : '#1c1b19', muted: dark ? '#b9b1a1' : '#5b5548' });
  return { bg, ink, muted, seal: ensureContrast(r.accent, mid, ink) };
}

export const template: TemplateDef = {
  id: 'paper',
  name: '和文・明朝',
  description: '生成りの紙に墨色の明朝体。二重罫と朱色の角印風タグ。エッセイ・読み物向け',
  version: 1,
  defaults: { theme: 'light', font: 'serif', align: 'left', accent: 'c8372d' },
  supports: ['subtitle', 'site', 'author', 'date', 'tag', 'bg'],
  layout({ canvas, present }) {
    const tall = canvas.height > 900;
    const width = canvas.width - PX * 2;
    const footer = present.site || present.author || present.date;
    const subH = present.subtitle ? SUB_FS * SUB_LH * 2 + SUB_GAP : 0;
    const height = canvas.height - PY * 2 - (present.tags ? SEAL_H + SEAL_GAP : 0) - (footer ? FOOT_H + FOOT_GAP : 0) - subH;
    return {
      title: { width, height, maxFontSize: tall ? 88 : 68, minFontSize: 32, maxLines: tall ? 8 : 5, lineHeight: 1.5, weight: 700 },
      subtitle: { width, height: SUB_FS * SUB_LH * 2, maxFontSize: SUB_FS, minFontSize: 22, maxLines: 2, lineHeight: SUB_LH, weight: 400 },
    };
  },
  render(ctx) {
    const { canvas, r, p } = ctx;
    const c = palette(ctx);
    const width = canvas.width - PX * 2;
    const right = ctx.one(joinDot(p.author, p.date), r.font, 400, 24, width * 0.5);
    const site = ctx.one(p.site, r.font, 700, 24, width - (right ? width * 0.5 + 24 : 0));
    const frame = (inset: number, w: number, o: number) =>
      box({ position: 'absolute', left: inset, top: inset, width: canvas.width - inset * 2, height: canvas.height - inset * 2, border: `${w}px solid ${alpha(c.ink, o)}` });
    return root(
      ctx,
      { ...bgFill(c.bg, r.bg2), flexDirection: 'column', padding: `${PY}px ${PX}px` },
      frame(28, 3, 0.85),
      frame(38, 1, 0.6),
      p.tags.length > 0 &&
        box(
          { height: SEAL_H, marginBottom: SEAL_GAP, gap: 12 },
          ...p.tags.map((t) =>
            box(
              { alignItems: 'center', height: SEAL_H, padding: '0 14px', border: `3px solid ${c.seal}`, borderRadius: 4, color: c.seal, fontSize: 22, fontWeight: 700, whiteSpace: 'nowrap' },
              ctx.one(t, r.font, 700, 22, 300),
            ),
          ),
        ),
      box(
        { flexGrow: 1, flexDirection: 'column', justifyContent: 'center', alignItems: r.align === 'center' ? 'center' : 'flex-start' },
        textBlock(ctx.title, c.ink, r.align),
        ctx.subtitle && textBlock(ctx.subtitle, c.muted, r.align, { marginTop: SUB_GAP }),
      ),
      (site || right) &&
        box(
          { height: FOOT_H, marginTop: FOOT_GAP, alignItems: 'center', justifyContent: 'space-between', fontSize: 24 },
          line(site, { color: c.ink, fontWeight: 700 }) ?? box({}),
          line(right, { color: c.muted }),
        ),
      watermark(ctx, c.ink),
    );
  },
};
