import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { TOOLS, type ToolId } from './meta.ts';
import { todaySerial } from './lib/date.ts';
import { buildIcs, icsFileName } from './lib/ics.ts';
import { fromQuery, loadHistory, loadInputs, rememberInputs, restoreParams, loadSettings, pushHistory, saveHistory, saveSettings, toQuery, type FontSize, type HistoryItem, type Settings, type Theme } from './lib/storage.ts';
import { ActionsCtx, Modal, Segmented, Toggle, type Actions, type IcsFile } from './components/ui.tsx';
import { AdSlot } from './components/AdSlot.tsx';
import { ToolIcon, UiIcon } from './components/Icon.tsx';
import type { Params, ToolDef } from './tools/types.ts';
import { nissu } from './tools/Nissu.tsx';
import { nanichigo } from './tools/Nanichigo.tsx';
import { eigyoubi } from './tools/Eigyoubi.tsx';
import { kigen } from './tools/Kigen.tsx';
import { nenrei } from './tools/Nenrei.tsx';
import { wareki } from './tools/Wareki.tsx';
import { jikan } from './tools/Jikan.tsx';
import { shukujitsu } from './tools/Shukujitsu.tsx';

const DEFS: Record<ToolId, ToolDef> = { nissu, nanichigo, eigyoubi, kigen, nenrei, wareki, jikan, shukujitsu };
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

function initialState(pageTool: ToolId, init: Params | undefined, today: number) {
  const q = fromQuery(location.search);
  const tool: ToolId = isTool(q.tool) ? q.tool : pageTool;
  const params = {} as Record<ToolId, Params>;
  for (const id of TOOL_IDS) params[id] = DEFS[id].defaults(today, id === pageTool ? init : undefined);
  if (Object.keys(q.params).length) params[tool] = { ...params[tool], ...q.params };
  // URL に条件が無ければ、前回の入力を復元する（ランディングページの初期値があるツールはそちらを優先）
  else if (!q.tool) {
    const saved = loadInputs();
    for (const id of TOOL_IDS) if (!(id === pageTool && init)) params[id] = restoreParams(params[id], saved[id]);
  }
  return { tool, params };
}

const fmtTime = (t: number) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function App({ pageId, pageTool, init }: { pageId: string; pageTool?: string; init?: Params }) {
  const [today, setToday] = useState(() => todaySerial());
  const homeTool: ToolId = isTool(pageTool) ? pageTool : 'nissu';
  const first = useMemo(() => initialState(homeTool, init, today), []); // eslint-disable-line
  const [tool, setTool] = useState<ToolId>(first.tool);
  const [params, setParams] = useState(first.params);
  const [dirty, setDirty] = useState(() => location.search.length > 1);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory);
  const [dialog, setDialog] = useState<null | 'history' | 'keys' | 'settings'>(null);
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const base = import.meta.env.BASE_URL;

  // 日付が変わったら「今日」を更新
  useEffect(() => {
    const id = setInterval(() => setToday((t) => (todaySerial() !== t ? todaySerial() : t)), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    applyThemeAttrs(settings);
    saveSettings(settings);
  }, [settings]);

  const query = toQuery(tool, params[tool]);
  // 入力を端末に保存して、次に開いたときに続きから使えるようにする
  useEffect(() => {
    if (dirty) rememberInputs(tool, params[tool], DEFS[tool].defaults(today, tool === homeTool ? init : undefined));
  }, [query, dirty]);
  // 入力したら URL に状態を入れる（共有・再読みこみで同じ結果）
  useEffect(() => {
    if (!dirty) return;
    const url = `${location.pathname}?${query}${location.hash}`;
    if (url !== `${location.pathname}${location.search}${location.hash}`) history_replace(url);
  }, [query, dirty]);

  // 戻る・進む
  useEffect(() => {
    const onPop = () => {
      const s = initialState(homeTool, init, todaySerial());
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
    const id = setTimeout(() => setToast(null), 2200);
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
      typeof navigator !== 'undefined' && 'share' in navigator && matchMedia('(pointer: coarse)').matches
        ? () => {
            navigator.share({ title: document.title, url: shareUrl() }).catch(() => {});
          }
        : null,
    save: (summary) => remember(summary),
    ics: (f: IcsFile) => {
      const text = buildIcs(f.events.map((e) => ({ ...e, url: e.url ?? shareUrl() })));
      const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = icsFileName(f.name, f.events[0]?.serial ?? today);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      showToast('カレンダー用のファイル（.ics）を保存しました');
    },
  };

  const switchTool = (id: ToolId, focus = false) => {
    setTool(id);
    if (dirty || id !== homeTool) setDirty(true);
    if (focus) tabRefs.current[id]?.focus();
  };

  // ショートカット
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.matches('input, textarea, select') || e.target.isContentEditable);
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.code;
        const digit = /^Digit([1-8])$/.exec(k);
        if (digit) {
          e.preventDefault();
          switchTool(TOOL_IDS[Number(digit[1]) - 1], true);
        } else if (k === 'KeyC') {
          e.preventDefault();
          (document.querySelector('#tool .result .btn-primary') as HTMLButtonElement | null)?.click();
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
    if (e.key === 'ArrowRight') n = (i + 1) % TOOLS.length;
    else if (e.key === 'ArrowLeft') n = (i - 1 + TOOLS.length) % TOOLS.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = TOOLS.length - 1;
    if (n >= 0) {
      e.preventDefault();
      switchTool(TOOLS[n].id, true);
    }
  };

  useEffect(() => {
    tabRefs.current[tool]?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [tool]);

  const Def = DEFS[tool];
  const reset = () => {
    setParams((prev) => ({ ...prev, [tool]: DEFS[tool].defaults(today, tool === homeTool ? init : undefined) }));
    setDirty(true);
  };

  return (
    <ActionsCtx.Provider value={actions}>
      <div class="app" data-page={pageId}>
        <div class="toolbar">
          <div class="tabs-wrap">
            <div class="tabs" role="tablist" aria-label="計算の種類">
              {TOOLS.map((t, i) => (
                <button
                  key={t.id}
                  ref={(el) => {
                    tabRefs.current[t.id] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${t.id}`}
                  class="tab"
                  aria-selected={tool === t.id}
                  aria-controls="tool"
                  tabIndex={tool === t.id ? 0 : -1}
                  onClick={() => switchTool(t.id)}
                  onKeyDown={(e) => onTabKey(e as unknown as KeyboardEvent, i)}
                >
                  <ToolIcon id={t.id} />
                  <span class="tab-label">{t.label}</span>
                  <span class="tab-short" aria-hidden="true">
                    {t.short}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div id="tool" role="tabpanel" aria-labelledby={`tab-${tool}`} class={`tool tool-${tool}`} tabIndex={-1}>
          <div class="tool-head">
            <h2 class="tool-title">{TOOLS.find((t) => t.id === tool)!.label}</h2>
            <div class="tool-actions">
              <button type="button" class="icon-btn labeled" onClick={reset} aria-label="リセット（最初の状態に戻す）">
                <UiIcon name="reset" />
                <span class="ib-text">リセット</span>
              </button>
              <button type="button" class="icon-btn labeled" onClick={() => setDialog('history')} aria-label={`履歴（${history.length}件）`}>
                <UiIcon name="history" />
                <span class="ib-text">履歴</span>
                {history.length > 0 && <span class="badge" aria-hidden="true">{history.length}</span>}
              </button>
              <button type="button" class="icon-btn labeled" onClick={() => setDialog('settings')} aria-label="表示の設定">
                <UiIcon name="settings" />
                <span class="ib-text">表示</span>
              </button>
              <button type="button" class="icon-btn labeled hide-touch" onClick={() => setDialog('keys')} aria-label="キー操作の一覧">
                <UiIcon name="keys" />
                <span class="ib-text">キー</span>
              </button>
            </div>
          </div>
          <Def.View p={params[tool]} set={set} today={today} settings={settings} base={base} />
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
                          setTool(h.tool);
                          setParams((prev) => ({ ...prev, [h.tool]: { ...DEFS[h.tool].defaults(today), ...h.params } }));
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
                        ×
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
            <Toggle label="カレンダーを月曜始まりにする" checked={settings.weekStartMonday} onChange={(v) => setSettings({ ...settings, weekStartMonday: v })} />
          </Modal>
        )}

        {dialog === 'keys' && (
          <Modal title="キーボードショートカット" onClose={() => setDialog(null)}>
            <table class="simple keys">
              <tbody>
                <tr><th scope="row"><kbd>Alt</kbd>+<kbd>1</kbd>〜<kbd>8</kbd></th><td>計算の種類を切り替え（{TOOLS.map((t) => t.short).join('・')}）</td></tr>
                <tr><th scope="row"><kbd>←</kbd> <kbd>→</kbd></th><td>（タブの上で）前・次の計算へ</td></tr>
                <tr><th scope="row"><kbd>↑</kbd> <kbd>↓</kbd></th><td>（日付の欄で）1 日ずつ。<kbd>Shift</kbd> で 1 週ずつ</td></tr>
                <tr><th scope="row"><kbd>PageUp</kbd> <kbd>PageDown</kbd></th><td>（日付の欄で）1 か月ずつ</td></tr>
                <tr><th scope="row"><kbd>Alt</kbd>+<kbd>C</kbd></th><td>結果をコピー</td></tr>
                <tr><th scope="row"><kbd>Alt</kbd>+<kbd>L</kbd></th><td>この条件の URL をコピー</td></tr>
                <tr><th scope="row"><kbd>Alt</kbd>+<kbd>H</kbd></th><td>計算履歴</td></tr>
                <tr><th scope="row"><kbd>Alt</kbd>+<kbd>T</kbd></th><td>テーマを切り替え（自動・ライト・ダーク）</td></tr>
                <tr><th scope="row"><kbd>?</kbd></th><td>この一覧</td></tr>
              </tbody>
            </table>
          </Modal>
        )}
      </div>
    </ActionsCtx.Provider>
  );
}

function history_replace(url: string) {
  try {
    window.history.replaceState(null, '', url);
  } catch {
    /* file:// などで失敗しても計算は続ける */
  }
}
