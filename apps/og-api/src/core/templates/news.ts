import { isDark, textOn } from '../color';
import { box } from '../h';
import { SAFE, bgFill, bgMid, inkColors, line, root, textBlock, watermark } from './shared';
import type { TemplateCtx, TemplateDef } from './types';

const BAND_W = 28;
const LEFT = BAND_W + SAFE;
const LABEL_H = 44;
const LABEL_GAP = 30;
const FOOT_H = 34;
const FOOT_GAP = 24;
const RULE_GAP = 20;

function palette(ctx: TemplateCtx) {
  const r = ctx.r;
  const bg = r.bg ?? (r.theme === 'dark' ? '#0f1115' : '#ffffff');
  const mid = bgMid(bg, r.bg2);
  const dark = isDark(mid);
  const { text, muted } = inkColors(ctx, r.bg2 ? [bg, r.bg2] : [bg], { text: dark ? '#f4f5f7' : '#0a0a0a', muted: dark ? '#a0a6b1' : '#555b66' });
  return { bg, text, muted, rule: dark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.12)' };
}

export const template: TemplateDef = {
  id: 'news',
  name: 'ニュース・お知らせ',
  description: '左の太い色帯とカテゴリラベル、極太のタイトル。プレスリリース・お知らせ向け',
  version: 1,
  defaults: { theme: 'light', font: 'sans', align: 'left', accent: 'e60033' },
  supports: ['site', 'date', 'tag', 'bg'],
  layout({ canvas, present }) {
    const tall = canvas.height > 900;
    const footer = present.site || present.date;
    const height = canvas.height - SAFE * 2 - (present.tags ? LABEL_H + LABEL_GAP : 0) - (footer ? FOOT_H + FOOT_GAP + RULE_GAP + 2 : 0);
    return {
      title: { width: canvas.width - LEFT - SAFE, height, maxFontSize: tall ? 92 : 70, minFontSize: 34, maxLines: tall ? 8 : 5, lineHeight: 1.32, weight: 900 },
    };
  },
  render(ctx) {
    const { canvas, r, p } = ctx;
    const c = palette(ctx);
    const W = canvas.width - LEFT - SAFE;
    const date = ctx.one(p.date, r.font, 400, 24, W * 0.45);
    const site = ctx.one(p.site, r.font, 700, 24, W * 0.5);
    return root(
      ctx,
      { ...bgFill(c.bg, r.bg2), flexDirection: 'column', padding: `${SAFE}px ${SAFE}px ${SAFE}px ${LEFT}px` },
      box({ position: 'absolute', left: 0, top: 0, width: BAND_W, height: canvas.height, backgroundColor: r.accent }),
      p.tags.length > 0 &&
        box(
          { height: LABEL_H, marginBottom: LABEL_GAP, gap: 10 },
          ...p.tags.map((t) =>
            box(
              { alignItems: 'center', height: LABEL_H, padding: '0 16px', backgroundColor: r.accent, color: textOn(r.accent), fontSize: 22, fontWeight: 700, whiteSpace: 'nowrap' },
              ctx.one(t, r.font, 700, 22, 300),
            ),
          ),
        ),
      box({ flexGrow: 1, flexDirection: 'column', justifyContent: 'center' }, textBlock(ctx.title, c.text, r.align)),
      (date || site) &&
        box(
          { flexDirection: 'column', marginTop: FOOT_GAP },
          box({ height: 2, backgroundColor: c.rule, marginBottom: RULE_GAP }),
          box(
            { height: FOOT_H, alignItems: 'center', justifyContent: 'space-between', fontSize: 24 },
            line(date, { color: c.muted }) ?? box({}),
            line(site, { color: c.text, fontWeight: 700 }),
          ),
        ),
      watermark(ctx, c.text),
    );
  },
};
