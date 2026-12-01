import { useEffect, useState } from 'preact/hooks';
import { FORMAT_LABEL, FORMATS, formatColor, hexToRgb, hslToRgb, relativeLuminance, rgbToHex, rgbToHsl, type Format, type Rgb } from '../lib/color.ts';
import { contrastRatio, ratioText } from '../lib/contrast.ts';
import { tintsShades } from '../lib/harmony.ts';
import { COLLECTION_LABEL, nearestNames } from '../lib/names.ts';
import { Card, CopyBtn, Swatch, toHex, type Ctx } from './ui.tsx';

const HINT: Record<Format, string> = {
  hex: 'Web・CSS で最もよく使う 16 進数の書き方',
  rgb: '赤・緑・青の光の強さ（0〜255）',
  hsl: '色相（0〜360°）・彩度・輝度。CSS でそのまま使える',
  hsv: '色相・彩度・明度。Photoshop などのカラーピッカーの HSB と同じ',
  cmyk: '印刷用の目安。ICC プロファイルを使わない単純な換算で、実際の印刷色とは異なります',
  oklch: '見た目の明るさがそろう新しい色空間。CSS の oklch() で使える',
};

function FormatRow(p: { f: Format; rgb: Rgb; ctx: Ctx }) {
  const value = formatColor(p.rgb, p.f);
  const [text, setText] = useState(value);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(value);
    setBad(false);
  }, [value]);
  const id = `fmt-${p.f}`;
  const commit = () => {
    const h = toHex(text);
    if (h) p.ctx.setColor(h);
    else setBad(true);
  };
  return (
    <div class="fmt-row">
      <label for={id} class="fmt-label">
        {FORMAT_LABEL[p.f]}
      </label>
      <div class="fmt-input">
        <input
          id={id}
          type="text"
          spellcheck={false}
          autocomplete="off"
          value={text}
          aria-invalid={bad}
          aria-describedby={`${id}-hint`}
          onInput={(e) => {
            setText((e.currentTarget as HTMLInputElement).value);
            setBad(false);
          }}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
          onBlur={() => (text !== value ? commit() : undefined)}
        />
        <CopyBtn text={value} ctx={p.ctx} what={FORMAT_LABEL[p.f]} />
      </div>
      <p class="hint" id={`${id}-hint`}>
        {bad ? <span class="err-inline">読めない書き方です。</span> : null}
        {HINT[p.f]}
      </p>
    </div>
  );
}

function Slider(p: { id: string; label: string; value: number; max: number; onChange: (v: number) => void; unit?: string; track: string }) {
  return (
    <div class="slider">
      <label for={p.id}>
        {p.label} <output for={p.id}>{Math.round(p.value)}{p.unit ?? ''}</output>
      </label>
      <input id={p.id} type="range" min={0} max={p.max} step={1} value={Math.round(p.value)} style={{ '--track': p.track }} onInput={(e) => p.onChange(Number((e.currentTarget as HTMLInputElement).value))} />
    </div>
  );
}

export function Convert({ ctx }: { ctx: Ctx }) {
  const hex = ctx.st.hex;
  const rgb = hexToRgb(hex)!;
  const hsl = rgbToHsl(rgb);
  const setRgb = (c: Partial<Rgb>) => ctx.setColor(rgbToHex({ ...rgb, ...c }));
  const setHsl = (c: Partial<typeof hsl>) => ctx.setColor(rgbToHex(hslToRgb({ ...hsl, ...c })));
  const ts = tintsShades(rgb, 5);
  const near = { wairo: nearestNames(rgb, 3, ['wairo']), css: nearestNames(rgb, 3, ['css']) };
  const white = contrastRatio(rgb, { r: 255, g: 255, b: 255 }), black = contrastRatio(rgb, { r: 0, g: 0, b: 0 });
  const allText = FORMATS.map((f) => `${FORMAT_LABEL[f]}: ${formatColor(rgb, f)}`).join('\n');
  return (
    <div class="tool-grid">
      <Card id="conv" title="カラーコードの変換" lead="どの欄に入力しても、ほかの形式に変換されます（Enter で確定）。" actions={<CopyBtn text={allText} ctx={ctx} label="すべてコピー" what="すべての形式" />}>
        <div class="fmt-list">
          {FORMATS.map((f) => (
            <FormatRow key={f} f={f} rgb={rgb} ctx={ctx} />
          ))}
        </div>
      </Card>
      <Card id="adjust" title="スライダーで調整">
        <div class="sliders">
          <Slider id="sl-r" label="R（赤）" value={rgb.r} max={255} onChange={(v) => setRgb({ r: v })} track={`linear-gradient(90deg, ${rgbToHex({ ...rgb, r: 0 })}, ${rgbToHex({ ...rgb, r: 255 })})`} />
          <Slider id="sl-g" label="G（緑）" value={rgb.g} max={255} onChange={(v) => setRgb({ g: v })} track={`linear-gradient(90deg, ${rgbToHex({ ...rgb, g: 0 })}, ${rgbToHex({ ...rgb, g: 255 })})`} />
          <Slider id="sl-b" label="B（青）" value={rgb.b} max={255} onChange={(v) => setRgb({ b: v })} track={`linear-gradient(90deg, ${rgbToHex({ ...rgb, b: 0 })}, ${rgbToHex({ ...rgb, b: 255 })})`} />
          <Slider id="sl-h" label="H（色相）" value={hsl.h} max={359} unit="°" onChange={(v) => setHsl({ h: v })} track="linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)" />
          <Slider id="sl-s" label="S（彩度）" value={hsl.s} max={100} unit="%" onChange={(v) => setHsl({ s: v })} track={`linear-gradient(90deg, ${rgbToHex(hslToRgb({ ...hsl, s: 0 }))}, ${rgbToHex(hslToRgb({ ...hsl, s: 100 }))})`} />
          <Slider id="sl-l" label="L（輝度）" value={hsl.l} max={100} unit="%" onChange={(v) => setHsl({ l: v })} track={`linear-gradient(90deg, #000, ${rgbToHex(hslToRgb({ ...hsl, l: 50 }))}, #fff)`} />
        </div>
      </Card>
      <Card id="near" title="近い色の名前">
        {(['wairo', 'css'] as const).map((k) => (
          <div key={k} class="near-group">
            <h3 class="sub-h">{COLLECTION_LABEL[k]}</h3>
            <ul class="near-list">
              {near[k].map((n) => (
                <li key={n.id}>
                  <Swatch hex={n.hex} size="sm" onPick={ctx.setColor} label={n.name} />
                  <span class="near-name">
                    {n.name}
                    {n.kana && <span class="kana">（{n.kana}）</span>}
                  </span>
                  <code>{n.hex}</code>
                  <span class="near-d">{n.d < 0.005 ? '一致' : `差 ${(n.d * 100).toFixed(1)}`}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p class="hint">「差」は見た目の色の差（OKLab の距離 ×100）。2 未満ならほとんど同じに見えます。</p>
      </Card>
      <Card id="tint" title="明るく・暗く（ティント・シェード）">
        <div class="strip" role="group" aria-label="白を混ぜた色">
          {ts.tints.map((h, i) => (
            <Swatch key={h + i} hex={h} sub={`+${(i + 1) * 16}%`} onPick={ctx.setColor} />
          ))}
        </div>
        <div class="strip" role="group" aria-label="黒を混ぜた色">
          {ts.shades.map((h, i) => (
            <Swatch key={h + i} hex={h} sub={`-${(i + 1) * 16}%`} onPick={ctx.setColor} />
          ))}
        </div>
      </Card>
      <Card id="info" title="この色のデータ">
        <dl class="kv">
          <div>
            <dt>相対輝度（WCAG）</dt>
            <dd>{relativeLuminance(rgb).toFixed(4)}</dd>
          </div>
          <div>
            <dt>白い文字とのコントラスト</dt>
            <dd>{ratioText(white)}</dd>
          </div>
          <div>
            <dt>黒い文字とのコントラスト</dt>
            <dd>{ratioText(black)}</dd>
          </div>
          <div>
            <dt>CSS</dt>
            <dd>
              <code>color: {hex};</code>
            </dd>
          </div>
        </dl>
        <button type="button" class="btn btn-sm" onClick={() => ctx.goto('contrast')}>
          コントラストを詳しく調べる
        </button>
      </Card>
    </div>
  );
}
