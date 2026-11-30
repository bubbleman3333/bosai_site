import { alpha, contrast, ensureContrast, mix, textOn } from '../color';
import { box, type Style, type VNode } from '../h';
import type { SetText, TemplateCtx } from './types';

/** セーフエリア（外周） */
export const SAFE = 64;

/** 組版済みの行を 1 行 = 1 div（nowrap）で並べる */
export function textBlock(t: SetText, color: string, align: 'left' | 'center', extra: Style = {}): VNode {
  const lh = Math.round(t.fontSize * t.lineHeight * 100) / 100;
  return box(
    {
      flexDirection: 'column',
      alignItems: align === 'center' ? 'center' : 'flex-start',
      color,
      fontFamily: t.family,
      fontWeight: t.weight,
      fontSize: t.fontSize,
      ...extra,
    },
    ...t.lines.map((line) =>
      box({ height: lh, lineHeight: `${lh}px`, whiteSpace: 'nowrap', letterSpacing: 0, alignItems: 'center' }, line),
    ),
  );
}

/** 組版済みの高さ（px） */
export function blockHeight(t: SetText | undefined): number {
  if (!t) return 0;
  return t.lines.length * Math.round(t.fontSize * t.lineHeight * 100) / 100;
}

/** 1 行テキスト */
export function line(text: string, style: Style): VNode | null {
  if (!text) return null;
  return box({ whiteSpace: 'nowrap', letterSpacing: 0, ...style }, text);
}

/** Free/デモの透かし（右下） */
export function watermark(ctx: TemplateCtx, color: string): VNode | null {
  if (!ctx.watermark) return null;
  return box(
    {
      position: 'absolute',
      right: 24,
      bottom: 16,
      fontSize: 18,
      fontFamily: ctx.family('mono'),
      fontWeight: 400,
      color: alpha(color, 0.55),
    },
    'kumihan-og',
  );
}

/** ピル（タグ） */
export function pill(text: string, style: Style): VNode {
  return box(
    {
      alignItems: 'center',
      height: 44,
      paddingLeft: 18,
      paddingRight: 18,
      borderRadius: 22,
      fontSize: 22,
      whiteSpace: 'nowrap',
      ...style,
    },
    text,
  );
}

/** ルート（キャンバス全体） */
export function root(ctx: TemplateCtx, style: Style, ...children: Array<VNode | null | false | '' | undefined>): VNode {
  return box(
    {
      position: 'relative',
      width: ctx.canvas.width,
      height: ctx.canvas.height,
      fontFamily: ctx.family(ctx.r.font),
      ...style,
    },
    ...children,
  );
}

/** 「・」区切りで結合（空は除く） */
export function joinDot(...xs: Array<string | undefined>): string {
  return xs.filter((x): x is string => !!x).join('  ·  ');
}

/** ドットグリッド（radial-gradient が使えないので小さな div を並べる） */
export function dotGrid(o: { right?: number; bottom?: number; left?: number; top?: number; cols: number; rows: number; gap: number; size: number; color: string }): VNode {
  const rows: VNode[] = [];
  for (let r = 0; r < o.rows; r++) {
    const dots: VNode[] = [];
    for (let c = 0; c < o.cols; c++) dots.push(box({ width: o.size, height: o.size, borderRadius: o.size / 2, backgroundColor: o.color }));
    rows.push(box({ gap: o.gap - o.size }, ...dots));
  }
  return box(
    { position: 'absolute', right: o.right, bottom: o.bottom, left: o.left, top: o.top, flexDirection: 'column', gap: o.gap - o.size },
    ...rows,
  );
}

/** 背景（bg2 があれば斜めグラデーション） */
export function bgFill(bg: string, bg2?: string): Style {
  return bg2 ? { backgroundColor: bg, backgroundImage: `linear-gradient(135deg, ${bg} 0%, ${bg2} 100%)` } : { backgroundColor: bg };
}

/** 背景の代表色（グラデーションなら中間） */
export function bgMid(bg: string, bg2?: string): string {
  return bg2 ? mix(bg, bg2, 0.5) : bg;
}

/**
 * 本文色と補助色を決める。fg の指定があれば背景（複数ならすべて）とのコントラストを確認し、
 * 足りなければ白/黒に補正して ctx.adjusted に 'fg' を記録する（利用者の指定は 3:1、パレット由来は 4.5:1 を要求）。
 */
export function inkColors(ctx: TemplateCtx, bgs: string[], def: { text: string; muted: string }): { text: string; muted: string } {
  let text = def.text;
  let muted = def.muted;
  const fg = ctx.r.fg;
  const mid = bgs.length > 1 ? mix(bgs[0], bgs[bgs.length - 1], 0.5) : bgs[0];
  if (fg) {
    const worst = Math.min(...bgs.map((b) => contrast(fg, b)));
    const need = ctx.r.fgStrict ? 4.5 : 3;
    if (worst < need) {
      text = textOn(mid);
      ctx.adjusted.add('fg');
    } else {
      text = fg;
    }
    muted = ensureContrast(mix(text, mid, 0.28), mid, text, 4.5);
  }
  ctx.colors = { title: text, bgs };
  return { text, muted };
}
