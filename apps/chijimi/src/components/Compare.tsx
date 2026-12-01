import { useRef, useState } from 'preact/hooks';

/**
 * 変換前と変換後の比較。左が変換前、右が変換後。スライダー（矢印キーでも動く）で境目を動かす。
 * 「等倍」にすると変換後の 1 ピクセル＝画面の 1 ピクセルで表示し、スクロールで細部を見られる。
 */
export function Compare({ before, after, width, height, busy }: { before: string; after: string | null; width: number; height: number; busy: boolean }) {
  const [pos, setPos] = useState(50);
  const [zoom, setZoom] = useState<'fit' | '1x'>('fit');
  const [view, setView] = useState<'split' | 'after' | 'before'>('split');
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef(false);

  const moveTo = (clientX: number) => {
    const r = stage.current?.getBoundingClientRect();
    if (!r || !r.width) return;
    setPos(Math.round(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100))));
  };

  const shown = view === 'before' ? 0 : view === 'after' ? 100 : pos;
  const style = zoom === '1x' ? { width: `${width / (window.devicePixelRatio || 1)}px` } : { aspectRatio: `${width} / ${height}` };

  return (
    <div class="compare">
      <div class="compare-bar">
        <div class="seg-mini" role="group" aria-label="表示">
          {(
            [
              ['split', '比較'],
              ['before', '変換前'],
              ['after', '変換後'],
            ] as const
          ).map(([id, label]) => (
            <button type="button" key={id} aria-pressed={view === id} onClick={() => setView(id)}>
              {label}
            </button>
          ))}
        </div>
        <div class="seg-mini" role="group" aria-label="拡大">
          <button type="button" aria-pressed={zoom === 'fit'} onClick={() => setZoom('fit')}>
            全体
          </button>
          <button type="button" aria-pressed={zoom === '1x'} onClick={() => setZoom('1x')}>
            等倍
          </button>
        </div>
      </div>
      <div class={`compare-scroll${zoom === '1x' ? ' zoomed' : ''}`}>
        <div
          class="compare-stage"
          ref={stage}
          style={style}
          data-testid="compare"
          onPointerDown={(e) => {
            if (view !== 'split' || zoom === '1x') return;
            drag.current = true;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            moveTo(e.clientX);
          }}
          onPointerMove={(e) => drag.current && moveTo(e.clientX)}
          onPointerUp={() => (drag.current = false)}
          onPointerCancel={() => (drag.current = false)}
        >
          <img class="cmp-img cmp-before" src={before} alt="変換前の画像" draggable={false} />
          {after && <img class="cmp-img cmp-after" src={after} alt="変換後の画像" draggable={false} style={{ clipPath: `inset(0 0 0 ${shown}%)` }} />}
          {view === 'split' && after && (
            <div class="cmp-line" style={{ left: `${pos}%` }} aria-hidden="true">
              <span class="cmp-knob">⟷</span>
            </div>
          )}
          {view === 'split' && after && (
            <>
              <span class="cmp-tag cmp-tag-l" aria-hidden="true">
                変換前
              </span>
              <span class="cmp-tag cmp-tag-r" aria-hidden="true">
                変換後
              </span>
            </>
          )}
          {busy && (
            <div class="cmp-busy" role="status">
              <span class="spinner" aria-hidden="true" />
              処理中…
            </div>
          )}
        </div>
      </div>
      {view === 'split' && after && (
        <input class="cmp-range" type="range" min={0} max={100} value={pos} aria-label="比較の境目の位置（左が変換前、右が変換後）" onInput={(e) => setPos(Number((e.currentTarget as HTMLInputElement).value))} />
      )}
    </div>
  );
}
