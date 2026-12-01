import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { decodeShare, encodeShare, isTool, shareCodeFromHash, TOOL_ICON, TOOL_LABEL, TOOLS, type State, type Tool } from './lib/state.ts';
import { applyTheme, loadHistory, loadPrefs, loadState, loadTheme, saveHistory, savePrefs, saveState, type Theme } from './lib/storage.ts';
import { fingerprint, newId, pushHistory, type Rec } from './lib/record.ts';
import { namesOf } from './lib/roster.ts';
import { setSound } from './lib/sound.ts';
import { copyText, Dialog, prefersReduced, type RecordInput, type ToolProps } from './components/ui.tsx';
import { HistoryPanel, RecordDialog } from './components/Records.tsx';
import { Roulette } from './components/Roulette.tsx';
import { Chusen } from './components/Chusen.tsx';
import { Team } from './components/Team.tsx';
import { Amida } from './components/Amida.tsx';
import { Junban } from './components/Junban.tsx';
import { Seat } from './components/Seat.tsx';
import { Bingo } from './components/Bingo.tsx';
import { Dice } from './components/Dice.tsx';
import { AdSlot } from './components/AdSlot.tsx';

const VIEWS: Record<Tool, (p: ToolProps) => preact.JSX.Element> = { roulette: Roulette, chusen: Chusen, team: Team, amida: Amida, junban: Junban, seat: Seat, bingo: Bingo, dice: Dice };

/** 最初に開くツールと状態（共有 URL ＞ ?t= ＞ ランディングの指定 ＞ 前回使ったツール） */
function initial(page: string | undefined, pageTool: string | undefined): { st: State; tool: Tool; shared: boolean } {
  const st = loadState();
  const code = shareCodeFromHash(location.hash);
  if (code) {
    const d = decodeShare(code, st);
    if (d) return { st: d.state, tool: d.tool, shared: true };
  }
  const q = new URLSearchParams(location.search).get('t');
  if (isTool(q)) return { st, tool: q, shared: false };
  const last = loadPrefs().tool;
  if ((page === 'top' || !isTool(pageTool)) && isTool(last)) return { st, tool: last, shared: false };
  return { st, tool: isTool(pageTool) ? pageTool : 'roulette', shared: false };
}

const THEME_LABEL: Record<Theme, string> = { auto: '自動', light: 'ライト', dark: 'ダーク' };

export function App(props: { page?: string; pageTool?: string }) {
  const init = useRef<ReturnType<typeof initial> | null>(null);
  if (!init.current) init.current = initial(props.page, props.pageTool);
  const [st, setSt] = useState<State>(init.current.st);
  const [tool, setTool] = useState<Tool>(init.current.tool);
  const [history, setHistory] = useState<Rec[]>(loadHistory);
  const [lastRec, setLastRec] = useState<Partial<Record<Tool, Rec>>>({});
  const [sound, setSoundState] = useState(() => loadPrefs().sound);
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [projector, setProjector] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ m: string; k: number } | null>(null);
  const [dialog, setDialog] = useState<'share' | 'help' | null>(null);
  const [openRec, setOpenRec] = useState<Rec | null>(null);
  const primary = useRef<(() => void) | null>(null);
  const fsEntered = useRef(false);
  const reduced = useRef(prefersReduced()).current;

  const toast = useCallback((m: string) => setToastMsg({ m, k: Date.now() }), []);
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2600);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // 共有 URL で開いたときは、読み込んだことを知らせて # を消す（再読み込みで上書きしないように）
  useEffect(() => {
    if (init.current!.shared) {
      toast('共有された名簿と設定を読み込みました');
      history_replace();
    }
  }, []);

  // 保存（少し待ってまとめて）
  useEffect(() => {
    const t = setTimeout(() => saveState(st), 250);
    return () => clearTimeout(t);
  }, [st]);
  useEffect(() => {
    savePrefs({ sound, tool });
    setSound(sound);
  }, [sound, tool]);

  const update = useCallback(<K extends keyof State>(k: K, v: Partial<State[K]>) => setSt((s) => ({ ...s, [k]: { ...(s[k] as object), ...v } })), []);
  const setRoster = useCallback((text: string) => setSt((s) => ({ ...s, roster: text.slice(0, 20000) })), []);

  const record = useCallback(async (r: RecordInput): Promise<Rec> => {
    const { items, ...rest } = r;
    const rec: Rec = { ...rest, id: newId(), at: Date.now(), fingerprint: await fingerprint(items) };
    setHistory((h) => {
      const next = pushHistory(h, rec);
      saveHistory(next);
      return next;
    });
    setLastRec((m) => ({ ...m, [rec.tool]: rec }));
    return rec;
  }, []);

  // 全画面（プロジェクター表示）
  const toggleProjector = useCallback((on?: boolean) => {
    setProjector((cur) => {
      const next = on ?? !cur;
      if (next) {
        const el = document.documentElement;
        if (el.requestFullscreen && !document.fullscreenElement)
          el.requestFullscreen()
            .then(() => (fsEntered.current = true))
            .catch(() => (fsEntered.current = false));
      } else if (document.fullscreenElement) {
        fsEntered.current = false;
        void document.exitFullscreen().catch(() => {});
      }
      return next;
    });
  }, []);
  useEffect(() => {
    document.body.classList.toggle('projector', projector);
    if (projector) window.scrollTo(0, 0);
  }, [projector]);
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement && fsEntered.current) {
        fsEntered.current = false;
        setProjector(false);
      }
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const switchTool = (t: Tool) => {
    setTool(t);
    primary.current = null;
  };

  // キーボード操作
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const tgt = e.target as HTMLElement | null;
      const typing = !!tgt && (/^(INPUT|TEXTAREA|SELECT)$/.test(tgt.tagName) || tgt.isContentEditable);
      if (dialog || openRec) {
        // ダイアログの中にフォーカスがないときの Esc
        if (e.key === 'Escape') {
          setDialog(null);
          setOpenRec(null);
        }
        return;
      }
      if (e.key === 'Escape' && projector) {
        toggleProjector(false);
        return;
      }
      if (typing) return;
      const onButton = !!tgt && (tgt.tagName === 'BUTTON' || tgt.tagName === 'A' || tgt.tagName === 'SUMMARY');
      if (e.key === ' ' && !onButton) {
        e.preventDefault();
        primary.current?.();
      } else if (e.key === 'f' || e.key === 'F') toggleProjector();
      else if (e.key === 'm' || e.key === 'M') setSoundState((s) => !s);
      else if (e.key === '?') setDialog('help');
      else if (/^[1-8]$/.test(e.key)) switchTool(TOOLS[Number(e.key) - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, openRec, projector]);

  const onTabKey = (e: KeyboardEvent) => {
    const i = TOOLS.indexOf(tool);
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % TOOLS.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + TOOLS.length) % TOOLS.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = TOOLS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    switchTool(TOOLS[j]);
    document.getElementById(`tab-${TOOLS[j]}`)?.focus();
  };

  const View = VIEWS[tool];
  const shareUrl = `${location.origin}${location.pathname}#k=${encodeShare(tool, st)}`;
  const rosterCount = namesOf(st.roster).length;

  return (
    <div class={`app${projector ? ' is-projector' : ''}`}>
      <div class="tabs-wrap">
        <div class="tabs" role="tablist" aria-label="くじの種類">
          {TOOLS.map((t, i) => (
            <button
              key={t}
              id={`tab-${t}`}
              type="button"
              role="tab"
              class="tab"
              aria-selected={tool === t}
              aria-controls="tool-panel"
              tabIndex={tool === t ? 0 : -1}
              onClick={() => switchTool(t)}
              onKeyDown={onTabKey}
              title={`${TOOL_LABEL[t]}（${i + 1}）`}
            >
              <span class="tab-icon" aria-hidden="true">
                {TOOL_ICON[t]}
              </span>
              <span class="tab-label">{TOOL_LABEL[t]}</span>
            </button>
          ))}
        </div>
      </div>
      <div class="toolbar" role="toolbar" aria-label="表示と共有">
        <button type="button" class="tb-btn" aria-pressed={projector} onClick={() => toggleProjector()}>
          <span aria-hidden="true">⛶</span> {projector ? '全画面を終わる' : '全画面'}
        </button>
        <button type="button" class="tb-btn" aria-pressed={sound} onClick={() => setSoundState((s) => !s)}>
          <span aria-hidden="true">{sound ? '🔊' : '🔇'}</span> 音{sound ? 'オン' : 'オフ'}
        </button>
        <button
          type="button"
          class="tb-btn"
          onClick={() => {
            const next: Theme = theme === 'auto' ? 'light' : theme === 'light' ? 'dark' : 'auto';
            setTheme(next);
            applyTheme(next);
          }}
        >
          <span aria-hidden="true">◐</span> 表示: {THEME_LABEL[theme]}
        </button>
        <button type="button" class="tb-btn" onClick={() => setDialog('share')}>
          <span aria-hidden="true">🔗</span> 共有
        </button>
        <button type="button" class="tb-btn" onClick={() => setDialog('help')} aria-label="キーボード操作と使い方">
          <span aria-hidden="true">⌨</span> ?
        </button>
      </div>

      <div id="tool-panel" role="tabpanel" aria-labelledby={`tab-${tool}`} class="tool-panel">
        <View
          key={tool}
          st={st}
          update={update}
          setRoster={setRoster}
          record={record}
          bindPrimary={(fn) => (primary.current = fn)}
          toast={toast}
          reduced={reduced}
          projector={projector}
          lastRec={lastRec[tool] ?? null}
          openRecord={setOpenRec}
        />
      </div>

      {projector && (
        <button type="button" class="exit-projector" onClick={() => toggleProjector(false)}>
          全画面を終わる（Esc）
        </button>
      )}

      <HistoryPanel
        history={history}
        open={setOpenRec}
        clear={() => {
          setHistory([]);
          saveHistory([]);
          setLastRec({});
          toast('記録を消しました');
        }}
      />

      <AdSlot />

      {dialog === 'share' && (
        <Dialog title="共有 URL" onClose={() => setDialog(null)} id="share-dlg">
          <p>
            この URL を開くと、<strong>名簿（{rosterCount} 人）</strong>と「{TOOL_LABEL[tool]}」の設定がそのまま入ります。結果や記録は入りません。
          </p>
          <label for="share-url" class="sr-only">
            共有 URL
          </label>
          <input id="share-url" data-testid="share-url" class="share-url" type="text" readOnly value={shareUrl} onFocus={(e) => (e.currentTarget as HTMLInputElement).select()} />
          <p class="hint">名簿は URL の「#」より後ろに入れているので、サーバーには送られません。ただし URL を受け取った人は名簿を見られます。</p>
          <div class="result-bar">
            <button type="button" class="btn btn-primary" data-autofocus onClick={async () => toast((await copyText(shareUrl)) ? '共有 URL をコピーしました' : 'コピーできませんでした')}>
              URL をコピー
            </button>
            <a class="btn" href={`https://line.me/R/share?text=${encodeURIComponent(`${TOOL_LABEL[tool]}（Kujibiki）\n${shareUrl}`)}`} target="_blank" rel="noopener">
              LINE で送る
            </a>
            {typeof navigator.share === 'function' && (
              <button type="button" class="btn" onClick={() => void navigator.share({ title: `${TOOL_LABEL[tool]}｜Kujibiki`, url: shareUrl }).catch(() => {})}>
                ほかのアプリで共有
              </button>
            )}
          </div>
        </Dialog>
      )}
      {dialog === 'help' && (
        <Dialog title="キーボード操作" onClose={() => setDialog(null)} id="help-dlg">
          <dl class="keys">
            <dt>
              <kbd>Space</kbd>
            </dt>
            <dd>回す・抽選する・発表する・番号を引く（選んでいるくじの実行）</dd>
            <dt>
              <kbd>F</kbd>
            </dt>
            <dd>全画面（プロジェクター表示）の切り替え。<kbd>Esc</kbd> で終わる</dd>
            <dt>
              <kbd>M</kbd>
            </dt>
            <dd>効果音のオン・オフ</dd>
            <dt>
              <kbd>1</kbd>〜<kbd>8</kbd>
            </dt>
            <dd>くじの切り替え（{TOOLS.map((t, i) => `${i + 1} ${TOOL_LABEL[t]}`).join('・')}）</dd>
            <dt>
              <kbd>←</kbd> <kbd>→</kbd>
            </dt>
            <dd>くじのタブの移動（タブを選んでいるとき）</dd>
            <dt>
              <kbd>?</kbd>
            </dt>
            <dd>この一覧</dd>
          </dl>
          <p class="hint">入力欄に文字を入れている間は、ショートカットは働きません。</p>
        </Dialog>
      )}
      {openRec && <RecordDialog rec={openRec} onClose={() => setOpenRec(null)} toast={toast} />}
      <div class="toast-area" aria-live="polite" role="status">
        {toastMsg && (
          <div class="toast" key={toastMsg.k}>
            {toastMsg.m}
          </div>
        )}
      </div>
    </div>
  );
}

function history_replace() {
  try {
    history.replaceState(null, '', location.pathname + location.search);
  } catch {
    /* 何もしない */
  }
}
