import { ensureContrast, isDark, textOn } from '../color';
import { box } from '../h';
import { SAFE, bgFill, bgMid, inkColors, line, root, textBlock, watermark } from './shared';
import type { TemplateCtx, TemplateDef } from './types';

const BAND_H = 76;
const BAND_THIN = 14;
const PY = 52;
const BOTTOM_GAP = 28;
const DATE_FS = 40;
const VENUE_FS = 24;

function palette(ctx: TemplateCtx) {
  const r = ctx.r;
  const bg = r.bg ?? (r.theme === 'dark' ? '#0a0f1e' : '#f8fafc');
  const mid = bgMid(bg, r.bg2);
  const dark = isDark(mid);
  const { text, muted } = inkColors(ctx, r.bg2 ? [bg, r.bg2] : [bg], { text: dark ? '#f1f5fb' : '#0f172a', muted: dark ? '#9aa6bd' : '#526077' });
  return { bg, text, muted, accentText: ensureContrast(r.accent, mid, text) };
}

function bottomHeight(p: { date: boolean; subtitle: boolean; author: boolean }): number {
  const left = (p.date ? DATE_FS * 1.3 : 0) + (p.subtitle ? VENUE_FS * 1.5 + 6 : 0);
  const right = p.author ? 20 * 1.4 + 30 * 1.35 : 0;
  return Math.max(left, right);
}

export const template: TemplateDef = {
  id: 'event',
  name: 'イベント・登壇',
  description: '上部にイベント名の帯。日付・登壇者・会場を下段に。勉強会やカンファレンス向け',
  version: 1,
  defaults: { theme: 'dark', font: 'sans', align: 'left', accent: 'ffb020' },
  supports: ['subtitle', 'site', 'author', 'date', 'tag', 'bg'],
  layout({ canvas, present }) {
    const tall = canvas.height > 900;
    const band = present.tags || present.site ? BAND_H : BAND_THIN;
    const bh = bottomHeight(present);
    const height = canvas.height - band - PY * 2 - (bh ? bh + BOTTOM_GAP : 0);
    return {
      title: { width: canvas.width - SAFE * 2, height, maxFontSize: tall ? 92 : 72, minFontSize: 34, maxLines: tall ? 8 : 5, lineHeight: 1.35, weight: 700 },
    };
  },
  render(ctx) {
    const { canvas, r, p, present } = ctx;
    const c = palette(ctx);
    const W = canvas.width - SAFE * 2;
    const bandLabel = p.tags.length ? p.tags.join(' / ') : p.site;
    const band = bandLabel ? BAND_H : BAND_THIN;
    const bandText = ctx.one(bandLabel, r.font, 700, 28, W);
    const date = ctx.one(p.date, r.font, 700, DATE_FS, W * 0.6);
    const venue = ctx.one(p.subtitle, r.font, 400, VENUE_FS, W * 0.6);
    const author = ctx.one(p.author, r.font, 700, 30, W * 0.36);
    const bh = bottomHeight(present);
    return root(
      ctx,
      { ...bgFill(c.bg, r.bg2), flexDirection: 'column' },
      box(
        { height: band, backgroundColor: r.accent, alignItems: 'center', paddingLeft: SAFE, paddingRight: SAFE, color: textOn(r.accent), fontSize: 28, fontWeight: 700 },
        bandText ? line(bandText, {}) : null,
      ),
      box(
        { flexGrow: 1, flexDirection: 'column', padding: `${PY}px ${SAFE}px` },
        box({ flexGrow: 1, flexDirection: 'column', justifyContent: 'center' }, textBlock(ctx.title, c.text, r.align)),
        bh > 0 &&
          box(
            { height: bh, marginTop: BOTTOM_GAP, justifyContent: 'space-between', alignItems: 'flex-end' },
            box(
              { flexDirection: 'column' },
              line(date, { color: c.accentText, fontSize: DATE_FS, fontWeight: 700, height: DATE_FS * 1.3, alignItems: 'center' }),
              line(venue, { color: c.muted, fontSize: VENUE_FS, height: VENUE_FS * 1.5, marginTop: date ? 6 : 0, alignItems: 'center' }),
            ),
            author
              ? box(
                  { flexDirection: 'column', alignItems: 'flex-end' },
                  line('登壇', { color: c.muted, fontSize: 20, height: 28, alignItems: 'center' }),
                  line(author, { color: c.text, fontSize: 30, fontWeight: 700, height: 30 * 1.35, alignItems: 'center' }),
                )
              : null,
          ),
      ),
      watermark(ctx, c.text),
    );
  },
};
