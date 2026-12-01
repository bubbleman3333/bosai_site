import { useRef, useState } from 'preact/hooks';
import type { CompressStats } from '../engine/types.ts';
import { formatBytes } from '../lib/filename.ts';
import { PAPERS, type PaperId } from '../lib/paper.ts';
import { NUM_FORMATS, type NumFormat, type NumPos } from '../lib/place.ts';
import { COMPRESS, DPI_LIST, PER_PAGE, type CompressLevel, type Prefs } from '../lib/settings.ts';
import type { SplitMode, SplitPlan } from '../lib/split.ts';
import type { PageItem, SrcFile } from '../state.ts';
import { useDragSort } from './dragSort.ts';
import { Field, Icon, Radios, Toggle } from './ui.tsx';

type SetPrefs = (f: (p: Prefs) => Prefs) => void;
export type Meta = { title: string; author: string; subject: string; keywords: string; strip: boolean };
export type ResultInfo = { name: string; pages: number; before: number; after: number; stats?: CompressStats; noEffect?: boolean; pending?: Uint8Array };

const num = (e: Event) => Number((e.target as HTMLInputElement).value);
const val = (e: Event) => (e.target as HTMLInputElement).value;

// ---------------- 結合・保存（ファイルの一覧） ----------------

function RangeInput({ file, onRange }: { file: SrcFile; onRange: (id: string, text: string) => string | null }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const id = `range-${file.id}`;
  const apply = () => {
    const e = onRange(file.id, text);
    setErr(e);
    if (!e) setText('');
  };
  return (
    <div class="range-row">
      <label for={id} class="small-label">
        使うページ
      </label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        placeholder={`例: 1-3,5（全 ${file.pageCount}）`}
        value={text}
        onInput={(e) => setText(val(e))}
        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), apply())}
        aria-invalid={!!err}
        aria-describedby={err ? `${id}-err` : undefined}
        data-testid="range-input"
      />
      <button type="button" class="btn small" onClick={apply} disabled={!text.trim()} data-testid="range-apply">
        適用
      </button>
      {err && (
        <p class="error" id={`${id}-err`} role="alert">
          {err}
        </p>
      )}
    </div>
  );
}

export function FileList(p: {
  files: SrcFile[];
  items: PageItem[];
  onMove: (id: string, dir: -1 | 1) => void;
  onDropFile: (id: string, to: number) => void;
  onRemove: (id: string) => void;
  onRange: (id: string, text: string) => string | null;
  onSort: () => void;
  onUnlock: (id: string) => void;
  fileNo: Map<string, number>;
}) {
  const ref = useRef<HTMLOListElement>(null);
  const movable = p.files.filter((f) => f.status !== 'locked');
  const { dragKey, dropIndex, onPointerDown } = useDragSort({
    container: ref,
    itemSelector: ':scope > li.frow.movable',
    axis: 'y',
    onDrop: p.onDropFile,
    ghostText: (k) => p.files.find((f) => f.id === k)?.name ?? '',
  });
  const counts = new Map<string, number>();
  for (const it of p.items) if (!it.blank) counts.set(it.src, (counts.get(it.src) ?? 0) + 1);
  return (
    <div class="pane">
      <div class="pane-head">
        <h2>ファイル（結合する順）</h2>
        {movable.length > 1 && (
          <button type="button" class="btn small ghost" onClick={p.onSort}>
            <Icon name="sort" size={16} /> 名前順
          </button>
        )}
      </div>
      {p.files.length === 0 ? (
        <p class="muted">PDF を 2 つ以上追加すると、この順につなげて 1 つの PDF にします。ページの一覧をドラッグすると、ページ単位でも並べ替えられます。</p>
      ) : (
        <ol class="files" ref={ref}>
          {p.files.map((f) => {
            const i = movable.indexOf(f);
            const locked = f.status === 'locked';
            const cls = ['frow', !locked && 'movable', dragKey === f.id && 'is-dragging', i >= 0 && dropIndex === i && 'drop-before', i === movable.length - 1 && dropIndex === movable.length && 'drop-after'].filter(Boolean).join(' ');
            const used = counts.get(f.id) ?? 0;
            return (
              <li class={cls} key={f.id} data-testid="file-row" style={{ '--fc': `var(--f${f.color})` }} onPointerDown={(e) => !locked && onPointerDown(e as unknown as PointerEvent, f.id)}>
                <span class="handle" data-drag-handle aria-hidden="true">
                  <Icon name="grip" size={16} />
                </span>
                <div class="fmain">
                  <p class="fname" title={f.name}>
                    <span class="fno">{p.fileNo.get(f.id)}</span>
                    {f.name}
                  </p>
                  <p class="fmeta">
                    {locked ? (
                      <>
                        <Icon name="lock" size={13} /> パスワード付き
                      </>
                    ) : f.status === 'loading' ? (
                      '読み込み中…'
                    ) : (
                      <>
                        {f.kind === 'image' ? `画像 ${f.pages[0]?.w}×${f.pages[0]?.h}px` : `${used === f.pageCount ? `${f.pageCount} ページ` : `${used} / ${f.pageCount} ページ`}`}・{formatBytes(f.size)}
                        {f.encrypted && (
                          <span class="tag warn">
                            <Icon name="lock" size={12} /> 表示のみ
                          </span>
                        )}
                        {f.outline && f.outline.length > 0 && <span class="tag">しおり {f.outline.length}</span>}
                      </>
                    )}
                  </p>
                  {locked && (
                    <button type="button" class="btn small" onClick={() => p.onUnlock(f.id)}>
                      パスワードを入れて開く
                    </button>
                  )}
                  {!locked && f.kind === 'pdf' && f.status === 'ready' && f.pageCount > 1 && <RangeInput file={f} onRange={p.onRange} />}
                </div>
                <div class="factions">
                  <button type="button" class="icon-btn" disabled={i <= 0} onClick={() => p.onMove(f.id, -1)} aria-label={`「${f.name}」を前へ`}>
                    <Icon name="up" size={16} />
                  </button>
                  <button type="button" class="icon-btn" disabled={i < 0 || i >= movable.length - 1} onClick={() => p.onMove(f.id, 1)} aria-label={`「${f.name}」を後ろへ`}>
                    <Icon name="down" size={16} />
                  </button>
                  <button type="button" class="icon-btn danger" onClick={() => p.onRemove(f.id)} aria-label={`「${f.name}」を外す`}>
                    <Icon name="x" size={16} />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <p class="hint">ファイルの行をドラッグ（スマホは左のつまみ）か ↑↓ で順番を変えられます。「使うページ」に「1-3,5」のように入れると、そのファイルから使うページと順番を指定できます（「5-1」で逆順）。</p>
    </div>
  );
}

// ---------------- 分割 ----------------

export function SplitPanel(p: { prefs: Prefs; setPrefs: SetPrefs; ranges: string; setRanges: (s: string) => void; plan: SplitPlan; hasBookmarks: boolean; cutCount: number; onClearCuts: () => void; disabled: boolean; onRun: () => void }) {
  const mode = p.prefs.splitMode;
  const modes: { value: SplitMode; label: string }[] = [
    { value: 'every', label: '◯ページごと' },
    { value: 'single', label: '1 ページずつ' },
    { value: 'ranges', label: '範囲を指定' },
    { value: 'bookmarks', label: 'しおり（目次）ごと' },
    { value: 'cut', label: '一覧で区切る' },
  ];
  const parts = p.plan.ok ? p.plan.parts : [];
  return (
    <div class="pane">
      <h2>PDF を分割</h2>
      <Radios legend="分け方" value={mode} options={modes} onChange={(v) => p.setPrefs((x) => ({ ...x, splitMode: v }))} />
      {mode === 'every' && (
        <Field label="何ページごとに分けるか" hint="例: 2 なら 1-2・3-4・5-6 …（端数は最後のファイルに）">
          {(id, hid) => <input id={id} type="number" min={1} max={9999} value={p.prefs.splitEvery} aria-describedby={hid} onInput={(e) => p.setPrefs((x) => ({ ...x, splitEvery: Math.max(1, Math.round(num(e) || 1)) }))} data-testid="split-every" />}
        </Field>
      )}
      {mode === 'ranges' && (
        <Field label="ファイルごとのページ範囲" hint="カンマで区切った 1 つずつが 1 つの PDF になります。例: 1-3,4-6,7-（7 ページ目から最後まで）。1 つだけ書けば、その範囲の抽出です。">
          {(id, hid) => <input id={id} type="text" inputMode="numeric" placeholder="1-3,4-6,7-" value={p.ranges} aria-describedby={hid} onInput={(e) => p.setRanges(val(e))} data-testid="split-ranges" />}
        </Field>
      )}
      {mode === 'bookmarks' && <p class="muted">{p.hasBookmarks ? 'PDF のしおり（目次）の最上位の項目ごとに分け、見出しをファイル名に付けます。' : '読み込んだ PDF にしおり（目次）がありません。'}</p>}
      {mode === 'cut' && (
        <div class="cut-help">
          <p class="muted">
            ページ一覧の各ページの右下にある <Icon name="cut" size={14} /> を押すと、そのページの後ろで区切ります（{p.cutCount} か所）。
          </p>
          {p.cutCount > 0 && (
            <button type="button" class="btn small ghost" onClick={p.onClearCuts}>
              区切りをすべて消す
            </button>
          )}
        </div>
      )}
      <div class="plan" aria-live="polite">
        {p.disabled && parts.length === 0 ? null : p.plan.ok ? (
          <>
            <p class="plan-head">
              <strong data-testid="plan-count">{parts.length}</strong> 個の PDF に分けます
            </p>
            <ol class="plan-list">
              {parts.slice(0, 30).map((x, i) => (
                <li key={i} data-testid="plan-part">
                  <span class="pno">{String(i + 1).padStart(2, '0')}</span>
                  <span class="plabel">{x.title ? `${x.title}（${x.label}）` : `${x.label} ページ目`}</span>
                  <span class="pcount">{x.pages.length} ページ</span>
                </li>
              ))}
              {parts.length > 30 && <li class="more">ほか {parts.length - 30} 個</li>}
            </ol>
          </>
        ) : (
          <p class="error" data-testid="plan-error">
            {p.plan.error}
          </p>
        )}
      </div>
      <button type="button" class="btn primary wide" disabled={p.disabled || !p.plan.ok} onClick={p.onRun} data-testid="split-save">
        <Icon name="save" /> 分割して保存{parts.length > 1 ? '（ZIP）' : ''}
      </button>
      <p class="hint">ページ番号・透かし・情報・軽量化の設定は、分けたそれぞれの PDF にも使われます。並べ替えや回転をしたあとの順番で分けます。</p>
    </div>
  );
}

// ---------------- 画像→PDF ----------------

export function ImagesPanel(p: { prefs: Prefs; setPrefs: SetPrefs; imageCount: number; onAdd: () => void }) {
  const L = p.prefs.layout;
  const set = (patch: Partial<Prefs['layout']>) => p.setPrefs((x) => ({ ...x, layout: { ...x.layout, ...patch } }));
  return (
    <div class="pane">
      <h2>画像を PDF にする</h2>
      <p class="muted">
        JPEG・PNG（WebP・GIF・BMP も可）を追加すると、1 枚ずつ PDF のページになります。PDF と混ぜて並べることもできます。
        {p.imageCount > 0 ? `いま ${p.imageCount} 枚の画像があります。` : ''}
      </p>
      <button type="button" class="btn" onClick={p.onAdd}>
        <Icon name="plus" /> 画像を追加
      </button>
      <Field label="用紙サイズ">
        {(id) => (
          <select id={id} value={L.paper} onChange={(e) => set({ paper: val(e) as PaperId })} data-testid="paper">
            {PAPERS.map((x) => (
              <option value={x.id} key={x.id}>
                {x.label}
              </option>
            ))}
            <option value="image">画像と同じ大きさ</option>
          </select>
        )}
      </Field>
      {L.paper !== 'image' && (
        <>
          <Radios
            legend="向き"
            value={L.orientation}
            options={[
              { value: 'auto', label: '自動（画像に合わせる）' },
              { value: 'portrait', label: '縦' },
              { value: 'landscape', label: '横' },
            ]}
            onChange={(v) => set({ orientation: v })}
          />
          <Radios legend="1 枚に並べる数" value={L.perPage} options={PER_PAGE.map((n) => ({ value: n, label: `${n}` }))} onChange={(v) => set({ perPage: v })} />
        </>
      )}
      <Radios
        legend="余白"
        value={L.margin}
        options={[0, 5, 10, 20].map((m) => ({ value: m, label: m === 0 ? 'なし' : `${m}mm` }))}
        onChange={(v) => set({ margin: v })}
      />
      {L.paper !== 'image' && L.perPage > 1 && <Radios legend="画像どうしの間隔" value={L.gap} options={[0, 3, 5, 10].map((m) => ({ value: m, label: m === 0 ? 'なし' : `${m}mm` }))} onChange={(v) => set({ gap: v })} />}
      <p class="hint">画像は縦横比を保ったまま、余白の内側に収めて中央に置きます（拡大もします）。スマホの写真の向き（EXIF）は自動で直します。画像の画質は落としません（JPEG・PNG はそのまま埋めこみます）。</p>
    </div>
  );
}

// ---------------- PDF→画像 ----------------

export function ToImagePanel(p: { prefs: Prefs; setPrefs: SetPrefs; selCount: number; first: { w: number; h: number } | null; disabled: boolean; onRun: () => void; count: number }) {
  const e = p.prefs.exportImg;
  const set = (patch: Partial<Prefs['exportImg']>) => p.setPrefs((x) => ({ ...x, exportImg: { ...x.exportImg, ...patch } }));
  const px = p.first ? `${Math.round((p.first.w * e.dpi) / 72)}×${Math.round((p.first.h * e.dpi) / 72)}px` : null;
  return (
    <div class="pane">
      <h2>PDF を画像にする</h2>
      <Radios
        legend="画像の形式"
        value={e.format}
        options={[
          { value: 'png', label: 'PNG（文字がくっきり）' },
          { value: 'jpeg', label: 'JPEG（写真向き・軽い）' },
        ]}
        onChange={(v) => set({ format: v })}
      />
      <Radios legend="解像度" value={e.dpi} options={DPI_LIST.map((d) => ({ value: d, label: `${d}dpi` }))} onChange={(v) => set({ dpi: v })} />
      {px && <p class="hint">1 ページ目は {px} になります。スライドや SNS なら 150dpi、印刷なら 300dpi が目安です。</p>}
      {e.format === 'jpeg' && (
        <Field label={`JPEG の画質（${Math.round(e.quality * 100)}）`}>
          {(id) => <input id={id} type="range" min={0.4} max={1} step={0.05} value={e.quality} onInput={(ev) => set({ quality: num(ev) })} />}
        </Field>
      )}
      <Radios
        legend="書き出すページ"
        value={e.target}
        options={[
          { value: 'all', label: 'すべて' },
          { value: 'selected', label: `選んだページ（${p.selCount}）`, disabled: p.selCount === 0 },
        ]}
        onChange={(v) => set({ target: v })}
      />
      <button type="button" class="btn primary wide" disabled={p.disabled} onClick={p.onRun} data-testid="img-save">
        <Icon name="save" /> {p.count > 1 ? `${p.count} 枚の画像を保存（ZIP）` : '画像を保存'}
      </button>
      <p class="hint">回転したページは回転したまま画像になります。ページ番号・透かしは画像には入りません（入れたいときは PDF を保存してから、その PDF を画像にしてください）。</p>
    </div>
  );
}

// ---------------- ページ番号・透かし ----------------

const POS_LABEL: Record<NumPos, string> = { 'top-left': '左上', 'top-center': '上中央', 'top-right': '右上', 'bottom-left': '左下', 'bottom-center': '下中央', 'bottom-right': '右下' };

export function StampPanel(p: { prefs: Prefs; setPrefs: SetPrefs }) {
  const n = p.prefs.numbers;
  const w = p.prefs.watermark;
  const setN = (patch: Partial<Prefs['numbers']>) => p.setPrefs((x) => ({ ...x, numbers: { ...x.numbers, ...patch } }));
  const setW = (patch: Partial<Prefs['watermark']>) => p.setPrefs((x) => ({ ...x, watermark: { ...x.watermark, ...patch } }));
  return (
    <div class="pane">
      <h2>ページ番号</h2>
      <Toggle label="ページ番号を入れる" checked={n.on} onChange={(v) => setN({ on: v })} testid="numbers-on" />
      {n.on && (
        <div class="sub">
          <fieldset class="pos-grid">
            <legend>位置</legend>
            {(['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'] as NumPos[]).map((pos) => (
              <label class={`pos${n.pos === pos ? ' on' : ''}`} key={pos}>
                <input type="radio" name="numpos" checked={n.pos === pos} onChange={() => setN({ pos })} />
                <span>{POS_LABEL[pos]}</span>
              </label>
            ))}
          </fieldset>
          <Field label="書式">
            {(id) => (
              <select id={id} value={n.format} onChange={(e) => setN({ format: val(e) as NumFormat })} data-testid="num-format">
                {NUM_FORMATS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <div class="row2">
            <Field label="開始番号">{(id) => <input id={id} type="number" min={0} max={99999} value={n.start} onInput={(e) => setN({ start: Math.max(0, Math.round(num(e) || 0)) })} />}</Field>
            <Field label="文字の大きさ（pt）">{(id) => <input id={id} type="number" min={6} max={48} value={n.size} onInput={(e) => setN({ size: Math.min(48, Math.max(6, num(e) || 11)) })} />}</Field>
            <Field label="端からの距離（mm）">{(id) => <input id={id} type="number" min={3} max={40} value={n.margin} onInput={(e) => setN({ margin: Math.min(40, Math.max(3, num(e) || 10)) })} />}</Field>
          </div>
          <Toggle label="1 ページ目（表紙）には入れない" checked={n.skipFirst} onChange={(v) => setN({ skipFirst: v })} />
          {n.skipFirst && <Toggle label="表紙も 1 ページと数える" desc="オフなら 2 ページ目が開始番号になります" checked={n.countSkipped} onChange={(v) => setN({ countSkipped: v })} />}
          <p class="hint">番号は PDF 標準のフォント（Helvetica）で入れるため、数字と英字の書式だけです。回転したページにも、見た目の向きに合わせて入ります。</p>
        </div>
      )}
      <h2>透かし（文字）</h2>
      <Toggle label="透かしを入れる" checked={w.on} onChange={(v) => setW({ on: v })} testid="wm-on" />
      {w.on && (
        <div class="sub">
          <Field label="文字" hint="日本語も使えます（例: 社外秘・コピー禁止・DRAFT・見本）">
            {(id, hid) => <input id={id} type="text" maxLength={60} value={w.text} aria-describedby={hid} onInput={(e) => setW({ text: val(e) })} data-testid="wm-text" />}
          </Field>
          <div class="chips" role="group" aria-label="よく使う文字">
            {['社外秘', 'コピー禁止', '見本', '複製厳禁', 'CONFIDENTIAL', 'DRAFT'].map((t) => (
              <button type="button" class={`chip${w.text === t ? ' on' : ''}`} key={t} onClick={() => setW({ text: t })} aria-pressed={w.text === t}>
                {t}
              </button>
            ))}
          </div>
          <div class="row2">
            <Field label="大きさ（pt）">{(id) => <input id={id} type="number" min={12} max={200} value={w.size} onInput={(e) => setW({ size: Math.min(200, Math.max(12, num(e) || 72)) })} />}</Field>
            <Field label="角度（度）">{(id) => <input id={id} type="number" min={-90} max={90} value={w.angle} onInput={(e) => setW({ angle: Math.min(90, Math.max(-90, num(e) || 0)) })} />}</Field>
            <Field label="色">{(id) => <input id={id} type="color" value={w.color} onInput={(e) => setW({ color: val(e) })} />}</Field>
          </div>
          <Field label={`濃さ（${Math.round(w.opacity * 100)}%）`}>{(id) => <input id={id} type="range" min={0.05} max={0.8} step={0.05} value={w.opacity} onInput={(e) => setW({ opacity: num(e) })} />}</Field>
          <Toggle label="ページ全体に並べる（タイル）" checked={w.tile} onChange={(v) => setW({ tile: v })} />
          <p class="hint">透かしの文字は、この端末のフォントで画像として描いて PDF に入れます（フォントを埋めこまないので軽く、日本語も崩れません）。PDF の中で文字として検索・選択はできません。</p>
        </div>
      )}
      <p class="hint">ページ一覧のサムネイルに、おおよその位置を表示しています。</p>
    </div>
  );
}

// ---------------- 情報・軽量化 ----------------

export function InfoPanel(p: { prefs: Prefs; setPrefs: SetPrefs; meta: Meta; setMeta: (m: Meta) => void; result: ResultInfo | null; disabled: boolean; onCompress: () => void; onSaveAnyway: () => void }) {
  const m = p.meta;
  const r = p.result;
  const levels: { value: CompressLevel; label: string }[] = [{ value: 'off', label: 'しない' }, ...(Object.keys(COMPRESS) as (keyof typeof COMPRESS)[]).map((k) => ({ value: k as CompressLevel, label: COMPRESS[k].label }))];
  return (
    <div class="pane">
      <h2>軽量化（圧縮）</h2>
      <Radios legend="画像の再圧縮" value={p.prefs.compress} options={levels} onChange={(v) => p.setPrefs((x) => ({ ...x, compress: v }))} inline={false} />
      <p class="hint">PDF の中の写真・スキャン画像を JPEG で圧縮し直し、大きすぎる画像は縮小します（強: 長辺 1,400px・中: 2,000px・弱: 3,000px まで）。文字や図形（ベクター）はそのままです。使われていないデータも取りのぞきます。</p>
      <button type="button" class="btn primary wide" disabled={p.disabled} onClick={p.onCompress} data-testid="compress-save">
        <Icon name="save" /> 軽量化して保存
      </button>
      {r && (
        <div class={`result${r.noEffect ? ' warn' : ''}`} data-testid="result" role="status">
          <p class="r-name">{r.name}</p>
          <p class="r-size">
            {formatBytes(r.before)} → <strong>{formatBytes(r.after)}</strong>
            {r.before > 0 && <span class={`pct ${r.after < r.before ? 'down' : 'up'}`}>{r.after < r.before ? `−${Math.round((1 - r.after / r.before) * 100)}%` : `+${Math.round((r.after / r.before - 1) * 100)}%`}</span>}
          </p>
          {r.stats && <p class="r-detail">画像 {r.stats.images} 個のうち {r.stats.recompressed} 個を圧縮し直しました</p>}
          {r.noEffect && (
            <>
              <p class="r-detail" data-testid="no-effect">
                効果がありませんでした。この PDF はすでに軽いか、圧縮できる画像が入っていません（文字だけの PDF など）。元のファイルをそのまま使うのがおすすめです。
              </p>
              {r.pending && (
                <button type="button" class="btn small" onClick={p.onSaveAnyway}>
                  それでも保存する
                </button>
              )}
            </>
          )}
        </div>
      )}
      <h2>文書のプロパティ（メタデータ）</h2>
      <Toggle label="情報をすべて削除して保存" desc="タイトル・作成者・作成ソフト・日時などを入れません" checked={m.strip} onChange={(v) => p.setMeta({ ...m, strip: v })} testid="meta-strip" />
      {!m.strip && (
        <div class="sub">
          <Field label="タイトル">{(id) => <input id={id} type="text" value={m.title} onInput={(e) => p.setMeta({ ...m, title: val(e) })} data-testid="meta-title" />}</Field>
          <Field label="作成者">{(id) => <input id={id} type="text" value={m.author} onInput={(e) => p.setMeta({ ...m, author: val(e) })} data-testid="meta-author" />}</Field>
          <Field label="サブタイトル（件名）">{(id) => <input id={id} type="text" value={m.subject} onInput={(e) => p.setMeta({ ...m, subject: val(e) })} />}</Field>
          <Field label="キーワード" hint="カンマ区切り">
            {(id, hid) => <input id={id} type="text" value={m.keywords} aria-describedby={hid} onInput={(e) => p.setMeta({ ...m, keywords: val(e) })} />}
          </Field>
          <p class="hint">最初に読み込んだ PDF の情報を引き継いでいます。空欄の項目は入れません。</p>
        </div>
      )}
    </div>
  );
}
