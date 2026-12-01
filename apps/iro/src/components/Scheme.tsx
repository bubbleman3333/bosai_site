import { hexToRgb } from '../lib/color.ts';
import { scheme, SCHEME_LABEL, SCHEME_NOTE, SCHEMES, type Scheme as S } from '../lib/harmony.ts';
import { Card, inkOn, Swatch, type Ctx } from './ui.tsx';

/** 配色の見え方（ヘッダー・ボタン・カードに当てはめた小さな見本） */
function Preview({ colors }: { colors: string[] }) {
  const [a, b = a, c = b] = colors;
  return (
    <div class="mock" aria-label="配色の使用例" role="img">
      <div class="mock-head" style={{ background: a, color: inkOn(a) }}>
        <span>サイト名</span>
        <span class="mock-nav">メニュー</span>
      </div>
      <div class="mock-body">
        <div class="mock-card" style={{ borderColor: b }}>
          <span class="mock-title" style={{ borderLeftColor: a }}>
            見出しのテキスト
          </span>
          <span class="mock-line" />
          <span class="mock-line short" />
        </div>
        <span class="mock-btn" style={{ background: b, color: inkOn(b) }}>
          ボタン
        </span>
        <span class="mock-badge" style={{ background: c, color: inkOn(c) }}>
          ラベル
        </span>
      </div>
    </div>
  );
}

export function Scheme({ ctx }: { ctx: Ctx }) {
  const rgb = hexToRgb(ctx.st.hex)!;
  const cur = ctx.st.scheme;
  const colors = scheme(rgb, cur);
  return (
    <div class="tool-grid">
      <Card
        id="scheme"
        title={`配色: ${SCHEME_LABEL[cur]}`}
        lead={SCHEME_NOTE[cur]}
        class="span-2"
        actions={
          <button type="button" class="btn btn-sm btn-primary" onClick={() => ctx.addToPalette(colors)}>
            この配色をパレットに追加
          </button>
        }
      >
        <div class="seg-scroll">
          <div class="seg-row" role="radiogroup" aria-label="配色の種類">
            {SCHEMES.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={s === cur} class={`seg-btn${s === cur ? ' on' : ''}`} onClick={() => ctx.set({ scheme: s })}>
                {SCHEME_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
        <div class="big-strip">
          {colors.map((h, i) => (
            <Swatch key={h + i} hex={h} size="lg" label={i === 0 ? '基準' : undefined} onPick={ctx.setColor} />
          ))}
        </div>
        <Preview colors={colors} />
        <p class="hint">色を押すと、その色を基準にした配色に切り替わります。色相は HSL の色相環で回しています。</p>
      </Card>
      <Card id="scheme-all" title="すべての配色を見比べる" class="span-2">
        <ul class="scheme-list">
          {SCHEMES.map((s: S) => (
            <li key={s}>
              <button type="button" class={`scheme-pick${s === cur ? ' on' : ''}`} aria-pressed={s === cur} onClick={() => ctx.set({ scheme: s })}>
                <span class="scheme-name">{SCHEME_LABEL[s]}</span>
                <span class="scheme-chips" aria-hidden="true">
                  {scheme(rgb, s).map((h, i) => (
                    <span key={h + i} style={{ background: h }} />
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
