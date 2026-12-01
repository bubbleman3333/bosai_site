import { useEffect, useState } from 'preact/hooks';
import { hexToRgb } from '../lib/color.ts';
import { nearestNames } from '../lib/names.ts';
import { inkOn, Swatch, toHex, type Ctx } from './ui.tsx';

type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };

/** EyeDropper API（Chrome・Edge など）が使えるか */
export const hasEyeDropper = () => typeof window !== 'undefined' && 'EyeDropper' in window;

/** いまの色の帯（全タブ共通）。入力・ピッカー・スポイト・お気に入り・最近の色 */
export function ColorBar(p: { ctx: Ctx; history: string[]; onShare: () => void; onRandom: () => void }) {
  const { ctx } = p;
  const hex = ctx.st.hex;
  const [text, setText] = useState(hex);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    // 入力中の文字（例: 「rgb(」）を消さないよう、確定した色と違うときだけ書き換える
    if (toHex(text) !== hex) setText(hex);
    setBad(false);
  }, [hex]);
  const near = nearestNames(hexToRgb(hex)!, 1, ['wairo', 'jis', 'css'])[0];
  const fav = ctx.favorites.includes(hex);
  const commit = (v: string) => {
    const h = toHex(v);
    if (h) {
      setBad(false);
      ctx.setColor(h);
      setText(h);
    } else setBad(v.trim() !== '');
  };
  const eyedrop = async () => {
    try {
      const r = await new (window as unknown as { EyeDropper: EyeDropperCtor }).EyeDropper().open();
      const h = toHex(r.sRGBHex);
      if (h) {
        ctx.setColor(h);
        ctx.toast(`${h} を拾いました`);
      }
    } catch {
      /* キャンセル */
    }
  };
  return (
    <section class="cbar" aria-labelledby="cbar-h">
      <h2 id="cbar-h" class="sr-only">
        いまの色
      </h2>
      <div class="cbar-main">
        <div class="cbar-preview" style={{ background: hex, color: inkOn(hex) }}>
          <output class="cbar-hex" for="cur-input" aria-live="polite">
            {hex}
          </output>
          <span class="cbar-name">{near ? `${near.d < 0.005 ? '' : '≈ '}${near.name}` : ''}</span>
        </div>
        <div class="cbar-controls">
          <label for="cur-input" class="cbar-label">
            色を入力（HEX・RGB・HSL・CMYK・OKLCH・色名）
          </label>
          <div class="cbar-row">
            <input type="color" class="picker" value={hex} aria-label="カラーピッカー" onInput={(e) => ctx.setColor((e.currentTarget as HTMLInputElement).value)} />
            <input
              id="cur-input"
              class="cur-input"
              type="text"
              inputMode="text"
              spellcheck={false}
              autocomplete="off"
              value={text}
              aria-invalid={bad}
              aria-describedby={bad ? 'cur-err' : 'cur-hint'}
              onInput={(e) => {
                const v = (e.currentTarget as HTMLInputElement).value;
                setText(v);
                const h = toHex(v);
                if (h) {
                  setBad(false);
                  ctx.setColor(h);
                }
              }}
              onBlur={(e) => commit((e.currentTarget as HTMLInputElement).value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commit((e.currentTarget as HTMLInputElement).value);
                if (e.key === 'Escape') (e.currentTarget as HTMLInputElement).blur();
              }}
            />
          </div>
          {bad ? (
            <p class="err" id="cur-err">
              色として読めません。例: #165e83・rgb(22, 94, 131)・hsl(200, 71%, 30%)・藍色・tomato
            </p>
          ) : (
            <p class="hint" id="cur-hint">
              例: #165e83・22, 94, 131・hsl(200 71% 30%)・藍色・tomato
            </p>
          )}
          <div class="cbar-actions">
            {hasEyeDropper() && (
              <button type="button" class="btn btn-sm" onClick={eyedrop}>
                スポイト
              </button>
            )}
            <button type="button" class="btn btn-sm" onClick={() => ctx.copy(hex, 'HEX')}>
              HEX をコピー
            </button>
            <button type="button" class={`btn btn-sm${fav ? ' is-on' : ''}`} aria-pressed={fav} onClick={() => ctx.toggleFav(hex)}>
              {fav ? '★ お気に入り' : '☆ お気に入り'}
            </button>
            <button type="button" class="btn btn-sm" onClick={() => ctx.addToPalette(hex)}>
              ＋ パレットに追加
            </button>
            <button type="button" class="btn btn-sm" onClick={p.onRandom}>
              ランダム
            </button>
            <button type="button" class="btn btn-sm" onClick={p.onShare}>
              共有 URL
            </button>
          </div>
        </div>
      </div>
      {(p.history.length > 1 || ctx.favorites.length > 0) && (
        <div class="cbar-lists">
          {ctx.favorites.length > 0 && (
            <div class="chips" role="group" aria-label="お気に入りの色">
              <span class="chips-h">お気に入り</span>
              <div class="chips-row">
                {ctx.favorites.slice(0, 24).map((h) => (
                  <Swatch key={h} hex={h} size="sm" onPick={ctx.setColor} current={h === hex} />
                ))}
              </div>
            </div>
          )}
          {p.history.length > 1 && (
            <div class="chips" role="group" aria-label="最近の色">
              <span class="chips-h">最近の色</span>
              <div class="chips-row">
                {p.history.slice(0, 16).map((h) => (
                  <Swatch key={h} hex={h} size="sm" onPick={ctx.setColor} current={h === hex} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
