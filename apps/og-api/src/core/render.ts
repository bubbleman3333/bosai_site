import satori from 'satori';
import { normalizeHex } from './color';
import { getPalette } from './palettes';
import type { FontKey, FontRegistry } from './fonts';
import { SIZES, type OgParams } from './params';
import type { Rasterizer } from './rasterizer';
import { getTemplate } from './templates';
import type { LayoutInput, Present, SetText, TemplateCtx, TemplateDef, TextBoxDef } from './templates/types';
import { fitOneLine, naiveWrap, typeset } from './typeset';

export interface RenderDeps {
  fonts: FontRegistry;
  rasterizer: Rasterizer;
}

export interface Layout {
  template: TemplateDef;
  ctx: TemplateCtx;
}

function present(t: TemplateDef, p: OgParams): Present {
  const s = new Set(t.supports);
  return {
    subtitle: s.has('subtitle') && !!p.subtitle,
    site: s.has('site') && !!p.site,
    author: s.has('author') && !!p.author,
    date: s.has('date') && !!p.date,
    tags: s.has('tag') && p.tags.length > 0,
  };
}

/** テンプレが対応していない任意項目は捨てる */
function supportedOnly(t: TemplateDef, p: OgParams): OgParams {
  const s = new Set(t.supports);
  return {
    ...p,
    subtitle: s.has('subtitle') ? p.subtitle : undefined,
    site: s.has('site') ? p.site : undefined,
    author: s.has('author') ? p.author : undefined,
    date: s.has('date') ? p.date : undefined,
    tags: s.has('tag') ? p.tags : [],
    bg: s.has('bg') ? p.bg : undefined,
    bg2: s.has('bg') ? p.bg2 : undefined,
  };
}

/** パラメータ → テンプレ ctx（組版まで）。PNG 化せずに組版結果だけ欲しいとき（debug）にも使う */
export function layout(input: OgParams, fonts: FontRegistry): Layout {
  const template = getTemplate(input.template);
  if (!template) throw new Error(`unknown template ${input.template}`);
  const p = supportedOnly(template, input);
  const d = template.defaults;
  const pal = getPalette(p.palette);
  const supportsBg = template.supports.includes('bg');
  const r = {
    theme: p.theme ?? d.theme,
    accent: '#' + normalizeHex(p.accent ?? pal?.accent.slice(1) ?? d.accent),
    bg: p.bg ? '#' + p.bg : supportsBg ? pal?.bg : undefined,
    bg2: p.bg2 ? '#' + p.bg2 : undefined,
    fg: p.fg ? '#' + p.fg : pal?.fg,
    fgStrict: !p.fg && !!pal,
    font: p.font ?? d.font,
    align: p.align ?? d.align,
  };
  const li: LayoutInput = { canvas: SIZES[p.size], present: present(template, p), r };
  const boxes = template.layout(li);

  const set = (text: string, b: TextBoxDef): SetText => {
    const key: FontKey = b.font ?? r.font;
    const m = fonts.measurer(key, b.weight);
    const box = { ...b, balance: b.balance ?? true };
    const res = p.naive ? naiveWrap(text, box, m) : typeset(text, box, m);
    return { ...res, weight: fonts.resolvedWeight(key, b.weight), family: fonts.cssFamily(key) };
  };

  const ctx: TemplateCtx = {
    ...li,
    p,
    title: set(p.title, boxes.title),
    subtitle: p.subtitle && boxes.subtitle ? set(p.subtitle, boxes.subtitle) : undefined,
    fonts,
    watermark: false,
    adjusted: new Set(),
    one: (text, key, weight, size, maxWidth) => (text ? fitOneLine(text, fonts.measurer(key, weight), size, maxWidth) : ''),
    family: (key) => fonts.cssFamily(key),
  };
  return { template, ctx };
}

export async function renderSvg(p: OgParams, fonts: FontRegistry, watermark: boolean): Promise<{ svg: string; layout: Layout }> {
  const l = layout(p, fonts);
  l.ctx.watermark = watermark;
  const node = l.template.render(l.ctx);
  const { width, height } = l.ctx.canvas;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const svg = await satori(node as any, { width, height, fonts: fonts.satoriFonts });
  return { svg, layout: l };
}

export interface RenderResult {
  png: Uint8Array;
  fontSize: number;
  lines: string[];
  ms: number;
  /** 自動補正した項目（X-OG-Adjusted） */
  adjusted: string[];
}

/** params → SVG(satori) → PNG(Rasterizer) */
export async function renderPng(p: OgParams, deps: RenderDeps, watermark: boolean): Promise<RenderResult> {
  const t0 = performance.now();
  const { svg, layout: l } = await renderSvg(p, deps.fonts, watermark);
  const png = await deps.rasterizer.toPng(svg, l.ctx.canvas.width * p.scale);
  return { png, fontSize: l.ctx.title.fontSize, lines: l.ctx.title.lines, ms: Math.round(performance.now() - t0), adjusted: [...l.ctx.adjusted] };
}
