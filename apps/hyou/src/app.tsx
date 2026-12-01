import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { AdSlot } from './components/AdSlot.tsx';
import { CleanPanel, ColumnsPanel, ReplacePanel, RowsPanel, SplitPanel } from './components/EditPanels.tsx';
import { Grid } from './components/Grid.tsx';
import { ExportPanel, MultiPanel, RecipePanel, StatsPanel } from './components/OtherPanels.tsx';
import { READ_ENCODINGS, type ReadEnc } from './lib/charset.ts';
import { fromHtml } from './lib/convert.ts';
import { DELIMS, type Delim } from './lib/csv.ts';
import { DEFAULT_EXPORT, exportFile, loadBytes, loadText, type Loaded } from './lib/io.ts';
import { applyStep, applySteps, reusable, type Step } from './lib/ops.ts';
import * as S from './lib/samples.ts';
import { DEFAULT_SETTINGS, loadRecipes, loadSettings, recipeFromText, saveRecipes, saveSettings, type Recipe, type Settings } from './lib/storage.ts';
import type { Table } from './lib/table.ts';

type Snap = { table: Table; steps: Step[] };
type DocState = { id: string; name: string; info: string; orig: Table; hist: Snap[]; pos: number };

const TABS = [
  ['cols', '列'],
  ['rows', '行'],
  ['clean', '整形'],
  ['split', '分割・結合'],
  ['replace', '置換'],
  ['stats', '集計'],
  ['multi', '複数の表'],
  ['recipe', '手順・レシピ'],
  ['export', '書き出し'],
] as const;
type TabId = (typeof TABS)[number][0];

const HISTORY_MAX = 60;
let seq = 0;
const newId = () => `d${Date.now().toString(36)}${(seq++).toString(36)}`;

function pushSnap(d: DocState, snap: Snap): DocState {
  const hist = [...d.hist.slice(0, d.pos + 1), snap];
  const drop = Math.max(0, hist.length - HISTORY_MAX);
  return { ...d, hist: hist.slice(drop), pos: hist.length - 1 - drop };
}

const isEditable = (el: EventTarget | null) => {
  const e = el as HTMLElement | null;
  return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable);
};

const SAMPLES: Record<string, () => { name: string; table: Table }[]> = {
  meibo: () => [{ name: '会員名簿（例）', table: S.SAMPLE_MEIBO() }],
  sales: () => [{ name: '売上（例）', table: S.SAMPLE_SALES() }],
  join: () => [
    { name: '会員名簿（例）', table: S.SAMPLE_MEIBO_OLD() },
    { name: '所属（例）', table: S.SAMPLE_DEPT() },
  ],
  concat: () => [
    { name: '4月（例）', table: S.SAMPLE_APRIL() },
    { name: '5月（例）', table: S.SAMPLE_MAY() },
  ],
  diff: () => [
    { name: '名簿_旧（例）', table: S.SAMPLE_MEIBO_OLD() },
    { name: '名簿_新（例）', table: S.SAMPLE_MEIBO_NEW() },
  ],
};

export function App({ page, init, sample }: { page: string; init: string; sample: string }) {
  const [initTab, preset] = init.split(':') as [TabId | '', string | undefined];
  const [docs, setDocs] = useState<DocState[]>([]);
  const [active, setActive] = useState('');
  const [tab, setTab] = useState<TabId>((TABS.find((t) => t[0] === initTab)?.[0] as TabId) ?? 'cols');
  const [selCol, setSelCol] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [enc, setEnc] = useState<ReadEnc | 'auto'>('auto');
  const [delim, setDelim] = useState<Delim | 'auto'>('auto');
  const [paste, setPaste] = useState('');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const helpRef = useRef<HTMLDialogElement>(null);
  const bytesRef = useRef(new Map<string, { name: string; bytes: Uint8Array }>());
  const toastTimer = useRef(0);

  useEffect(() => {
    setSettings(loadSettings());
    setRecipes(loadRecipes());
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'auto') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
  }, [settings.theme]);
  const updateSettings = (s: Partial<Settings>) => {
    const next = { ...settings, ...s };
    setSettings(next);
    saveSettings(next);
  };

  const notify = useCallback((msg: string) => {
    setError('');
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 6000);
  }, []);
  const fail = useCallback((msg: string) => {
    setToast('');
    setError(msg);
  }, []);

  const doc = docs.find((d) => d.id === active) ?? null;
  const snap = doc ? doc.hist[doc.pos] : null;
  const table = snap?.table ?? null;

  const addDocs = (list: { name: string; table: Table; info?: string; bytes?: Uint8Array; fileName?: string }[], replaceSamples = false) => {
    const created: DocState[] = list.map((l) => ({ id: newId(), name: l.name, info: l.info ?? '', orig: l.table, hist: [{ table: l.table, steps: [] }], pos: 0 }));
    created.forEach((d, i) => {
      const l = list[i];
      if (l.bytes && l.fileName) bytesRef.current.set(d.id, { name: l.fileName, bytes: l.bytes });
    });
    setDocs((prev) => [...(replaceSamples ? prev.filter((d) => !d.name.endsWith('（例）')) : prev), ...created]);
    if (created[0]) setActive(created[0].id);
    setSelCol(null);
    return created;
  };

  const updateDoc = (id: string, f: (d: DocState) => DocState) => setDocs((prev) => prev.map((d) => (d.id === id ? f(d) : d)));

  /** 手順を 1 つ当てる（失敗したら理由を出して false） */
  const apply = useCallback(
    (step: Step): boolean => {
      if (!doc || !snap) return false;
      try {
        const r = applyStep(snap.table, step);
        updateDoc(doc.id, (d) => pushSnap(d, { table: r.table, steps: [...snap.steps, step] }));
        if (selCol && !r.table.headers.includes(selCol)) setSelCol(null);
        notify(r.note ? `${r.note}（元に戻す: Ctrl + Z）` : '変更しました（元に戻す: Ctrl + Z）');
        return true;
      } catch (e) {
        fail((e as Error).message);
        return false;
      }
    },
    [doc, snap, selCol],
  );

  const undo = () => {
    if (!doc || doc.pos === 0) return;
    updateDoc(doc.id, (d) => ({ ...d, pos: d.pos - 1 }));
    notify('元に戻しました');
  };
  const redo = () => {
    if (!doc || doc.pos >= doc.hist.length - 1) return;
    updateDoc(doc.id, (d) => ({ ...d, pos: d.pos + 1 }));
    notify('やり直しました');
  };

  const readFiles = async (files: FileList | File[]) => {
    const list = [...files];
    if (!list.length) return;
    setBusy(true);
    setError('');
    const added: Parameters<typeof addDocs>[0] = [];
    const warns: string[] = [];
    const errors: string[] = [];
    // 描画を先に済ませてから重い処理をする
    await new Promise((r) => setTimeout(r, 0));
    for (const f of list) {
      try {
        const bytes = new Uint8Array(await f.arrayBuffer());
        const loaded = loadBytes(f.name, bytes, { encoding: enc, delimiter: delim, header: settings.header });
        loaded.forEach((l: Loaded, i) => added.push({ name: l.name, table: l.table, info: l.info, bytes: i === 0 && loaded.length === 1 ? bytes : undefined, fileName: f.name }));
        for (const w of loaded.flatMap((l) => l.warnings)) warns.push(`${f.name}: ${w}`);
      } catch (e) {
        errors.push(`${f.name}: ${(e as Error).message}`);
      }
    }
    setBusy(false);
    if (added.length) {
      addDocs(added, true);
      const rows = added.reduce((n, a) => n + a.table.rows.length, 0);
      notify(`${added.length === 1 ? `「${added[0].name}」` : `${added.length} つの表`}を読み込みました（${rows} 行・${added[0].info}）`);
    }
    setWarnings(warns);
    if (errors.length) fail(errors.join(' / '));
  };

  const reread = () => {
    if (!doc) return;
    const src = bytesRef.current.get(doc.id);
    if (!src) return;
    try {
      const [l] = loadBytes(src.name, src.bytes, { encoding: enc, delimiter: delim, header: settings.header });
      updateDoc(doc.id, (d) => ({ ...d, info: l.info, orig: l.table, hist: [{ table: l.table, steps: [] }], pos: 0 }));
      setWarnings(l.warnings);
      notify(`読み直しました（${l.info}）`);
    } catch (e) {
      fail((e as Error).message);
    }
  };

  const loadPasted = (text: string, html?: string) => {
    try {
      let l: Loaded;
      const fromH = html && !text.includes('\t') ? fromHtml(html) : null;
      if (fromH) l = { name: '貼り付け', table: fromH, info: 'HTML の表', warnings: [] };
      else l = loadText(text, { delimiter: delim, header: settings.header });
      addDocs([{ name: `${l.name}${docs.filter((d) => d.name.startsWith('貼り付け')).length + 1}`, table: l.table, info: l.info }], true);
      setWarnings(l.warnings);
      notify(`貼り付けた内容を表にしました（${l.table.rows.length} 行 × ${l.table.headers.length} 列）`);
      setPaste('');
    } catch (e) {
      fail((e as Error).message);
    }
  };

  const loadSample = () => {
    const key = sample && SAMPLES[sample] ? sample : 'meibo';
    addDocs(SAMPLES[key]().map((x) => ({ ...x, info: '例のデータ' })), true);
    notify('例のデータを読み込みました。下の操作を試してみてください');
  };

  const closeDoc = (id: string) => {
    bytesRef.current.delete(id);
    setDocs((prev) => {
      const rest = prev.filter((d) => d.id !== id);
      if (active === id) setActive(rest[rest.length - 1]?.id ?? '');
      return rest;
    });
  };

  const download = (bytes: Uint8Array, filename: string, mime: string) => {
    const blob = new Blob([bytes as BlobPart], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    notify(`${what}をコピーしました`);
  };

  const quickSave = () => {
    if (!doc || !table) return;
    const r = exportFile(table, 'csv-bom', DEFAULT_EXPORT, doc.name);
    download(r.bytes, r.filename, r.mime);
    notify(`${r.filename} を保存しました（Excel で文字化けしない UTF-8 BOM 付き）`);
  };

  const saveRecipe = (name: string) => {
    if (!snap) return;
    const r: Recipe = { id: `r${Date.now().toString(36)}`, name, steps: snap.steps.filter(reusable), at: Date.now() };
    const next = [r, ...recipes.filter((x) => x.name !== name)].slice(0, 50);
    setRecipes(next);
    saveRecipes(next);
    notify(`レシピ「${name}」を保存しました（${r.steps.length} 手順）`);
  };
  const applyRecipe = (r: Recipe) => {
    if (!doc || !snap) return;
    const res = applySteps(snap.table, r.steps);
    const done = r.steps.slice(0, res.failedAt ?? r.steps.length);
    if (done.length) {
      updateDoc(doc.id, (d) => pushSnap(d, { table: res.table, steps: [...snap.steps, ...done] }));
    }
    if (res.error) fail(`レシピ「${r.name}」の ${(res.failedAt ?? 0) + 1} 番目の手順で止まりました: ${res.error}`);
    else notify(`レシピ「${r.name}」を使いました（${r.steps.length} 手順）`);
  };
  const deleteRecipe = (id: string) => {
    const next = recipes.filter((r) => r.id !== id);
    setRecipes(next);
    saveRecipes(next);
    notify('レシピを削除しました');
  };
  const importRecipe = (text: string) => {
    try {
      const r = recipeFromText(text);
      const next = [r, ...recipes].slice(0, 50);
      setRecipes(next);
      saveRecipes(next);
      notify(`レシピ「${r.name}」を取り込みました`);
    } catch (e) {
      fail((e as Error).message);
    }
  };

  // キーボード操作
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const editing = isEditable(e.target);
      if (mod && !e.altKey && e.key.toLowerCase() === 'z' && !editing) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === 'y' && !editing) {
        e.preventDefault();
        redo();
      } else if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileRef.current?.click();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        quickSave();
      } else if (e.altKey && !mod && /^[1-9]$/.test(e.key)) {
        e.preventDefault();
        setTab(TABS[Number(e.key) - 1][0]);
      } else if (e.key === '?' && !editing && !mod) {
        e.preventDefault();
        helpRef.current?.showModal();
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      if (isEditable(e.target) || isEditable(document.activeElement)) return;
      const text = e.clipboardData?.getData('text/plain') ?? '';
      if (!text.trim()) return;
      e.preventDefault();
      loadPasted(text, e.clipboardData?.getData('text/html'));
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('paste', onPaste);
    };
  });

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = TABS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    setTab(TABS[j][0]);
    document.getElementById(`tab-${TABS[j][0]}`)?.focus();
  };

  const multiDocs = useMemo(() => docs.map((d) => ({ id: d.id, name: d.name, table: d.hist[d.pos].table })), [docs]);
  const pp = table ? { table, selCol, apply, preset } : null;
  const isDiff = table?.headers[0] === '差分';

  const loader = (
    <div class="loader">
      <div class="load-btns">
        <button type="button" class="btn primary" onClick={() => fileRef.current?.click()} data-testid="open">
          ファイルを開く
        </button>
        <input
          ref={fileRef}
          type="file"
          class="sr-only"
          tabIndex={-1}
          aria-label="ファイルを開く（CSV・TSV・Excel・JSON）"
          accept=".csv,.tsv,.txt,.tab,.xlsx,.xlsm,.json,.jsonl,text/csv,text/plain,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          multiple
          data-testid="file"
          onChange={(e) => {
            const input = e.target as HTMLInputElement;
            if (input.files) void readFiles(input.files);
            input.value = '';
          }}
        />
        <button type="button" class="btn" onClick={loadSample}>
          例を入れる
        </button>
      </div>
      <details class="paste-box" open={!docs.length}>
        <summary>貼り付けて読み込む（Excel のコピー・Markdown・JSON）</summary>
        <label for="paste" class="sr-only">
          表を貼り付ける欄
        </label>
        <textarea
          id="paste"
          rows={4}
          value={paste}
          data-testid="paste"
          placeholder={'Excel でセルを選んでコピーし、ここに貼り付け\n例:\n名前\t電話\n山田\t03-1234-5678'}
          onInput={(e) => setPaste((e.target as HTMLTextAreaElement).value)}
        />
        <button type="button" class="btn" disabled={!paste.trim()} onClick={() => loadPasted(paste)}>
          表として読み込む
        </button>
      </details>
      <details class="load-opts">
        <summary>読み込みの設定（文字コード・区切り）</summary>
        <div class="grid3">
          <div class="field">
            <label for="opt-enc">文字コード</label>
            <select id="opt-enc" value={enc} onChange={(e) => setEnc((e.target as HTMLSelectElement).value as ReadEnc | 'auto')}>
              {READ_ENCODINGS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div class="field">
            <label for="opt-delim">区切り</label>
            <select id="opt-delim" value={delim} onChange={(e) => setDelim((e.target as HTMLSelectElement).value as Delim | 'auto')}>
              <option value="auto">自動</option>
              {DELIMS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <label class="check">
            <input type="checkbox" checked={settings.header} onChange={(e) => updateSettings({ header: (e.target as HTMLInputElement).checked })} />
            <span>1 行目は見出し</span>
          </label>
        </div>
        {doc && bytesRef.current.has(doc.id) && (
          <button type="button" class="btn small" onClick={reread}>
            「{doc.name}」をこの設定で読み直す
          </button>
        )}
      </details>
    </div>
  );

  return (
    <div
      class={`tool${dragging ? ' dragging' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer?.types.includes('Files')) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer?.files.length) void readFiles(e.dataTransfer.files);
      }}
    >
      <div class="status-line">
        <p class="toast" role="status" aria-live="polite" data-testid="toast">
          {busy ? '読み込んでいます…' : toast}
        </p>
        {error && (
          <p class="error-toast" role="alert" data-testid="error">
            {error}
            <button type="button" class="icon-btn" aria-label="エラーを閉じる" onClick={() => setError('')}>
              ×
            </button>
          </p>
        )}
        {warnings.length > 0 && (
          <ul class="warns" aria-label="読み込みの注意">
            {warnings.slice(0, 5).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        )}
      </div>

      {loader}

      {!doc || !table ? (
        <div class="empty" data-testid="dropzone">
          <div class="drop-art" aria-hidden="true">
            <span>CSV</span>
            <span>xlsx</span>
            <span>JSON</span>
          </div>
          <p class="drop-title">ここにファイルをドロップ</p>
          <p class="hint">CSV・TSV（UTF-8・Shift_JIS は自動判別）、Excel（.xlsx）、JSON。複数のファイルもまとめて開けます。</p>
          <p class="hint">ファイルは外部に送信しません。すべてこの端末のブラウザの中で処理します。</p>
        </div>
      ) : (
        <div class="work">
          <div class="docbar">
            <div class="doc-tabs" role="group" aria-label="開いている表">
              {docs.map((d) => (
                <span key={d.id} class={`doc-tab${d.id === active ? ' on' : ''}`}>
                  <button
                    type="button"
                    class="doc-name"
                    aria-pressed={d.id === active}
                    onClick={() => {
                      setActive(d.id);
                      setSelCol(null);
                    }}
                  >
                    {d.name}
                  </button>
                  <button type="button" class="doc-close" aria-label={`「${d.name}」を閉じる`} onClick={() => closeDoc(d.id)}>
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>
          <div class="toolbar">
            <button type="button" class="btn small" onClick={undo} disabled={doc.pos === 0} title="Ctrl + Z">
              ↶ 元に戻す
            </button>
            <button type="button" class="btn small" onClick={redo} disabled={doc.pos >= doc.hist.length - 1} title="Ctrl + Y">
              ↷ やり直す
            </button>
            <p class="size" data-testid="size">
              <strong>{table.rows.length.toLocaleString()}</strong> 行 × <strong>{table.headers.length}</strong> 列
              {doc.info && <span class="info">（{doc.info}）</span>}
            </p>
            <button type="button" class="btn small accent" onClick={quickSave} title="Ctrl + S">
              CSV（Excel 用）で保存
            </button>
          </div>
          <div class="split-view">
            <div class="main-col">
              <Grid table={table} selCol={selCol} onSelectCol={(h) => setSelCol(selCol === h ? null : h)} onEdit={(row, col, value) => apply({ op: 'editCell', row, col, value })} statusCol={isDiff ? '差分' : undefined} />
              <p class="hint grid-hint">見出しを押すと列を選べます。セルをダブルクリックすると直せます。</p>
            </div>
            <div class="side-col">
              <div class="tabs" role="tablist" aria-label="操作">
                {TABS.map(([id, label], i) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`tab-${id}`}
                    aria-selected={tab === id}
                    aria-controls="panel"
                    tabIndex={tab === id ? 0 : -1}
                    class={id === 'export' ? 'tab-export' : undefined}
                    onClick={() => setTab(id)}
                    onKeyDown={(e) => onTabKey(e, i)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div class="panel" id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} data-testid="panel">
                {selCol && (
                  <p class="sel-note">
                    選んでいる列: <strong>{selCol}</strong>
                    <button type="button" class="btn small" onClick={() => setSelCol(null)}>
                      選択を解除
                    </button>
                  </p>
                )}
                {pp && tab === 'cols' && <ColumnsPanel {...pp} />}
                {pp && tab === 'rows' && <RowsPanel {...pp} />}
                {pp && tab === 'clean' && <CleanPanel {...pp} />}
                {pp && tab === 'split' && <SplitPanel {...pp} />}
                {pp && tab === 'replace' && <ReplacePanel {...pp} />}
                {tab === 'stats' && <StatsPanel table={table} selCol={selCol} onOpen={(name, t) => addDocs([{ name, table: t, info: '集計の結果' }])} copy={copy} />}
                {tab === 'multi' && (
                  <MultiPanel
                    docs={multiDocs}
                    current={multiDocs.find((d) => d.id === doc.id)!}
                    preset={initTab === 'multi' ? preset : undefined}
                    onResult={(name, t, note) => {
                      addDocs([{ name, table: t, info: '結果' }]);
                      notify(note);
                    }}
                    onError={fail}
                  />
                )}
                {tab === 'recipe' && (
                  <RecipePanel steps={snap!.steps} recipes={recipes} onSave={saveRecipe} onApply={applyRecipe} onDelete={deleteRecipe} onImport={importRecipe} copy={copy} onReset={() => {
                      updateDoc(doc.id, (d) => pushSnap(d, { table: d.orig, steps: [] }));
                      notify('読み込んだときの表に戻しました（元に戻す: Ctrl + Z）');
                    }} />
                )}
                {tab === 'export' && <ExportPanel table={table} name={doc.name} preset={initTab === 'export' ? preset : undefined} copy={copy} download={download} notify={notify} />}
              </div>
            </div>
          </div>
        </div>
      )}

      <div class="foot-tools">
        <div class="field theme">
          <label for="theme">画面の色</label>
          <select id="theme" value={settings.theme} onChange={(e) => updateSettings({ theme: (e.target as HTMLSelectElement).value as Settings['theme'] })}>
            <option value="auto">端末に合わせる</option>
            <option value="light">ライト</option>
            <option value="dark">ダーク</option>
          </select>
        </div>
        <button type="button" class="btn small" onClick={() => helpRef.current?.showModal()}>
          キーボード操作（?）
        </button>
      </div>

      <AdSlot />

      <dialog ref={helpRef} class="help" aria-labelledby="help-h">
        <h2 id="help-h">キーボード操作</h2>
        <table class="keys">
          <tbody>
            {[
              ['Ctrl + O', 'ファイルを開く'],
              ['Ctrl + V', '（入力欄の外で）貼り付けた表を読み込む'],
              ['Ctrl + Z', '元に戻す'],
              ['Ctrl + Y / Ctrl + Shift + Z', 'やり直す'],
              ['Ctrl + S', 'CSV（Excel 用・UTF-8 BOM 付き）で保存'],
              ['Alt + 1〜9', '操作のタブを切りかえる'],
              ['← →', '（タブの上で）タブを移る'],
              ['ダブルクリック', 'セルを直す（Enter で確定・Esc でやめる）'],
              ['?', 'この一覧'],
            ].map(([k, v]) => (
              <tr key={k}>
                <th scope="row">
                  <kbd>{k}</kbd>
                </th>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p class="hint">Mac では Ctrl の代わりに ⌘ も使えます。</p>
        <form method="dialog">
          <button type="submit" class="btn primary">
            閉じる
          </button>
        </form>
      </dialog>
      <span hidden data-page={page} />
    </div>
  );
}
