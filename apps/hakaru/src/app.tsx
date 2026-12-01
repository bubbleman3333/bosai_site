import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { FormatOpts } from './core/format.ts';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATE,
  VIEWS,
  VIEW_NAMES,
  decodeHash,
  encodeHash,
  pushHistory,
  sanitizeFavs,
  sanitizeHistory,
  sanitizeSettings,
  toggleFav as toggleFavList,
  type AppState,
  type Fav,
  type HistoryItem,
  type Settings,
  type Theme,
  type View,
} from './core/state.ts';
import { summarize } from './core/summary.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { ConvertView } from './components/convert.tsx';
import { CookView } from './components/cook.tsx';
import type { Ctx } from './components/ctx.ts';
import { EstateView } from './components/estate.tsx';
import { HistoryView, KeyList, SettingsView } from './components/records.tsx';
import { SizeView } from './components/size.tsx';
import { TableView } from './components/table.tsx';
import { copyText } from './components/ui.tsx';

export const KEYS = {
  state: 'hakaru:state',
  settings: 'hakaru:settings',
  history: 'hakaru:history',
  favs: 'hakaru:favs',
  theme: 'hakaru:theme',
} as const;

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 容量不足・プライベートモードなど */
  }
}

const SHORT: Record<View, string> = { convert: '換算', cook: '料理', size: 'サイズ', estate: '不動産', table: '表', history: '履歴', settings: '設定' };
const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const themeOf = (t: unknown): Theme => (t === 'light' || t === 'dark' ? t : 'system');
function applyTheme(t: Theme) {
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}
let seq = 0;
const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

/** 保存してあった状態を、いまの定義に合うように読み直す（壊れた値は既定へ） */
function restoreSaved(raw: unknown): AppState {
  if (!raw || typeof raw !== 'object') return DEFAULT_STATE;
  const r = raw as Partial<AppState>;
  let s = DEFAULT_STATE;
  // それぞれの画面の分を共有 URL の形にして読み直す（検査を 1 か所にまとめる）
  for (const v of ['convert', 'cook', 'size', 'estate', 'table'] as const) {
    try {
      const merged = { ...DEFAULT_STATE, ...r, view: v } as AppState;
      s = { ...decodeHash(encodeHash(merged), s), view: s.view };
    } catch {
      /* 無視 */
    }
  }
  return { ...s, view: VIEWS.includes(r.view as View) ? (r.view as View) : 'convert' };
}

export function App({ page, init }: { page: string; init?: string }) {
  const [settings, setSettingsState] = useState<Settings>(() => sanitizeSettings(load(KEYS.settings, DEFAULT_SETTINGS)));
  const initial = useMemo(() => {
    // 共有 URL（#…）> ランディングの指定 > 前回の状態（トップだけ）> 既定
    const saved = restoreSaved(load(KEYS.state, null));
    const base: AppState = { ...saved, estate: { ...saved.estate, jt: saved.estate.jt || settings.tatami } };
    if (/(^|[#&])v=/.test(location.hash)) return decodeHash(location.hash, base);
    if (page !== 'top' && init) return decodeHash(`#${init}`, base);
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [state, setState] = useState<AppState>(initial);
  const [history, setHistoryState] = useState<HistoryItem[]>(() => sanitizeHistory(load(KEYS.history, [])));
  const [favs, setFavsState] = useState<Fav[]>(() => sanitizeFavs(load(KEYS.favs, [])));
  const [theme, setThemeState] = useState<Theme>(() => themeOf(load(KEYS.theme, '')));
  const [toastMsg, setToastMsg] = useState('');
  const [help, setHelpState] = useState(false);
  const helpRef = useRef(false);
  const toastTimer = useRef(0);
  const firstRender = useRef(true);
  const fmt: FormatOpts = { digits: settings.digits, group: settings.group };

  const setHelp = (v: boolean) => {
    helpRef.current = v;
    setHelpState(v);
  };
  const toast = (s: string) => {
    setToastMsg(s);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(''), 3500);
  };
  const setSettings = (s: Settings) => {
    setSettingsState(s);
    save(KEYS.settings, s);
  };
  const setHistory = (l: HistoryItem[]) => {
    setHistoryState(l);
    save(KEYS.history, l);
  };
  const setTheme = (t: Theme) => {
    setThemeState(t);
    save(KEYS.theme, t === 'system' ? '' : t);
    applyTheme(t);
  };
  const toggleFav = (f: Fav) => {
    const on = !favs.some((x) => x.c === f.c && x.f === f.f && x.t === f.t);
    const next = toggleFavList(favs, f);
    setFavsState(next);
    save(KEYS.favs, next);
    toast(on ? 'お気に入りに追加しました' : 'お気に入りから外しました');
  };
  const patch: Ctx['patch'] = (k, v) => setState((s) => ({ ...s, [k]: { ...s[k], ...v } }));
  const go = (v: View) => {
    setState((s) => ({ ...s, view: v }));
    requestAnimationFrame(() => document.getElementById(`tab-${v}`)?.focus({ preventScroll: true }));
  };
  const shareUrl = () => `${location.origin}${location.pathname}${encodeHash(state)}`;
  const copyUrl = async () => {
    const ok = await copyText(shareUrl());
    toast(ok ? 'URL をコピーしました。開くと同じ換算が出ます' : 'コピーできませんでした。アドレスバーの URL を使ってください');
  };

  // 状態を保存し、URL の # に入れる（共有・再読み込みでそのまま戻る。# より後ろはサーバーへ送られない）
  useEffect(() => {
    save(KEYS.state, state);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    try {
      window.history.replaceState(window.history.state, '', encodeHash(state));
    } catch {
      /* file:// など */
    }
  }, [state]);

  // 履歴: 入力が落ち着いてから 1 件残す
  useEffect(() => {
    if (state.view === 'history' || state.view === 'settings' || state.view === 'table') return;
    const t = window.setTimeout(() => {
      const text = summarize(state, fmt);
      if (!text) return;
      setHistoryState((l) => {
        const next = pushHistory(l, { id: newId(), at: Date.now(), view: state.view, hash: encodeHash(state), text });
        if (next !== l) save(KEYS.history, next);
        return next;
      });
    }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, settings.digits]);

  useEffect(() => {
    const onHash = () => {
      if (/(^|[#&])v=/.test(location.hash)) setState((s) => decodeHash(location.hash, s));
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // キーボード操作
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && helpRef.current) return setHelp(false);
      if (e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[1-7]$/.test(e.code)) {
        e.preventDefault();
        return go(VIEWS[Number(e.code.slice(5)) - 1]);
      }
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (e.key === '/') {
        e.preventDefault();
        const id = { convert: state.conv.side === 'b' ? 'conv-b' : 'conv-a', cook: 'cook-amt', size: 'size-val', estate: 'tp', table: 't-start', history: 'hist-filter', settings: 'digits' }[state.view];
        (document.getElementById(id) as HTMLInputElement | null)?.focus();
      } else if (e.key === '?') {
        e.preventDefault();
        setHelp(true);
      } else if (k === 'd') {
        const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
        setTheme(dark ? 'light' : 'dark');
      } else if (state.view === 'convert' && k === 's') {
        (document.querySelector('.swap') as HTMLButtonElement | null)?.click();
      } else if (state.view === 'convert' && k === 'f') {
        (document.querySelector('.fav-btn') as HTMLButtonElement | null)?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const ctx: Ctx = { state, patch, settings, setSettings, fmt, favs, toggleFav, toast, go, copyUrl };

  const restore = (h: HistoryItem) => {
    setState((s) => decodeHash(h.hash, s));
    toast('履歴の換算に戻しました');
  };
  const clearAll = () => {
    for (const k of Object.values(KEYS)) {
      try {
        localStorage.removeItem(k);
      } catch {
        /* 無視 */
      }
    }
    setHistoryState([]);
    setFavsState([]);
    setSettingsState(DEFAULT_SETTINGS);
    setTheme('system');
    toast('この端末のデータを消しました');
  };

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % VIEWS.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + VIEWS.length) % VIEWS.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = VIEWS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    go(VIEWS[j]);
  };

  const v = state.view;
  return (
    <div class="app" data-view={v}>
      <div class="toolbar">
        <div class="tabs" role="tablist" aria-label="機能">
          {VIEWS.map((id, i) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-label={id === 'history' && history.length > 0 ? `${VIEW_NAMES[id]}（${history.length} 件）` : SHORT[id] !== VIEW_NAMES[id] ? VIEW_NAMES[id] : undefined}
              aria-selected={v === id}
              aria-controls="panel"
              tabIndex={v === id ? 0 : -1}
              onClick={() => setState((s) => ({ ...s, view: id }))}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              <span class="tab-long">{VIEW_NAMES[id]}</span>
              <span class="tab-short">{SHORT[id]}</span>
              {/* 件数は見た目だけ（読み上げは aria-label に入れる） */}
              {id === 'history' && history.length > 0 && <span class="tab-count" data-n={history.length} aria-hidden="true" />}
            </button>
          ))}
        </div>
        <div class="tool-btns">
          <button type="button" class="icon-btn" aria-label="キーボード操作の一覧" onClick={() => setHelp(true)}>
            ?
          </button>
          <button
            type="button"
            class="icon-btn"
            aria-label={`画面の明るさ（いまは${theme === 'dark' ? 'ダーク' : theme === 'light' ? 'ライト' : '端末に合わせる'}）`}
            onClick={() => setTheme(theme === 'system' ? 'dark' : theme === 'dark' ? 'light' : 'system')}
          >
            <ThemeIcon theme={theme} />
          </button>
        </div>
      </div>

      <div id="panel" role="tabpanel" aria-labelledby={`tab-${v}`} class="panel">
        {v === 'convert' && <ConvertView ctx={ctx} />}
        {v === 'cook' && <CookView ctx={ctx} />}
        {v === 'size' && <SizeView ctx={ctx} />}
        {v === 'estate' && <EstateView ctx={ctx} />}
        {v === 'table' && <TableView ctx={ctx} />}
        {v === 'history' && <HistoryView ctx={ctx} history={history} setHistory={setHistory} restore={restore} />}
        {v === 'settings' && <SettingsView ctx={ctx} theme={theme} setTheme={setTheme} clearAll={clearAll} />}
      </div>

      <AdSlot />

      <div class="toast" role="status" aria-live="polite">
        {toastMsg}
      </div>

      {help && (
        <div class="modal-back" onClick={() => setHelp(false)}>
          <div class="modal" role="dialog" aria-modal="true" aria-labelledby="help-h" onClick={(e) => e.stopPropagation()}>
            <h2 id="help-h">キーボード操作</h2>
            <KeyList />
            <button type="button" class="btn" autoFocus onClick={() => setHelp(false)}>
              閉じる
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ThemeIcon({ theme }: { theme: Theme }) {
  if (theme === 'dark')
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="currentColor" />
      </svg>
    );
  if (theme === 'light')
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" fill="currentColor" />
        <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>
    );
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2" />
      <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" />
    </svg>
  );
}
