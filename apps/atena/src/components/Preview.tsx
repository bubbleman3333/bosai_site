import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

const PX_PER_MM = 96 / 25.4;
export const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3];

/** 紙面のプレビュー（画面の幅に合わせて縮小し、さらに拡大・縮小できる。ページ送りつき） */
export function Preview({ count, w, h, zoom, setZoom, render, title, extra, pageLabel }: {
  count: number;
  w: number;
  h: number;
  zoom: number;
  setZoom: (z: number) => void;
  render: (i: number) => ComponentChildren;
  title: string;
  extra?: ComponentChildren;
  pageLabel?: (i: number) => string;
}) {
  const [i, setI] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(560);
  useEffect(() => {
    if (i > count - 1) setI(Math.max(0, count - 1));
  }, [count, i]);
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => setAvail(el.clientWidth || 560);
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  const fit = Math.min(1, Math.max(0.2, (avail - 24) / (w * PX_PER_MM)));
  const scale = fit * zoom;
  const idx = Math.min(i, count - 1);
  const zi = ZOOMS.indexOf(zoom);
  return (
    <section class="preview" aria-label={title}>
      <div class="pv-bar">
        <div class="pv-pager" role="group" aria-label="ページ送り">
          <button type="button" class="btn sm" onClick={() => setI(Math.max(0, idx - 1))} disabled={idx <= 0} aria-label="前のページ">
            ‹
          </button>
          <span class="pv-count" aria-live="polite" data-testid="page-count">
            {pageLabel ? pageLabel(idx) : `${idx + 1} / ${count} 枚`}
          </span>
          <button type="button" class="btn sm" onClick={() => setI(Math.min(count - 1, idx + 1))} disabled={idx >= count - 1} aria-label="次のページ">
            ›
          </button>
        </div>
        <div class="pv-zoom" role="group" aria-label="拡大・縮小">
          <button type="button" class="btn sm" onClick={() => setZoom(ZOOMS[Math.max(0, zi - 1)] ?? 1)} disabled={zi === 0} aria-label="縮小">
            −
          </button>
          <button type="button" class="btn sm ghost" onClick={() => setZoom(1)} title="画面に合わせる（100%）" data-testid="zoom">
            {Math.round(zoom * 100)}%
          </button>
          <button type="button" class="btn sm" onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, zi + 1)] ?? 1)} disabled={zi === ZOOMS.length - 1} aria-label="拡大">
            ＋
          </button>
        </div>
        {extra}
      </div>
      <div class="pv-stage" ref={stage} tabIndex={0} aria-label={`${title}（スクロールで全体を見られます）`}>
        <div class="pv-paper" style={{ width: `${w * PX_PER_MM * scale}px`, height: `${h * PX_PER_MM * scale}px` }}>
          <div class="pv-scale" style={{ transform: `scale(${scale})` }}>
            {render(idx)}
          </div>
        </div>
      </div>
    </section>
  );
}
