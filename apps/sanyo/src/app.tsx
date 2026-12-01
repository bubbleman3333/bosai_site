import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { TOOLS, type ToolId } from './meta.ts';
import { fromQuery, loadHistory, loadInputs, rememberInputs, restoreParams, loadSettings, pushHistory, saveHistory, saveSettings, toQuery, type FontSize, type HistoryItem, type Settings, type Theme } from './lib/storage.ts';
import { ActionsCtx, Ico, Modal, Segmented, Toggle, type Actions } from './components/ui.tsx';
import { AdSlot } from './components/AdSlot.tsx';
import type { Params, ToolDef } from './tools/types.ts';
import { shohizei } from './tools/Shohizei.tsx';
import { waribiki } from './tools/Waribiki.tsx';
import { tedori } from './tools/Tedori.tsx';
import { loan } from './tools/Loan.tsx';
import { tsumitate } from './tools/Tsumitate.tsx';
import { kyuyo } from './tools/Kyuyo.tsx';
import { percent } from './tools/Percent.tsx';
import { tanka } from './tools/Tanka.tsx';
import { warikanTool } from './tools/Warikan.tsx';
import { zeikin } from './tools/Zeikin.tsx';

const DEFS: Record<ToolId, ToolDef> = { shohizei, waribiki, tedori, loan, tsumitate, kyuyo, percent, tanka, warikan: warikanTool, zeikin };
const TOOL_IDS = TOOLS.map((t) => t.id);
const isTool = (v: string | null | undefined): v is ToolId => !!v && (TOOL_IDS as string[]).includes(v);

const THEME_LABEL: Record<Theme, string> = { system: '自動', light: 'ライト', dark: 'ダーク' };
const FONT_LABEL: Record<FontSize, string> = { s: '小', m: '中', l: '大', xl: '特大' };

function applyThemeAttrs(s: Settings) {
  const root = document.documentElement;
  if (s.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = s.theme;
  root.dataset.font = s.fontSize;
}

/** クリップボードへ（使えないときは textarea で） */
async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

const defaultsFor = (id: ToolId, home: ToolId, init?: Params) => ({ ...DEFS[id].defaults(), ...(id === home ? init : undefined) });

function initialState(home: ToolId, init: Params | undefined) {
  const q = fromQuery(location.search);
  const tool: ToolId = isTool(q.tool) ? q.tool : home;
  const params = {} as Record<ToolId, Params>;
  for (const id of TOOL_IDS) params[id] = defaultsFor(id, home, init);
  if (isTool(q.tool)) params[tool] = { ...params[tool], ...q.params };
  // URL に条件が無ければ、前回の入力を復元する（ランディングページの初期値があるツールはそちらを優先）
  else if (!q.tool) {
    const saved = loadInputs();
    for (const id of TOOL_IDS) if (!(id === home && init)) params[id] = restoreParams(params[id], saved[id]);
  }
  return { tool, params };
}

const fmtTime = (t: number) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function replaceUrl(url: string) {
  try {
    window.history.replaceState(null, '', url);
  } catch {
    /* file:// などで失敗しても計算は続ける */
  }
}

export function App({ pageId, pageTool, init }: { pageId: string; pageTool?: string; init?: Params }) {
  const home: ToolId = isTool(pageTool) ? pageTool : 'shohizei';
  const first = useMemo(() => initialState(home, init), []); // eslint-disable-line
  const [tool, setTool] = useState<ToolId>(first.tool);
  const [params, setParams] = useState(first.params);
  const [dirty, setDirty] = useState(() => location.search.length > 1);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory);
  const [dialog, setDialog] = useState<null | 'history' | 'keys' | 'settings'>(null);
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const base = import.meta.env.BASE_URL;
  const coarse = useMemo(() => typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, []);

  useEffect(() => {
    applyThemeAttrs(settings);
    saveSettings(settings);
  }, [settings]);

  const query = toQuery(tool, params[tool], defaultsFor(tool, home, init));
  // 入力を端末に保存して、次に開いたときに続きから使えるようにする
  useEffect(() => {
    if (dirty) rememberInputs(tool, params[tool], defaultsFor(tool, home, init));
  }, [query, dirty]);
  // 入力したら URL に条件を入れる（共有・再読みこみで同じ結果）
  useEffect(() => {
    if (!dirty) return;
    const url = `${location.pathname}?${query}${location.hash}`;
    if (url !== `${location.pathname}${location.search}${location.hash}`) replaceUrl(url);
  }, [query, dirty]);

  useEffect(() => {
    const onPop = () => {
      const s = initialState(home, init);
      setTool(s.tool);
      setParams(s.params);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const set = useCallback(
    (patch: Params) => {
      setDirty(true);
      setParams((prev) => ({ ...prev, [tool]: { ...prev[tool], ...patch } }));
    },
    [tool],
  );

  const showToast = (text: string) => setToast((t) => ({ text, n: (t?.n ?? 0) + 1 }));
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(id);
  }, [toast]);

  const shareUrl = () => `${location.origin}${location.pathname}?${query}`;
  const remember = (summary: string, silent = false) => {
    const next = pushHistory(history, { tool, params: params[tool], summary });
    setHistory(next);
    saveHistory(next);
    if (!silent) showToast('履歴に残しました');
  };

  const actions: Actions = {
    copy: async (text, what = '結果') => {
      const ok = await writeClipboard(text);
      showToast(ok ? `${what}をコピーしました` : 'コピーできませんでした');
      if (ok && what === '結果') remember(text, true);
    },
    copyUrl: async () => {
      setDirty(true);
      const ok = await writeClipboard(shareUrl());
      showToast(ok ? 'URL をコピーしました。開くと同じ計算結果が出ます' : 'コピーできませんでした');
    },
    share:
      typeof navigator !== 'undefined' && 'share' in navigator && coarse
        ? () => {
            navigator.share({ title: document.title, url: shareUrl() }).catch(() => {});
          }
        : null,
    save: (summary) => remember(summary),
    download: (name, content, mime) => {
      const blob = new Blob([content], { type: mime });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      showToast(`${name} を保存しました`);
    },
    calcKeys: settings.calcKeys && coarse,
  };

  const switchTool = (id: ToolId, focus = false) => {
    setTool(id);
    if (dirty || id !== home) setDirty(true);
    if (focus) tabRefs.current[id]?.focus();
  };

  // ショートカット
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.matches('input, textarea, select') || e.target.isContentEditable);
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.code;
        const digit = /^Digit([0-9])$/.exec(k);
        const idx = digit ? (Number(digit[1]) + 9) % 10 : -1; // 1〜9 は 1〜9 番目、0 は 10 番目
        if (digit && TOOL_IDS[idx]) {
          e.preventDefault();
          switchTool(TOOL_IDS[idx], true);
        } else if (k === 'KeyC') {
          e.preventDefault();
          (document.querySelector('#tool .result [data-action="copy"]') as HTMLButtonElement | null)?.click();
        } else if (k === 'KeyL') {
          e.preventDefault();
          actions.copyUrl();
        } else if (k === 'KeyH') {
          e.preventDefault();
          setDialog('history');
        } else if (k === 'KeyT') {
          e.preventDefault();
          setSettings((s) => ({ ...s, theme: s.theme === 'system' ? 'light' : s.theme === 'light' ? 'dark' : 'system' }));
        }
      } else if (e.key === '?' && !typing && !dialog) {
        e.preventDefault();
        setDialog('keys');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % TOOLS.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + TOOLS.length) % TOOLS.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = TOOLS.length - 1;
    if (n >= 0) {
      e.preventDefault();
      switchTool(TOOLS[n].id, true);
    }
  };

  const Def = DEFS[tool];
  const meta = TOOLS.find((t) => t.id === tool)!;
  const reset = () => {
    setParams((prev) => ({ ...prev, [tool]: defaultsFor(tool, home, init) }));
    setDirty(true);
  };

  return (
    <ActionsCtx.Provider value={actions}>
      <div class="app" data-page={pageId}>
        <nav class="tools-nav" aria-label="計算の種類">
          <div class="tools" role="tablist" aria-label="計算の種類" aria-orientation="horizontal">
            {TOOLS.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[t.id] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                class="tool-tab"
                aria-selected={tool === t.id}
                aria-controls="tool"
                tabIndex={tool === t.id ? 0 : -1}
                onClick={() => switchTool(t.id)}
                onKeyDown={(e) => onTabKey(e as unknown as KeyboardEvent, i)}
              >
                <span class="tt-num" aria-hidden="true">
                  {i + 1}
                </span>
                <span class="tt-label">{t.label}</span>
                <span class="tt-desc" aria-hidden="true">
                  {t.desc}
                </span>
              </button>
            ))}
          </div>
        </nav>

        <div id="tool" role="tabpanel" aria-labelledby={`tab-${tool}`} class={`tool tool-${tool}`} tabIndex={-1}>
          <div class="tool-head">
            <h2 class="tool-title">{meta.label}</h2>
            <div class="tool-actions">
              <button type="button" class="icon-btn labeled" onClick={reset} aria-label="リセット（最初の状態に戻す）">
                <Ico name="reset" />
                <span class="ib-text">リセット</span>
              </button>
              <button type="button" class="icon-btn labeled" onClick={() => setDialog('history')} aria-label={`履歴（${history.length}件）`}>
                <Ico name="history" />
                <span class="ib-text">履歴</span>
                {history.length > 0 && (
                  <span class="badge" aria-hidden="true">
                    {history.length}
                  </span>
                )}
              </button>
              <button type="button" class="icon-btn labeled" onClick={() => setDialog('settings')} aria-label="表示の設定">
                <Ico name="settings" />
                <span class="ib-text">表示</span>
              </button>
              <button type="button" class="icon-btn labeled hide-touch" onClick={() => setDialog('keys')} aria-label="キー操作の一覧">
                <Ico name="keys" />
                <span class="ib-text">キー</span>
              </button>
            </div>
          </div>
          <Def.View key={tool} p={params[tool]} set={set} base={base} />
        </div>

        <AdSlot />

        <div class="toast-area" aria-live="polite" role="status">
          {toast && (
            <div class="toast" key={toast.n}>
              {toast.text}
            </div>
          )}
        </div>

        {dialog === 'history' && (
          <Modal title="計算履歴" onClose={() => setDialog(null)} wide>
            {history.length === 0 ? (
              <p class="muted">まだありません。「コピー」「履歴に残す」を押した計算がここに残ります（この端末のブラウザにだけ保存）。</p>
            ) : (
              <>
                <ul class="history">
                  {history.map((h) => (
                    <li key={h.id}>
                      <button
                        type="button"
                        class="history-item"
                        onClick={() => {
                          if (!isTool(h.tool)) return;
                          setTool(h.tool);
                          setParams((prev) => ({ ...prev, [h.tool]: { ...defaultsFor(h.tool, home, init), ...h.params } }));
                          setDirty(true);
                          setDialog(null);
                        }}
                      >
                        <span class="h-tool">{TOOLS.find((t) => t.id === h.tool)?.label}</span>
                        <span class="h-sum">{h.summary.split('\n')[0]}</span>
                        <span class="h-time">{fmtTime(h.at)}</span>
                      </button>
                      <button
                        type="button"
                        class="icon-btn"
                        aria-label="この履歴を削除"
                        onClick={() => {
                          const next = history.filter((x) => x.id !== h.id);
                          setHistory(next);
                          saveHistory(next);
                        }}
                      >
                        <Ico name="close" />
                      </button>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  class="btn btn-ghost"
                  onClick={() => {
                    setHistory([]);
                    saveHistory([]);
                    showToast('履歴をすべて消しました');
                  }}
                >
                  履歴をすべて消す
                </button>
              </>
            )}
          </Modal>
        )}

        {dialog === 'settings' && (
          <Modal title="表示の設定" onClose={() => setDialog(null)}>
            <Segmented label="テーマ" value={settings.theme} onChange={(v) => setSettings({ ...settings, theme: v })} options={(Object.keys(THEME_LABEL) as Theme[]).map((v) => ({ value: v, label: THEME_LABEL[v] }))} />
            <Segmented label="文字の大きさ" value={settings.fontSize} onChange={(v) => setSettings({ ...settings, fontSize: v })} options={(Object.keys(FONT_LABEL) as FontSize[]).map((v) => ({ value: v, label: FONT_LABEL[v] }))} />
            <Toggle label="スマホで電卓キー（＋−×÷万）を出す" hint="金額の欄を選んだときに入力欄の下に表示します" checked={settings.calcKeys} onChange={(v) => setSettings({ ...settings, calcKeys: v })} />
          </Modal>
        )}

        {dialog === 'keys' && (
          <Modal title="キーボードショートカット" onClose={() => setDialog(null)}>
            <table class="simple keys">
              <tbody>
                <tr>
                  <th scope="row">
                    <kbd>Alt</kbd>+<kbd>1</kbd>〜<kbd>9</kbd>・<kbd>0</kbd>
                  </th>
                  <td>計算の種類を切り替え（{TOOLS.map((t) => t.short).join('・')}）</td>
                </tr>
                <tr>
                  <th scope="row">
                    <kbd>←</kbd> <kbd>→</kbd>
                  </th>
                  <td>（計算の種類の上で）前・次へ</td>
                </tr>
                <tr>
                  <th scope="row">
                    <kbd>↑</kbd> <kbd>↓</kbd>
                  </th>
                  <td>（数の欄で）増やす・減らす。<kbd>Shift</kbd> で 10 倍</td>
                </tr>
                <tr>
                  <th scope="row">
                    <kbd>Enter</kbd>
                  </th>
                  <td>（数の欄で）式を計算して確定（「1200+800」→「2,000」）</td>
                </tr>
                <tr>
                  <th scope="row">
                    <kbd>Alt</kbd>+<kbd>C</kbd>
                  </th>
                  <td>結果をコピー</td>
                </tr>
                <tr>
                  <th scope="row">
                    <kbd>Alt</kbd>+<kbd>L</kbd>
                  </th>
                  <td>この条件の URL をコピー</td>
                </tr>
                <tr>
                  <th scope="row">
                    <kbd>Alt</kbd>+<kbd>H</kbd>
                  </th>
                  <td>計算履歴</td>
                </tr>
                <tr>
                  <th scope="row">
                    <kbd>Alt</kbd>+<kbd>T</kbd>
                  </th>
                  <td>テーマを切り替え（自動・ライト・ダーク）</td>
                </tr>
                <tr>
                  <th scope="row">
                    <kbd>?</kbd>
                  </th>
                  <td>この一覧</td>
                </tr>
              </tbody>
            </table>
          </Modal>
        )}
      </div>
    </ActionsCtx.Provider>
  );
}
