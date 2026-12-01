import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { AdSlot } from './components/AdSlot.tsx';
import { Camera } from './components/Camera.tsx';
import { Editor, type BrushMode } from './components/Editor.tsx';
import { PrintPanel } from './components/PrintPanel.tsx';
import { SizePanel } from './components/SizePanel.tsx';
import { Dialog, Segmented, Slider, Toggle, useToast } from './components/ui.tsx';
import { autoBackgroundMask, BG_COLORS, brushLine, hexToRgb, NO_ADJUST, type Adjust } from './lib/imageops.ts';
import { LoadError, loadFile, loadUrl, processed, renderPhoto, sampleCanvas, toWork, type Work } from './lib/render.ts';
import { findPaper, findSpec, fmt, type PhotoSpec } from './lib/specs.ts';
import { clearPhoto, loadPhoto, loadSettings, savePhoto, saveSettings, type Settings } from './lib/storage.ts';
import { clampTransform, effectiveDpi, initialTransform, ROT_MAX, ZOOM_MIN, type Transform } from './lib/transform.ts';
import { findPage } from './site.ts';

type Tab = 'size' | 'adjust' | 'color' | 'bg' | 'print';
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'size', label: 'サイズ' },
  { id: 'adjust', label: '位置' },
  { id: 'color', label: '明るさ・色' },
  { id: 'bg', label: '背景' },
  { id: 'print', label: '印刷・保存' },
];

type Snap = { transforms: Record<string, Transform>; adjust: Adjust; mask: Uint8Array | null };
const HISTORY_MAX = 30;

const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable) && !(el instanceof HTMLInputElement && (el.type === 'range' || el.type === 'checkbox' || el.type === 'radio'));

export function App({ pageId }: { pageId: string }) {
  const page = findPage(pageId);
  const init = page.init;
  const [settings, setSettings] = useState<Settings>(() => {
    const s = loadSettings();
    return { ...s, spec: init.spec ?? s.spec, paper: init.paper ?? s.paper };
  });
  const update = useCallback((p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p })), []);
  const [work, setWork] = useState<Work | null>(null);
  const [transforms, setTransforms] = useState<Record<string, Transform>>({});
  const [adjust, setAdjust] = useState<Adjust>(NO_ADJUST);
  const [mask, setMask] = useState<Uint8Array | null>(null);
  const [maskVer, setMaskVer] = useState(0);
  const [maskAuto, setMaskAuto] = useState(false);
  const [tab, setTab] = useState<Tab>(init.tab ?? 'size');
  const [brush, setBrush] = useState<BrushMode>(null);
  const [brushSize, setBrushSize] = useState(28);
  const [camera, setCamera] = useState(false);
  const [help, setHelp] = useState(false);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState('');
  const [histVer, setHistVer] = useState(0);
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const spec = findSpec(settings.spec, settings.custom);
  const t: Transform = transforms[spec.id] ?? (work ? initialTransform(work.w, work.h, spec.w, spec.h) : { zoom: 1, ox: 0, oy: 0, rot: 0 });

  // 設定を記憶（写真は含めない）
  useEffect(() => {
    saveSettings(settings);
    const th = settings.theme;
    if (th === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = th;
  }, [settings]);

  // ---- 元に戻す・やり直す ----
  const cur = useRef<Snap>({ transforms, adjust, mask });
  cur.current = { transforms, adjust, mask };
  const past = useRef<Snap[]>([]);
  const future = useRef<Snap[]>([]);
  const editing = useRef(false);
  const begin = useCallback(() => {
    if (editing.current) return;
    editing.current = true;
    past.current.push({ ...cur.current });
    if (past.current.length > HISTORY_MAX) past.current.shift();
    future.current = [];
    setHistVer((v) => v + 1);
  }, []);
  const end = useCallback(() => {
    editing.current = false;
  }, []);
  const restore = (s: Snap) => {
    setTransforms(s.transforms);
    setAdjust(s.adjust);
    setMask(s.mask);
    setMaskVer((v) => v + 1);
    setHistVer((v) => v + 1);
  };
  const undo = () => {
    const s = past.current.pop();
    if (!s) return;
    future.current.push({ ...cur.current });
    restore(s);
  };
  const redo = () => {
    const s = future.current.pop();
    if (!s) return;
    past.current.push({ ...cur.current });
    restore(s);
  };
  void histVer;

  // ---- 写真の読み込み ----
  const accept = (w: Work, keep?: { transforms: Record<string, Transform>; adjust: Adjust }) => {
    setWork(w);
    setTransforms(keep?.transforms ?? {});
    setAdjust(keep?.adjust ?? NO_ADJUST);
    setMask(null);
    setMaskAuto(false);
    setBrush(null);
    past.current = [];
    future.current = [];
    setError('');
    if (!keep) setTab(init.tab && init.tab !== 'size' ? init.tab : 'adjust');
  };
  const openFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      accept(await loadFile(f));
      toast.show('写真を読み込みました。枠に合わせて位置と大きさを調整してください。');
    } catch (e) {
      setError(e instanceof LoadError ? e.message : '画像を読み込めませんでした。別の画像を選んでください。');
    }
  };

  // 前回の写真（保存をオンにしていたときだけ）
  useEffect(() => {
    if (!settings.savePhoto) return;
    const p = loadPhoto();
    if (!p) return;
    loadUrl(p.dataUrl)
      .then((w) => accept(w, { transforms: p.transforms, adjust: p.adjust }))
      .catch(() => clearPhoto());
  }, []);

  // 貼り付け
  useEffect(() => {
    const h = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
      if (f) {
        e.preventDefault();
        openFile(f);
      }
    };
    window.addEventListener('paste', h);
    return () => window.removeEventListener('paste', h);
  });

  // ---- 調整・背景を反映した画像 ----
  const [proc, setProc] = useState<{ canvas: HTMLCanvasElement; ver: number } | null>(null);
  const procTimer = useRef(0);
  useEffect(() => {
    if (!work) return setProc(null);
    cancelAnimationFrame(procTimer.current);
    procTimer.current = requestAnimationFrame(() => {
      const feather = Math.max(1, Math.round(work.w / 700));
      setProc((p) => ({ canvas: processed(work, adjust, mask, hexToRgb(settings.bgColor), feather), ver: (p?.ver ?? 0) + 1 }));
    });
  }, [work, adjust, mask, maskVer, settings.bgColor]);

  const photo = useCallback(
    (sp: PhotoSpec, dpi: number) => {
      const src = proc!.canvas;
      const tt = cur.current.transforms[sp.id] ?? initialTransform(src.width, src.height, sp.w, sp.h);
      return renderPhoto(src, tt, sp.w, sp.h, dpi);
    },
    [proc],
  );

  // 写真をこの端末に保存（オンのときだけ。背景の処理は焼き込み、位置と色の調整は値で保存）
  useEffect(() => {
    if (!settings.savePhoto || !work || !proc) return;
    const id = window.setTimeout(() => {
      const bake = processed(work, NO_ADJUST, mask, hexToRgb(settings.bgColor), Math.max(1, Math.round(work.w / 700)));
      const k = Math.min(1, 1600 / Math.max(bake.width, bake.height));
      const small = toWork(bake, bake.width, bake.height);
      const c = k < 1 ? toWork(small.canvas, small.w * k, small.h * k).canvas : small.canvas;
      if (!savePhoto({ dataUrl: c.toDataURL('image/jpeg', 0.9), transforms, adjust, savedAt: Date.now() })) toast.show('写真を保存できませんでした（ブラウザの保存容量が足りません）');
    }, 800);
    return () => clearTimeout(id);
  }, [settings.savePhoto, work, transforms, adjust, mask, maskVer]);
  useEffect(() => {
    if (!settings.savePhoto) clearPhoto();
  }, [settings.savePhoto]);

  // ---- 変更の関数 ----
  const setT = (nt: Transform) => setTransforms((m) => ({ ...m, [spec.id]: clampTransform(nt) }));
  const once = (f: () => void) => {
    begin();
    f();
    end();
  };
  const runAuto = (tol = settings.bgTol) => {
    if (!work) return;
    const r = autoBackgroundMask(work.data.data, work.w, work.h, tol);
    once(() => {
      setMask(r.mask);
      setMaskVer((v) => v + 1);
      setMaskAuto(true);
    });
    toast.show(`背景として写真の ${Math.round((r.count / (work.w * work.h)) * 100)}% を選びました。残りはブラシで直せます。`);
  };
  const stroke = useRef(0);
  const onBrushStart = () => {
    if (!work) return;
    begin();
    setMask((m) => (m ? m.slice() : new Uint8Array(work.w * work.h)));
    setMaskAuto(false);
  };
  const onBrush = (ax: number, ay: number, bx: number, by: number, r: number) => {
    if (!work) return;
    setMask((m) => {
      const mm = m ?? new Uint8Array(work.w * work.h);
      brushLine(mm, work.w, work.h, ax, ay, bx, by, r, brush === 'keep' ? 0 : 255);
      return mm;
    });
    cancelAnimationFrame(stroke.current);
    stroke.current = requestAnimationFrame(() => setMaskVer((v) => v + 1));
  };

  // ---- キーボード ----
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !isTyping(e.target)) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === 'y' && !isTyping(e.target)) {
        e.preventDefault();
        redo();
      } else if (mod && (e.key.toLowerCase() === 's' || e.key.toLowerCase() === 'p') && work) {
        e.preventDefault();
        if (tab !== 'print') setTab('print');
        const kind = e.key.toLowerCase() === 's' ? 'save' : 'print';
        setTimeout(() => window.dispatchEvent(new CustomEvent('shoumei:action', { detail: kind })), tab === 'print' ? 0 : 150);
      } else if (e.key === '?' && !isTyping(e.target)) {
        setHelp(true);
      } else if (e.key === 'Escape' && brush) {
        setBrush(null);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const onTabKey = (e: KeyboardEvent, i: number) => {
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!n && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (i + n + TABS.length) % TABS.length;
    setTab(TABS[j].id);
    tabRefs.current[j]?.focus();
  };

  const srcDpi = work ? effectiveDpi(work.w, work.h, spec.w, spec.h, t) : 0;
  const transformsKey = useMemo(() => JSON.stringify(transforms), [transforms]);

  // ---- 画面 ----
  const loader = (
    <section
      class={`loader${drag ? ' drag' : ''}`}
      aria-labelledby="loader-h"
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        openFile(e.dataTransfer?.files?.[0]);
      }}
    >
      <h2 id="loader-h" class="loader-h">
        写真を選ぶ
      </h2>
      <p class="loader-size">
        選んでいるサイズ: <strong>{spec.name}</strong>（縦 {fmt(spec.h)} × 横 {fmt(spec.w)} mm）
        <button type="button" class="link-btn" onClick={() => setTab('size')}>
          変える
        </button>
      </p>
      <div class="loader-actions">
        <button type="button" class="btn primary big" onClick={() => fileRef.current?.click()}>
          写真を選ぶ
        </button>
        <button type="button" class="btn big" onClick={() => setCamera(true)}>
          カメラで撮影
        </button>
        <button
          type="button"
          class="btn ghost"
          onClick={() => {
            const c = sampleCanvas();
            accept(toWork(c, c.width, c.height));
          }}
        >
          サンプル（イラスト）で試す
        </button>
      </div>
      <p class="hint">ここに写真をドラッグ＆ドロップ、または貼り付け（Ctrl + V）もできます。JPEG・PNG・WebP（iPhone の HEIC は Safari で読み込めます）。</p>
      <p class="local-note">🔒 写真は端末の中だけで処理し、外部に送信しません。既定では保存もしません。</p>
      {error && (
        <p class="msg warn" role="alert">
          {error}
        </p>
      )}
    </section>
  );

  const panel = (
    <div class="panel">
      <div class="tabs" role="tablist" aria-label="編集の項目">
        {TABS.map((x, i) => (
          <button
            key={x.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${x.id}`}
            aria-selected={tab === x.id}
            aria-controls={`panel-${x.id}`}
            tabIndex={tab === x.id ? 0 : -1}
            class={`tab${tab === x.id ? ' on' : ''}`}
            onClick={() => setTab(x.id)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div class="tabpanel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'size' && (
          <SizePanel
            spec={spec}
            custom={settings.custom}
            onSpec={(id) => update({ spec: id })}
            onCustom={(c) => {
              update({ custom: c });
              setTransforms((m) => {
                const n = { ...m };
                delete n.custom;
                return n;
              });
            }}
          />
        )}
        {tab === 'adjust' && work && (
          <div class="stack">
            <p class="hint">写真をドラッグして動かし、2 本の指（パソコンはホイール）で拡大縮小します。頭のてっぺんを<span class="chip top">頭頂</span>の帯、あご先を<span class="chip chin">あご</span>の帯に合わせます。</p>
            <Slider label="拡大" value={Math.round(t.zoom * 100)} min={ZOOM_MIN * 100} max={400} unit="%" testId="zoom" onStart={begin} onCommit={end} onInput={(v) => setT({ ...t, zoom: v / 100 })} />
            <Slider label="傾き" value={t.rot} min={-ROT_MAX} max={ROT_MAX} step={0.1} format={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}°`} testId="rotate" onStart={begin} onCommit={end} onInput={(v) => setT({ ...t, rot: v })} />
            <div class="btn-row">
              <button type="button" class="btn" onClick={() => once(() => setT({ ...t, ox: 0 }))}>
                左右の中央にそろえる
              </button>
              <button type="button" class="btn" onClick={() => once(() => setT(initialTransform(work.w, work.h, spec.w, spec.h)))}>
                位置をはじめに戻す
              </button>
            </div>
            <Toggle label="頭頂とあごのガイドを表示" checked={settings.guides} onChange={(v) => update({ guides: v })} />
          </div>
        )}
        {tab === 'color' && work && (
          <div class="stack">
            {(['brightness', 'contrast', 'saturation', 'warmth'] as const).map((k) => (
              <Slider
                key={k}
                label={{ brightness: '明るさ', contrast: 'コントラスト', saturation: '鮮やかさ', warmth: '色味（青み ↔ 赤み）' }[k]}
                value={adjust[k]}
                min={-100}
                max={100}
                format={(v) => (v > 0 ? `+${v}` : String(v))}
                testId={`adj-${k}`}
                onStart={begin}
                onCommit={end}
                onInput={(v) => setAdjust((a) => ({ ...a, [k]: v }))}
              />
            ))}
            <Toggle label="モノクロ（白黒）にする" checked={adjust.mono} testId="mono" onChange={(v) => once(() => setAdjust((a) => ({ ...a, mono: v })))} />
            <button type="button" class="btn" onClick={() => once(() => setAdjust(NO_ADJUST))}>
              色の調整をすべて戻す
            </button>
            <p class="hint">申請用の写真では、加工しすぎると受け付けられないことがあります。明るさの補正は控えめにしてください。</p>
          </div>
        )}
        {tab === 'bg' && work && (
          <div class="stack">
            <fieldset class="seg">
              <legend>背景の色</legend>
              <div class="seg-row">
                {BG_COLORS.map((c) => (
                  <label key={c.id} class={`swatch-item${settings.bgColor === c.hex ? ' on' : ''}`}>
                    <input type="radio" name="bgcolor" checked={settings.bgColor === c.hex} onChange={() => update({ bgColor: c.hex })} />
                    <span class="swatch" style={{ background: c.hex }} aria-hidden="true" />
                    {c.name}
                  </label>
                ))}
                <label class="swatch-item">
                  <input type="color" value={settings.bgColor} aria-label="ほかの色を選ぶ" onInput={(e) => update({ bgColor: (e.target as HTMLInputElement).value })} />
                  ほかの色
                </label>
              </div>
            </fieldset>
            <button type="button" class="btn primary" onClick={() => runAuto()}>
              背景を自動で選ぶ
            </button>
            <Slider
              label="色の近さ（大きいほど広く選ぶ）"
              value={settings.bgTol}
              min={2}
              max={80}
              testId="bg-tol"
              onInput={(v) => update({ bgTol: v })}
              onCommit={() => {
                if (maskAuto) runAuto(settings.bgTol);
              }}
            />
            <Segmented
              label="ブラシで直す（写真の上をなぞる）"
              name="brush"
              value={brush ?? 'off'}
              options={[
                { id: 'off', label: '使わない（位置合わせ）' },
                { id: 'bg', label: '背景にする' },
                { id: 'keep', label: '元に戻す' },
              ]}
              onChange={(v) => setBrush(v === 'off' ? null : (v as BrushMode))}
            />
            <Slider label="ブラシの大きさ" value={brushSize} min={8} max={90} unit="px" onInput={setBrushSize} />
            <button type="button" class="btn" disabled={!mask} onClick={() => once(() => (setMask(null), setMaskAuto(false)))}>
              背景の処理をやめる（元の背景に戻す）
            </button>
            <p class="hint">写真の上と左右の端の色に近い部分を、つながっている範囲で塗ります。機械学習のモデルや外部のサービスは使いません。申請によっては背景の加工が認められない場合があります。</p>
          </div>
        )}
        {(tab === 'adjust' || tab === 'color' || tab === 'bg') && !work && <p class="hint">先に写真を選んでください。</p>}
        {tab === 'print' &&
          (work && proc ? (
            <PrintPanel settings={settings} update={update} spec={spec} photo={photo} version={`${proc.ver}:${transformsKey}`} sourceDpi={srcDpi} toast={toast.show} />
          ) : (
            <p class="hint">
              先に写真を選んでください。用紙（{findPaper(settings.paper).name}）や枚数は、写真を選んだあとに決められます。
            </p>
          ))}
      </div>
    </div>
  );

  return (
    <div class="app">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        class="visually-hidden"
        data-testid="file"
        aria-label="写真のファイルを選ぶ"
        tabIndex={-1}
        onChange={(e) => {
          const el = e.target as HTMLInputElement;
          openFile(el.files?.[0]);
          el.value = '';
        }}
      />
      <div class={`workspace${work ? ' has-photo' : ''}`}>
        <div class="stage">
          {work && proc ? (
            <>
              <div class="toolbar" role="toolbar" aria-label="編集の操作">
                <button type="button" class="btn small" disabled={!past.current.length} onClick={undo} aria-keyshortcuts="Control+Z">
                  ↶ 元に戻す
                </button>
                <button type="button" class="btn small" disabled={!future.current.length} onClick={redo} aria-keyshortcuts="Control+Shift+Z">
                  ↷ やり直す
                </button>
                <span class="toolbar-spec" data-testid="current-spec">
                  {spec.short} 縦{fmt(spec.h)}×横{fmt(spec.w)}mm
                </span>
                <button type="button" class="btn small ghost" onClick={() => fileRef.current?.click()}>
                  写真を変える
                </button>
              </div>
              <Editor
                src={proc.canvas}
                version={proc.ver}
                spec={spec}
                t={t}
                guides={settings.guides}
                brush={tab === 'bg' ? brush : null}
                brushSize={brushSize}
                onChange={setT}
                onStart={begin}
                onEnd={end}
                onBrushStart={onBrushStart}
                onBrush={onBrush}
                onBrushEnd={end}
              />
            </>
          ) : (
            loader
          )}
        </div>
        {panel}
      </div>

      <div class="prefs">
        <Toggle
          label="写真もこの端末に保存する（次に開いたとき続きから）"
          checked={settings.savePhoto}
          testId="save-photo"
          hint="オフ（既定）のときは写真を保存しません。オンでも保存先はこの端末のブラウザの中だけです。共用の端末ではオフにしてください。"
          onChange={(v) => update({ savePhoto: v })}
        />
        <div class="prefs-row">
          <label class="inline">
            画面の色
            <select value={settings.theme} onChange={(e) => update({ theme: (e.target as HTMLSelectElement).value as Settings['theme'] })}>
              <option value="auto">端末に合わせる</option>
              <option value="light">ライト</option>
              <option value="dark">ダーク</option>
            </select>
          </label>
          <button type="button" class="btn small ghost" onClick={() => setHelp(true)}>
            キーボード操作
          </button>
        </div>
      </div>

      <AdSlot />

      <Dialog title="カメラで撮影" open={camera} onClose={() => setCamera(false)} wide>
        <Camera
          spec={spec}
          onClose={() => setCamera(false)}
          onCapture={(c) => {
            setCamera(false);
            accept(toWork(c, c.width, c.height));
            toast.show('撮影しました。枠に合わせて位置と大きさを調整してください。');
          }}
        />
      </Dialog>
      <Dialog title="キーボード操作" open={help} onClose={() => setHelp(false)}>
        <dl class="keys">
          <dt>矢印キー（Shift で大きく）</dt>
          <dd>写真を動かす（写真の枠を選んでいるとき）</dd>
          <dt>＋ ／ −</dt>
          <dd>拡大・縮小</dd>
          <dt>［ ／ ］</dt>
          <dd>傾きを 0.5° ずつ直す</dd>
          <dt>Ctrl（⌘）+ Z</dt>
          <dd>元に戻す</dd>
          <dt>Ctrl（⌘）+ Shift + Z ／ Ctrl + Y</dt>
          <dd>やり直す</dd>
          <dt>Ctrl（⌘）+ S</dt>
          <dd>面付けした画像を保存</dd>
          <dt>Ctrl（⌘）+ P</dt>
          <dd>面付けした用紙を印刷</dd>
          <dt>Ctrl（⌘）+ V</dt>
          <dd>コピーした画像を読み込む</dd>
          <dt>?</dt>
          <dd>この一覧を開く</dd>
        </dl>
      </Dialog>
      {toast.node}
    </div>
  );
}
