import { useRef, useState } from 'preact/hooks';
import { ICONS, iconDataUrl } from '../lib/icons.ts';
import { ECC_LEVELS, type Ecc } from '../lib/qr.ts';
import { contrastRatio, DEFAULT_DESIGN, DOT_STYLES, EYE_STYLES, FRAME_STYLES, LABEL_PRESETS, type Design } from '../lib/render.ts';
import { shrinkLogo } from '../lib/files.ts';
import { uid, type Template } from '../lib/storage.ts';
import { Check, ColorField, Segmented, Select } from './ui.tsx';

export type Section = 'color' | 'shape' | 'logo' | 'frame' | 'advanced' | 'template';

export const PRESETS: { id: string; name: string; d: Partial<Design> }[] = [
  { id: 'simple', name: 'シンプル', d: { fg: '#111111', bg: '#ffffff', eyeColor: '', dot: 'square', eye: 'square', eyeInner: 'square', frame: 'none' } },
  { id: 'navy', name: 'ネイビー丸', d: { fg: '#1b2a4a', bg: '#ffffff', eyeColor: '', dot: 'dots', eye: 'rounded', eyeInner: 'circle', frame: 'none' } },
  { id: 'shop', name: '店頭グリーン', d: { fg: '#1d5c3a', bg: '#ffffff', eyeColor: '', dot: 'rounded', eye: 'rounded', eyeInner: 'rounded', frame: 'band', frameColor: '#1d5c3a', label: 'スマホで読み取ってください', labelColor: '' } },
  { id: 'wa', name: '和モダン', d: { fg: '#6b1f2a', bg: '#fbf6ea', eyeColor: '', dot: 'diamond', eye: 'leaf', eyeInner: 'leaf', frame: 'border', frameColor: '#6b1f2a' } },
  { id: 'pop', name: 'ポップ', d: { fg: '#ad1457', bg: '#ffffff', eyeColor: '#4a148c', dot: 'dots', eye: 'circle', eyeInner: 'circle', frame: 'none' } },
  { id: 'line', name: '線のデザイン', d: { fg: '#0d3b66', bg: '#ffffff', eyeColor: '', dot: 'vbar', eye: 'rounded', eyeInner: 'square', frame: 'border', frameColor: '#0d3b66', label: 'SCAN ME' } },
];

const SWATCHES = ['#111111', '#1b2a4a', '#0d3b66', '#1d5c3a', '#6b1f2a', '#ad1457', '#4a148c', '#7a4a00'];

function Sec(props: { id: Section; title: string; open: Section | null; setOpen: (s: Section | null) => void; children: preact.ComponentChildren; badge?: string }) {
  const isOpen = props.open === props.id;
  return (
    <details
      class="dsec"
      open={isOpen}
      id={`design-${props.id}`}
      onToggle={(e) => {
        const o = (e.currentTarget as HTMLDetailsElement).open;
        if (o && !isOpen) props.setOpen(props.id);
        if (!o && isOpen) props.setOpen(null);
      }}
    >
      <summary>
        <span>{props.title}</span>
        {props.badge && <span class="badge">{props.badge}</span>}
      </summary>
      <div class="dsec-body">{props.children}</div>
    </details>
  );
}

export function DesignPanel(props: {
  design: Design;
  set: (patch: Partial<Design>) => void;
  open: Section | null;
  setOpen: (s: Section | null) => void;
  templates: Template[];
  setTemplates: (t: Template[]) => void;
  toast: (m: string, k?: 'ok' | 'err') => void;
}) {
  const { design: d, set } = props;
  const fileRef = useRef<HTMLInputElement>(null);
  const [tplName, setTplName] = useState('');
  const cr = contrastRatio(d.fg, d.transparent ? '#ffffff' : d.bg);
  const logoKind = !d.logo ? 'none' : d.logo.startsWith('icon:') ? d.logo : 'upload';

  const onLogoFile = async (f: File | undefined) => {
    if (!f) return;
    if (!/^image\//.test(f.type)) {
      props.toast('画像ファイル（PNG・JPEG・SVG など）を選んでください', 'err');
      return;
    }
    try {
      const url = await shrinkLogo(f);
      set({ logo: url });
      props.toast('ロゴを入れました。誤り訂正レベルを自動で上げています');
    } catch {
      props.toast('画像を読み込めませんでした', 'err');
    }
  };

  return (
    <div class="design">
      <h2 class="panel-h">デザイン</h2>
      <Sec id="color" title="色" open={props.open} setOpen={props.setOpen} badge={cr < 3 ? '⚠ コントラスト不足' : undefined}>
        <div class="color-grid">
          <ColorField label="前景（ドット）" value={d.fg} onChange={(fg) => set({ fg })} />
          <ColorField label="背景" value={d.bg} onChange={(bg) => set({ bg })} />
          <ColorField label="角の色" value={d.eyeColor} onChange={(eyeColor) => set({ eyeColor })} allowEmpty="前景と同じ" />
        </div>
        <div class="swatches" role="group" aria-label="前景の色の候補">
          {SWATCHES.map((c) => (
            <button type="button" key={c} class={`swatch${d.fg === c ? ' on' : ''}`} style={{ background: c }} aria-label={`前景を ${c} にする`} aria-pressed={d.fg === c} onClick={() => set({ fg: c })} />
          ))}
        </div>
        <p class={`contrast ${cr < 3 ? 'danger' : cr < 4.5 ? 'warn' : 'ok'}`} data-testid="contrast">
          コントラスト比 {cr.toFixed(1)}：1 {cr < 3 ? '（低すぎます）' : cr < 4.5 ? '（やや低め）' : '（十分）'}
        </p>
        <div class="row-btns">
          <button type="button" class="btn small" onClick={() => set({ fg: d.bg, bg: d.fg })}>
            前景と背景を入れ替える
          </button>
        </div>
        <Check label="背景を透明にする（PNG・SVG）" checked={d.transparent} onChange={(transparent) => set({ transparent })} />
      </Sec>

      <Sec id="shape" title="形" open={props.open} setOpen={props.setOpen}>
        <Segmented label="ドットの形" value={d.dot} options={DOT_STYLES} onChange={(dot) => set({ dot })} />
        <Segmented label="角の外枠" value={d.eye} options={EYE_STYLES} onChange={(eye) => set({ eye })} />
        <Segmented label="角の中心" value={d.eyeInner} options={EYE_STYLES} onChange={(eyeInner) => set({ eyeInner })} />
      </Sec>

      <Sec id="logo" title="ロゴ・アイコン" open={props.open} setOpen={props.setOpen} badge={d.logo ? 'あり' : undefined}>
        <fieldset class="logo-pick">
          <legend>中央に入れる画像</legend>
          <div class="logo-grid">
            <label class={`logo-opt${logoKind === 'none' ? ' on' : ''}`}>
              <input type="radio" name="logo" checked={logoKind === 'none'} onChange={() => set({ logo: null })} />
              <span class="logo-none" aria-hidden="true">
                なし
              </span>
              <span class="sr-only">なし</span>
            </label>
            {ICONS.map((i) => (
              <label class={`logo-opt${logoKind === `icon:${i.id}` ? ' on' : ''}`} key={i.id} title={i.label}>
                <input type="radio" name="logo" checked={logoKind === `icon:${i.id}`} onChange={() => set({ logo: `icon:${i.id}` })} />
                <img src={iconDataUrl(i.id, d.fg)} alt="" width="32" height="32" />
                <span class="sr-only">{i.label}のアイコン</span>
              </label>
            ))}
            {logoKind === 'upload' && (
              <label class="logo-opt on">
                <input type="radio" name="logo" checked onChange={() => undefined} />
                <img src={d.logo!} alt="" width="32" height="32" />
                <span class="sr-only">読み込んだ画像</span>
              </label>
            )}
          </div>
        </fieldset>
        <div class="row-btns">
          <button type="button" class="btn small" onClick={() => fileRef.current?.click()}>
            画像を選ぶ…
          </button>
          <input ref={fileRef} type="file" accept="image/*" class="sr-only" tabIndex={-1} aria-label="ロゴ画像を選ぶ" data-testid="logo-file" onChange={(e) => onLogoFile((e.target as HTMLInputElement).files?.[0])} />
          <span class="hint">PNG（背景透明）・JPEG・SVG。画像は外部に送信しません。</span>
        </div>
        {d.logo && (
          <>
            <div class="field">
              <label for="logo-size">ロゴの大きさ（{Math.round(d.logoSize * 100)}%）</label>
              <input id="logo-size" type="range" min="12" max="32" step="1" value={Math.round(d.logoSize * 100)} onInput={(e) => set({ logoSize: Number((e.target as HTMLInputElement).value) / 100 })} />
            </div>
            <Check label="ロゴの下のドットを消す（おすすめ）" checked={d.logoClear} onChange={(logoClear) => set({ logoClear })} />
            <p class="hint">ロゴを入れると、隠れる部分を補えるように誤り訂正レベルを自動で上げます。</p>
          </>
        )}
      </Sec>

      <Sec id="frame" title="枠とラベル" open={props.open} setOpen={props.setOpen} badge={d.label ? 'ラベルあり' : undefined}>
        <Segmented label="枠" value={d.frame} options={FRAME_STYLES} onChange={(frame) => set({ frame })} />
        {d.frame !== 'none' && <ColorField label="枠の色" value={d.frameColor} onChange={(frameColor) => set({ frameColor })} />}
        <div class="field">
          <label for="label-text">下に入れる文字（ラベル）</label>
          <input id="label-text" type="text" value={d.label} maxLength={40} placeholder="例: スマホで読み取ってください" onInput={(e) => set({ label: (e.target as HTMLInputElement).value })} />
        </div>
        <div class="chips" role="group" aria-label="ラベルの候補">
          {LABEL_PRESETS.map((l) => (
            <button type="button" class="chip" key={l} onClick={() => set({ label: l })}>
              {l}
            </button>
          ))}
          {d.label && (
            <button type="button" class="chip ghost" onClick={() => set({ label: '' })}>
              ラベルを消す
            </button>
          )}
        </div>
        {d.label && <ColorField label="ラベルの文字色" value={d.labelColor} onChange={(labelColor) => set({ labelColor })} allowEmpty="自動" />}
      </Sec>

      <Sec id="advanced" title="余白・誤り訂正" open={props.open} setOpen={props.setOpen}>
        <div class="field">
          <label for="margin">余白（クワイエットゾーン）: {d.margin} セル</label>
          <input id="margin" type="range" min="0" max="10" step="1" value={d.margin} onInput={(e) => set({ margin: Number((e.target as HTMLInputElement).value) })} aria-describedby="margin-hint" />
          <p class="hint" id="margin-hint">
            規格では 4 セル以上。周りに模様がある場所に置くなら広めに。
          </p>
        </div>
        <Select<Ecc>
          id="ecc"
          label="誤り訂正レベル"
          value={d.ecc}
          options={ECC_LEVELS.map((e) => ({ id: e.id, label: `${e.label}${e.id === 'M' ? ' 標準' : e.id === 'H' ? ' 汚れに強い' : ''}` }))}
          onChange={(ecc) => set({ ecc })}
          hint="高いほど汚れ・欠けに強くなりますが、マス目が細かくなります。"
        />
      </Sec>

      <Sec id="template" title="テンプレート" open={props.open} setOpen={props.setOpen} badge={props.templates.length ? `${props.templates.length}` : undefined}>
        <p class="sub-h">おすすめのデザイン</p>
        <div class="preset-row">
          {PRESETS.map((p) => (
            <button type="button" class="btn small" key={p.id} onClick={() => set({ ...p.d })}>
              {p.name}
            </button>
          ))}
          <button type="button" class="btn small ghost" onClick={() => set({ ...DEFAULT_DESIGN, logo: null })}>
            すべて初期値に戻す
          </button>
        </div>
        <p class="sub-h">保存したテンプレート</p>
        <form
          class="tpl-form"
          onSubmit={(e) => {
            e.preventDefault();
            const name = tplName.trim() || `テンプレート ${props.templates.length + 1}`;
            const t: Template = { id: uid(), name, design: d, at: Date.now() };
            props.setTemplates([t, ...props.templates].slice(0, 30));
            setTplName('');
            props.toast(`「${name}」を保存しました`);
          }}
        >
          <label for="tpl-name" class="sr-only">
            テンプレートの名前
          </label>
          <input id="tpl-name" type="text" placeholder="名前（例: 店舗用）" value={tplName} maxLength={30} onInput={(e) => setTplName((e.target as HTMLInputElement).value)} />
          <button type="submit" class="btn small primary">
            今のデザインを保存
          </button>
        </form>
        {props.templates.length === 0 ? (
          <p class="hint">色・形・ロゴ・枠の組み合わせを保存して、次から 1 回で呼び出せます（この端末のブラウザに保存）。</p>
        ) : (
          <ul class="tpl-list">
            {props.templates.map((t) => (
              <li key={t.id}>
                <span class="tpl-dot" style={{ background: t.design.fg }} aria-hidden="true" />
                <span class="tpl-name">{t.name}</span>
                <button type="button" class="btn small" onClick={() => (set({ ...t.design }), props.toast(`「${t.name}」を適用しました`))}>
                  適用
                </button>
                <button type="button" class="btn small ghost" aria-label={`「${t.name}」を削除`} onClick={() => props.setTemplates(props.templates.filter((x) => x.id !== t.id))}>
                  削除
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sec>
    </div>
  );
}
