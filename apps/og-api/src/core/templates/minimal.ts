import { ensureContrast, isDark } from '../color';
import { box } from '../h';
import { bgFill, bgMid, inkColors, joinDot, line, root, textBlock, watermark } from './shared';
import type { TemplateCtx, TemplateDef } from './types';

const PX = 96;
const PY = 80;
const RULE = 6;
const RULE_GAP = 44;
const FOOT_H = 32;
const FOOT_GAP = 32;
const SUB_FS = 28;
const SUB_LH = 1.55;
const SUB_GAP = 20;

function palette(ctx: TemplateCtx) {
  const r = ctx.r;
  const bg = r.bg ?? (r.theme === 'dark' ? '#111318' : '#ffffff');
  const mid = bgMid(bg, r.bg2);
  const dark = isDark(mid);
  const { text, muted } = inkColors(ctx, r.bg2 ? [bg, r.bg2] : [bg], { text: dark ? '#f2f3f5' : '#111111', muted: dark ? '#9aa0aa' : '#5f6368' });
  return { bg, text, muted, rule: ensureContrast(r.accent, mid, text, 3) };
}

export const template: TemplateDef = {
  id: 'minimal',
  name: 'ミニマル',
  description: '白地に黒文字だけ。余白を広くとった落ち着いた見た目',
  version: 1,
  defaults: { theme: 'light', font: 'sans', align: 'left', accent: '2563eb' },
  supports: ['subtitle', 'site', 'author', 'date', 'bg'],
  layout({ canvas, present }) {
    const tall = canvas.height > 900;
    const width = canvas.width - PX * 2;
    const footer = present.site || present.author || present.date;
    const subH = present.subtitle ? SUB_FS * SUB_LH * 2 + SUB_GAP : 0;
    const height = canvas.height - PY * 2 - RULE - RULE_GAP - (footer ? FOOT_H + FOOT_GAP : 0) - subH;
    return {
      title: { width, height, maxFontSize: tall ? 92 : 72, minFontSize: 34, maxLines: tall ? 8 : 5, lineHeight: 1.4, weight: 700 },
      subtitle: { width, height: SUB_FS * SUB_LH * 2, maxFontSize: SUB_FS, minFontSize: 22, maxLines: 2, lineHeight: SUB_LH, weight: 400 },
    };
  },
  render(ctx) {
    const { canvas, r, p } = ctx;
    const c = palette(ctx);
    const width = canvas.width - PX * 2;
    const meta = ctx.one(joinDot(p.site, p.author, p.date), r.font, 400, 22, width);
    return root(
      ctx,
      { ...bgFill(c.bg, r.bg2), flexDirection: 'column', padding: `${PY}px ${PX}px` },
      box({ width: 96, height: RULE, backgroundColor: c.rule, marginBottom: RULE_GAP, alignSelf: r.align === 'center' ? 'center' : 'flex-start' }),
      box(
        { flexGrow: 1, flexDirection: 'column', justifyContent: 'center', alignItems: r.align === 'center' ? 'center' : 'flex-start' },
        textBlock(ctx.title, c.text, r.align),
        ctx.subtitle && textBlock(ctx.subtitle, c.muted, r.align, { marginTop: SUB_GAP }),
      ),
      meta &&
        box(
          { height: FOOT_H, marginTop: FOOT_GAP, alignItems: 'center', justifyContent: r.align === 'center' ? 'center' : 'flex-start' },
          line(meta, { color: c.muted, fontSize: 22 }),
        ),
      watermark(ctx, c.text),
    );
  },
};
