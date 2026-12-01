import { useEffect, useRef, useState } from 'preact/hooks';
import { cropRect, orientedSize, type Orient } from '../lib/size.ts';

export type CropPos = { cx: number; cy: number; zoom: number };

/**
 * 切り抜く位置の調整。向きを変えたプレビューの上に枠を出し、ドラッグ・矢印キーで動かす。
 * 枠の外は暗くする。
 */
export function CropEditor({
  preview,
  srcW,
  srcH,
  orient,
  ratio,
  pos,
  onChange,
}: {
  preview: string;
  srcW: number;
  srcH: number;
  orient: Orient;
  ratio: number;
  pos: CropPos;
  onChange: (p: CropPos) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);

  useEffect(() => {
    const im = new Image();
    im.onload = () => setImg(im);
    im.src = preview;
  }, [preview]);

  const os = orientedSize(srcW, srcH, orient.rotate);
  useEffect(() => {
    const c = canvas.current;
    if (!c || !img) return;
    const s = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
    const iw = Math.round(img.naturalWidth * s);
    const ih = Math.round(img.naturalHeight * s);
    const o = orientedSize(iw, ih, orient.rotate);
    c.width = o.w;
    c.height = o.h;
    const ctx = c.getContext('2d')!;
    ctx.save();
    ctx.translate(o.w / 2, o.h / 2);
    ctx.scale(orient.flipH ? -1 : 1, orient.flipV ? -1 : 1);
    ctx.rotate((orient.rotate * Math.PI) / 180);
    ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
    ctx.restore();
  }, [img, orient.rotate, orient.flipH, orient.flipV]);

  const r = cropRect(os.w, os.h, { ratio, ...pos });
  const pct = { left: (r.x / os.w) * 100, top: (r.y / os.h) * 100, width: (r.w / os.w) * 100, height: (r.h / os.h) * 100 };

  const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
  /** 枠が画像からはみ出さない範囲に中心を収める */
  const fix = (cx: number, cy: number): CropPos => {
    const hw = r.w / os.w / 2;
    const hh = r.h / os.h / 2;
    return { ...pos, cx: Math.min(1 - hw, Math.max(hw, clamp01(cx))), cy: Math.min(1 - hh, Math.max(hh, clamp01(cy))) };
  };

  return (
    <div class="crop-editor">
      <div
        class="crop-stage"
        ref={stage}
        style={{ aspectRatio: `${os.w} / ${os.h}` }}
        onPointerDown={(e) => {
          const b = stage.current!.getBoundingClientRect();
          const start = fix(pos.cx, pos.cy);
          // 枠の外を押したら、その場所に枠を移動してからドラッグ
          const px = (e.clientX - b.left) / b.width;
          const py = (e.clientY - b.top) / b.height;
          const inside = px * 100 >= pct.left && px * 100 <= pct.left + pct.width && py * 100 >= pct.top && py * 100 <= pct.top + pct.height;
          const base = inside ? start : fix(px, py);
          if (!inside) onChange(base);
          drag.current = { x: e.clientX, y: e.clientY, cx: base.cx, cy: base.cy };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const b = stage.current!.getBoundingClientRect();
          onChange(fix(d.cx + (e.clientX - d.x) / b.width, d.cy + (e.clientY - d.y) / b.height));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <canvas ref={canvas} class="crop-canvas" aria-hidden="true" />
        <div
          class="crop-box"
          data-testid="crop-box"
          style={{ left: `${pct.left}%`, top: `${pct.top}%`, width: `${pct.width}%`, height: `${pct.height}%` }}
          tabIndex={0}
          role="group"
          aria-label={`切り抜く範囲（矢印キーで移動）。左から ${Math.round(pct.left)}%・上から ${Math.round(pct.top)}%`}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 0.05 : 0.01;
            const m: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
            const d = m[e.key];
            if (!d) return;
            e.preventDefault();
            e.stopPropagation();
            const f = fix(pos.cx, pos.cy);
            onChange(fix(f.cx + d[0], f.cy + d[1]));
          }}
        >
          <span class="crop-grid" aria-hidden="true" />
        </div>
      </div>
      <p class="crop-info" data-testid="crop-info">
        切り抜く範囲: {r.w}×{r.h}px（元の画像の座標）
      </p>
    </div>
  );
}
