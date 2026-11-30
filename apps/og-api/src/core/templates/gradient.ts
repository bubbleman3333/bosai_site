import { alpha, mix, rotateHue, textOn, WHITE } from '../color';
import { box } from '../h';
import { SAFE, line, pill, root, textBlock, watermark } from './shared';
import type { TemplateDef } from './types';

const PANEL_PX = 56;
const PANEL_PY = 40;
const FOOT_H = 32;
const FOOT_GAP = 24;
const TAG_H = 44;
const TAG_GAP = 24;
const SUB_FS = 28;
const SUB_LH = 1.5;
const SUB_GAP = 18;

export const template: TemplateDef = {
  id: 'gradient',
  name: 'グラデーション',
  description: 'アクセント色から色相をずらした斜めグラデーション。中央揃えの華やかな見た目',
  version: 1,
  defaults: { theme: 'dark', font: 'sans', align: 'center', accent: '4338ca' },
  supports: ['subtitle', 'site', 'tag'],
  layout({ canvas, present }) {
    const tall = canvas.height > 900;
    const width = canvas.width - SAFE * 2 - PANEL_PX * 2;
    const panelH = canvas.height - SAFE * 2 - (present.site ? FOOT_H + FOOT_GAP : 0);
    const subH = present.subtitle ? SUB_FS * SUB_LH * 2 + SUB_GAP : 0;
    const height = panelH - PANEL_PY * 2 - (present.tags ? TAG_H + TAG_GAP : 0) - subH;
    return {
      title: { width, height, maxFontSize: tall ? 96 : 72, minFontSize: 34, maxLines: tall ? 7 : 4, lineHeight: 1.35, weight: 700 },
      subtitle: { width, height: SUB_FS * SUB_LH * 2, maxFontSize: SUB_FS, minFontSize: 22, maxLines: 2, lineHeight: SUB_LH, weight: 400 },
    };
  },
  render(ctx) {
    const { canvas, r, p } = ctx;
    const a = r.accent;
    const b = rotateHue(a, 60);
    const text = textOn(mix(a, b, 0.5));
    const light = text === WHITE;
    const align = r.align;
    const site = ctx.one(p.site, r.font, 700, 24, canvas.width - SAFE * 2);
    return root(
      ctx,
      { backgroundImage: `linear-gradient(135deg, ${a} 0%, ${b} 100%)`, flexDirection: 'column', padding: SAFE, alignItems: 'stretch' },
      box(
        {
          flexGrow: 1,
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: align === 'center' ? 'center' : 'flex-start',
          backgroundColor: light ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.22)',
          borderRadius: 28,
          padding: `${PANEL_PY}px ${PANEL_PX}px`,
        },
        p.tags.length > 0 &&
          box(
            { height: TAG_H, marginBottom: TAG_GAP, gap: 12 },
            ...p.tags.map((t) =>
              pill(ctx.one(t, r.font, 700, 22, 300), { backgroundColor: alpha(text, 0.16), color: text, fontWeight: 700 }),
            ),
          ),
        textBlock(ctx.title, text, align),
        ctx.subtitle && textBlock(ctx.subtitle, alpha(text, 0.86), align, { marginTop: SUB_GAP }),
      ),
      site &&
        box(
          { height: FOOT_H, marginTop: FOOT_GAP, alignItems: 'center', justifyContent: 'center' },
          line(site, { color: text, fontSize: 24, fontWeight: 700 }),
        ),
      watermark(ctx, text),
    );
  },
};
