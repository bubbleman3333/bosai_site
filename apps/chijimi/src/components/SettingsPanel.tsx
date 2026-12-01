import { useState } from 'preact/hooks';
import { FORMAT_LABEL, type Mime, type OutFormat } from '../lib/format.ts';
import { CROP_RATIOS, DPI_CHOICES } from '../lib/presets.ts';
import { RENAME_EXAMPLES } from '../lib/rename.ts';
import { DEFAULT_SETTINGS, MAX_SAVED, type MetaMode, type SavedSetting, type Settings, type TabId } from '../lib/settings.ts';
import { cmToPx, type Fit, type ResizeMode, type Resize } from '../lib/size.ts';
import { Check, NumInput, Segmented } from './ui.tsx';

export const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'compress', label: '圧縮' },
  { id: 'resize', label: 'サイズ' },
  { id: 'crop', label: '切り抜き・回転' },
  { id: 'format', label: '形式' },
  { id: 'more', label: 'EXIF・名前' },
];

const RESIZE_MODES: Array<{ id: ResizeMode; label: string }> = [
  { id: 'none', label: '変えない' },
  { id: 'long', label: '長辺' },
  { id: 'width', label: '幅' },
  { id: 'height', label: '高さ' },
  { id: 'box', label: '幅と高さ' },
  { id: 'percent', label: '％' },
  { id: 'print', label: '印刷（cm）' },
];

const FIT_LABEL: Record<Fit, { label: string; desc: string }> = {
  contain: { label: '枠に収める', desc: '縦横比を保ち、指定の枠の中に収めます' },
  cover: { label: '切り抜いてぴったり', desc: 'はみ出す部分を切り抜いて指定の大きさに' },
  stretch: { label: '引き伸ばす', desc: '縦横比を無視して指定の大きさに' },
};

const FORMAT_DESC: Record<OutFormat, string> = {
  original: '元の形式で保存します（HEIC・GIF などは JPEG か PNG に）',
  jpeg: '写真向け。いちばん広く使える形式。透明は使えません',
  png: '画質が落ちない形式。文字・イラスト・透明な画像に',
  webp: 'JPEG より軽く、透明も使える。Web サイト・ブログに',
  avif: 'WebP よりさらに軽い新しい形式',
};

const BG_CHOICES = [
  { c: '#ffffff', label: '白' },
  { c: '#000000', label: '黒' },
  { c: '#f2f2f2', label: '薄いグレー' },
];

export type PanelProps = {
  tab: TabId;
  setTab: (t: TabId) => void;
  s: Settings;
  update: (patch: Partial<Settings>, keepPreset?: boolean) => void;
  caps: Mime[];
  /** 選んでいる画像の回転・反転 */
  rotate: (deg: number) => void;
  flip: (axis: 'h' | 'v') => void;
  resetOrient: () => void;
  orientAll: boolean;
  setOrientAll: (v: boolean) => void;
  resetCropPos: () => void;
  cropPosAll: () => void;
  /** 選んでいる画像の切り抜き枠の大きさ（0.2〜1） */
  cropZoom: number;
  setCropZoom: (z: number) => void;
  hasSelection: boolean;
  /** その他タブ用 */
  exifPanel: preact.ComponentChildren;
  renamePreview: string[];
  saved: SavedSetting[];
  onSave: (name: string) => void;
  onApplySaved: (id: string) => void;
  onDeleteSaved: (id: string) => void;
};

export function SettingsPanel(p: PanelProps) {
  const { s, update } = p;
  const onKeyTabs = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === p.tab);
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % TABS.length;
    if (e.key === 'ArrowLeft') n = (i - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') n = 0;
    if (e.key === 'End') n = TABS.length - 1;
    if (n < 0) return;
    e.preventDefault();
    p.setTab(TABS[n].id);
    document.getElementById(`tab-${TABS[n].id}`)?.focus();
  };
  return (
    <div class="panel">
      <div class="tabs" role="tablist" aria-label="設定" onKeyDown={onKeyTabs}>
        {TABS.map((t) => (
          <button
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            key={t.id}
            aria-selected={p.tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={p.tab === t.id ? 0 : -1}
            onClick={() => p.setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div class="tab-panel" role="tabpanel" id={`panel-${p.tab}`} aria-labelledby={`tab-${p.tab}`}>
        {p.tab === 'compress' && <CompressTab {...p} />}
        {p.tab === 'resize' && <ResizeTab s={s} update={update} />}
        {p.tab === 'crop' && <CropTab {...p} />}
        {p.tab === 'format' && <FormatTab s={s} update={update} caps={p.caps} />}
        {p.tab === 'more' && <MoreTab {...p} />}
      </div>
    </div>
  );
}

function CompressTab({ s, update }: PanelProps) {
  const lossless = s.format === 'png';
  return (
    <div class="stack">
      <div class="field">
        <div class="field-head">
          <label for="quality">画質</label>
          <output for="quality" class="big-num" data-testid="quality-value">
            {s.quality}
          </output>
        </div>
        <input
          id="quality"
          type="range"
          min={1}
          max={100}
          value={s.quality}
          aria-describedby="quality-help"
          onInput={(e) => update({ quality: Number((e.currentTarget as HTMLInputElement).value) }, true)}
        />
        <div class="chips" role="group" aria-label="画質のおすすめ">
          {[
            [60, '小さく'],
            [75, 'バランス'],
            [85, 'きれい'],
            [95, '最高'],
          ].map(([q, l]) => (
            <button type="button" class={`chip${s.quality === q ? ' on' : ''}`} key={q} onClick={() => update({ quality: q as number }, true)}>
              {l} {q}
            </button>
          ))}
        </div>
        <p class="help" id="quality-help">
          {lossless ? 'PNG は画質が落ちない形式のため、画質の指定はききません。小さくするには縮小するか、形式を JPEG・WebP にしてください。' : '写真は 75〜85 がおすすめ。数字が小さいほど軽く、粗くなります。'}
          {s.targetOn && !lossless ? ' 目標サイズがオンのときは、この値を上限に画質を自動で探します。' : ''}
        </p>
      </div>
      <div class="field box-field">
        <Check checked={s.targetOn} onChange={(v) => update({ targetOn: v }, true)} label="目標のファイルサイズを指定する" desc="収まるいちばん高い画質を自動で探します" testId="target-on" />
        {s.targetOn && (
          <div class="stack-sm">
            <div class="row">
              <NumInput id="target-kb" label="目標サイズ" unit="KB 以下" value={s.targetKB} min={5} max={100000} step={10} onChange={(v) => update({ targetKB: v }, true)} />
            </div>
            <div class="chips" role="group" aria-label="よく使う目標サイズ">
              {[100, 200, 300, 500, 1000, 2000].map((k) => (
                <button type="button" key={k} class={`chip${s.targetKB === k ? ' on' : ''}`} onClick={() => update({ targetKB: k }, true)}>
                  {k >= 1000 ? `${k / 1000}MB` : `${k}KB`}
                </button>
              ))}
            </div>
            <Check checked={s.allowShrink} onChange={(v) => update({ allowShrink: v }, true)} label="画質を下げても収まらないときは縮小する" />
            <p class="help">1KB＝1,000 バイトで計算します（1,024 バイトで数えるアップロード先でも超えません）。</p>
          </div>
        )}
      </div>
    </div>
  );
}

function ResizeTab({ s, update }: { s: Settings; update: PanelProps['update'] }) {
  const r = s.resize;
  const set = (patch: Partial<Resize>) => update({ resize: { ...r, ...patch } });
  const px = r.mode === 'print' ? { w: cmToPx(r.printW, r.dpi), h: cmToPx(r.printH, r.dpi) } : null;
  return (
    <div class="stack">
      <Segmented name="resize-mode" label="サイズの指定方法" value={r.mode} options={RESIZE_MODES} onChange={(mode) => set({ mode })} />
      {r.mode === 'none' && <p class="help">画素数（幅×高さ）は変えません。容量を大きく減らしたいときは「長辺」で 1,920px などに縮小するのが効果的です。</p>}
      {r.mode === 'long' && (
        <>
          <NumInput id="rs-long" label="長辺（長いほうの辺）" unit="px" value={r.long} min={1} max={16384} onChange={(long) => set({ long })} />
          <div class="chips" role="group" aria-label="よく使う長辺">
            {[640, 1080, 1280, 1600, 1920, 2560].map((n) => (
              <button type="button" key={n} class={`chip${r.long === n ? ' on' : ''}`} onClick={() => set({ long: n })}>
                {n}
              </button>
            ))}
          </div>
        </>
      )}
      {r.mode === 'width' && <NumInput id="rs-width" label="幅" unit="px" value={r.width} min={1} max={16384} onChange={(width) => set({ width })} />}
      {r.mode === 'height' && <NumInput id="rs-height" label="高さ" unit="px" value={r.height} min={1} max={16384} onChange={(height) => set({ height })} />}
      {r.mode === 'percent' && (
        <>
          <NumInput id="rs-percent" label="倍率" unit="%" value={r.percent} min={1} max={1000} onChange={(percent) => set({ percent })} />
          <div class="chips" role="group" aria-label="よく使う倍率">
            {[25, 50, 75, 150, 200].map((n) => (
              <button type="button" key={n} class={`chip${r.percent === n ? ' on' : ''}`} onClick={() => set({ percent: n })}>
                {n}%
              </button>
            ))}
          </div>
        </>
      )}
      {r.mode === 'box' && (
        <>
          <div class="row">
            <NumInput id="rs-bw" label="幅" unit="px" value={r.width} min={1} max={16384} onChange={(width) => set({ width })} />
            <button type="button" class="icon-btn swap" aria-label="幅と高さを入れ替える" title="幅と高さを入れ替える" onClick={() => set({ width: r.height, height: r.width })}>
              ⇄
            </button>
            <NumInput id="rs-bh" label="高さ" unit="px" value={r.height} min={1} max={16384} onChange={(height) => set({ height })} />
          </div>
          <fieldset class="radios">
            <legend>合わせ方（縦横比）</legend>
            {(Object.keys(FIT_LABEL) as Fit[]).map((f) => (
              <label key={f} class="radio">
                <input type="radio" name="fit" checked={r.fit === f} onChange={() => set({ fit: f })} />
                <span>
                  {FIT_LABEL[f].label}
                  {f === 'contain' && '（縦横比を固定）'}
                  <small>{FIT_LABEL[f].desc}</small>
                </span>
              </label>
            ))}
          </fieldset>
        </>
      )}
      {r.mode === 'print' && (
        <>
          <div class="row">
            <NumInput id="rs-pw" label="横" unit="cm" value={r.printW} min={0.1} max={200} step={0.1} onChange={(printW) => set({ printW })} />
            <button type="button" class="icon-btn swap" aria-label="横と縦を入れ替える" title="横と縦を入れ替える" onClick={() => set({ printW: r.printH, printH: r.printW })}>
              ⇄
            </button>
            <NumInput id="rs-ph" label="縦" unit="cm" value={r.printH} min={0.1} max={200} step={0.1} onChange={(printH) => set({ printH })} />
          </div>
          <div class="field">
            <label for="rs-dpi">解像度（dpi）</label>
            <select id="rs-dpi" value={String(r.dpi)} onChange={(e) => set({ dpi: Number((e.currentTarget as HTMLSelectElement).value) })}>
              {[...new Set([...DPI_CHOICES, r.dpi])].sort((a, b) => a - b).map((d) => (
                <option key={d} value={d}>
                  {d} dpi{d === 350 ? '（写真プリントの目安）' : d === 300 ? '（印刷の標準）' : d === 72 ? '（画面用）' : ''}
                </option>
              ))}
            </select>
          </div>
          <p class="calc" data-testid="print-px">
            {r.printW}×{r.printH}cm ÷ 2.54 × {r.dpi}dpi ＝ <strong>{px!.w}×{px!.h}px</strong>
          </p>
          <p class="help">比率どおりに切り抜いてから縮小し、JPEG・PNG には dpi も書き込みます。</p>
        </>
      )}
      {r.mode !== 'none' && r.mode !== 'print' && !(r.mode === 'box' && r.fit !== 'contain') && (
        <Check checked={r.noEnlarge} onChange={(noEnlarge) => set({ noEnlarge })} label="元より大きくしない" desc="指定より小さい画像は拡大せずそのまま" />
      )}
    </div>
  );
}

function CropTab(p: PanelProps) {
  const { s, update } = p;
  const forced = (s.resize.mode === 'box' && s.resize.fit === 'cover') || s.resize.mode === 'print';
  return (
    <div class="stack">
      {forced ? (
        <p class="note" data-testid="crop-forced">
          サイズの指定（{s.resize.mode === 'print' ? `印刷 ${s.resize.printW}×${s.resize.printH}cm` : `${s.resize.width}×${s.resize.height}px・切り抜いてぴったり`}）に合わせて切り抜きます。位置は左の画像で調整できます。
        </p>
      ) : (
        <>
          <div class="field">
            <label for="crop-ratio">切り抜く比率（幅:高さ）</label>
            <select id="crop-ratio" value={s.crop} onChange={(e) => update({ crop: (e.currentTarget as HTMLSelectElement).value })}>
              {CROP_RATIOS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          {s.crop === 'custom' && (
            <div class="row">
              <NumInput id="crop-w" label="幅の比" value={s.cropW} min={0.01} max={10000} onChange={(cropW) => update({ cropW })} />
              <span class="colon" aria-hidden="true">
                :
              </span>
              <NumInput id="crop-h" label="高さの比" value={s.cropH} min={0.01} max={10000} onChange={(cropH) => update({ cropH })} />
            </div>
          )}
        </>
      )}
      {(forced || s.crop !== 'none') && (
        <div class="field">
          <div class="field-head">
            <label for="crop-zoom">枠の大きさ（選んでいる画像）</label>
            <output for="crop-zoom" data-testid="crop-zoom-value">
              {Math.round(p.cropZoom * 100)}%
            </output>
          </div>
          <input
            id="crop-zoom"
            type="range"
            min={20}
            max={100}
            value={Math.round(p.cropZoom * 100)}
            disabled={!p.hasSelection}
            onInput={(e) => p.setCropZoom(Number((e.currentTarget as HTMLInputElement).value) / 100)}
          />
          <p class="help">小さくすると、写真の一部を大きく切り抜けます（顔のアップなど）。位置は画像の上でドラッグ・矢印キーで動かせます。</p>
        </div>
      )}
      {(forced || s.crop !== 'none') && (
        <div class="row wrap">
          <button type="button" class="btn small" disabled={!p.hasSelection} onClick={p.resetCropPos}>
            枠を中央に戻す
          </button>
          <button type="button" class="btn small" disabled={!p.hasSelection} onClick={p.cropPosAll}>
            この位置をすべての画像に
          </button>
        </div>
      )}
      <fieldset class="group">
        <legend>回転・反転</legend>
        <div class="row wrap">
          <button type="button" class="btn" disabled={!p.hasSelection} onClick={() => p.rotate(-90)}>
            ⟲ 左に回転
          </button>
          <button type="button" class="btn" disabled={!p.hasSelection} onClick={() => p.rotate(90)}>
            ⟳ 右に回転
          </button>
          <button type="button" class="btn" disabled={!p.hasSelection} onClick={() => p.flip('h')}>
            ⇆ 左右反転
          </button>
          <button type="button" class="btn" disabled={!p.hasSelection} onClick={() => p.flip('v')}>
            ⇅ 上下反転
          </button>
          <button type="button" class="btn ghost" disabled={!p.hasSelection} onClick={p.resetOrient}>
            元に戻す
          </button>
        </div>
        <Check checked={p.orientAll} onChange={p.setOrientAll} label="すべての画像に同じ操作をする" desc="オフのときは選んでいる画像だけ" />
      </fieldset>
    </div>
  );
}

function FormatTab({ s, update, caps }: { s: Settings; update: PanelProps['update']; caps: Mime[] }) {
  const avifOk = caps.includes('image/avif');
  const webpOk = caps.includes('image/webp');
  const formats: OutFormat[] = ['original', 'jpeg', 'png', 'webp', 'avif'];
  const disabled = (f: OutFormat) => (f === 'avif' && !avifOk) || (f === 'webp' && !webpOk);
  return (
    <div class="stack">
      <fieldset class="cards">
        <legend>保存する形式</legend>
        {formats.map((f) => (
          <label key={f} class={`card-opt${s.format === f ? ' on' : ''}${disabled(f) ? ' disabled' : ''}`}>
            <input type="radio" name="format" value={f} checked={s.format === f} disabled={disabled(f)} onChange={() => update({ format: f })} />
            <span>
              <b>{FORMAT_LABEL[f]}</b>
              <small>{disabled(f) ? 'お使いのブラウザは、この形式での保存に対応していません' : FORMAT_DESC[f]}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {!avifOk && (
        <p class="note" data-testid="avif-note">
          AVIF での保存は、お使いのブラウザが対応していないため選べません（AVIF の画像の読み込みはできます）。同じように軽く、ほぼすべてのブラウザで表示できる WebP がおすすめです。
        </p>
      )}
      <fieldset class="group">
        <legend>透明な部分の背景色（JPEG など透明を使えない形式）</legend>
        <div class="row wrap">
          {BG_CHOICES.map((b) => (
            <button type="button" key={b.c} class={`swatch-btn${s.bg === b.c ? ' on' : ''}`} aria-pressed={s.bg === b.c} onClick={() => update({ bg: b.c }, true)}>
              <span class="swatch" style={{ background: b.c }} aria-hidden="true" />
              {b.label}
            </button>
          ))}
          <label class="swatch-btn">
            <input type="color" value={s.bg} onInput={(e) => update({ bg: (e.currentTarget as HTMLInputElement).value }, true)} aria-label="背景色を自由に選ぶ" />
            好きな色
          </label>
        </div>
        <p class="help">PNG・WebP では透明のまま保存します。</p>
      </fieldset>
    </div>
  );
}

const META_LABEL: Record<MetaMode, { label: string; desc: string }> = {
  all: { label: 'すべて消す（おすすめ）', desc: '位置情報・カメラの機種・撮影日時などをすべて取り除きます' },
  gps: { label: '位置情報だけ消す', desc: '撮影日時やカメラの情報は残します（JPEG で保存するとき）' },
  keep: { label: '残す', desc: '元の EXIF を残します（JPEG で保存するとき。向きとサムネイルは直します）' },
};

function MoreTab(p: PanelProps) {
  const { s, update } = p;
  const [name, setName] = useState('');
  return (
    <div class="stack">
      <fieldset class="radios">
        <legend>EXIF（撮影情報・位置情報）</legend>
        {(Object.keys(META_LABEL) as MetaMode[]).map((m) => (
          <label key={m} class="radio">
            <input type="radio" name="meta" checked={s.meta === m} onChange={() => update({ meta: m }, true)} />
            <span>
              {META_LABEL[m].label}
              <small>{META_LABEL[m].desc}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {p.exifPanel}
      <fieldset class="group">
        <legend>ファイル名のルール</legend>
        <div class="field">
          <label for="rename-tpl">名前のテンプレート</label>
          <input
            id="rename-tpl"
            type="text"
            value={s.rename.template}
            autoComplete="off"
            spellcheck={false}
            aria-describedby="rename-help"
            onInput={(e) => update({ rename: { ...s.rename, template: (e.currentTarget as HTMLInputElement).value } }, true)}
          />
        </div>
        <p class="help" id="rename-help">
          記号: <code>{'{name}'}</code> 元の名前・<code>{'{n}'}</code> 連番・<code>{'{w}'}</code> 幅・<code>{'{h}'}</code> 高さ・<code>{'{date}'}</code> 日付・<code>{'{fmt}'}</code> 形式。拡張子は自動で付きます。
        </p>
        <div class="chips" role="group" aria-label="テンプレートの例">
          {RENAME_EXAMPLES.map((x) => (
            <button type="button" key={x.template} class={`chip${s.rename.template === x.template ? ' on' : ''}`} onClick={() => update({ rename: { ...s.rename, template: x.template } }, true)}>
              {x.label}
            </button>
          ))}
        </div>
        <div class="row wrap">
          <NumInput id="rename-start" label="連番の開始" value={s.rename.start} min={0} max={999999} onChange={(start) => update({ rename: { ...s.rename, start } }, true)} />
          <NumInput id="rename-digits" label="連番の桁数（0 でそろえない）" value={s.rename.digits} min={0} max={8} onChange={(digits) => update({ rename: { ...s.rename, digits } }, true)} />
        </div>
        <Check checked={s.rename.spaceToUnderscore} onChange={(v) => update({ rename: { ...s.rename, spaceToUnderscore: v } }, true)} label="空白を _ に置き換える" />
        <Check checked={s.rename.lowercase} onChange={(v) => update({ rename: { ...s.rename, lowercase: v } }, true)} label="英字を小文字にする" />
        {p.renamePreview.length > 0 && (
          <div class="rename-preview">
            <p class="help">保存される名前（先頭の 3 枚）</p>
            <ul data-testid="rename-preview">
              {p.renamePreview.slice(0, 3).map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        )}
      </fieldset>
      <fieldset class="group">
        <legend>設定の保存</legend>
        <p class="help">今の設定は自動で保存され、次に開いたときも使えます。よく使う組み合わせは名前を付けて {MAX_SAVED} 個まで保存できます。</p>
        <form
          class="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            p.onSave(name.trim());
            setName('');
          }}
        >
          <div class="field grow">
            <label for="save-name" class="sr-only">
              保存する名前
            </label>
            <input id="save-name" type="text" placeholder="例: ブログ用" maxLength={40} value={name} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
          </div>
          <button type="submit" class="btn" disabled={!name.trim() || p.saved.length >= MAX_SAVED}>
            名前を付けて保存
          </button>
        </form>
        {p.saved.length > 0 && (
          <ul class="saved-list" data-testid="saved-list">
            {p.saved.map((x) => (
              <li key={x.id}>
                <span class="saved-name">{x.name}</span>
                <button type="button" class="btn small" onClick={() => p.onApplySaved(x.id)}>
                  使う
                </button>
                <button type="button" class="btn small ghost" aria-label={`「${x.name}」を削除`} onClick={() => p.onDeleteSaved(x.id)}>
                  削除
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" class="btn ghost small" onClick={() => update({ ...DEFAULT_SETTINGS })}>
          設定を初期状態に戻す
        </button>
      </fieldset>
    </div>
  );
}
