import { alpha, ensureContrast, isDark } from '../color';
import { box } from '../h';
import { SAFE, bgFill, bgMid, dotGrid, inkColors, joinDot, line, pill, root, textBlock, watermark } from './shared';
import type { TemplateCtx, TemplateDef } from './types';

const LEFT = 96; // 左の縦線ぶん広め
const TAG_H = 44;
const TAG_GAP = 28;
const FOOT_H = 36;
const FOOT_GAP = 28;
const SUB_FS = 30;
const SUB_LH = 1.5;
const SUB_GAP = 20;

function palette(ctx: TemplateCtx) {
  const r = ctx.r;
  const bg = r.bg ?? (r.theme === 'dark' ? '#070b14' : '#f6f8fc');
  const mid = bgMid(bg, r.bg2);
  const dark = isDark(mid);
  const { text, muted } = inkColors(ctx, r.bg2 ? [bg, r.bg2] : [bg], {
    text: dark ? '#f3f6fc' : '#0d1220',
    muted: dark ? '#a3aec4' : '#4b5568',
  });
  return { bg, dark, text, muted, accentText: ensureContrast(r.accent, mid, text) };
}

export const template: TemplateDef = {
  id: 'blog',
  name: 'ブログ',
  description: '暗い背景に大きな太字タイトル。技術ブログ・個人ブログの既定',
  version: 1,
  defaults: { theme: 'dark', font: 'sans', align: 'left', accent: '39ff14' },
  supports: ['subtitle', 'site', 'author', 'date', 'tag', 'bg'],
  layout({ canvas, present }) {
    const tall = canvas.height > 900;
    const width = canvas.width - LEFT - SAFE;
    const footer = present.site || present.author || present.date;
    const subH = present.subtitle ? SUB_FS * SUB_LH * 2 + SUB_GAP : 0;
    const height =
      canvas.height - SAFE * 2 - (present.tags ? TAG_H + TAG_GAP : 0) - (footer ? FOOT_H + FOOT_GAP : 0) - subH;
    return {
      title: { width, height, maxFontSize: tall ? 96 : 76, minFontSize: 36, maxLines: tall ? 8 : 5, lineHeight: 1.35, weight: 700 },
      subtitle: { width, height: SUB_FS * SUB_LH * 2, maxFontSize: SUB_FS, minFontSize: 24, maxLines: 2, lineHeight: SUB_LH, weight: 400 },
    };
  },
  render(ctx) {
    const { canvas, r, p } = ctx;
    const c = palette(ctx);
    const width = canvas.width - LEFT - SAFE;
    const footer = !!(p.site || p.author || p.date);
    const right = ctx.one(joinDot(p.author, p.date), r.font, 400, 24, width * 0.55);
    const site = ctx.one(p.site, r.font, 700, 24, width - (right ? width * 0.55 + 24 : 0));
    return root(
      ctx,
      { ...bgFill(c.bg, r.bg2), flexDirection: 'column', paddingTop: SAFE, paddingBottom: SAFE, paddingLeft: LEFT, paddingRight: SAFE },
      // 左端のアクセント縦線
      box({ position: 'absolute', left: 0, top: 0, width: 8, height: canvas.height, backgroundColor: `#${r.accent.replace('#', '')}` }),
      // 右下のドットグリッド
      dotGrid({ right: 40, bottom: 40, cols: 12, rows: 8, gap: 22, size: 4, color: alpha(c.text, c.dark ? 0.18 : 0.16) }),
      p.tags.length > 0 &&
        box(
          { height: TAG_H, marginBottom: TAG_GAP, gap: 12 },
          ...p.tags.map((t) =>
            pill(ctx.one(t, r.font, 700, 22, 320), { border: `2px solid ${c.accentText}`, color: c.accentText, fontWeight: 700 }),
          ),
        ),
      box(
        { flexGrow: 1, flexDirection: 'column', justifyContent: 'center' },
        textBlock(ctx.title, c.text, r.align),
        ctx.subtitle && textBlock(ctx.subtitle, c.muted, r.align, { marginTop: SUB_GAP }),
      ),
      footer &&
        box(
          { height: FOOT_H, marginTop: FOOT_GAP, alignItems: 'center', justifyContent: 'space-between', fontSize: 24 },
          line(site, { color: c.accentText, fontWeight: 700 }) ?? box({}),
          line(right, { color: c.muted, fontWeight: 400 }),
        ),
      watermark(ctx, c.text),
    );
  },
};
