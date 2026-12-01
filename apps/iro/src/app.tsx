import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { normHex, randomColor, rgbToHex } from './lib/color.ts';
import {
  applyTheme,
  decodeShare,
  encodeShare,
  isTool,
  loadFavorites,
  loadHistory,
  loadPalettes,
  loadPrefs,
  loadState,
  loadTheme,
  PALETTE_MAX,
  pushHistory,
  saveFavorites,
  saveHistory,
  savePalettes,
  savePrefs,
  saveState,
  TOOL_LABEL,
  TOOLS,
  type SavedPalette,
  type State,
  type Theme,
  type Tool,
} from './lib/state.ts';
import { copyText, Dialog, type Ctx } from './components/ui.tsx';
import { ColorBar } from './components/ColorBar.tsx';
import { Convert } from './components/Convert.tsx';
import { Scheme } from './components/Scheme.tsx';
import { Gradation } from './components/Gradation.tsx';
import { Contrast } from './components/Contrast.tsx';
import { Cvd } from './components/Cvd.tsx';
import { Swatches } from './components/Swatches.tsx';
import { ImageExtract } from './components/ImageExtract.tsx';
import { Export } from './components/Export.tsx';
import { AdSlot } from './components/AdSlot.tsx';

const TAB_ICON: Record<Tool, string> = { convert: '#', scheme: '◐', gradation: '▤', contrast: 'Aa', cvd: '◉', swatch: '▦', image: '▣', export: '⇩' };

/** 最初の状態（共有 URL ＞ ?t= ＞ ランディング・和色ページの指定 ＞ 前回） */
function initial(page: string | undefined, pageTool: string | undefined, pageColor: string | undefined): { st: State; tool: Tool; shared: boolean } {
  let st = loadState();
  const d = decodeShare(location.hash, st);
  if (d) return { st: d.state, tool: d.tool ?? (isTool(pageTool) ? pageTool : 'convert'), shared: true };
  const color = normHex(pageColor ?? '');
  if (color) st = { ...st, hex: color };
  const q = new URLSearchParams(location.search).get('t');
  if (isTool(q)) return { st, tool: q, shared: false };
  const last = loadPrefs().tool;
  if ((page === 'top' || !isTool(pageTool)) && isTool(last)) return { st, tool: last, shared: false };
  return { st, tool: isTool(pageTool) ? pageTool : 'convert', shared: false };
}

const THEME_LABEL: Record<Theme, string> = { auto: '自動', light: 'ライト', dark: 'ダーク' };

export function App(props: { page?: string; pageTool?: string; pageColor?: string }) {
  const init = useRef<ReturnType<typeof initial> | null>(null);
  if (!init.current) init.current = initial(props.page, props.pageTool, props.pageColor);
  const [st, setSt] = useState<State>(init.current.st);
  const [tool, setTool] = useState<Tool>(init.current.tool);
  const [recent, setRecent] = useState<string[]>(() => pushHistory(loadHistory(), init.current!.st.hex));
  const [favorites, setFavorites] = useState<string[]>(loadFavorites);
  const [saved, setSavedState] = useState<SavedPalette[]>(loadPalettes);
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [toastMsg, setToastMsg] = useState<{ m: string; k: number } | null>(null);
  const [dialog, setDialog] = useState<'share' | 'help' | null>(null);
  const base = import.meta.env.BASE_URL;

  const toast = useCallback((m: string) => setToastMsg({ m, k: Date.now() }), []);
  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2400);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    if (init.current!.shared) {
      toast('共有された色とパレットを読み込みました');
      try {
        history.replaceState(null, '', location.pathname + location.search);
      } catch {
        /* noop */
      }
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => saveState(st), 200);
    return () => clearTimeout(t);
  }, [st]);
  useEffect(() => savePrefs({ tool }), [tool]);
  // 最近の色: 少し止まったら残す（スライダーを動かしている途中の色は残さない）
  useEffect(() => {
    const t = setTimeout(() => {
      setRecent((h) => {
        if (h[0] === st.hex) return h;
        const next = pushHistory(h, st.hex);
        saveHistory(next);
        return next;
      });
    }, 900);
    return () => clearTimeout(t);
  }, [st.hex]);

  const set = useCallback((patch: Partial<State>) => setSt((s) => ({ ...s, ...patch })), []);
  const setColor = useCallback((hex: string) => {
    const h = normHex(hex);
    if (h) setSt((s) => (s.hex === h ? s : { ...s, hex: h }));
  }, []);
  const copy = useCallback(async (text: string, what?: string) => toast((await copyText(text)) ? `${what ? what + ' を' : ''}コピーしました${what ? '' : `: ${text}`}` : 'コピーできませんでした'), []);
  const addToPalette = useCallback((hex: string | string[]) => {
    const add = (Array.isArray(hex) ? hex : [hex]).map((h) => normHex(h)).filter((h): h is string => !!h);
    setSt((s) => {
      const next = [...s.palette];
      for (const h of add) if (!next.includes(h)) next.push(h);
      const cut = next.slice(0, PALETTE_MAX);
      const n = cut.length - s.palette.length;
      setTimeout(() => toast(n > 0 ? `パレットに ${n} 色追加しました（${cut.length} 色）` : next.length > PALETTE_MAX ? `パレットは ${PALETTE_MAX} 色までです` : 'すでにパレットにあります'), 0);
      return { ...s, palette: cut };
    });
  }, []);
  const toggleFav = useCallback((hex: string) => {
    setFavorites((f) => {
      const on = f.includes(hex);
      const next = on ? f.filter((x) => x !== hex) : [hex, ...f];
      saveFavorites(next);
      setTimeout(() => toast(on ? 'お気に入りから外しました' : 'お気に入りに追加しました'), 0);
      return next;
    });
  }, []);
  const setSaved = useCallback((p: SavedPalette[]) => {
    setSavedState(p);
    savePalettes(p);
  }, []);
  const random = useCallback(() => setColor(rgbToHex(randomColor())), []);

  const switchTool = useCallback((t: Tool) => setTool(t), []);
  const goto = useCallback((t: Tool) => {
    setTool(t);
    requestAnimationFrame(() => document.getElementById(`tab-${t}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  }, []);

  const ctx: Ctx = useMemo(() => ({ st, set, setColor, toast, copy, addToPalette, favorites, toggleFav, goto }), [st, favorites]);

  // キーボード操作
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const tgt = e.target as HTMLElement | null;
      const typing = !!tgt && (/^(INPUT|TEXTAREA|SELECT)$/.test(tgt.tagName) || tgt.isContentEditable);
      if (dialog) {
        if (e.key === 'Escape') setDialog(null);
        return;
      }
      if (typing) return;
      const k = e.key;
      if (k === '/') {
        e.preventDefault();
        const el = document.getElementById('cur-input') as HTMLInputElement | null;
        el?.focus();
        el?.select();
      } else if (k === '?') setDialog('help');
      else if (k === 'c' || k === 'C') copy(st.hex, 'HEX');
      else if (k === 'r' || k === 'R') random();
      else if (k === 'f' || k === 'F') toggleFav(st.hex);
      else if (k === 'a' || k === 'A') addToPalette(st.hex);
      else if (/^[1-8]$/.test(k)) switchTool(TOOLS[Number(k) - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, st.hex]);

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

  const shareUrl = `${location.origin}${location.pathname}#${encodeShare(st, tool)}`;

  return (
    <div class="app">
      <ColorBar ctx={ctx} history={recent} onShare={() => setDialog('share')} onRandom={random} />
      <div class="tabs-wrap">
        <div class="tabs" role="tablist" aria-label="ツールの種類">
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
                {TAB_ICON[t]}
              </span>
              <span class="tab-label">{TOOL_LABEL[t]}</span>
            </button>
          ))}
        </div>
        <div class="toolbar" role="toolbar" aria-label="表示と操作">
          <button
            type="button"
            class="tb-btn"
            onClick={() => {
              const next: Theme = theme === 'auto' ? 'light' : theme === 'light' ? 'dark' : 'auto';
              setTheme(next);
              applyTheme(next);
            }}
          >
            表示: {THEME_LABEL[theme]}
          </button>
          <button type="button" class="tb-btn" onClick={() => setDialog('help')}>
            キー操作 ?
          </button>
        </div>
      </div>

      <div id="tool-panel" role="tabpanel" aria-labelledby={`tab-${tool}`} class="tool-panel">
        {tool === 'convert' && <Convert ctx={ctx} />}
        {tool === 'scheme' && <Scheme ctx={ctx} />}
        {tool === 'gradation' && <Gradation ctx={ctx} />}
        {tool === 'contrast' && <Contrast ctx={ctx} />}
        {tool === 'cvd' && <Cvd ctx={ctx} />}
        {tool === 'swatch' && <Swatches ctx={ctx} base={base} />}
        {tool === 'image' && <ImageExtract ctx={ctx} />}
        {tool === 'export' && <Export ctx={ctx} saved={saved} setSaved={setSaved} />}
      </div>

      <AdSlot />

      {dialog === 'share' && (
        <Dialog title="共有 URL" onClose={() => setDialog(null)} id="share-dlg">
          <p>
            この URL を開くと、いまの色 <code>{st.hex}</code> とパレット（{st.palette.length} 色）、「{TOOL_LABEL[tool]}」の設定がそのまま入ります。
          </p>
          <label for="share-url" class="sr-only">
            共有 URL
          </label>
          <input id="share-url" class="share-url" type="text" readOnly value={shareUrl} onFocus={(e) => (e.currentTarget as HTMLInputElement).select()} />
          <p class="hint">色の情報は URL の「#」より後ろに入れているので、サーバーには送られません。</p>
          <div class="actions">
            <button type="button" class="btn btn-primary" data-autofocus onClick={() => copy(shareUrl, '共有 URL')}>
              URL をコピー
            </button>
            {typeof navigator.share === 'function' && (
              <button type="button" class="btn" onClick={() => void navigator.share({ title: `${st.hex}｜Iro`, url: shareUrl }).catch(() => {})}>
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
              <kbd>/</kbd>
            </dt>
            <dd>色の入力欄へ移動</dd>
            <dt>
              <kbd>C</kbd>
            </dt>
            <dd>いまの色の HEX をコピー</dd>
            <dt>
              <kbd>R</kbd>
            </dt>
            <dd>ランダムな色</dd>
            <dt>
              <kbd>F</kbd>
            </dt>
            <dd>お気に入りに追加・外す</dd>
            <dt>
              <kbd>A</kbd>
            </dt>
            <dd>パレットに追加</dd>
            <dt>
              <kbd>1</kbd>〜<kbd>8</kbd>
            </dt>
            <dd>タブの切り替え（{TOOLS.map((t, i) => `${i + 1} ${TOOL_LABEL[t]}`).join('・')}）</dd>
            <dt>
              <kbd>←</kbd> <kbd>→</kbd>
            </dt>
            <dd>タブの移動（タブを選んでいるとき）</dd>
            <dt>
              <kbd>?</kbd>
            </dt>
            <dd>この一覧</dd>
          </dl>
          <p class="hint">入力欄に文字を入れている間は、ショートカットは働きません（Esc で入力欄から抜けます）。</p>
        </Dialog>
      )}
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
