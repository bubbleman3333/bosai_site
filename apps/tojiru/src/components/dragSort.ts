import { useEffect, useRef, useState } from 'preact/hooks';

/**
 * ポインター（マウス・タッチ・ペン）で並べ替える。HTML5 のドラッグ＆ドロップはスマホで動かないため自前で作る。
 * - マウス・ペン: 項目のどこをつかんでも、6px 以上動かすとドラッグ開始
 * - タッチ: つまみ（data-drag-handle）からだけ（ページのスクロールと区別する）
 * 落とす位置は「元の並びで何番目の前か」（0〜length）で返す。
 */
export function useDragSort(opts: {
  container: { current: HTMLElement | null };
  itemSelector: string;
  axis: 'grid' | 'y';
  onDrop: (key: string, to: number) => void;
  ghostText: (key: string) => string;
}) {
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const st = useRef<{ key: string; x: number; y: number; started: boolean; pointerId: number; ghost?: HTMLDivElement; drop: number | null; raf?: number; lastY: number } | null>(null);
  const o = useRef(opts);
  o.current = opts;

  const computeDrop = (x: number, y: number): number | null => {
    const root = o.current.container.current;
    if (!root) return null;
    const items = [...root.querySelectorAll<HTMLElement>(o.current.itemSelector)];
    if (items.length === 0) return null;
    if (o.current.axis === 'y') {
      for (let i = 0; i < items.length; i++) {
        const r = items[i].getBoundingClientRect();
        if (y < r.top + r.height / 2) return i;
      }
      return items.length;
    }
    // グリッド: 指している行を探し、その行で x を比べる
    let best: number | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < items.length; i++) {
      const r = items[i].getBoundingClientRect();
      const dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
      const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      const d = dy * 4 + dx;
      if (d < bestDist) {
        bestDist = d;
        best = x < r.left + r.width / 2 ? i : i + 1;
      }
    }
    return best;
  };

  useEffect(() => {
    const scrollTick = () => {
      const s = st.current;
      if (!s?.started) return;
      const edge = 60;
      // 一覧そのものがスクロールする（スマホ）ならその中を、そうでなければページを動かす
      const el = o.current.container.current;
      const inner = el && el.scrollHeight > el.clientHeight + 4 ? el : null;
      const top = inner ? inner.getBoundingClientRect().top : 0;
      const bottom = inner ? inner.getBoundingClientRect().bottom : window.innerHeight;
      const by = s.lastY < top + edge ? -Math.ceil((top + edge - s.lastY) / 4) : s.lastY > bottom - edge ? Math.ceil((s.lastY - (bottom - edge)) / 4) : 0;
      if (by) (inner ?? window).scrollBy(0, by);
      s.raf = requestAnimationFrame(scrollTick);
    };
    const move = (e: PointerEvent) => {
      const s = st.current;
      if (!s || e.pointerId !== s.pointerId) return;
      if (!s.started) {
        if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < 6) return;
        s.started = true;
        setDragKey(s.key);
        const g = document.createElement('div');
        g.className = 'drag-ghost';
        g.textContent = o.current.ghostText(s.key);
        g.setAttribute('aria-hidden', 'true');
        document.body.appendChild(g);
        s.ghost = g;
        document.body.classList.add('dragging');
        s.raf = requestAnimationFrame(scrollTick);
      }
      e.preventDefault();
      s.lastY = e.clientY;
      if (s.ghost) s.ghost.style.transform = `translate(${e.clientX + 12}px, ${e.clientY + 12}px)`;
      const d = computeDrop(e.clientX, e.clientY);
      if (d !== s.drop) {
        s.drop = d;
        setDropIndex(d);
      }
    };
    const end = (e: PointerEvent, cancel = false) => {
      const s = st.current;
      if (!s || e.pointerId !== s.pointerId) return;
      st.current = null;
      if (s.raf) cancelAnimationFrame(s.raf);
      s.ghost?.remove();
      document.body.classList.remove('dragging');
      if (s.started) {
        // ドラッグのあとの click（選択の切り替え）を 1 回だけ止める
        const stop = (ev: Event) => (ev.stopPropagation(), ev.preventDefault());
        window.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
        setDragKey(null);
        setDropIndex(null);
        if (!cancel && s.drop !== null) o.current.onDrop(s.key, s.drop);
      }
    };
    const up = (e: PointerEvent) => end(e);
    const cancel = (e: PointerEvent) => end(e, true);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && st.current?.started) {
        st.current.drop = null;
        end({ pointerId: st.current.pointerId } as PointerEvent, true);
      }
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', key);
    };
  }, []);

  const onPointerDown = (e: PointerEvent, key: string) => {
    if (e.button !== 0) return;
    const t = e.target as HTMLElement;
    if (t.closest('button, input, select, textarea, a')) return;
    if (e.pointerType === 'touch' && !t.closest('[data-drag-handle]')) return;
    st.current = { key, x: e.clientX, y: e.clientY, started: false, pointerId: e.pointerId, drop: null, lastY: e.clientY };
  };

  return { dragKey, dropIndex, onPointerDown };
}
