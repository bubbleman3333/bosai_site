import { useEffect, useRef, useState } from 'preact/hooks';
import { rgbToHex } from '../lib/color.ts';
import { extractPalette, type Swatch as Sw } from '../lib/extract.ts';
import { loadImageData } from './imageLoad.ts';
import { Card, CopyBtn, inkOn, type Ctx } from './ui.tsx';

/** 画像から主要色を取り出す。画像はブラウザの中だけで処理し、どこにも送らない */
export function ImageExtract({ ctx }: { ctx: Ctx }) {
  const [img, setImg] = useState<{ data: ImageData; url: string; name: string } | null>(null);
  const [k, setK] = useState(6);
  const [pal, setPal] = useState<Sw[]>([]);
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);

  const load = async (f: File | Blob | null | undefined, name = '画像') => {
    if (!f) return;
    if (f.type && !f.type.startsWith('image/')) {
      setErr('画像ファイルを選んでください。');
      return;
    }
    try {
      setErr('');
      const r = await loadImageData(f, 480);
      setImg((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { ...r, name: f instanceof File ? f.name : name };
      });
    } catch {
      setErr('画像を読み込めませんでした。JPEG・PNG・WebP・GIF などの画像を選んでください。');
    }
  };

  useEffect(() => {
    if (!img) return;
    setPal(extractPalette(img.data.data, k));
    const c = cv.current;
    if (c) {
      c.width = img.data.width;
      c.height = img.data.height;
      c.getContext('2d')!.putImageData(img.data, 0, 0);
    }
  }, [img, k]);

  // 貼り付け（Ctrl+V）でも読み込む
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
      if (item) load(item.getAsFile(), '貼り付けた画像');
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  /** 画像の上を押した位置の色を拾う（周り 3×3 の平均） */
  const pick = (e: MouseEvent) => {
    if (!img || !cv.current) return;
    const r = cv.current.getBoundingClientRect();
    // object-fit: contain で余白が出るので、表示されている画像の範囲に合わせて座標を直す
    const W = img.data.width, H = img.data.height;
    const sc = Math.min(r.width / W, r.height / H);
    const ox = (r.width - W * sc) / 2, oy = (r.height - H * sc) / 2;
    const x = Math.floor((e.clientX - r.left - ox) / sc), y = Math.floor((e.clientY - r.top - oy) / sc);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    let R = 0, G = 0, B = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= img.data.width || yy >= img.data.height) continue;
        const o = (yy * img.data.width + xx) * 4;
        R += img.data.data[o];
        G += img.data.data[o + 1];
        B += img.data.data[o + 2];
        n++;
      }
    if (!n) return;
    const h = rgbToHex({ r: R / n, g: G / n, b: B / n });
    ctx.setColor(h);
    ctx.toast(`${h} を拾いました`);
  };

  const hexes = pal.map((p) => p.hex);
  return (
    <div class="tool-grid">
      <Card id="img" title="画像から色を抽出" lead="写真やイラストの主要な色を取り出してパレットにします。画像は外部に送信せず、ブラウザの中だけで処理します。" class="span-2">
        <div
          class={`drop${drag ? ' is-drag' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            load(e.dataTransfer?.files?.[0]);
          }}
        >
          <label class="file-btn">
            <input type="file" accept="image/*" aria-describedby="drop-hint" onChange={(e) => load((e.currentTarget as HTMLInputElement).files?.[0])} />
            <span>画像を選ぶ</span>
          </label>
          <p class="hint" id="drop-hint">
            ここにドラッグ＆ドロップ、または Ctrl+V（⌘+V）で貼り付けもできます。
          </p>
        </div>
        {err && (
          <p class="err" role="alert">
            {err}
          </p>
        )}
        {img && (
          <div class="img-wrap">
            <div class="img-view">
              <canvas ref={cv} class="img-canvas" onClick={pick} role="img" aria-label={`読み込んだ画像（${img.name}）。押した位置の色を拾います`} />
              <p class="hint">画像を押すと、その位置の色をいまの色にします。</p>
            </div>
            <div class="img-result">
              <div class="field">
                <label for="img-k">取り出す色の数</label>
                <input id="img-k" type="range" min={3} max={10} value={k} onInput={(e) => setK(Number((e.currentTarget as HTMLInputElement).value))} />
                <output for="img-k">{k} 色</output>
              </div>
              <ol class="ext-list" aria-label="抽出した色">
                {pal.map((p) => (
                  <li key={p.hex}>
                    <button type="button" class="ext-sw" style={{ background: p.hex, color: inkOn(p.hex) }} onClick={() => ctx.setColor(p.hex)} aria-label={`${p.hex}（${Math.round(p.share * 100)}%）をいまの色にする`}>
                      <span aria-hidden="true">{p.hex}</span>
                    </button>
                    <span class="ext-bar" aria-hidden="true">
                      <span style={{ width: `${Math.max(2, p.share * 100)}%`, background: p.hex }} />
                    </span>
                    <span class="ext-pct">{Math.round(p.share * 100)}%</span>
                  </li>
                ))}
              </ol>
              <div class="actions">
                <button type="button" class="btn btn-sm btn-primary" onClick={() => ctx.addToPalette(hexes)}>
                  パレットに追加
                </button>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() => {
                    ctx.set({ palette: hexes });
                    ctx.toast('パレットを抽出した色に置きかえました');
                  }}
                >
                  パレットを置きかえる
                </button>
                <CopyBtn text={hexes.join(', ')} ctx={ctx} label="HEX をコピー" what="抽出した色" />
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
