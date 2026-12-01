import { useEffect, useRef, useState } from 'preact/hooks';
import { headGuide, type PhotoSpec } from '../lib/specs.ts';
import { apply, coverScale, coversFrame, invert, matrix, moveBy, translate, zoomAt, clampTransform, type Transform } from '../lib/transform.ts';

export type BrushMode = null | 'bg' | 'keep';

type Props = {
  src: HTMLCanvasElement;
  /** src が変わったことを知らせる番号（同じ canvas を描き直したとき） */
  version: number;
  spec: PhotoSpec;
  t: Transform;
  guides: boolean;
  brush: BrushMode;
  brushSize: number;
  onChange: (t: Transform) => void;
  onStart: () => void;
  onEnd: () => void;
  onBrushStart: () => void;
  onBrush: (ax: number, ay: number, bx: number, by: number, r: number) => void;
  onBrushEnd: () => void;
};

/** 枠の位置（canvas の CSS px） */
function frameRect(W: number, H: number, spec: PhotoSpec) {
  const pad = 0.14;
  const maxW = W * (1 - pad * 2);
  const maxH = H * (1 - pad * 2);
  const k = Math.min(maxW / spec.w, maxH / spec.h);
  const fw = spec.w * k;
  const fh = spec.h * k;
  return { x: (W - fw) / 2, y: (H - fh) / 2, w: fw, h: fh, k };
}

export function Editor(p: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ t: Transform; lastImg?: [number, number]; dist?: number; mid?: [number, number] } | null>(null);
  const live = useRef(p);
  live.current = p;

  // 大きさに合わせて canvas の画素数を決める
  useEffect(() => {
    const c = ref.current!;
    const ro = new ResizeObserver(() => setSize({ w: c.clientWidth, h: c.clientHeight }));
    ro.observe(c);
    return () => ro.disconnect();
  }, []);

  // 描画
  useEffect(() => {
    const c = ref.current;
    if (!c || !size.w) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(size.w * dpr);
    c.height = Math.round(size.h * dpr);
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#5d6168';
    g.fillRect(0, 0, size.w, size.h);
    const f = frameRect(size.w, size.h, p.spec);
    const m = translate(matrix(p.src.width, p.src.height, f.w, f.h, p.t), f.x, f.y);
    g.save();
    g.setTransform(m[0] * dpr, m[1] * dpr, m[2] * dpr, m[3] * dpr, m[4] * dpr, m[5] * dpr);
    g.imageSmoothingQuality = 'high';
    g.drawImage(p.src, 0, 0);
    g.restore();
    // 枠の外を暗く
    g.fillStyle = 'rgba(18, 20, 24, 0.62)';
    g.beginPath();
    g.rect(0, 0, size.w, size.h);
    g.rect(f.x, f.y, f.w, f.h);
    g.fill('evenodd');
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.5;
    g.strokeRect(f.x, f.y, f.w, f.h);
    if (p.guides) {
      const gd = headGuide(p.spec);
      const band = (r: [number, number], color: string) => {
        g.fillStyle = color;
        g.fillRect(f.x, f.y + r[0] * f.k, f.w, Math.max(1.5, (r[1] - r[0]) * f.k));
      };
      band(gd.top, 'rgba(255, 176, 32, 0.38)');
      band(gd.chin, 'rgba(56, 182, 255, 0.38)');
      g.setLineDash([5, 4]);
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(f.x + f.w / 2, f.y);
      g.lineTo(f.x + f.w / 2, f.y + f.h);
      g.stroke();
      g.setLineDash([]);
      g.font = `bold ${Math.max(11, Math.min(14, size.w / 34))}px system-ui, sans-serif`;
      g.textBaseline = 'middle';
      g.textAlign = 'right';
      const lbl = (text: string, r: [number, number], color: string) => {
        const y = f.y + ((r[0] + r[1]) / 2) * f.k;
        g.fillStyle = color;
        g.fillText(text, f.x - 6, y);
      };
      lbl('頭頂', gd.top, '#ffc24d');
      lbl('あご', gd.chin, '#7fd0ff');
      if (gd.estimated) {
        g.textAlign = 'left';
        g.fillStyle = 'rgba(255,255,255,0.8)';
        g.fillText('目安', f.x + f.w + 6, f.y + 12);
      }
    }
    if (p.brush && cursor) {
      g.strokeStyle = p.brush === 'bg' ? '#ffffff' : '#ffd23f';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(cursor.x, cursor.y, p.brushSize / 2, 0, Math.PI * 2);
      g.stroke();
    }
  }, [size, p.src, p.version, p.spec, p.t, p.guides, p.brush, p.brushSize, cursor]);

  const local = (e: PointerEvent | WheelEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const frame = () => frameRect(size.w, size.h, live.current.spec);
  const toImage = (x: number, y: number, t: Transform): [number, number] => {
    const f = frame();
    const m = translate(matrix(live.current.src.width, live.current.src.height, f.w, f.h, t), f.x, f.y);
    return apply(invert(m), x, y);
  };
  const brushRadiusImg = () => {
    const f = frame();
    const s = coverScale(live.current.src.width, live.current.src.height, f.w, f.h) * live.current.t.zoom;
    return live.current.brushSize / 2 / s;
  };

  const onDown = (e: PointerEvent) => {
    (e.currentTarget as HTMLCanvasElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    const cur = live.current;
    if (pointers.current.size === 1) {
      if (cur.brush) {
        const pt = local(e);
        const img = toImage(pt.x, pt.y, cur.t);
        cur.onBrushStart();
        cur.onBrush(img[0], img[1], img[0], img[1], brushRadiusImg());
        gesture.current = { t: cur.t, lastImg: img };
      } else {
        cur.onStart();
        gesture.current = { t: cur.t };
      }
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      if (gesture.current?.lastImg) live.current.onBrushEnd();
      else if (!gesture.current) cur.onStart();
      gesture.current = { t: cur.t, dist: Math.hypot(a.x - b.x, a.y - b.y), mid: [(a.x + b.x) / 2, (a.y + b.y) / 2] };
    }
  };

  const onMove = (e: PointerEvent) => {
    const pt = local(e);
    if (live.current.brush) setCursor(pt);
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !gesture.current) return;
    pointers.current.set(e.pointerId, pt);
    const cur = live.current;
    const f = frame();
    if (pointers.current.size >= 2 && gesture.current.dist) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid: [number, number] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
      let t = zoomAt(cur.t, dist / gesture.current.dist, mid[0] - f.x, mid[1] - f.y, f.w, f.h);
      t = moveBy(t, mid[0] - gesture.current.mid![0], mid[1] - gesture.current.mid![1], f.w, f.h);
      gesture.current.dist = dist;
      gesture.current.mid = mid;
      cur.onChange(t);
      return;
    }
    if (gesture.current.lastImg) {
      const img = toImage(pt.x, pt.y, cur.t);
      cur.onBrush(gesture.current.lastImg[0], gesture.current.lastImg[1], img[0], img[1], brushRadiusImg());
      gesture.current.lastImg = img;
      return;
    }
    cur.onChange(moveBy(cur.t, pt.x - prev.x, pt.y - prev.y, f.w, f.h));
  };

  const onUp = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0 || !gesture.current) return;
    if (gesture.current.lastImg) live.current.onBrushEnd();
    else live.current.onEnd();
    gesture.current = null;
  };

  // ホイールで拡大（ページのスクロールを止めるため passive: false）
  useEffect(() => {
    const c = ref.current!;
    let timer = 0;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const cur = live.current;
      if (!timer) cur.onStart();
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = 0;
        live.current.onEnd();
      }, 350);
      const f = frameRect(c.clientWidth, c.clientHeight, cur.spec);
      const pt = local(e);
      cur.onChange(zoomAt(cur.t, Math.exp(-e.deltaY * 0.0015), pt.x - f.x, pt.y - f.y, f.w, f.h));
    };
    c.addEventListener('wheel', wheel, { passive: false });
    return () => c.removeEventListener('wheel', wheel);
  }, []);

  const onKey = (e: KeyboardEvent) => {
    const cur = live.current;
    const f = frame();
    const step = e.shiftKey ? 10 : 1;
    let t: Transform | null = null;
    if (e.key === 'ArrowLeft') t = moveBy(cur.t, -step, 0, f.w, f.h);
    else if (e.key === 'ArrowRight') t = moveBy(cur.t, step, 0, f.w, f.h);
    else if (e.key === 'ArrowUp') t = moveBy(cur.t, 0, -step, f.w, f.h);
    else if (e.key === 'ArrowDown') t = moveBy(cur.t, 0, step, f.w, f.h);
    else if (e.key === '+' || e.key === '=' || e.key === ';') t = zoomAt(cur.t, e.shiftKey ? 1.1 : 1.02, f.w / 2, f.h / 2, f.w, f.h);
    else if (e.key === '-' || e.key === '_') t = zoomAt(cur.t, e.shiftKey ? 1 / 1.1 : 1 / 1.02, f.w / 2, f.h / 2, f.w, f.h);
    else if (e.key === '[') t = clampTransform({ ...cur.t, rot: Math.round((cur.t.rot - 0.5) * 10) / 10 });
    else if (e.key === ']') t = clampTransform({ ...cur.t, rot: Math.round((cur.t.rot + 0.5) * 10) / 10 });
    if (!t) return;
    e.preventDefault();
    cur.onStart();
    cur.onChange(t);
    cur.onEnd();
  };

  const gap = !coversFrame(p.src.width, p.src.height, p.spec.w, p.spec.h, p.t);
  return (
    <div class="editor-wrap">
      <canvas
        ref={ref}
        class={`editor${p.brush ? ' brushing' : ''}`}
        data-testid="editor"
        data-zoom={p.t.zoom.toFixed(3)}
        data-rot={p.t.rot.toFixed(1)}
        tabIndex={0}
        role="application"
        aria-roledescription="写真の位置合わせ"
        aria-label="写真の位置合わせ。ドラッグで移動、ピンチまたはホイールで拡大縮小。キーボードでは矢印キーで移動、＋とーで拡大縮小、［ と ］で傾き。"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={() => setCursor(null)}
        onKeyDown={onKey}
      />
      {gap && (
        <p class="editor-warn" role="status">
          枠の中に写真の無い部分（白い余白）があります。拡大するか位置を直してください。
        </p>
      )}
    </div>
  );
}
