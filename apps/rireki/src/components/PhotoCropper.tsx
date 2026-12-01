import { useEffect, useRef, useState } from 'preact/hooks';
import { cropRect, initialCrop, outputSize, panBy, type CropState } from '../core/photo.ts';
import { Dialog } from './ui.tsx';

const FRAME_W = 240;
const FRAME_H = 320;

/**
 * 写真の切り抜き（縦 4 : 横 3）。画像は端末の中で読み、canvas で切り抜いて JPEG にする（位置情報などの EXIF は残らない）。
 */
export function PhotoCropper(p: { file: File | null; onDone: (dataUrl: string) => void; onClose: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [err, setErr] = useState('');
  const [s, setS] = useState<CropState>(initialCrop());
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setImg(null);
    setErr('');
    setS(initialCrop());
    if (!p.file) return;
    if (!/^image\//.test(p.file.type) && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(p.file.name)) {
      setErr('画像のファイルを選んでください。');
      return;
    }
    const url = URL.createObjectURL(p.file);
    const im = new Image();
    im.onload = () => setImg(im);
    im.onerror = () => setErr('この形式の画像は読み込めませんでした。JPEG か PNG にしてから選んでください（HEIC は「画像の圧縮・変換」ツールで JPEG にできます）。');
    im.src = url;
    return () => URL.revokeObjectURL(url);
  }, [p.file]);

  const r = img ? cropRect(img.naturalWidth, img.naturalHeight, s) : null;
  const scale = r ? FRAME_W / r.sw : 1;

  const pan = (dx: number, dy: number) => img && setS((c) => panBy(img.naturalWidth, img.naturalHeight, c, dx, dy));
  const zoom = (z: number) => setS((c) => ({ ...c, zoom: Math.min(4, Math.max(1, z)) }));

  const done = () => {
    if (!img || !r) return;
    const { w, h } = outputSize(r.sw);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, w, h);
    p.onDone(c.toDataURL('image/jpeg', 0.88));
  };

  return (
    <Dialog open={!!p.file} onClose={p.onClose} title="写真の切り抜き（縦 4cm × 横 3cm）" testId="crop-dialog">
      {err && (
        <p class="msg err" role="alert">
          {err}
        </p>
      )}
      {img && r && (
        <>
          <p class="hint">枠の中をドラッグして位置を、スライダーで大きさを合わせます。頭の上に少しすき間を空け、あごの下まで入れるのが目安です。キーボードでは矢印キーで移動、＋−で拡大・縮小。</p>
          <div
            class="crop-frame"
            style={{ width: `${FRAME_W}px`, height: `${FRAME_H}px` }}
            tabIndex={0}
            role="group"
            aria-label="切り抜く範囲。矢印キーで移動、＋とーで拡大・縮小"
            data-testid="crop-frame"
            onPointerDown={(e) => {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const dx = (e.clientX - drag.current.x) / FRAME_W;
              const dy = (e.clientY - drag.current.y) / FRAME_H;
              drag.current = { x: e.clientX, y: e.clientY };
              pan(dx, dy);
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onWheel={(e) => {
              e.preventDefault();
              zoom(s.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
            }}
            onKeyDown={(e) => {
              const k = e.key;
              if (k === 'ArrowLeft') pan(0.03, 0);
              else if (k === 'ArrowRight') pan(-0.03, 0);
              else if (k === 'ArrowUp') pan(0, 0.03);
              else if (k === 'ArrowDown') pan(0, -0.03);
              else if (k === '+' || k === '=') zoom(s.zoom * 1.1);
              else if (k === '-') zoom(s.zoom / 1.1);
              else return;
              e.preventDefault();
            }}
          >
            <img
              src={img.src}
              alt=""
              draggable={false}
              style={{ width: `${img.naturalWidth * scale}px`, height: `${img.naturalHeight * scale}px`, transform: `translate(${-r.sx * scale}px, ${-r.sy * scale}px)` }}
            />
            <span class="crop-guide" aria-hidden="true" />
          </div>
          <div class="fld">
            <label for="crop-zoom">大きさ</label>
            <input id="crop-zoom" type="range" min="1" max="4" step="0.01" value={s.zoom} data-testid="crop-zoom" onInput={(e) => zoom(+e.currentTarget.value)} />
          </div>
          <p class="dlg-actions">
            <button type="button" class="btn primary" data-testid="crop-done" onClick={done}>
              この範囲で決定
            </button>
            <button type="button" class="btn" onClick={p.onClose}>
              やめる
            </button>
          </p>
        </>
      )}
      {!img && !err && <p>読み込み中…</p>}
    </Dialog>
  );
}
