import { hexToRgb } from '../lib/color.ts';
import { contrastRatio } from '../lib/contrast.ts';
import { gradientSteps, tailwindScale } from '../lib/harmony.ts';
import { Card, ColorField, CopyBtn, inkOn, Segmented, type Ctx } from './ui.tsx';

export function Gradation({ ctx }: { ctx: Ctx }) {
  const { st } = ctx;
  const rgb = hexToRgb(st.hex)!;
  const scale = tailwindScale(rgb);
  const steps = gradientSteps(rgb, hexToRgb(st.gradTo)!, st.gradSteps, st.gradSpace);
  const css = `background: linear-gradient(90deg, ${steps.join(', ')});`;
  const scaleText = scale.map((s) => `${s.step}: ${s.hex}`).join('\n');
  return (
    <div class="tool-grid">
      <Card
        id="scale"
        title="明度のグラデーション（50〜950）"
        lead="Tailwind CSS のように 11 段階の明るさをそろえて作ります。いまの色は明るさが最も近い段階（★）にそのまま入ります。"
        class="span-2"
        actions={
          <div class="actions">
            <CopyBtn text={scaleText} ctx={ctx} label="一覧をコピー" what="50〜950 の一覧" />
            <button type="button" class="btn btn-sm" onClick={() => ctx.addToPalette(scale.map((s) => s.hex))}>
              パレットに追加
            </button>
            <button
              type="button"
              class="btn btn-sm btn-primary"
              onClick={() => {
                ctx.set({ exportSource: 'scale', exportFmt: 'tailwind' });
                ctx.goto('export');
              }}
            >
              Tailwind 設定に書き出す
            </button>
          </div>
        }
      >
        <ol class="scale">
          {scale.map((s) => {
            const c = hexToRgb(s.hex)!;
            const onW = contrastRatio(c, { r: 255, g: 255, b: 255 });
            return (
              <li key={s.step}>
                <button type="button" class="scale-sw" style={{ background: s.hex, color: inkOn(s.hex) }} onClick={() => ctx.setColor(s.hex)}>
                  <span class="scale-step">
                    {s.step}
                    {s.base && ' ★'}
                  </span>
                  <span class="scale-hex">{s.hex}</span>
                  <span class="scale-aa">{onW >= 4.5 ? '白文字 OK' : contrastRatio(c, { r: 0, g: 0, b: 0 }) >= 4.5 ? '黒文字 OK' : ''}</span>
                  <span class="sr-only">{s.base ? '（いまの色）' : ''}をいまの色にする</span>
                </button>
              </li>
            );
          })}
        </ol>
      </Card>
      <Card id="grad" title="2 色のグラデーション" class="span-2">
        <div class="form-row">
          <ColorField id="grad-from" label="始まりの色（いまの色）" value={st.hex} onChange={ctx.setColor} />
          <ColorField id="grad-to" label="終わりの色" value={st.gradTo} onChange={(h) => ctx.set({ gradTo: h })} />
          <div class="field">
            <label for="grad-n">段数</label>
            <input id="grad-n" type="number" min={2} max={20} value={st.gradSteps} onChange={(e) => ctx.set({ gradSteps: Math.min(20, Math.max(2, Number((e.currentTarget as HTMLInputElement).value) || 2)) })} />
          </div>
          <Segmented
            name="grad-space"
            legend="混ぜ方"
            value={st.gradSpace}
            options={[
              ['oklab', 'OKLab（自然）'],
              ['srgb', 'sRGB（単純）'],
            ]}
            onChange={(v) => ctx.set({ gradSpace: v })}
          />
        </div>
        <div class="grad-bar" style={{ background: `linear-gradient(90deg, ${steps.join(', ')})` }} role="img" aria-label={`${st.hex} から ${st.gradTo} へのグラデーション`} />
        <div class="strip">
          {steps.map((h, i) => (
            <button key={h + i} type="button" class="sw sw-md" style={{ background: h, color: inkOn(h) }} onClick={() => ctx.setColor(h)} aria-label={`${h} をいまの色にする`}>
              <span class="sw-text" aria-hidden="true">
                <span class="sw-hex">{h}</span>
              </span>
            </button>
          ))}
        </div>
        <div class="code-row">
          <code class="code-inline">{css}</code>
          <CopyBtn text={css} ctx={ctx} what="CSS" />
          <button type="button" class="btn btn-sm" onClick={() => ctx.addToPalette(steps)}>
            パレットに追加
          </button>
        </div>
        <p class="hint">OKLab で混ぜると、補色どうしでも中間が灰色に濁りにくく、明るさが自然に変わります。</p>
      </Card>
    </div>
  );
}
