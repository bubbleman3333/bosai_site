import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { computeStats, fmt } from './lib/count.ts';
import { runChecks } from './lib/check.ts';
import { readFileAsText, safeFileName } from './lib/file.ts';
import { layoutGenkou } from './lib/genkou.ts';
import { evaluatePreset, findPreset, PRESETS } from './lib/presets.ts';
import {
  draftLimit,
  displayTitle,
  emptyDraft,
  FREE_DRAFT_LIMIT,
  isPro,
  loadDrafts,
  loadSettings,
  MAX_DRAFT_CHARS,
  saveDrafts,
  saveSettings,
  sortedDrafts,
  titleFrom,
  type DraftState,
  type Settings,
  type TabId,
  type Theme,
  type FontSize,
} from './lib/storage.ts';
import { evaluateTarget, targetLabel } from './lib/target.ts';
import { applyTransform, findTransform, type TransformId } from './lib/transform.ts';
import { findPageInit } from './pages.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { Editor } from './components/Editor.tsx';
import { AnalyzePanel, CheckPanel, CountPanel, FormatPanel, GenkouPanel, TargetPanel } from './components/Panels.tsx';
import { Meter, Modal } from './components/ui.tsx';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'count', label: '数える' },
  { id: 'target', label: '目標・媒体' },
  { id: 'check', label: 'チェック' },
  { id: 'format', label: '整形' },
  { id: 'analyze', label: '分析' },
  { id: 'genkou', label: '原稿用紙' },
];

const THEME_LABEL: Record<Theme, string> = { system: '自動', light: 'ライト', dark: 'ダーク' };
const FONT_LABEL: Record<FontSize, string> = { s: '小', m: '中', l: '大', xl: '特大' };

const CONTACT = import.meta.env.VITE_CONTACT_EMAIL ?? '';
const PRO_MAILTO = CONTACT ? `mailto:${CONTACT}?subject=${encodeURIComponent('【Pro のお知らせ希望】Mojikazoe')}` : '';

type History = { past: string[]; future: string[] };
type Dialog = null | 'pro' | 'pro-limit' | 'keys';

/** 長い文章ではチェックなどの重い計算を少し遅らせる */
function useDeferred<T>(value: T, heavy: boolean, ms = 180): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    if (!heavy) {
      setV(value);
      return;
    }
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, heavy, ms]);
  return heavy ? v : value;
}

function applyThemeAttrs(s: Settings) {
  const root = document.documentElement;
  if (s.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = s.theme;
  root.dataset.font = s.fontSize;
}

export function App({ pageId }: { pageId?: string }) {
  const [settings, setSettings] = useState<Settings>(() => {
    const s = loadSettings();
    const init = findPageInit(pageId);
    return {
      ...s,
      tab: init.tab ?? s.tab,
      preset: init.preset ?? s.preset,
      target: init.target ?? s.target,
    };
  });
  const [ds, setDs] = useState<DraftState>(() => loadDrafts());
  const [pro] = useState(() => isPro());
  const [history, setHistory] = useState<History>({ past: [], future: [] });
  const [sel, setSel] = useState({ start: 0, end: 0 });
  const [activeIssue, setActiveIssue] = useState<number | null>(null);
  const [focusWord, setFocusWord] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; id: number } | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const current = ds.drafts.find((d) => d.id === ds.currentId) ?? ds.drafts[0];
  const text = current.text;
  const heavy = text.length > 4000;
  const slowText = useDeferred(text, heavy);

  // ---- 保存 ----
  useEffect(() => {
    applyThemeAttrs(settings);
    saveSettings(settings);
  }, [settings]);
  useEffect(() => {
    const id = setTimeout(() => {
      if (saveDrafts(ds)) setSavedAt(Date.now());
      else say('保存できませんでした。ブラウザの保存容量がいっぱいの可能性があります。');
    }, 300);
    return () => clearTimeout(id);
  }, [ds]);

  // タブを閉じる・リロードする直前にも保存する（自動保存の待ち時間中の入力を失わない）
  const dsRef = useRef(ds);
  dsRef.current = ds;
  useEffect(() => {
    const flush = () => saveDrafts(dsRef.current);
    const onHide = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);

  const set = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);
  const say = (msg: string) => setToast({ msg, id: Date.now() });
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  const setText = useCallback(
    (t: string) => {
      const next = t.length > MAX_DRAFT_CHARS ? t.slice(0, MAX_DRAFT_CHARS) : t;
      if (next !== t) say(`1 つの下書きは ${fmt(MAX_DRAFT_CHARS)} 字までです。`);
      setDs((s) => ({ ...s, drafts: s.drafts.map((d) => (d.id === s.currentId ? { ...d, text: next, updatedAt: Date.now() } : d)) }));
    },
    [],
  );

  /** 整形・クリアなど「元に戻せる」変更 */
  const commit = (next: string, selection?: { start: number; end: number }) => {
    if (next === text) return false;
    setHistory((h) => ({ past: [...h.past, text].slice(-50), future: [] }));
    setText(next);
    setActiveIssue(null);
    if (selection) {
      requestAnimationFrame(() => {
        const ta = taRef.current;
        if (ta) {
          ta.focus();
          ta.setSelectionRange(selection.start, selection.end);
          setSel(selection);
        }
      });
    }
    return true;
  };

  const undo = () => {
    if (!history.past.length) return;
    const prev = history.past[history.past.length - 1];
    setHistory({ past: history.past.slice(0, -1), future: [text, ...history.future] });
    setText(prev);
    say('元に戻しました');
  };
  const redo = () => {
    if (!history.future.length) return;
    const [next, ...rest] = history.future;
    setHistory({ past: [...history.past, text], future: rest });
    setText(next);
    say('やり直しました');
  };

  // ---- 計算 ----
  const stats = useMemo(() => computeStats(text), [text]);
  const selStats = useMemo(() => (sel.end > sel.start ? computeStats(text.slice(sel.start, sel.end)) : null), [text, sel]);
  const genkou = useMemo(() => layoutGenkou(slowText), [slowText]);
  const issues = useMemo(() => runChecks(slowText, { maxSentence: settings.maxSentence, enabled: settings.rules }), [slowText, settings.maxSentence, settings.rules]);
  // 遅延中の古い指摘で範囲がずれないよう、本文と一致しているときだけハイライトに使う
  const liveIssues = slowText === text ? issues : [];
  const preset = findPreset(settings.preset) ?? PRESETS[0];
  const presetResult = evaluatePreset(text, preset);
  const targetEval = settings.target ? evaluateTarget(stats[settings.basis], settings.target) : null;

  useEffect(() => {
    if (activeIssue !== null && activeIssue >= issues.length) setActiveIssue(null);
  }, [issues, activeIssue]);

  // ---- 下書き ----
  const limit = draftLimit(pro);
  const newDraft = (initial = '') => {
    if (ds.drafts.length >= limit) {
      setDialog('pro-limit');
      return false;
    }
    const d = { ...emptyDraft(), text: initial };
    setDs((s) => ({ drafts: [...s.drafts, d], currentId: d.id }));
    setHistory({ past: [], future: [] });
    setFocusWord(null);
    requestAnimationFrame(() => taRef.current?.focus());
    return true;
  };
  const switchDraft = (id: string) => {
    setDs((s) => ({ ...s, currentId: id }));
    setHistory({ past: [], future: [] });
    setActiveIssue(null);
    setFocusWord(null);
    setSel({ start: 0, end: 0 });
  };
  const deleteDraft = () => {
    const name = displayTitle(current);
    if (current.text && !confirm(`下書き「${name}」を削除しますか？ この操作は元に戻せません。`)) return;
    setDs((s) => {
      const rest = s.drafts.filter((d) => d.id !== s.currentId);
      if (!rest.length) {
        const d = emptyDraft();
        return { drafts: [d], currentId: d.id };
      }
      return { drafts: rest, currentId: sortedDrafts(rest)[0].id };
    });
    setHistory({ past: [], future: [] });
    say(`「${name}」を削除しました`);
  };
  const rename = (title: string) => setDs((s) => ({ ...s, drafts: s.drafts.map((d) => (d.id === s.currentId ? { ...d, title } : d)) }));

  // ---- 操作 ----
  const copy = async () => {
    if (!text) {
      say('コピーする文章がありません');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = taRef.current;
      ta?.select();
      document.execCommand('copy');
    }
    say(`コピーしました（${fmt(stats.total)} 字）`);
  };
  const download = () => {
    if (!text) {
      say('保存する文章がありません');
      return;
    }
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = safeFileName(displayTitle(current));
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(a.href);
    }, 1000);
    say(`「${a.download}」をダウンロードしました`);
  };
  const clear = () => {
    if (commit('')) say('消去しました。「元に戻す」で戻せます');
  };
  const openFiles = async (files: FileList) => {
    const f = files[0];
    if (!f) return;
    try {
      const t = await readFileAsText(f);
      const name = f.name.replace(/\.[^.]+$/, '');
      if (!text.trim()) {
        commit(t);
        rename(name);
      } else if (ds.drafts.length < limit) {
        const d = { ...emptyDraft(), text: t, title: name };
        setDs((s) => ({ drafts: [...s.drafts, d], currentId: d.id }));
        setHistory({ past: [], future: [] });
      } else if (confirm('下書きの保存数が上限です。いまの下書きを読み込んだ内容で置き換えますか？（「元に戻す」で戻せます）')) {
        commit(t);
        rename(name);
      } else return;
      say(`「${f.name}」を読み込みました（${fmt(computeStats(t).total)} 字）`);
    } catch (e) {
      say(e instanceof Error ? e.message : '読み込めませんでした');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };
  const transform = (id: TransformId) => {
    const r = applyTransform(text, id, sel.end > sel.start ? sel : undefined);
    const label = findTransform(id).label;
    if (commit(r.text, sel.end > sel.start ? { start: r.start, end: r.end } : undefined)) say(`「${label}」を適用しました`);
    else say(`「${label}」: 変更する箇所はありませんでした`);
  };
  const pickIssue = (i: number) => {
    const iss = issues[i];
    const ta = taRef.current;
    if (!iss || !ta) return;
    setActiveIssue(i);
    setFocusWord(null);
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(iss.start, iss.start);
    // 該当箇所までスクロール（ブラウザに任せたあと、少し上に余白をとる）
    ta.blur();
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(iss.start, iss.end);
    setSel({ start: iss.start, end: iss.end });
    if (window.matchMedia('(max-width: 899px)').matches) ta.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const cycleTheme = () => {
    const order: Theme[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(settings.theme) + 1) % order.length];
    set({ theme: next });
    say(`表示: ${THEME_LABEL[next]}`);
  };
  const setTab = (tab: TabId) => {
    set({ tab });
    if (tab !== 'analyze') setFocusWord(null);
  };

  // ---- ショートカット ----
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey && e.code === 'KeyS') {
      e.preventDefault();
      if (saveDrafts(ds)) {
        setSavedAt(Date.now());
        say('下書きを保存しました');
      }
      return;
    }
    if (e.altKey && !mod) {
      const tabNum = /^Digit([1-6])$/.exec(e.code);
      if (tabNum) {
        e.preventDefault();
        setTab(TABS[Number(tabNum[1]) - 1].id);
        return;
      }
      const map: Record<string, () => void> = {
        KeyC: copy,
        KeyD: download,
        KeyN: () => newDraft(),
        KeyO: () => fileRef.current?.click(),
        KeyZ: e.shiftKey ? redo : undo,
        KeyT: cycleTheme,
      };
      const fn = map[e.code];
      if (fn) {
        e.preventDefault();
        fn();
      }
      return;
    }
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (e.key === '?' && tag !== 'TEXTAREA' && tag !== 'INPUT' && tag !== 'SELECT') {
      e.preventDefault();
      setDialog('keys');
    }
    if (e.key === 'Escape' && focusWord) setFocusWord(null);
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') n = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = TABS.length - 1;
    if (n < 0) return;
    e.preventDefault();
    setTab(TABS[n].id);
    document.getElementById(`tab-${TABS[n].id}`)?.focus();
  };

  const drafts = sortedDrafts(ds.drafts);
  const tab = settings.tab;
  const warnCount = issues.filter((i) => i.severity === 'warn').length;

  return (
    <div class="app">
      <div class="appbar">
        <div class="draft-ctl">
          <label class="sr-only" for="draft-select">
            下書きを選ぶ
          </label>
          <select id="draft-select" value={current.id} onChange={(e) => switchDraft((e.currentTarget as HTMLSelectElement).value)}>
            {drafts.map((d) => (
              <option key={d.id} value={d.id}>
                {displayTitle(d)}（{fmt(computeStats(d.text).noSpace)} 字）
              </option>
            ))}
          </select>
          <button type="button" class="btn sm" onClick={() => newDraft()} title="新しい下書き（Alt+N）">
            ＋ 新しい下書き
          </button>
          <span class="draft-count muted small">
            {ds.drafts.length}
            {Number.isFinite(limit) ? ` / ${limit}` : ''}
          </span>
        </div>
        <div class="view-ctl">
          <button type="button" class="btn sm ghost" onClick={cycleTheme} aria-label={`表示: ${THEME_LABEL[settings.theme]}（表示テーマを切り替え）`} title="表示テーマ（Alt+T）">
            表示: {THEME_LABEL[settings.theme]}
          </button>
          <div class="font-ctl" role="group" aria-label="文字の大きさ">
            {(Object.keys(FONT_LABEL) as FontSize[]).map((f) => (
              <button key={f} type="button" class={`font-btn f-${f}${settings.fontSize === f ? ' on' : ''}`} aria-pressed={settings.fontSize === f} aria-label={`文字の大きさ: ${FONT_LABEL[f]}`} onClick={() => set({ fontSize: f })}>
                あ
              </button>
            ))}
          </div>
          <button type="button" class="btn sm ghost" onClick={() => setDialog('keys')} aria-label="ショートカット一覧" title="ショートカット（?）">
            ⌨
          </button>
          <button type="button" class="btn sm pro-btn" onClick={() => setDialog('pro')}>
            Pro
          </button>
        </div>
      </div>

      <div class="workspace">
        <section class="editor-col" aria-label="入力">
          <div class="strip" aria-label="文字数">
            <div class="strip-main">
              <span class="strip-label">文字数</span>
              <output class="strip-num num" data-testid="count-main" aria-live="off">
                {fmt(stats.noSpace)}
              </output>
              <span class="strip-unit">字</span>
              <span class="strip-sub muted">空白・改行を除く</span>
            </div>
            <dl class="strip-mini">
              <div>
                <dt>空白・改行込み</dt>
                <dd class="num" data-testid="count-total">
                  {fmt(stats.total)}
                </dd>
              </div>
              <div>
                <dt>行</dt>
                <dd class="num">{fmt(stats.lines)}</dd>
              </div>
              <div>
                <dt>原稿用紙</dt>
                <dd class="num">{genkou.pagesExact.toFixed(1)} 枚</dd>
              </div>
              <div class={presetResult.over ? 'over' : ''}>
                <dt>{preset.label.replace(/（.*?）/, '')} 残り</dt>
                <dd class="num" data-testid="strip-remaining">
                  {preset.unit === 'chars' ? fmt(presetResult.remaining) : (presetResult.remaining / 2).toLocaleString('ja-JP', { maximumFractionDigits: 1 })}
                </dd>
              </div>
            </dl>
            {targetEval && settings.target && (
              <div class={`strip-target st-${targetEval.state}`}>
                <Meter value={targetEval.progress} state={targetEval.state} label={`目標 ${targetLabel(settings.target)}`} minMark={targetEval.minMark} />
                <span class="small">{targetEval.state === 'over' ? `${fmt(stats[settings.basis] - targetEval.max)} 字オーバー` : targetEval.state === 'ok' ? '目標の範囲内' : `目標 ${targetLabel(settings.target)}`}</span>
              </div>
            )}
            {selStats && (
              <p class="strip-sel small" data-testid="sel-count">
                選択中 <strong class="num">{fmt(selStats.noSpace)}</strong> 字
              </p>
            )}
          </div>

          <div class="title-row">
            <label class="sr-only" for="draft-title">
              下書きのタイトル
            </label>
            <input id="draft-title" class="title-input" type="text" value={current.title} placeholder={titleFrom(text)} onInput={(e) => rename((e.currentTarget as HTMLInputElement).value)} maxLength={60} />
          </div>

          <Editor
            text={text}
            onText={(t) => {
              setText(t);
              setActiveIssue(null);
            }}
            onSelect={(start, end) => setSel((s) => (s.start === start && s.end === end ? s : { start, end }))}
            onFiles={openFiles}
            issues={liveIssues}
            activeIssue={activeIssue}
            focusWord={tab === 'analyze' ? focusWord : null}
            highlight={settings.highlight}
            taRef={taRef}
            placeholder={'ここに文章を入力するか、貼り付けてください。\nファイルをドラッグして読み込むこともできます。'}
          />

          <div class="editor-actions">
            <button type="button" class="btn primary" onClick={copy} title="コピー（Alt+C）">
              コピー
            </button>
            <button type="button" class="btn" onClick={() => fileRef.current?.click()} title="ファイルを開く（Alt+O）">
              ファイルを開く
            </button>
            <button type="button" class="btn" onClick={download} title="ダウンロード（Alt+D）">
              .txt で保存
            </button>
            <button type="button" class="btn" onClick={undo} disabled={!history.past.length} title="元に戻す（Alt+Z）">
              元に戻す
            </button>
            <button type="button" class="btn ghost" onClick={clear} disabled={!text}>
              クリア
            </button>
            <button type="button" class="btn ghost danger" onClick={deleteDraft}>
              下書きを削除
            </button>
            <input ref={fileRef} type="file" accept=".txt,.text,.md,.markdown,.csv,.tsv,.html,.docx,text/plain" class="sr-only" tabIndex={-1} aria-label="ファイルを開く" onChange={(e) => {
              const fl = (e.currentTarget as HTMLInputElement).files;
              if (fl) void openFiles(fl);
            }} />
          </div>
          <p id="editor-note" class="editor-note small">
            <span aria-hidden="true">🔒</span> 入力した文章は外部に送信されません。下書きはこの端末のブラウザにだけ自動保存されます
            {savedAt ? `（${new Date(savedAt).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })} 保存）` : ''}。
          </p>
        </section>

        <section class="panel-col" aria-label="ツール">
          <div class="tabs" role="tablist" aria-label="ツールの切り替え">
            {TABS.map((t, i) => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1}
                class={`tab${tab === t.id ? ' on' : ''}`}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => onTabKey(e, i)}
              >
                {t.label}
                {t.id === 'check' && issues.length > 0 && (
                  <span class={`tab-badge${warnCount ? ' warn' : ''}`} aria-label={`${issues.length} 件`}>
                    {issues.length}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div class="panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0}>
            {tab === 'count' && <CountPanel stats={stats} genkou={genkou} sel={{ stats: selStats }} />}
            {tab === 'target' && <TargetPanel text={text} stats={stats} settings={settings} set={set} />}
            {tab === 'check' && <CheckPanel text={slowText} issues={issues} settings={settings} set={set} active={activeIssue} onPick={pickIssue} />}
            {tab === 'format' && <FormatPanel onApply={transform} onUndo={undo} onRedo={redo} canUndo={history.past.length > 0} canRedo={history.future.length > 0} hasSelection={sel.end > sel.start} />}
            {tab === 'analyze' && <AnalyzePanel text={slowText} focusWord={focusWord} onWord={setFocusWord} />}
            {tab === 'genkou' && <GenkouPanel text={slowText} settings={settings} set={set} />}
          </div>
        </section>
      </div>

      <AdSlot />

      <div class="toast-area" role="status" aria-live="polite">
        {toast && (
          <p class="toast" key={toast.id}>
            {toast.msg}
          </p>
        )}
      </div>

      {(dialog === 'pro' || dialog === 'pro-limit') && (
        <Modal title="Mojikazoe Pro（準備中）" onClose={() => setDialog(null)}>
          {dialog === 'pro-limit' && <p class="notice">無料版で保存できる下書きは {FREE_DRAFT_LIMIT} つまでです。使い終わった下書きを削除すると、新しく作れます。</p>}
          <p>Pro 版は現在準備中です。次の機能を予定しています。</p>
          <ul class="pro-features">
            <li>下書きの無制限保存（無料版は {FREE_DRAFT_LIMIT} つまで）</li>
            <li>詳細チェック: 表記ゆれ（「出来る／できる」など）、二重否定、敬語の誤り、修飾語の位置など</li>
            <li>チェック結果のレポート出力</li>
          </ul>
          <p class="hint">料金や提供開始日が決まりしだいお知らせします。お知らせを希望しても料金はかかりません。</p>
          <div class="actions">
            {PRO_MAILTO ? (
              <a class="btn primary" href={PRO_MAILTO}>
                メールでお知らせを希望する
              </a>
            ) : (
              <p class="hint">お知らせの受付は準備中です。</p>
            )}
            <button type="button" class="btn ghost" onClick={() => setDialog(null)}>
              閉じる
            </button>
          </div>
        </Modal>
      )}
      {dialog === 'keys' && (
        <Modal title="キーボード ショートカット" onClose={() => setDialog(null)}>
          <table class="keys">
            <tbody>
              {[
                ['Ctrl / ⌘ + S', '下書きを保存（自動でも保存されます）'],
                ['Alt + C', '全文をコピー'],
                ['Alt + D', '.txt でダウンロード'],
                ['Alt + O', 'ファイルを開く'],
                ['Alt + N', '新しい下書き'],
                ['Alt + Z', '元に戻す（整形・クリア）'],
                ['Alt + Shift + Z', 'やり直す'],
                ['Alt + 1〜6', 'タブの切り替え（数える〜原稿用紙）'],
                ['Alt + T', '表示テーマの切り替え'],
                ['?', 'この一覧を開く（入力欄の外で）'],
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
          <p class="hint">Mac では Alt は option キーです。</p>
        </Modal>
      )}
    </div>
  );
}
