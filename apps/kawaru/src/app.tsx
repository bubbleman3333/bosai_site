import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { AdSlot } from './components/AdSlot.tsx';
import { StepCard } from './components/StepCard.tsx';
import { diffStats, diffText, type Seg } from './lib/diff.ts';
import { decodeAuto, READ_ENCODINGS, saveName, toFileBytes, type ReadEnc, type SaveEnc, type SaveEol } from './lib/file.ts';
import { CATS, OPS, OP_MAP, newStep, runSteps, type Cat, type Params, type Step } from './lib/ops.ts';
import type { Rule } from './lib/replace.ts';
import {
  KEYS,
  decodeRecipe,
  encodeRecipe,
  load,
  loadRecipes,
  loadRuleSets,
  loadSettings,
  remove,
  sanitizeSteps,
  save,
  type Recipe,
  type RuleSet,
  type SavedState,
  type Settings,
  type Theme,
} from './lib/storage.ts';
import { countGraphemes } from './lib/text.ts';

const MAX_FILE = 20 * 1024 * 1024;
const HISTORY_MAX = 50;
const appsRoot = (() => {
  const b = import.meta.env.BASE_URL;
  return b === '/' || b === './' ? '/' : b.replace(/[^/]+\/$/, '');
})();

type FileInfo = { name: string; enc: ReadEnc; bom: boolean; eol: string; lossy: boolean };

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    if (ms <= 0) {
      setV(value);
      return;
    }
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return ms <= 0 ? value : v;
}

const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

function stats(s: string) {
  if (!s) return { chars: 0, lines: 0 };
  return { chars: s.length > 200_000 ? Array.from(s).length : countGraphemes(s.replace(/\n/g, '')), lines: s.split('\n').length };
}

export function App({ page, init }: { page: string; init: string }) {
  // ---- 状態 ----
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const initial = useMemo(() => {
    const hashSteps = typeof location !== 'undefined' ? decodeRecipe(location.hash) : null;
    if (hashSteps) return { steps: hashSteps, combine: hashSteps.length > 1, cat: OP_MAP.get(hashSteps[0].op)!.cat, shared: true };
    if (init && OP_MAP.has(init)) return { steps: [newStep(init)], combine: false, cat: OP_MAP.get(init)!.cat, shared: false };
    const st = load<Partial<SavedState>>(KEYS.state, {});
    const steps = sanitizeSteps(st.steps);
    const cat = CATS.some((c) => c.id === st.cat) ? (st.cat as Cat) : steps[0] ? OP_MAP.get(steps[0].op)!.cat : 'convert';
    return { steps: steps.length ? steps : [newStep('hankaku')], combine: !!st.combine, cat, shared: false };
  }, []);
  const [steps, setSteps] = useState<Step[]>(initial.steps);
  const [combine, setCombine] = useState(initial.combine);
  const [cat, setCat] = useState<Cat>(initial.cat);
  const [input, setInputRaw] = useState<string>(() => (loadSettings().persist ? (load<string>(KEYS.input, '') ?? '') : ''));
  const [past, setPast] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const [view, setView] = useState<'result' | 'diff'>('result');
  const [recipes, setRecipes] = useState<Recipe[]>(() => loadRecipes());
  const [ruleSets, setRuleSets] = useState<RuleSet[]>(() => loadRuleSets());
  const [toast, setToast] = useState(initial.shared ? '共有されたレシピを読みこみました' : '');
  const [file, setFile] = useState<FileInfo | null>(null);
  const [saveEnc, setSaveEnc] = useState<SaveEnc>('utf-8');
  const [saveEol, setSaveEol] = useState<SaveEol>('lf');
  const [recipeName, setRecipeName] = useState('');
  // レシピ欄は最初だけ開閉を決める（あとは利用者の開け閉めのまま）
  const [recipesOpen] = useState(() => recipes.length > 0 || initial.steps.length > 1);
  const [dragging, setDragging] = useState(false);
  const fileBytes = useRef<Uint8Array | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const helpRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const say = (msg: string) => {
    setToast('');
    clearTimeout(toastTimer.current);
    setTimeout(() => setToast(msg), 10);
    toastTimer.current = setTimeout(() => setToast(''), 4000);
  };
  useEffect(() => {
    if (initial.shared) toastTimer.current = setTimeout(() => setToast(''), 4000);
  }, []);

  /** 入力を変える（元に戻せるように、前の文を覚えておく） */
  const setInput = (next: string, remember = true) => {
    if (remember && next !== input) {
      setPast((p) => [...p, input].slice(-HISTORY_MAX));
      setFuture([]);
    }
    setInputRaw(next);
  };
  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [input, ...f]);
    setInputRaw(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    say('元に戻しました');
  };
  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, input]);
    setInputRaw(future[0]);
    setFuture((f) => f.slice(1));
    say('やり直しました');
  };

  // ---- 保存（端末の中だけ） ----
  useEffect(() => save(KEYS.state, { steps, combine, cat }), [steps, combine, cat]);
  useEffect(() => save(KEYS.settings, settings), [settings]);
  useEffect(() => {
    if (!settings.persist) return;
    const t = setTimeout(() => save(KEYS.input, input.length > 1_000_000 ? '' : input), 300);
    return () => clearTimeout(t);
  }, [input, settings.persist]);
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'auto') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
  }, [settings.theme]);
  useEffect(() => {
    if (initial.shared) history.replaceState(null, '', location.pathname + location.search);
  }, []);

  // ---- 変換 ----
  const deferred = useDebounced(input, input.length > 60_000 ? 250 : 0);
  const run = useMemo(() => runSteps(deferred, steps), [deferred, steps]);
  const output = run.text;
  /** 各ステップに入る文字列（文字化けの候補用） */
  const stepInputs = useMemo(() => {
    const arr: string[] = [];
    let t = deferred;
    for (let i = 0; i < steps.length; i++) {
      arr.push(t);
      t = run.results[i]?.out.text ?? t;
    }
    return arr;
  }, [deferred, steps, run]);
  const diff = useMemo(() => (view === 'diff' ? diffText(deferred.replace(/\r\n?/g, '\n'), output) : null), [view, deferred, output]);
  const inStats = stats(input);
  const outStats = stats(output);
  const errors = run.results.filter((r) => r.out.error).length;

  // ---- 変換の選び方 ----
  const pick = (id: string) => {
    if (combine) {
      setSteps((s) => [...s, newStep(id)].slice(0, 30));
      say(`「${OP_MAP.get(id)!.label}」をレシピに足しました`);
    } else {
      setSteps((s) => (s.length === 1 && s[0].op === id ? s : [newStep(id)]));
    }
  };
  const updateStep = (i: number, p: Params) => setSteps((s) => s.map((x, j) => (j === i ? { ...x, p } : x)));
  const moveStep = (i: number, d: -1 | 1) =>
    setSteps((s) => {
      const j = i + d;
      if (j < 0 || j >= s.length) return s;
      const n = s.slice();
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const removeStep = (i: number) => setSteps((s) => s.filter((_, j) => j !== i));

  // ---- 結果の操作 ----
  const copy = async (text: string, label = '結果') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        /* noop */
      }
      ta.remove();
    }
    say(`${label}をコピーしました`);
  };
  const applyToInput = () => {
    if (output === input) return;
    setInput(output);
    say('結果を入力欄に入れました（Alt + Z で元に戻せます）');
    inputRef.current?.focus();
  };
  const saveFile = () => {
    const r = toFileBytes(output, saveEnc, saveEol);
    const blob = new Blob([r.bytes as BlobPart], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = saveName(file?.name ?? null);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(r.missing ? `保存しました（Shift_JIS で表せない ${r.missing} 文字は ? にしました）` : '保存しました');
  };

  // ---- ファイル ----
  const readFile = async (f: File) => {
    if (f.size > MAX_FILE) {
      say('20MB より大きいファイルは開けません');
      return;
    }
    const bytes = new Uint8Array(await f.arrayBuffer());
    fileBytes.current = bytes;
    const d = decodeAuto(bytes);
    setFile({ name: f.name, enc: d.enc, bom: d.bom, eol: d.eol, lossy: d.lossy });
    setSaveEnc(d.enc === 'shift_jis' ? 'shift_jis' : d.bom ? 'utf-8-bom' : 'utf-8');
    setSaveEol(d.eol === 'crlf' ? 'crlf' : 'lf');
    setInput(d.text);
    say(`「${f.name}」を ${READ_ENCODINGS.find((e) => e[0] === d.enc)![1]} として読みこみました`);
  };
  const rereadAs = (enc: ReadEnc) => {
    if (!fileBytes.current || !file) return;
    const d = decodeAuto(fileBytes.current, enc);
    setFile({ ...file, enc, lossy: d.lossy });
    setInput(d.text);
  };

  // ---- レシピ ----
  const saveRecipe = () => {
    const name = recipeName.trim().slice(0, 60);
    if (!name || !steps.length) return;
    const next = [{ name, steps }, ...recipes.filter((r) => r.name !== name)].slice(0, 50);
    setRecipes(next);
    save(KEYS.recipes, next);
    setRecipeName('');
    say(`レシピ「${name}」を保存しました`);
  };
  const useRecipe = (r: Recipe) => {
    setSteps(r.steps.map((s) => ({ op: s.op, p: JSON.parse(JSON.stringify(s.p)) })));
    setCombine(r.steps.length > 1 || combine);
    setCat(OP_MAP.get(r.steps[0].op)!.cat);
    say(`レシピ「${r.name}」を使います`);
  };
  const deleteRecipe = (name: string) => {
    const next = recipes.filter((r) => r.name !== name);
    setRecipes(next);
    save(KEYS.recipes, next);
    say(`レシピ「${name}」を削除しました`);
  };
  const copyRecipeUrl = () => {
    const url = `${location.origin}${location.pathname}#recipe=${encodeRecipe(steps)}`;
    copy(url, 'レシピの URL');
  };
  const saveRuleSet = (name: string, rules: Rule[]) => {
    const next = [{ name, rules: rules.filter((r) => r.from) }, ...ruleSets.filter((r) => r.name !== name)].slice(0, 50);
    setRuleSets(next);
    save(KEYS.rulesets, next);
    say(`ルール「${name}」を保存しました`);
  };
  const deleteRuleSet = (name: string) => {
    const next = ruleSets.filter((r) => r.name !== name);
    setRuleSets(next);
    save(KEYS.rulesets, next);
  };
  const clearAll = () => {
    if (!confirm('保存したレシピ・ルール・設定・入力内容を、この端末から消します。よろしいですか？')) return;
    for (const k of Object.values(KEYS)) remove(k);
    setRecipes([]);
    setRuleSets([]);
    setSettings({ theme: 'auto', persist: true });
    say('保存したデータを消しました');
  };

  // ---- キーボード ----
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key === 'Enter') {
      e.preventDefault();
      applyToInput();
      return;
    }
    if (e.altKey && !mod) {
      const code = e.code;
      if (code === 'KeyC') {
        e.preventDefault();
        copy(output);
      } else if (code === 'KeyD') {
        e.preventDefault();
        setView((v) => (v === 'diff' ? 'result' : 'diff'));
      } else if (code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (code === 'KeyY' || (code === 'KeyZ' && e.shiftKey)) {
        e.preventDefault();
        redo();
      } else if (code === 'KeyR') {
        e.preventDefault();
        setCombine((c) => !c);
      } else if (/^Digit[1-5]$/.test(code)) {
        e.preventDefault();
        const c = CATS[Number(code.slice(5)) - 1];
        setCat(c.id);
        document.getElementById(`tab-${c.id}`)?.focus();
      }
      return;
    }
    if (e.key === '?' && !mod && !isTyping(e.target)) {
      e.preventDefault();
      helpRef.current?.showModal?.();
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % CATS.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + CATS.length) % CATS.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = CATS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    setCat(CATS[j].id);
    document.getElementById(`tab-${CATS[j].id}`)?.focus();
  };

  const sample = () => {
    const op = OP_MAP.get(steps[0]?.op ?? 'hankaku')!;
    setInput(op.sample);
  };
  const usedIds = new Set(steps.map((s) => s.op));
  const opsInCat = OPS.filter((o) => o.cat === cat);
  const themeLabel: Record<Theme, string> = { auto: '自動', light: 'ライト', dark: 'ダーク' };

  return (
    <div class={`tool${dragging ? ' is-dragging' : ''}`} data-page={page}>
      {/* ---- 入力 ---- */}
      <section class="panel panel-in" aria-labelledby="in-h">
        <div class="panel-head">
          <h2 id="in-h" class="panel-title">
            入力
          </h2>
          <p class="counts" data-testid="in-count">
            {inStats.chars.toLocaleString()} 文字・{inStats.lines.toLocaleString()} 行
          </p>
        </div>
        <div class="bar">
          <button type="button" class="btn small" onClick={() => fileInput.current?.click()}>
            ファイルを開く
          </button>
          <input
            ref={fileInput}
            type="file"
            class="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            accept=".txt,.csv,.tsv,.md,.json,.html,.htm,.xml,.log,.ini,.yml,.yaml,.js,.ts,.css,.srt,text/*"
            onChange={(e) => {
              const f = (e.currentTarget as HTMLInputElement).files?.[0];
              if (f) readFile(f);
              (e.currentTarget as HTMLInputElement).value = '';
            }}
            data-testid="file-input"
          />
          <button type="button" class="btn small" onClick={sample}>
            例を入れる
          </button>
          <button type="button" class="btn small" onClick={undo} disabled={!past.length} title="Alt + Z">
            元に戻す
          </button>
          <button type="button" class="btn small" onClick={redo} disabled={!future.length} title="Alt + Y">
            やり直す
          </button>
          <button type="button" class="btn small ghost" onClick={() => setInput('')} disabled={!input}>
            クリア
          </button>
        </div>
        {file && (
          <div class="file-info" data-testid="file-info">
            <span>
              {file.name}（{READ_ENCODINGS.find((e) => e[0] === file.enc)![1]}
              {file.bom ? '・BOM 付き' : ''}・改行 {file.eol.toUpperCase()}）
            </span>
            <label for="reread">文字コードを変えて読み直す</label>
            <select id="reread" value={file.enc} onChange={(e) => rereadAs((e.currentTarget as HTMLSelectElement).value as ReadEnc)}>
              {READ_ENCODINGS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            {file.lossy && <span class="warn">この文字コードでは読めない部分があります</span>}
          </div>
        )}
        <label for="input" class="sr-only">
          変換する文章
        </label>
        <textarea
          ref={inputRef}
          id="input"
          class="editor"
          data-testid="input"
          value={input}
          spellcheck={false}
          placeholder="ここに文章を貼りつけてください（ファイルをドラッグ＆ドロップしても読みこめます）"
          onInput={(e) => setInputRaw((e.currentTarget as HTMLTextAreaElement).value)}
          onDragOver={(e) => {
            if (e.dataTransfer?.types.includes('Files')) {
              e.preventDefault();
              setDragging(true);
            }
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            const f = e.dataTransfer?.files?.[0];
            setDragging(false);
            if (f) {
              e.preventDefault();
              readFile(f);
            }
          }}
        />
      </section>

      {/* ---- 変換を選ぶ ---- */}
      <section class="panel panel-tools" aria-labelledby="tools-h">
        <div class="panel-head">
          <h2 id="tools-h" class="panel-title">
            変換を選ぶ
          </h2>
          <button type="button" class="link-btn" onClick={() => helpRef.current?.showModal?.()}>
            キーボード操作（?）
          </button>
        </div>
        <div class="tabs" role="tablist" aria-label="変換の種類">
          {CATS.map((c, i) => (
            <button
              key={c.id}
              id={`tab-${c.id}`}
              type="button"
              role="tab"
              class="tab"
              aria-selected={cat === c.id}
              aria-controls="ops-panel"
              tabIndex={cat === c.id ? 0 : -1}
              onClick={() => setCat(c.id)}
              onKeyDown={(e) => onTabKey(e as unknown as KeyboardEvent, i)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div id="ops-panel" role="tabpanel" aria-labelledby={`tab-${cat}`} class="ops" data-testid="ops">
          {opsInCat.map((o) => (
            <button key={o.id} type="button" class="chip" aria-pressed={usedIds.has(o.id)} onClick={() => pick(o.id)} title={o.desc} data-op={o.id}>
              {combine && <span aria-hidden="true">＋ </span>}
              {o.label}
            </button>
          ))}
        </div>
        <label class="switch" for="combine">
          <input id="combine" type="checkbox" role="switch" checked={combine} onChange={(e) => setCombine((e.currentTarget as HTMLInputElement).checked)} />
          <span>
            組み合わせる（レシピ）<small>オンにすると、押した変換が順に足されます</small>
          </span>
        </label>

        <h3 class="steps-h" id="steps-h">
          {steps.length > 1 ? `適用する変換（${steps.length} 個・上から順に）` : '適用する変換'}
        </h3>
        {steps.length === 0 ? (
          <p class="empty">上のボタンから変換を選んでください。</p>
        ) : (
          <ol class="steps" aria-labelledby="steps-h">
            {steps.map((s, i) => (
              <StepCard
                key={`${i}-${s.op}`}
                step={s}
                index={i}
                total={steps.length}
                result={run.results[i]}
                inputText={stepInputs[i] ?? ''}
                onChange={(p) => updateStep(i, p)}
                onMove={(d) => moveStep(i, d)}
                onRemove={() => removeStep(i)}
                ruleSets={ruleSets}
                onSaveRuleSet={saveRuleSet}
                onDeleteRuleSet={deleteRuleSet}
                onUseText={(t) => setInput(t)}
                onCopyText={(t) => copy(t, '候補')}
              />
            ))}
          </ol>
        )}
        <a class="to-result" href="#out-h">
          結果へ移動
        </a>

        <details class="recipes" open={recipesOpen}>
          <summary>レシピ（変換の手順）を保存・共有</summary>
          <div class="field">
            <label for="recipe-name">レシピの名前</label>
            <input id="recipe-name" type="text" value={recipeName} maxLength={60} placeholder="例: 住所録の整形" onInput={(e) => setRecipeName((e.currentTarget as HTMLInputElement).value)} />
          </div>
          <div class="row-actions">
            <button type="button" class="btn small" disabled={!recipeName.trim() || !steps.length} onClick={saveRecipe}>
              レシピとして保存
            </button>
            <button type="button" class="btn small ghost" disabled={!steps.length} onClick={copyRecipeUrl}>
              レシピの URL をコピー
            </button>
          </div>
          <p class="hint">URL には手順だけが入り、入力した文章は入りません。</p>
          {recipes.length > 0 && (
            <ul class="saved-list" aria-label="保存したレシピ" data-testid="recipes">
              {recipes.map((r) => (
                <li key={r.name}>
                  <span class="saved-name">{r.name}</span>
                  <span class="saved-meta">{r.steps.map((s) => OP_MAP.get(s.op)!.label).join(' → ')}</span>
                  <button type="button" class="btn small" onClick={() => useRecipe(r)} aria-label={`レシピ「${r.name}」を使う`}>
                    使う
                  </button>
                  <button type="button" class="btn small ghost" onClick={() => deleteRecipe(r.name)} aria-label={`レシピ「${r.name}」を削除`}>
                    削除
                  </button>
                </li>
              ))}
            </ul>
          )}
        </details>
      </section>

      {/* ---- 結果 ---- */}
      <section class="panel panel-out" aria-labelledby="out-h">
        <div class="panel-head">
          <h2 id="out-h" class="panel-title" tabIndex={-1}>
            結果
          </h2>
          <p class="counts" data-testid="out-count">
            {outStats.chars.toLocaleString()} 文字・{outStats.lines.toLocaleString()} 行
            {inStats.chars !== outStats.chars && <span class="delta">（{outStats.chars - inStats.chars > 0 ? '+' : ''}{(outStats.chars - inStats.chars).toLocaleString()}）</span>}
          </p>
        </div>
        <div class="bar">
          <div class="seg" role="group" aria-label="表示">
            <button type="button" class="seg-btn" aria-pressed={view === 'result'} onClick={() => setView('result')}>
              結果
            </button>
            <button type="button" class="seg-btn" aria-pressed={view === 'diff'} onClick={() => setView('diff')} title="Alt + D">
              差分
            </button>
          </div>
          <button type="button" class="btn primary" onClick={() => copy(output)} disabled={!output} title="Alt + C" data-testid="copy">
            コピー
          </button>
          <button type="button" class="btn" onClick={applyToInput} disabled={output === input} title="Ctrl + Enter">
            結果を入力へ
          </button>
        </div>
        {errors > 0 && (
          <p class="step-msg is-error" role="status">
            変換できなかったところがあります（上の「適用する変換」をご覧ください）
          </p>
        )}
        {view === 'result' ? (
          <>
            <label for="output" class="sr-only">
              変換の結果
            </label>
            <textarea id="output" class="editor out" data-testid="output" value={output} readOnly spellcheck={false} placeholder="ここに結果が出ます" />
          </>
        ) : (
          <DiffView segs={diff?.segs ?? []} coarse={!!diff?.coarse} />
        )}
        <div class="save-row">
          <label for="save-enc">保存の文字コード</label>
          <select id="save-enc" value={saveEnc} onChange={(e) => setSaveEnc((e.currentTarget as HTMLSelectElement).value as SaveEnc)}>
            <option value="utf-8">UTF-8</option>
            <option value="utf-8-bom">UTF-8（BOM 付き・Excel 向け）</option>
            <option value="shift_jis">Shift_JIS</option>
          </select>
          <label for="save-eol">改行</label>
          <select id="save-eol" value={saveEol} onChange={(e) => setSaveEol((e.currentTarget as HTMLSelectElement).value as SaveEol)}>
            <option value="lf">LF（Mac・Linux）</option>
            <option value="crlf">CRLF（Windows）</option>
          </select>
          <button type="button" class="btn small" onClick={saveFile} disabled={!output}>
            ファイルに保存
          </button>
        </div>
        <p class="hint">
          文字数・原稿用紙の枚数をくわしく数えるなら <a href={`${appsRoot}mojikazoe/`}>文字数カウント＆文章チェック（Mojikazoe）</a>
        </p>
        <AdSlot />
      </section>

      {/* ---- 設定 ---- */}
      <details class="panel settings">
        <summary>設定</summary>
        <div class="field">
          <label for="theme">テーマ</label>
          <select id="theme" value={settings.theme} onChange={(e) => setSettings({ ...settings, theme: (e.currentTarget as HTMLSelectElement).value as Theme })}>
            {(['auto', 'light', 'dark'] as Theme[]).map((t) => (
              <option key={t} value={t}>
                {themeLabel[t]}
              </option>
            ))}
          </select>
        </div>
        <label class="check" for="persist">
          <input
            id="persist"
            type="checkbox"
            checked={settings.persist}
            onChange={(e) => {
              const on = (e.currentTarget as HTMLInputElement).checked;
              setSettings({ ...settings, persist: on });
              if (!on) remove(KEYS.input);
            }}
          />
          <span>入力内容を端末に保存する（再読みこみしても残る。外部には送信しません）</span>
        </label>
        <div class="row-actions">
          <button type="button" class="btn small ghost" onClick={clearAll}>
            保存したデータをすべて消す
          </button>
        </div>
      </details>

      <p class="toast" role="status" aria-live="polite" data-testid="toast">
        {toast}
      </p>

      <dialog ref={helpRef} class="help" aria-labelledby="help-h" onClick={(e) => e.target === helpRef.current && helpRef.current?.close()}>
        <h2 id="help-h">キーボード操作</h2>
        <dl class="keys">
          <dt>
            <kbd>Ctrl</kbd> + <kbd>Enter</kbd>（Mac は <kbd>⌘</kbd>）
          </dt>
          <dd>結果を入力欄に入れる（続けて変換）</dd>
          <dt>
            <kbd>Alt</kbd> + <kbd>C</kbd>
          </dt>
          <dd>結果をコピー</dd>
          <dt>
            <kbd>Alt</kbd> + <kbd>D</kbd>
          </dt>
          <dd>結果と差分の切りかえ</dd>
          <dt>
            <kbd>Alt</kbd> + <kbd>Z</kbd> ／ <kbd>Alt</kbd> + <kbd>Y</kbd>
          </dt>
          <dd>入力を元に戻す／やり直す</dd>
          <dt>
            <kbd>Alt</kbd> + <kbd>R</kbd>
          </dt>
          <dd>「組み合わせる（レシピ）」のオン・オフ</dd>
          <dt>
            <kbd>Alt</kbd> + <kbd>1</kbd>〜<kbd>5</kbd>
          </dt>
          <dd>変換・整形・置換・エンコード・文字化けのタブ</dd>
          <dt>
            <kbd>←</kbd> <kbd>→</kbd>
          </dt>
          <dd>タブの上で種類を切りかえ</dd>
          <dt>
            <kbd>?</kbd>
          </dt>
          <dd>この一覧を出す</dd>
        </dl>
        <form method="dialog">
          <button type="submit" class="btn primary">
            閉じる
          </button>
        </form>
      </dialog>
    </div>
  );
}

/** 空白・改行の変化を見えるようにする */
const visible = (s: string) => s.replace(/\u3000/g, '□').replace(/ /g, '·').replace(/\t/g, '→').replace(/\n/g, '↵\n');

function DiffView({ segs, coarse }: { segs: Seg[]; coarse: boolean }) {
  const st = diffStats(segs);
  const changed = segs.some((s) => s.t !== 'eq');
  return (
    <div class="diff-wrap">
      <p class="diff-stats" data-testid="diff-stats">
        {changed ? (
          <>
            <span class="legend-del">削除 {st.del.toLocaleString()} 文字</span>
            <span class="legend-ins">追加 {st.ins.toLocaleString()} 文字</span>
          </>
        ) : (
          '変換の前後で違いはありません'
        )}
        {coarse && <span>（長い文章のため、行ごとに比べています）</span>}
      </p>
      <div class="diff editor" role="region" aria-label="変換の前後の差分" tabIndex={0} data-testid="diff">
        {segs.map((s, i) =>
          s.t === 'eq' ? (
            <span key={i}>{s.s}</span>
          ) : s.t === 'del' ? (
            <del key={i}>{visible(s.s)}</del>
          ) : (
            <ins key={i}>{visible(s.s)}</ins>
          ),
        )}
      </div>
    </div>
  );
}
