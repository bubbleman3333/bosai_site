import { useState } from 'preact/hooks';
import { entries, EXPORT_FILE, EXPORT_FORMATS, EXPORT_LABEL, exportCode, slug } from '../lib/exporters.ts';
import { PALETTE_MAX, type SavedPalette } from '../lib/state.ts';
import { Card, CopyBtn, downloadBlob, inkOn, Segmented, type Ctx } from './ui.tsx';

/** パレットの画像（PNG）を作る */
export function paletteCanvas(list: [string, string][], title: string): HTMLCanvasElement {
  const n = Math.max(1, list.length);
  const W = Math.max(600, Math.min(1600, n * 150)), H = 360;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  const w = W / n;
  const font = 'system-ui, "Hiragino Sans", "Noto Sans JP", sans-serif';
  list.forEach(([k, hex], i) => {
    g.fillStyle = hex;
    g.fillRect(i * w, 0, Math.ceil(w), 280);
    g.fillStyle = inkOn(hex);
    g.font = `600 18px ${font}`;
    g.fillText(k, i * w + 12, 30);
    g.fillStyle = '#1f1d1a';
    g.font = `600 20px ui-monospace, Menlo, monospace`;
    g.fillText(hex.toUpperCase(), i * w + 12, 316);
  });
  g.fillStyle = '#6b665c';
  g.font = `14px ${font}`;
  g.fillText(title, 12, 348);
  return cv;
}

export function Export({ ctx, saved, setSaved }: { ctx: Ctx; saved: SavedPalette[]; setSaved: (p: SavedPalette[]) => void }) {
  const { st } = ctx;
  const [pname, setPname] = useState('');
  const list = entries(st.exportSource, st.palette, st.hex);
  const code = exportCode(st.exportFmt, st.exportName, list);
  const move = (i: number, d: -1 | 1) => {
    const p = [...st.palette];
    const j = i + d;
    if (j < 0 || j >= p.length) return;
    [p[i], p[j]] = [p[j], p[i]];
    ctx.set({ palette: p });
  };
  const savePalette = () => {
    if (!st.palette.length) return;
    const name = pname.trim() || `パレット ${saved.length + 1}`;
    setSaved([{ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name, colors: st.palette, at: Date.now() }, ...saved]);
    setPname('');
    ctx.toast(`「${name}」を保存しました`);
  };
  return (
    <div class="tool-grid">
      <Card id="palette" title={`パレット（${st.palette.length}/${PALETTE_MAX} 色）`} lead="ほかのタブの「パレットに追加」で色が入ります。並べ替え・削除して、下で書き出せます。">
        {st.palette.length ? (
          <ol class="pal-list">
            {st.palette.map((h, i) => (
              <li key={h + i}>
                <button type="button" class="pal-sw" style={{ background: h, color: inkOn(h) }} onClick={() => ctx.setColor(h)} aria-label={`${i + 1} 番目 ${h} をいまの色にする`}>
                  <span aria-hidden="true">{h}</span>
                </button>
                <span class="pal-ops">
                  <button type="button" class="btn-icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`${h} を前へ`}>
                    ←
                  </button>
                  <button type="button" class="btn-icon" onClick={() => move(i, 1)} disabled={i === st.palette.length - 1} aria-label={`${h} を後ろへ`}>
                    →
                  </button>
                  <button type="button" class="btn-icon" onClick={() => ctx.set({ palette: st.palette.filter((_, j) => j !== i) })} aria-label={`${h} をパレットから削除`}>
                    ×
                  </button>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p class="empty">パレットは空です。</p>
        )}
        <div class="actions">
          <button type="button" class="btn btn-sm" onClick={() => ctx.addToPalette(st.hex)}>
            ＋ いまの色を追加
          </button>
          <button type="button" class="btn btn-sm" onClick={() => ctx.set({ palette: [] })} disabled={!st.palette.length}>
            すべて消す
          </button>
        </div>
        <div class="form-row">
          <div class="field grow">
            <label for="pal-name">パレットの名前</label>
            <input id="pal-name" type="text" maxLength={40} value={pname} placeholder="例: コーポレートカラー" onInput={(e) => setPname((e.currentTarget as HTMLInputElement).value)} onKeyDown={(e) => e.key === 'Enter' && savePalette()} />
          </div>
          <button type="button" class="btn btn-primary" onClick={savePalette} disabled={!st.palette.length}>
            パレットを保存
          </button>
        </div>
      </Card>
      <Card id="saved" title="保存したパレット" lead="この端末のブラウザにだけ保存されます。">
        {saved.length ? (
          <ul class="saved-list">
            {saved.map((s) => (
              <li key={s.id}>
                <span class="saved-chips" aria-hidden="true">
                  {s.colors.map((h, i) => (
                    <span key={h + i} style={{ background: h }} />
                  ))}
                </span>
                <span class="saved-name">{s.name}</span>
                <button
                  type="button"
                  class="btn btn-sm"
                  onClick={() => {
                    ctx.set({ palette: s.colors });
                    ctx.toast(`「${s.name}」を開きました`);
                  }}
                >
                  開く
                </button>
                <button type="button" class="btn btn-sm" onClick={() => setSaved(saved.filter((x) => x.id !== s.id))} aria-label={`「${s.name}」を削除`}>
                  削除
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p class="empty">まだありません。</p>
        )}
      </Card>
      <Card id="export" title="書き出し（CSS 変数・Tailwind・SCSS・JSON・PNG）" class="span-2">
        <div class="form-row">
          <Segmented
            name="exp-src"
            legend="書き出す色"
            value={st.exportSource}
            options={[
              ['palette', 'パレット'],
              ['scale', 'いまの色の 50〜950'],
            ]}
            onChange={(v) => ctx.set({ exportSource: v })}
          />
          <div class="field">
            <label for="exp-fmt">形式</label>
            <select id="exp-fmt" value={st.exportFmt} onChange={(e) => ctx.set({ exportFmt: (e.currentTarget as HTMLSelectElement).value as (typeof EXPORT_FORMATS)[number] })}>
              {EXPORT_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {EXPORT_LABEL[f]}
                </option>
              ))}
            </select>
          </div>
          <div class="field">
            <label for="exp-name">変数名</label>
            <input id="exp-name" type="text" maxLength={40} value={st.exportName} aria-describedby="exp-name-hint" onInput={(e) => ctx.set({ exportName: (e.currentTarget as HTMLInputElement).value })} />
            <p class="hint" id="exp-name-hint">
              使われる名前: <code>{slug(st.exportName)}</code>
            </p>
          </div>
        </div>
        <pre class="code" tabIndex={0} aria-label="書き出したコード">
          <code>{list.length ? code : '（色がありません）'}</code>
        </pre>
        <div class="actions">
          <CopyBtn text={code} ctx={ctx} label="コードをコピー" what="コード" class="btn btn-primary" />
          <button type="button" class="btn" onClick={() => downloadBlob(new Blob([code], { type: 'text/plain' }), EXPORT_FILE[st.exportFmt])} disabled={!list.length}>
            ファイルで保存
          </button>
          <button
            type="button"
            class="btn"
            disabled={!list.length}
            onClick={() =>
              paletteCanvas(list, `${slug(st.exportName)} — Iro`).toBlob((b) => {
                if (b) downloadBlob(b, `${slug(st.exportName)}-palette.png`);
              }, 'image/png')
            }
          >
            パレット画像（PNG）
          </button>
        </div>
      </Card>
    </div>
  );
}
