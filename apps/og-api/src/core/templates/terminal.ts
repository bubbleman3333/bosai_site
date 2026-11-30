import { ensureContrast, isDark } from '../color';
import { box } from '../h';
import { bgFill, bgMid, inkColors, joinDot, line, root, watermark } from './shared';
import type { TemplateCtx, TemplateDef } from './types';

const INSET = 48;
const BAR_H = 56;
const BODY_PX = 48;
const BODY_PY = 36;
const CMD_FS = 26;
const CMD_H = 40;
const CMD_GAP = 22;
const FOOT_H = 32;
const FOOT_GAP = 20;
const SUB_FS = 26;
const SUB_LH = 1.5;
const SUB_GAP = 16;
const CURSOR = 0.55; // em

function palette(ctx: TemplateCtx) {
  const r = ctx.r;
  const page = r.bg ?? (r.theme === 'dark' ? '#05070d' : '#e7ebf2');
  const dark = r.bg ? isDark(bgMid(r.bg, r.bg2)) : r.theme === 'dark';
  const win = dark ? '#0d1117' : '#ffffff';
  const { text, muted } = inkColors(ctx, [win], { text: dark ? '#e6edf7' : '#0f172a', muted: dark ? '#8b98b0' : '#556070' });
  return {
    page,
    win,
    border: dark ? '#2b3445' : '#cfd6e0',
    bar: dark ? '#141a24' : '#f1f4f8',
    text,
    muted,
    accent: ensureContrast(r.accent, win, text, 3),
  };
}

export const template: TemplateDef = {
  id: 'terminal',
  name: 'ターミナル',
  description: 'ウィンドウ枠と点滅カーソル風。技術記事向け',
  version: 1,
  defaults: { theme: 'dark', font: 'sans', align: 'left', accent: '39ff14' },
  supports: ['subtitle', 'site', 'author', 'date', 'bg'],
  layout({ canvas, present }) {
    const tall = canvas.height > 900;
    const maxFontSize = tall ? 88 : 64;
    const width = canvas.width - INSET * 2 - BODY_PX * 2 - Math.ceil(maxFontSize * (CURSOR + 0.15));
    const footer = present.author || present.date;
    const subH = present.subtitle ? SUB_FS * SUB_LH * 2 + SUB_GAP : 0;
    const height =
      canvas.height - INSET * 2 - BAR_H - BODY_PY * 2 - CMD_H - CMD_GAP - (footer ? FOOT_H + FOOT_GAP : 0) - subH - 2;
    return {
      title: { width, height, maxFontSize, minFontSize: 32, maxLines: tall ? 7 : 4, lineHeight: 1.35, weight: 700 },
      subtitle: { width, height: SUB_FS * SUB_LH * 2, maxFontSize: SUB_FS, minFontSize: 22, maxLines: 2, lineHeight: SUB_LH, weight: 400 },
    };
  },
  render(ctx) {
    const { canvas, r, p, title } = ctx;
    const c = palette(ctx);
    const bodyW = canvas.width - INSET * 2 - BODY_PX * 2;
    const file = ctx.one(p.site ?? 'post.md', 'mono', 400, CMD_FS, bodyW - 140);
    const meta = ctx.one(joinDot(p.author, p.date), 'mono', 400, 22, bodyW);
    const lh = Math.round(title.fontSize * title.lineHeight * 100) / 100;
    const dot = (color: string) => box({ width: 16, height: 16, borderRadius: 8, backgroundColor: color });
    return root(
      ctx,
      { ...bgFill(c.page, r.bg2), padding: INSET },
      box(
        { flexGrow: 1, flexDirection: 'column', backgroundColor: c.win, border: `1px solid ${c.border}`, borderRadius: 18, overflow: 'hidden' },
        box(
          { height: BAR_H, alignItems: 'center', paddingLeft: 24, gap: 10, backgroundColor: c.bar, borderBottom: `1px solid ${c.border}` },
          dot('#ff5f56'),
          dot('#ffbd2e'),
          dot('#27c93f'),
        ),
        box(
          { flexGrow: 1, flexDirection: 'column', padding: `${BODY_PY}px ${BODY_PX}px` },
          box(
            { height: CMD_H, marginBottom: CMD_GAP, alignItems: 'center', fontFamily: ctx.family('mono'), fontSize: CMD_FS, whiteSpace: 'nowrap' },
            box({ color: c.accent, fontWeight: 700, marginRight: 14 }, '$'),
            box({ color: c.muted }, `cat ${file}`),
          ),
          box(
            { flexGrow: 1, flexDirection: 'column', justifyContent: 'center' },
            box(
              { flexDirection: 'column', color: c.text, fontFamily: title.family, fontWeight: title.weight, fontSize: title.fontSize },
              ...title.lines.map((l, i) =>
                box(
                  { height: lh, alignItems: 'center', whiteSpace: 'nowrap', letterSpacing: 0 },
                  l,
                  i === title.lines.length - 1
                    ? box({ width: Math.round(title.fontSize * CURSOR), height: Math.round(title.fontSize * 0.95), marginLeft: Math.round(title.fontSize * 0.12), backgroundColor: c.accent })
                    : null,
                ),
              ),
            ),
            ctx.subtitle &&
              box(
                { flexDirection: 'column', marginTop: SUB_GAP, color: c.muted, fontFamily: ctx.subtitle.family, fontSize: ctx.subtitle.fontSize, fontWeight: ctx.subtitle.weight },
                ...ctx.subtitle.lines.map((l) => box({ height: ctx.subtitle!.fontSize * SUB_LH, alignItems: 'center', whiteSpace: 'nowrap' }, l)),
              ),
          ),
          meta && box({ height: FOOT_H, marginTop: FOOT_GAP, alignItems: 'center' }, line(meta, { color: c.muted, fontFamily: ctx.family('mono'), fontSize: 22 })),
        ),
      ),
      watermark(ctx, c.text),
    );
  },
};
