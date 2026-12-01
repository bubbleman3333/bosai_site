import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { AdSlot } from './components/AdSlot.tsx';
import { Compare } from './components/Compare.tsx';
import { CropEditor, type CropPos } from './components/CropEditor.tsx';
import { SettingsPanel } from './components/SettingsPanel.tsx';
import { Modal } from './components/ui.tsx';
import { createEngine, type Engine, type EngineKind } from './engine/client.ts';
import type { Job, Output } from './engine/pipeline.ts';
import { isHeicName, SHORT_LABEL, sniff, type Mime } from './lib/format.ts';
import { extractExif, hasOtherMeta, readExif, type ExifSummary } from './lib/meta.ts';
import { findPreset, GROUP_LABEL, presetPixels, PRESETS, type PresetGroup } from './lib/presets.ts';
import { applyRename, uniqueNames, ymd } from './lib/rename.ts';
import {
  applyPreset,
  cropRatioOf,
  loadPrefs,
  loadSaved,
  loadSettings,
  MAX_SAVED,
  normalizeSettings,
  savePrefs,
  saveSaved,
  saveSettings,
  type Prefs,
  type SavedSetting,
  type Settings,
  type TabId,
  type Theme,
} from './lib/settings.ts';
import { CENTER_CROP, forcedRatio, formatBytes, NO_ORIENT, normRotation, reduction, type Orient } from './lib/size.ts';
import { KB } from './lib/target.ts';
import { makeZip } from './lib/zip.ts';
import { findPageInit } from './pages.ts';

type Status = 'probing' | 'ready' | 'error';

type Result = Output & { url: string; sig: string };

type Item = {
  id: string;
  file: File;
  name: string;
  size: number;
  mime: string;
  status: Status;
  error?: string;
  width: number;
  height: number;
  alpha: boolean;
  thumb?: string;
  preview?: string;
  /** 比較の「変換前」に使う URL（ブラウザが表示できない形式はプレビュー） */
  original?: string;
  exif: ExifSummary | null;
  exifRaw: Uint8Array | null;
  otherMeta: boolean;
  /** メタデータの確認が済んだか */
  metaChecked: boolean;
  orient: Orient;
  crop: CropPos;
  result?: Result;
  /** 処理に失敗した設定 */
  failedSig?: string;
  failMsg?: string;
};

const ERRORS: Record<string, string> = {
  DECODE: 'この画像は読み込めませんでした（壊れているか、ブラウザが対応していない形式です）',
  SVG_UNSUPPORTED: 'SVG は読み込めません。PNG・JPEG などに書き出してから使ってください',
  HEIC_DECODE: 'HEIC の画像を読み込めませんでした',
  HEIC_EMPTY: 'HEIC の中に画像が見つかりませんでした',
  WORKER_CRASHED: 'メモリが足りず処理できませんでした。画像を減らすか、サイズを小さくしてください',
};
const errText = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  return ERRORS[m] ?? `処理できませんでした（${m}）`;
};

const THEME_LABEL: Record<Theme, string> = { system: '自動', light: 'ライト', dark: 'ダーク' };
const BROWSER_SHOWS = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/avif']);
const MAX_FILE = 300 * 1024 * 1024;

let seq = 0;
const newId = () => `i${Date.now().toString(36)}${(seq++).toString(36)}`;

function applyTheme(t: Theme) {
  const root = document.documentElement;
  if (t === 'system') delete root.dataset.theme;
  else root.dataset.theme = t;
}

/** 1 枚分の処理の指示 */
function jobFor(s: Settings, it: Item): Job {
  return {
    orient: it.orient,
    crop: { ratio: cropRatioOf(s), ...it.crop },
    resize: s.resize,
    format: s.format,
    quality: s.quality / 100,
    target: s.targetOn ? { bytes: Math.round(s.targetKB * KB), allowShrink: s.allowShrink } : null,
    bg: s.bg,
    meta: s.meta,
    exif: s.meta === 'all' ? null : it.exifRaw,
    // EXIF などのメタデータが無いときだけ、元のファイルをそのまま使ってよい
    // （PNG・WebP で、ファイル全体を調べてメタデータが無いと確かめられたとき）
    reusable: it.metaChecked && !it.otherMeta && (it.mime === 'image/png' || it.mime === 'image/webp'),
  };
}
const sigOf = (s: Settings, it: Item) => {
  const { exif: _e, ...rest } = jobFor(s, it);
  return JSON.stringify(rest) + (s.meta === 'all' ? '' : `:${!!it.exifRaw}`);
};

function download(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  if (!el) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  if (el.tagName === 'INPUT') return !['checkbox', 'radio', 'range', 'button', 'color'].includes((el as HTMLInputElement).type);
  return false;
};

export function App({ pageId }: { pageId?: string }) {
  const init = findPageInit(pageId);
  const [settings, setSettings] = useState<Settings>(() => {
    let s = loadSettings();
    if (init.patch) s = normalizeSettings({ ...s, ...init.patch });
    const p = findPreset(init.preset);
    if (p) s = applyPreset(s, p);
    return s;
  });
  const [prefs, setPrefs] = useState<Prefs>(() => {
    const p = loadPrefs();
    return init.tab ? { ...p, tab: init.tab } : p;
  });
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [engine, setEngine] = useState<{ engine: Engine; caps: Mime[] } | null>(null);
  const [engineErr, setEngineErr] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [orientAll, setOrientAll] = useState(false);
  const [saved, setSaved] = useState<SavedSetting[]>(() => loadSaved());
  const [dialog, setDialog] = useState<null | 'keys'>(null);
  const [toast, setToast] = useState('');
  const [dragging, setDragging] = useState(false);
  const [view, setView] = useState<'compare' | 'crop'>(init.tab === 'crop' ? 'crop' : 'compare');
  const [zipping, setZipping] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // ---- 処理窓口 ----
  useEffect(() => {
    const force = new URLSearchParams(location.search).get('engine') === 'main' ? ('main' as EngineKind) : undefined;
    createEngine(force)
      .then(setEngine)
      .catch((e) => setEngineErr(String(e)));
  }, []);

  // ---- 設定の保存・テーマ ----
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => {
    savePrefs(prefs);
    applyTheme(prefs.theme);
  }, [prefs]);
  useEffect(() => saveSaved(saved), [saved]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const update = useCallback((patch: Partial<Settings>, keepPreset = false) => {
    setSettings((s) => ({ ...s, ...patch, presetId: keepPreset ? s.presetId : (patch.presetId ?? '') }));
  }, []);
  const setTab = (tab: TabId) => {
    setPrefs((p) => ({ ...p, tab }));
    if (tab === 'crop') setView('crop');
  };

  // 最新の状態を、非同期の処理ループから読むための参照
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const patchItem = (id: string, patch: Partial<Item> | ((it: Item) => Partial<Item>)) =>
    setItems((list) => list.map((it) => (it.id === id ? { ...it, ...(typeof patch === 'function' ? patch(it) : patch) } : it)));

  // ---- 追加 ----
  const addFiles = useCallback(async (files: File[]) => {
    const accepted: Item[] = [];
    let skipped = 0;
    for (const f of files) {
      const head = new Uint8Array(await f.slice(0, 64).arrayBuffer());
      const mime = sniff(head) || (isHeicName(f.name) ? 'image/heic' : f.type);
      if (!mime.startsWith('image/') || f.size > MAX_FILE) {
        skipped++;
        continue;
      }
      accepted.push({
        id: newId(),
        file: f,
        name: f.name || `貼り付け画像-${seq}.${mime.split('/')[1] ?? 'png'}`,
        size: f.size,
        mime,
        status: 'probing',
        width: 0,
        height: 0,
        alpha: false,
        exif: null,
        exifRaw: null,
        otherMeta: false,
        metaChecked: false,
        orient: NO_ORIENT,
        crop: CENTER_CROP,
        original: BROWSER_SHOWS.has(mime) ? URL.createObjectURL(f) : undefined,
      });
    }
    if (skipped) setToast(`${skipped} 件は画像ではない（または大きすぎる）ため読み込みませんでした`);
    if (!accepted.length) return;
    setItems((list) => [...list, ...accepted]);
    setSelected((cur) => cur ?? accepted[0].id);
    setToast(`${accepted.length} 枚を追加しました`);
    // EXIF を読む（画面側。軽い処理）
    for (const it of accepted) {
      void (async () => {
        try {
          const buf = new Uint8Array(await it.file.slice(0, it.mime === 'image/jpeg' ? 512 * 1024 : 32 * 1024 * 1024).arrayBuffer());
          if (it.mime === 'image/jpeg') {
            const raw = extractExif(buf);
            patchItem(it.id, { exifRaw: raw, exif: raw ? readExif(raw) : null });
          } else if (it.mime === 'image/png' || it.mime === 'image/webp') {
            patchItem(it.id, { otherMeta: hasOtherMeta(buf), metaChecked: buf.length === it.size });
          }
        } catch {
          /* 読めなくても処理は続ける */
        }
      })();
    }
  }, []);

  // ---- 読み込み（デコードとプレビュー）と変換のループ ----
  const running = useRef(false);
  const kick = useRef<() => void>(() => {});
  kick.current = () => {
    if (running.current || !engine) return;
    running.current = true;
    void (async () => {
      try {
        for (;;) {
          const list = itemsRef.current;
          const s = settingsRef.current;
          // 1) 読み込み待ち
          const probing = list.find((x) => x.status === 'probing');
          if (probing) {
            try {
              const r = await engine.engine.probe(probing.id, probing.file);
              const preview = URL.createObjectURL(r.preview);
              patchItem(probing.id, (it) => ({
                status: 'ready',
                width: r.width,
                height: r.height,
                alpha: r.alpha,
                mime: it.mime || r.mime,
                thumb: URL.createObjectURL(r.thumb),
                preview,
                original: it.original ?? preview,
              }));
            } catch (e) {
              patchItem(probing.id, { status: 'error', error: errText(e) });
            }
            await new Promise((r) => setTimeout(r, 0));
            continue;
          }
          // 2) 変換（選んでいる画像を先に）
          const sel = selectedRef.current;
          const need = (x: Item) => x.status === 'ready' && x.result?.sig !== sigOf(s, x) && x.failedSig !== sigOf(s, x);
          const target = list.find((x) => x.id === sel && need(x)) ?? list.find(need);
          if (!target) break;
          const sig = sigOf(s, target);
          setBusyId(target.id);
          try {
            const out = await engine.engine.process(target.id, target.file, jobFor(s, target));
            const url = URL.createObjectURL(out.blob);
            setItems((cur) =>
              cur.map((it) => {
                if (it.id !== target.id) return it;
                if (it.result) URL.revokeObjectURL(it.result.url);
                return { ...it, result: { ...out, url, sig }, failedSig: undefined, failMsg: undefined };
              }),
            );
          } catch (e) {
            patchItem(target.id, { failedSig: sig, failMsg: errText(e) });
          }
          // React の状態に反映されるのを待つ
          await new Promise((r) => setTimeout(r, 0));
        }
      } finally {
        running.current = false;
        setBusyId(null);
      }
    })();
  };
  useEffect(() => {
    const t = setTimeout(() => kick.current(), 120);
    return () => clearTimeout(t);
  }, [items, settings, engine]);

  // ---- 削除 ----
  const removeItems = (ids: string[]) => {
    const set = new Set(ids);
    for (const it of itemsRef.current) {
      if (!set.has(it.id)) continue;
      for (const u of [it.thumb, it.preview, it.original, it.result?.url]) if (u) URL.revokeObjectURL(u);
      engine?.engine.forget(it.id);
    }
    const list = itemsRef.current;
    const idx = list.findIndex((x) => x.id === selectedRef.current);
    const rest = list.filter((x) => !set.has(x.id));
    setItems(rest);
    if (selectedRef.current && set.has(selectedRef.current)) setSelected(rest[Math.min(idx, rest.length - 1)]?.id ?? null);
  };

  // ---- 選んでいる画像 ----
  const sel = items.find((x) => x.id === selected) ?? null;
  const selIndex = sel ? items.indexOf(sel) : -1;
  const ratio = forcedRatio(settings.resize) ?? cropRatioOf(settings);

  const changeOrient = (fn: (o: Orient) => Orient) => {
    if (!sel) return;
    setItems((list) => list.map((it) => (orientAll || it.id === sel.id ? { ...it, orient: fn(it.orient), crop: CENTER_CROP } : it)));
  };
  const rotate = (deg: number) => changeOrient((o) => ({ ...o, rotate: normRotation(o.rotate + deg) }));
  const flip = (axis: 'h' | 'v') => changeOrient((o) => (axis === 'h' ? { ...o, flipH: !o.flipH } : { ...o, flipV: !o.flipV }));

  // ---- 名前 ----
  const names = useMemo(() => {
    const today = new Date();
    const raw = items.map((it, index) =>
      applyRename(settings.rename, {
        original: it.name,
        index,
        width: it.result?.width ?? it.width,
        height: it.result?.height ?? it.height,
        ext: it.result?.ext ?? 'jpg',
        date: today,
      }),
    );
    return uniqueNames(raw);
  }, [items, settings.rename]);

  // ---- 合計 ----
  const done = items.filter((x) => x.result && x.result.sig === sigOf(settings, x));
  const pending = items.filter((x) => x.status === 'probing' || (x.status === 'ready' && !(x.result && x.result.sig === sigOf(settings, x)) && x.failedSig !== sigOf(settings, x)));
  const before = done.reduce((a, x) => a + x.size, 0);
  const after = done.reduce((a, x) => a + (x.result?.blob.size ?? 0), 0);
  const allDone = items.length > 0 && pending.length === 0;

  const saveZip = async () => {
    if (!done.length || zipping) return;
    if (done.length === 1) {
      const it = done[0];
      download(it.result!.url, names[items.indexOf(it)]);
      return;
    }
    setZipping(true);
    try {
      const entries = await Promise.all(done.map(async (it) => ({ name: names[items.indexOf(it)], data: new Uint8Array(await it.result!.blob.arrayBuffer()) })));
      const blob = new Blob([makeZip(entries) as BlobPart], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      download(url, `chijimi_${ymd(new Date())}.zip`);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setToast(`${done.length} 枚を ZIP にまとめました（${formatBytes(blob.size)}）`);
    } finally {
      setZipping(false);
    }
  };

  // ---- ドラッグ＆ドロップ・貼り付け ----
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files');
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      void addFiles([...(e.dataTransfer?.files ?? [])]);
    };
    const paste = (e: ClipboardEvent) => {
      if (isTyping(e.target)) return;
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/') || isHeicName(f.name));
      if (!files.length) return;
      e.preventDefault();
      void addFiles(
        files.map((f, i) =>
          f.name && f.name !== 'image.png' ? f : new File([f], `貼り付け画像-${Date.now() % 100000}-${i + 1}.${f.type.split('/')[1] || 'png'}`, { type: f.type }),
        ),
      );
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
      window.removeEventListener('paste', paste);
    };
  }, [addFiles]);

  // ---- キーボード ----
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (dialog) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault();
      void saveZip();
      return;
    }
    if (mod && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      fileInput.current?.click();
      return;
    }
    if (mod || e.altKey || isTyping(e.target)) return;
    const k = e.key;
    if (k === '?') setDialog('keys');
    else if (k === 'o' || k === 'O') fileInput.current?.click();
    else if (k === 't' || k === 'T') setPrefs((p) => ({ ...p, theme: p.theme === 'system' ? 'light' : p.theme === 'light' ? 'dark' : 'system' }));
    else if (!items.length) return;
    else if (k === 'j' || k === 'J' || (k === 'ArrowDown' && (e.target as HTMLElement)?.closest?.('.items'))) {
      e.preventDefault();
      setSelected(items[Math.min(items.length - 1, selIndex + 1)].id);
    } else if (k === 'k' || k === 'K' || (k === 'ArrowUp' && (e.target as HTMLElement)?.closest?.('.items'))) {
      e.preventDefault();
      setSelected(items[Math.max(0, selIndex - 1)].id);
    } else if (k === 'r') rotate(90);
    else if (k === 'R') rotate(-90);
    else if (k === 'h' || k === 'H') flip('h');
    else if ((k === 'Delete' || k === 'Backspace') && sel) removeItems([sel.id]);
    else if ((k === 'd' || k === 'D') && sel?.result) download(sel.result.url, names[selIndex]);
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  // ---- 表示 ----
  const preset = findPreset(settings.presetId);
  const groups = Object.keys(GROUP_LABEL) as PresetGroup[];
  const selDone = sel?.result && sel.result.sig === sigOf(settings, sel) ? sel.result : null;

  const exifPanel = sel ? (
    <div class="exif-box" data-testid="exif-box">
      <h3>選んでいる画像の EXIF</h3>
      {sel.exif ? (
        <dl class="exif-list">
          {sel.exif.hasGps && (
            <div class="warn-row">
              <dt>位置情報</dt>
              <dd>{sel.exif.gps ? `あり（緯度 ${sel.exif.gps.lat}・経度 ${sel.exif.gps.lon}）` : 'あり'}</dd>
            </div>
          )}
          {(sel.exif.make || sel.exif.model) && (
            <div>
              <dt>カメラ</dt>
              <dd>{[sel.exif.make, sel.exif.model].filter(Boolean).join(' ')}</dd>
            </div>
          )}
          {sel.exif.date && (
            <div>
              <dt>撮影日時</dt>
              <dd>{sel.exif.date}</dd>
            </div>
          )}
          {sel.exif.software && (
            <div>
              <dt>ソフト</dt>
              <dd>{sel.exif.software}</dd>
            </div>
          )}
          <div>
            <dt>項目の数</dt>
            <dd>{sel.exif.tags}</dd>
          </div>
        </dl>
      ) : sel.mime === 'image/heic' ? (
        <p class="help">HEIC の撮影情報（位置情報を含むことがあります）は、保存時にすべて取り除きます。</p>
      ) : sel.otherMeta ? (
        <p class="help">メタデータ（テキスト・EXIF）が含まれています。保存時に取り除きます。</p>
      ) : (
        <p class="help">EXIF は含まれていません。</p>
      )}
      {selDone && (
        <p class="exif-after" data-testid="exif-after">
          保存する画像:{' '}
          {selDone.metaKept === 'none'
            ? '✓ EXIF なし（位置情報なし）'
            : selDone.metaKept === 'exif-no-gps'
              ? '✓ 位置情報を消して EXIF を残します'
              : '⚠ EXIF を残します（位置情報も残ります）'}
        </p>
      )}
      {settings.meta !== 'all' && selDone && selDone.mime !== 'image/jpeg' && <p class="help">JPEG 以外で保存するときは、EXIF は残せないためすべて取り除きます。</p>}
    </div>
  ) : null;

  return (
    <div class={`tool${items.length ? ' has-items' : ''}`}>
      <div class="tool-top">
        <div class="preset-pick">
          <label for="preset">用途から選ぶ（プリセット）</label>
          <select
            id="preset"
            value={settings.presetId}
            onChange={(e) => {
              const p = findPreset((e.currentTarget as HTMLSelectElement).value);
              if (p) setSettings((s) => applyPreset(s, p));
              else update({ presetId: '' });
            }}
          >
            <option value="">（指定なし・自分で設定）</option>
            {groups.map((g) => (
              <optgroup label={GROUP_LABEL[g]} key={g}>
                {PRESETS.filter((p) => p.group === g).map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {preset && (
            <p class="preset-note" data-testid="preset-note">
              {presetPixels(preset) && <b>{presetPixels(preset)}</b>} {preset.note}
              <span class="muted">（サイズは目安です）</span>
            </p>
          )}
        </div>
        <div class="top-actions">
          <button type="button" class="icon-btn text" onClick={() => setDialog('keys')} aria-label="キーボード操作の一覧">
            ⌨<span class="hide-sm"> キー操作</span>
          </button>
          <label class="theme-pick">
            <span class="sr-only">表示の色</span>
            <select
              value={prefs.theme}
              onChange={(e) => setPrefs((p) => ({ ...p, theme: (e.currentTarget as HTMLSelectElement).value as Theme }))}
              aria-label="表示の色（ダークモード）"
            >
              {(Object.keys(THEME_LABEL) as Theme[]).map((t) => (
                <option value={t} key={t}>
                  表示: {THEME_LABEL[t]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div
        class={`drop${dragging ? ' over' : ''}${items.length ? ' compact' : ''}`}
        data-testid="dropzone"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button,a,label,input')) return;
          fileInput.current?.click();
        }}
      >
        <input
          ref={fileInput}
          id="file-input"
          type="file"
          accept="image/*,.heic,.heif,.avif,.webp"
          multiple
          class="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const el = e.currentTarget as HTMLInputElement;
            void addFiles([...(el.files ?? [])]);
            el.value = '';
          }}
        />
        <div class="drop-icon" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="40" height="40">
            <rect x="8" y="12" width="32" height="26" rx="5" fill="none" stroke="currentColor" stroke-width="3" />
            <path d="M14 33l8-9 6 6 4-4 4 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" />
            <circle cx="31" cy="20" r="3" fill="currentColor" />
          </svg>
        </div>
        <div class="drop-text">
          <p class="drop-main">{items.length ? '画像を追加する' : 'ここに画像をドロップ'}</p>
          <p class="drop-sub">複数枚 OK・貼り付け（Ctrl+V）も可・JPEG / PNG / WebP / HEIC / AVIF / GIF</p>
        </div>
        <button type="button" class="btn primary" onClick={() => fileInput.current?.click()}>
          画像を選ぶ
        </button>
        <p class="privacy-badge">
          <span aria-hidden="true">🔒</span> 画像はアップロードされません。この端末の中だけで処理します
        </p>
      </div>
      {dragging && (
        <div class="drop-overlay" aria-hidden="true">
          <p>ドロップして追加</p>
        </div>
      )}

      {engineErr && <p class="error">処理の準備に失敗しました: {engineErr}</p>}

      <div class="workspace">
        <section class="view-col" aria-label="プレビュー">
          {items.length === 0 && <EmptyGuide />}
          {sel && (
            <div class="viewer">
              <div class="viewer-head">
                <h2 class="viewer-title" title={sel.name}>
                  {sel.name}
                </h2>
                {ratio && sel.status === 'ready' && (
                  <div class="seg-mini" role="group" aria-label="プレビューの切り替え">
                    <button type="button" aria-pressed={view === 'compare'} onClick={() => setView('compare')}>
                      比較
                    </button>
                    <button type="button" aria-pressed={view === 'crop'} onClick={() => setView('crop')}>
                      切り抜き位置
                    </button>
                  </div>
                )}
              </div>
              {sel.status === 'probing' && (
                <div class="viewer-empty" role="status">
                  <span class="spinner" aria-hidden="true" />
                  読み込み中…{sel.mime === 'image/heic' ? '（HEIC は初回に数秒かかります）' : ''}
                </div>
              )}
              {sel.status === 'error' && <p class="error">{sel.error}</p>}
              {sel.status === 'ready' && ratio && view === 'crop' && sel.preview && (
                <CropEditor
                  preview={sel.preview}
                  srcW={sel.width}
                  srcH={sel.height}
                  orient={sel.orient}
                  ratio={ratio}
                  pos={sel.crop}
                  onChange={(crop) => patchItem(sel.id, { crop })}
                />
              )}
              {sel.status === 'ready' && (!ratio || view === 'compare') && sel.original && (
                <Compare
                  before={sel.original}
                  after={sel.result?.url ?? null}
                  width={sel.result?.width ?? sel.width}
                  height={sel.result?.height ?? sel.height}
                  busy={busyId === sel.id || !selDone}
                />
              )}
              {sel.status === 'ready' && (
                <div class="viewer-stats" data-testid="sel-stats" aria-live="polite">
                  <div>
                    <span class="k">サイズ</span>
                    <span class="v">
                      {sel.width}×{sel.height} → <b data-testid="out-dims">{selDone ? `${selDone.width}×${selDone.height}` : '…'}</b> px
                    </span>
                  </div>
                  <div>
                    <span class="k">容量</span>
                    <span class="v">
                      {formatBytes(sel.size)} → <b data-testid="out-size">{selDone ? formatBytes(selDone.blob.size) : '…'}</b>
                      {selDone && (
                        <span class={`pct ${reduction(sel.size, selDone.blob.size) >= 0 ? 'down' : 'up'}`} data-testid="out-pct">
                          {reduction(sel.size, selDone.blob.size) >= 0 ? `−${reduction(sel.size, selDone.blob.size)}%` : `+${-reduction(sel.size, selDone.blob.size)}%`}
                        </span>
                      )}
                    </span>
                  </div>
                  <div>
                    <span class="k">形式</span>
                    <span class="v">
                      {SHORT_LABEL[sel.mime] ?? sel.mime} → <b data-testid="out-format">{selDone ? SHORT_LABEL[selDone.mime] : '…'}</b>
                      {selDone && selDone.mime !== 'image/png' && ` 画質 ${Math.round(selDone.quality * 100)}`}
                      {selDone?.dpi ? `・${selDone.dpi}dpi` : ''}
                    </span>
                  </div>
                  {selDone && settings.targetOn && (
                    <div>
                      <span class="k">目標</span>
                      <span class={`v ${selDone.ok ? 'ok' : 'ng'}`} data-testid="target-result">
                        {selDone.ok
                          ? `✓ ${settings.targetKB}KB 以下に収まりました`
                          : `✗ ${settings.targetKB}KB に収まりませんでした（縮小を許可するか、サイズを小さくしてください）`}
                        {selDone.scale < 1 && `（${Math.round(selDone.scale * 100)}% に縮小）`}
                      </span>
                    </div>
                  )}
                  {selDone?.reused && (
                    <p class="help reused" data-testid="reused-note">
                      書き出すと元より大きくなるため、元のファイルをそのまま使います（メタデータは含まれていません）。
                    </p>
                  )}
                  {sel.failMsg && <p class="error">{sel.failMsg}</p>}
                </div>
              )}
              {sel.status === 'ready' && (
                <div class="viewer-actions">
                  {selDone ? (
                    <a class="btn primary" href={selDone.url} download={names[selIndex]} data-testid="save-one">
                      この画像を保存
                    </a>
                  ) : (
                    <span class="btn primary disabled" aria-disabled="true">
                      この画像を保存
                    </span>
                  )}
                  <span class="save-name" title={names[selIndex]}>
                    {names[selIndex]}
                  </span>
                </div>
              )}
            </div>
          )}

          {items.length > 0 && (
            <div class="summary" data-testid="summary">
              <p class="summary-text" aria-live="polite">
                <b>{items.length}</b> 枚
                {done.length > 0 && (
                  <>
                    {' '}
                    ・{formatBytes(before)} → <b>{formatBytes(after)}</b>
                    <span class={`pct ${reduction(before, after) >= 0 ? 'down' : 'up'}`} data-testid="total-pct">
                      {reduction(before, after) >= 0 ? `−${reduction(before, after)}%` : `+${-reduction(before, after)}%`}
                    </span>
                  </>
                )}
                {!allDone && <span class="muted">（処理中 {pending.length}）</span>}
              </p>
              <div class="summary-actions">
                <button type="button" class="btn primary" data-testid="save-all" disabled={!done.length || !allDone || zipping} onClick={() => void saveZip()}>
                  {items.length === 1 ? '保存する' : zipping ? 'ZIP を作成中…' : `まとめて ZIP で保存（${done.length}）`}
                </button>
                <button type="button" class="btn ghost" onClick={() => removeItems(items.map((x) => x.id))}>
                  すべて消す
                </button>
              </div>
            </div>
          )}
          {items.length > 0 && (
            <ul class="items" aria-label="読み込んだ画像">
              {items.map((it, i) => {
                const r = it.result && it.result.sig === sigOf(settings, it) ? it.result : null;
                const pct = r ? reduction(it.size, r.blob.size) : 0;
                return (
                  <li key={it.id} class={`item${it.id === selected ? ' sel' : ''}`} data-testid="item">
                    <button type="button" class="item-main" aria-pressed={it.id === selected} onClick={() => setSelected(it.id)}>
                      <span class="thumb">{it.thumb ? <img src={it.thumb} alt="" /> : <span class="spinner" aria-hidden="true" />}</span>
                      <span class="item-body">
                        <span class="item-name">
                          {it.name}
                          <span class="sr-only"> を選ぶ</span>
                        </span>
                        <span class="item-meta">
                          {it.status === 'error' ? (
                            <span class="bad">{it.error}</span>
                          ) : (
                            <>
                              {formatBytes(it.size)} → {r ? <b>{formatBytes(r.blob.size)}</b> : '…'}
                              {r && <span class={`pct ${pct >= 0 ? 'down' : 'up'}`}>{pct >= 0 ? `−${pct}%` : `+${-pct}%`}</span>}
                            </>
                          )}
                        </span>
                        <span class="badges">
                          {SHORT_LABEL[it.mime] && <span class="badge">{SHORT_LABEL[it.mime]}</span>}
                          {r && (
                            <span class="badge">
                              {r.width}×{r.height}
                            </span>
                          )}
                          {it.exif?.hasGps && <span class="badge warn">位置情報あり</span>}
                          {r && settings.targetOn && !r.ok && <span class="badge bad">目標超え</span>}
                        </span>
                      </span>
                    </button>
                    <div class="item-actions">
                      {r ? (
                        <a class="icon-btn" href={r.url} download={names[i]} aria-label={`${names[i]} を保存`} title="保存">
                          ⤓
                        </a>
                      ) : (
                        <span class="icon-btn disabled" aria-hidden="true">
                          ⤓
                        </span>
                      )}
                      <button type="button" class="icon-btn" aria-label={`${it.name} を一覧から消す`} title="一覧から消す" onClick={() => removeItems([it.id])}>
                        ×
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section class="set-col" aria-label="設定">
          <SettingsPanel
            tab={prefs.tab}
            setTab={setTab}
            s={settings}
            update={update}
            caps={engine?.caps ?? []}
            rotate={rotate}
            flip={flip}
            resetOrient={() => changeOrient(() => NO_ORIENT)}
            orientAll={orientAll}
            setOrientAll={setOrientAll}
            resetCropPos={() => sel && patchItem(sel.id, { crop: CENTER_CROP })}
            cropPosAll={() => sel && setItems((list) => list.map((it) => ({ ...it, crop: sel.crop })))}
            hasSelection={!!sel}
            cropZoom={sel?.crop.zoom ?? 1}
            setCropZoom={(zoom) => {
              if (!sel) return;
              setView('crop');
              patchItem(sel.id, (it) => ({ crop: { ...it.crop, zoom } }));
            }}
            exifPanel={exifPanel}
            renamePreview={names}
            saved={saved}
            onSave={(name) => {
              setSaved((l) => [{ id: newId(), name, settings, savedAt: Date.now() }, ...l.filter((x) => x.name !== name)].slice(0, MAX_SAVED));
              setToast(`設定「${name}」を保存しました`);
            }}
            onApplySaved={(id) => {
              const x = saved.find((v) => v.id === id);
              if (x) {
                setSettings(normalizeSettings(x.settings));
                setToast(`設定「${x.name}」を使います`);
              }
            }}
            onDeleteSaved={(id) => setSaved((l) => l.filter((x) => x.id !== id))}
          />
          <p class="engine-note" data-testid="engine-note">
            {engine ? (engine.engine.kind === 'worker' ? '処理: Web Worker（画面を固めずに端末内で処理）' : '処理: このページの中（端末内で処理）') : '準備中…'}
          </p>
        </section>
      </div>

      <AdSlot />

      <div class="toast" role="status" aria-live="polite">
        {toast}
      </div>

      {dialog === 'keys' && (
        <Modal title="キーボード操作" onClose={() => setDialog(null)}>
          <table class="keys">
            <tbody>
              {[
                ['O / Ctrl+O', '画像を選ぶ'],
                ['Ctrl+V', '画像を貼り付ける'],
                ['Ctrl+S', '保存（2 枚以上は ZIP）'],
                ['J / K', '次・前の画像を選ぶ'],
                ['D', '選んでいる画像を保存'],
                ['R / Shift+R', '右・左に回転'],
                ['H', '左右反転'],
                ['Delete', '選んでいる画像を一覧から消す'],
                ['T', '表示の色（自動・ライト・ダーク）'],
                ['← →（タブの上で）', '設定のタブを切り替える'],
                ['矢印キー（切り抜き枠の上で）', '枠を動かす（Shift で大きく）'],
                ['?', 'この一覧'],
              ].map(([k, d]) => (
                <tr key={k}>
                  <th scope="row">
                    <kbd>{k}</kbd>
                  </th>
                  <td>{d}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Modal>
      )}
    </div>
  );
}

function EmptyGuide() {
  return (
    <div class="empty-guide">
      <p class="empty-lead">画像を入れると、ここに変換前と変換後の比較が出ます。設定は先に決めておくこともできます。</p>
      <ul class="feature-list">
        <li>
          <b>圧縮</b>画質の指定・「200KB 以下」の容量指定・変換前後の比較
        </li>
        <li>
          <b>リサイズ</b>幅・高さ・％・長辺・印刷サイズ（cm・dpi）
        </li>
        <li>
          <b>切り抜き・回転</b>比率を選んでドラッグで位置合わせ
        </li>
        <li>
          <b>形式変換</b>JPEG・PNG・WebP、HEIC の読み込み
        </li>
        <li>
          <b>プライバシー</b>位置情報などの EXIF を自動で削除
        </li>
        <li>
          <b>まとめて</b>ファイル名の一括変更・ZIP で保存
        </li>
      </ul>
    </div>
  );
}
