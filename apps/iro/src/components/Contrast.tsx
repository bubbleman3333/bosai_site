import { hexToRgb } from '../lib/color.ts';
import { adjustForContrast, bestBlackOrWhite, contrastRatio, judge, level, ratioText } from '../lib/contrast.ts';
import { Card, ColorField, CopyBtn, type Ctx } from './ui.tsx';

const LEVEL_TEXT = { AAA: 'AAA 合格', AA: 'AA 合格', 'AA Large': '大きな文字のみ AA', Fail: '基準未満' } as const;

export function Contrast({ ctx }: { ctx: Ctx }) {
  const { st } = ctx;
  const fg = hexToRgb(st.fg)!, bg = hexToRgb(st.bg)!;
  const ratio = contrastRatio(fg, bg);
  const lv = level(ratio);
  const rows = judge(ratio);
  const bw = bestBlackOrWhite(bg);
  const aa = adjustForContrast(fg, bg, 4.5);
  const aaa = adjustForContrast(fg, bg, 7);
  const bgAA = adjustForContrast(bg, fg, 4.5);
  const css = `color: ${st.fg};\nbackground-color: ${st.bg};`;
  const suggest: { key: string; label: string; hex: string; ratio: number; apply: () => void }[] = [];
  if (aa && aa.hex !== st.fg) suggest.push({ key: 'aa', label: '文字色を AA（4.5:1）に', hex: aa.hex, ratio: aa.ratio, apply: () => ctx.set({ fg: aa.hex }) });
  if (aaa && aaa.hex !== st.fg) suggest.push({ key: 'aaa', label: '文字色を AAA（7:1）に', hex: aaa.hex, ratio: aaa.ratio, apply: () => ctx.set({ fg: aaa.hex }) });
  if (bgAA && bgAA.hex !== st.bg) suggest.push({ key: 'bg', label: '背景色を AA（4.5:1）に', hex: bgAA.hex, ratio: bgAA.ratio, apply: () => ctx.set({ bg: bgAA.hex }) });
  suggest.push({ key: 'bw', label: `文字色を${bw.hex === '#ffffff' ? '白' : '黒'}に`, hex: bw.hex, ratio: bw.ratio, apply: () => ctx.set({ fg: bw.hex }) });
  return (
    <div class="tool-grid">
      <Card id="contrast" title="コントラスト比のチェック（WCAG 2.x）" class="span-2">
        <div class="form-row">
          <ColorField id="ct-fg" label="文字色" value={st.fg} onChange={(h) => ctx.set({ fg: h })} />
          <button type="button" class="btn btn-sm swap" onClick={() => ctx.set({ fg: st.bg, bg: st.fg })}>
            <span aria-hidden="true">⇄</span> 文字色と背景色を入れ替える
          </button>
          <ColorField id="ct-bg" label="背景色" value={st.bg} onChange={(h) => ctx.set({ bg: h })} />
        </div>
        <div class="ct-quick">
          <button type="button" class="btn btn-sm" onClick={() => ctx.set({ fg: st.hex })}>
            いまの色を文字色に
          </button>
          <button type="button" class="btn btn-sm" onClick={() => ctx.set({ bg: st.hex })}>
            いまの色を背景色に
          </button>
        </div>
        <div class="ct-result">
          <div class="ct-sample" style={{ color: st.fg, background: st.bg }}>
            <p class="ct-big">大きな文字 Aa あア</p>
            <p class="ct-normal">通常の文字（16px）。読みやすさを確かめるための見本の文章です。</p>
            <p class="ct-small">小さな文字（13px）の注釈やキャプション</p>
          </div>
          <div class="ct-score">
            <p class="ct-ratio" aria-live="polite">
              <span class="sr-only">コントラスト比 </span>
              <output id="ct-ratio">{ratioText(ratio)}</output>
            </p>
            <p class={`ct-level lv-${lv === 'Fail' ? 'fail' : lv === 'AA Large' ? 'large' : 'pass'}`}>{LEVEL_TEXT[lv]}</p>
          </div>
        </div>
        <table class="judge">
          <caption class="sr-only">文字の大きさ・用途ごとの判定</caption>
          <thead>
            <tr>
              <th scope="col">対象</th>
              <th scope="col">必要な比</th>
              <th scope="col">判定</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <th scope="row">
                  {r.label}
                  <span class="crit">達成基準 {r.criterion}</span>
                </th>
                <td>{r.need}:1</td>
                <td class={r.pass ? 'ok' : 'ng'}>{r.pass ? '✓ 合格' : '✗ 不合格'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p class="hint">大きな文字は 18pt（約 24px）以上、または太字の 14pt（約 18.7px）以上。比は小数第 2 位で切り捨てて表示しています（4.499 を 4.50 と表示しない）。</p>
      </Card>
      <Card id="suggest" title="読みやすい色の提案" lead="色相はそのままで明るさだけを変え、基準を満たす最も近い色を探します。">
        <ul class="suggest">
          {suggest.map((s) => (
            <li key={s.key}>
              <span class="sg-chip" style={{ color: s.key === 'bg' ? st.fg : s.hex, background: s.key === 'bg' ? s.hex : st.bg }} aria-hidden="true">
                Aa
              </span>
              <span class="sg-text">
                {s.label}
                <code>{s.hex}</code>（{ratioText(s.ratio)}）
              </span>
              <button type="button" class="btn btn-sm" onClick={s.apply}>
                使う
              </button>
            </li>
          ))}
        </ul>
        {!aaa && <p class="hint">この背景色では、色相を保ったまま 7:1 に届く文字色はありません。</p>}
      </Card>
      <Card id="ct-css" title="CSS">
        <pre class="code">
          <code>{css}</code>
        </pre>
        <CopyBtn text={css} ctx={ctx} what="CSS" />
        <button type="button" class="btn btn-sm" onClick={() => ctx.goto('cvd')}>
          色覚シミュレーションで確かめる
        </button>
      </Card>
    </div>
  );
}
