import { useEffect, useRef, useState } from 'preact/hooks';
import { deltaE, hexToRgb, rgbToHex } from '../lib/color.ts';
import { CVD_LABEL, CVD_NOTE, CVD_TYPES, simulate, simulatePixels, type CvdType } from '../lib/cvd.ts';
import { loadImageData } from './imageLoad.ts';
import { Card, inkOn, type Ctx } from './ui.tsx';

const sim = (hex: string, t: CvdType) => rgbToHex(simulate(hexToRgb(hex)!, t));

/** パレットの中で、どれかの見え方で区別しにくくなる組み合わせ */
function riskyPairs(colors: string[]): { a: string; b: string; types: CvdType[] }[] {
  const out: { a: string; b: string; types: CvdType[] }[] = [];
  for (let i = 0; i < colors.length; i++)
    for (let j = i + 1; j < colors.length; j++) {
      const a = colors[i], b = colors[j];
      if (deltaE(hexToRgb(a)!, hexToRgb(b)!) < 0.08) continue; // もともと似ている色は対象外
      const types = (['protan', 'deutan', 'tritan'] as const).filter((t) => deltaE(simulate(hexToRgb(a)!, t), simulate(hexToRgb(b)!, t)) < 0.06);
      if (types.length) out.push({ a, b, types });
    }
  return out;
}

export function Cvd({ ctx }: { ctx: Ctx }) {
  const { st } = ctx;
  const colors = [st.hex, ...st.palette.filter((h) => h !== st.hex)].slice(0, 10);
  const pairs = riskyPairs(colors);
  const [img, setImg] = useState<ImageData | null>(null);
  const [err, setErr] = useState('');
  const canvases = useRef<Record<string, HTMLCanvasElement | null>>({});
  useEffect(() => {
    if (!img) return;
    for (const t of ['normal', ...CVD_TYPES] as const) {
      const cv = canvases.current[t];
      if (!cv) continue;
      cv.width = img.width;
      cv.height = img.height;
      const data = t === 'normal' ? img.data : simulatePixels(img.data, t);
      cv.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(data), img.width, img.height), 0, 0);
    }
  }, [img]);
  return (
    <div class="tool-grid">
      <Card id="cvd" title="色覚多様性のシミュレーション" lead="いまの色とパレットの色が、色覚のタイプごとにどう見えるかの目安です。" class="span-2">
        <div class="cvd-table-wrap" tabIndex={0} role="region" aria-label="色覚のタイプごとの見え方（横にスクロールできます）">
          <table class="cvd-table">
            <caption class="sr-only">色覚のタイプごとの見え方</caption>
            <thead>
              <tr>
                <th scope="col">元の色</th>
                {CVD_TYPES.map((t) => (
                  <th scope="col" key={t}>
                    {CVD_LABEL[t]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {colors.map((h) => (
                <tr key={h}>
                  <th scope="row">
                    <span class="cvd-cell" style={{ background: h, color: inkOn(h) }}>
                      {h}
                    </span>
                  </th>
                  {CVD_TYPES.map((t) => {
                    const s = sim(h, t);
                    return (
                      <td key={t}>
                        <span class="cvd-cell" style={{ background: s, color: inkOn(s) }}>
                          {s}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul class="cvd-notes">
          {CVD_TYPES.map((t) => (
            <li key={t}>
              <strong>{CVD_LABEL[t]}</strong>: {CVD_NOTE[t]}
            </li>
          ))}
        </ul>
      </Card>
      <Card id="cvd-pairs" title="見分けにくい組み合わせ">
        {pairs.length ? (
          <ul class="pairs">
            {pairs.map((p) => (
              <li key={p.a + p.b}>
                <span class="pair-chip" style={{ background: p.a }} aria-hidden="true" />
                <span class="pair-chip" style={{ background: p.b }} aria-hidden="true" />
                <span>
                  <code>{p.a}</code> と <code>{p.b}</code>: {p.types.map((t) => CVD_LABEL[t]).join('・')}で近く見えます
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p class="ok-text">パレットの中に、P・D・T 型で極端に近く見える組み合わせはありません。</p>
        )}
        <p class="hint">色だけで区別させず、形・模様・文字（ラベル）も併用すると、だれにでも伝わりやすくなります。</p>
      </Card>
      <Card id="cvd-text" title="文字と背景の見え方">
        <div class="cvd-texts">
          {(['normal', ...CVD_TYPES] as const).map((t) => (
            <div key={t} class="cvd-text" style={{ color: t === 'normal' ? st.fg : sim(st.fg, t), background: t === 'normal' ? st.bg : sim(st.bg, t) }}>
              <span class="cvd-text-h">{t === 'normal' ? '元の色' : CVD_LABEL[t]}</span>
              読みやすさの見本
            </div>
          ))}
        </div>
        <p class="hint">文字色と背景色は「コントラスト」タブで変えられます。</p>
      </Card>
      <Card id="cvd-img" title="画像で確かめる（ブラウザ内で処理）" class="span-2">
        <label class="file-btn">
          <input
            type="file"
            accept="image/*"
            onChange={async (e) => {
              const f = (e.currentTarget as HTMLInputElement).files?.[0];
              if (!f) return;
              try {
                setErr('');
                setImg((await loadImageData(f, 640)).data);
              } catch {
                setErr('画像を読み込めませんでした。JPEG・PNG・WebP・GIF などの画像を選んでください。');
              }
            }}
          />
          <span>画像を選ぶ</span>
        </label>
        {err && (
          <p class="err" role="alert">
            {err}
          </p>
        )}
        {img && (
          <div class="cvd-imgs">
            {(['normal', ...CVD_TYPES] as const).map((t) => (
              <figure key={t}>
                <canvas ref={(el) => {
                    canvases.current[t] = el;
                  }} role="img" aria-label={`${t === 'normal' ? '元の画像' : CVD_LABEL[t] + 'のシミュレーション'}`} />
                <figcaption>{t === 'normal' ? '元の画像' : CVD_LABEL[t]}</figcaption>
              </figure>
            ))}
          </div>
        )}
        <p class="hint">画像は外部に送信しません。シミュレーションは Machado ら（2009）のモデルによる目安で、見え方には個人差があります。</p>
      </Card>
    </div>
  );
}
