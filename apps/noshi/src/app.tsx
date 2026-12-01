import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { TABS, type Tab } from './tabs.ts';
import { Ctx, type AppCtx } from './ctx.ts';
import { DEFAULT_SCENE, NOSHI_PRESETS, sceneById } from './data/scenes.ts';
import { KEYS, clearAll, loadKiroku, loadNoshi, loadOkaeshi, loadSettings, loadState, saveSettings, write, type NoshiState, type Settings, type State } from './lib/storage.ts';
import type { OkaeshiRow, OkaeshiType } from './lib/okaeshi.ts';
import type { KirokuEntry } from './lib/kiroku.ts';
import { Soba } from './components/Soba.tsx';
import { Kakikata } from './components/Kakikata.tsx';
import { Noshigami } from './components/Noshigami.tsx';
import { Okaeshi } from './components/Okaeshi.tsx';
import { Kiroku } from './components/Kiroku.tsx';
import { AdSlot } from './components/AdSlot.tsx';
import { Seg } from './components/ui.tsx';

function applyTheme(t: Settings['theme']) {
  const el = document.documentElement;
  if (t === 'auto') delete el.dataset.theme;
  else el.dataset.theme = t;
}

const ICON: Record<Tab, string> = {
  soba: 'M4 7h16v11H4zM4 10h16M8 14h3m3 0h2M7 4h10',
  kakikata: 'M15 4l5 5L9 20H4v-5L15 4ZM13 6l5 5',
  noshi: 'M5 3h14v18H5zM5 11h14M12 8v6M9 9l3 2 3-2',
  okaeshi: 'M4 10h16v10H4zM3 6h18v4H3zM12 6v14M12 6c-2-4-6-3-5 0m5 0c2-4 6-3 5 0',
  kiroku: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
};

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const OK_MODES: OkaeshiType[] = ['uchiiwai', 'koudengaeshi', 'kaiki'];

function initState(scene0?: string, mode?: string, tab0?: string): State {
  const v = loadState();
  const s = sceneById(scene0) ?? sceneById(v.scene) ?? sceneById(DEFAULT_SCENE)!;
  const keep = !scene0 || scene0 === v.scene;
  return {
    scene: s.id,
    relation: s.relations.some((r) => r.id === v.relation) ? v.relation! : s.relations[0].id,
    axis: Math.min(v.axis ?? 1, s.axis.length - 1),
    amount: keep ? (v.amount ?? '') : '',
    religion: v.religion ?? 'unknown',
    jitai: v.jitai ?? 'kyuu',
    nari: v.nari ?? true,
    full: v.full ?? false,
    omote: keep ? (v.omote ?? '') : '',
    name: v.name ?? '',
    zip: v.zip ?? '',
    address: v.address ?? '',
    okType: tab0 === 'okaeshi' && OK_MODES.includes(mode as OkaeshiType) ? (mode as OkaeshiType) : (v.okType ?? 'uchiiwai'),
    okDate: v.okDate ?? '',
  };
}

function initNoshi(): NoshiState {
  const v = loadNoshi();
  const p = NOSHI_PRESETS.find((x) => x.id === v.preset) ?? NOSHI_PRESETS[0];
  return {
    preset: p.id,
    omote: v.omote ?? p.omote,
    names: v.names?.length ? v.names : [''],
    company: v.company ?? '',
    paper: v.paper ?? 'A4',
    color: v.color ?? p.color,
    musubi: v.musubi ?? p.musubi,
    noshi: v.noshi ?? p.noshi,
    usuzumi: v.usuzumi ?? false,
  };
}

export function App({ tab: tab0, scene: scene0, mode }: { tab?: string; scene?: string; mode?: string }) {
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings());
  const [st, setSt] = useState<State>(() => initState(scene0, mode, tab0));
  const [ns, setNsState] = useState<NoshiState>(() => initNoshi());
  const [rows, setRowsState] = useState<OkaeshiRow[]>(() => loadOkaeshi());
  const [kiroku, setKirokuState] = useState<KirokuEntry[]>(() => loadKiroku());
  const [tab, setTab] = useState<Tab>(() => (TABS.find((t) => t.id === tab0)?.id ?? 'soba') as Tab);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [cleared, setCleared] = useState('');
  const dlg = useRef<HTMLDialogElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const panelRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(0);
  const today = useMemo(() => ymd(new Date()), []);

  useEffect(() => applyTheme(settings.theme), [settings.theme]);
  // 保存は変更と同時に（再読み込みが速くても消えないように）
  const stRef = useRef(st);
  const nsRef = useRef(ns);

  const setSettings = (s: Settings) => {
    saveSettings(s);
    setSettingsState(s);
  };
  const notify = (msg: string) => {
    setToast('');
    window.clearTimeout(timer.current);
    requestAnimationFrame(() => setToast(msg));
    timer.current = window.setTimeout(() => setToast(''), 3500);
  };

  const select = (t: Tab, focusId?: string) => {
    setTab(t);
    requestAnimationFrame(() => {
      const el = panelRef.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
      if (focusId) document.getElementById(focusId)?.focus();
    });
  };

  const ctx: AppCtx = {
    st,
    set: (p) => {
      stRef.current = { ...stRef.current, ...p };
      write(KEYS.state, stRef.current);
      setSt(stRef.current);
    },
    ns,
    setNs: (p) => {
      nsRef.current = { ...nsRef.current, ...p };
      write(KEYS.noshi, nsRef.current);
      setNsState(nsRef.current);
    },
    rows,
    setRows: (r) => {
      setRowsState(r);
      write(KEYS.okaeshi, r);
    },
    kiroku,
    setKiroku: (k) => {
      setKirokuState(k);
      write(KEYS.kiroku, k);
    },
    notify,
    go: (t, focusId) => select(t, focusId),
    today,
  };

  // 1〜5 でタブを切り替え、/ で記録帳の検索欄へ（入力欄の外で）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.closest('input, select, textarea, [contenteditable="true"]') || el.closest('dialog[open]'))) return;
      if (e.key === '/') {
        e.preventDefault();
        select('kiroku', 'kiroku-q');
        return;
      }
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= TABS.length) {
        e.preventDefault();
        select(TABS[n - 1].id);
        tabRefs.current[TABS[n - 1].id]?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = TABS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    select(TABS[j].id);
    tabRefs.current[TABS[j].id]?.focus();
  };

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <Ctx.Provider value={ctx}>
      <div class="app">
        <div class="toolbar">
          <p class="toolbar-note">
            <span aria-hidden="true">🔒</span> 入力は外部に送信しません
          </p>
          <button type="button" class="btn small ghost" onClick={() => setOpen(true)} aria-haspopup="dialog">
            <span aria-hidden="true">⚙</span> 設定
          </button>
        </div>
        <div class="tabs" role="tablist" aria-label="機能">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              class={`tab${tab === t.id ? ' is-on' : ''}`}
              onClick={() => select(t.id)}
              onKeyDown={(e) => onTabKey(e, i)}
              title={`${t.label}（${i + 1}）`}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <path d={ICON[t.id]} />
              </svg>
              <span class="tab-l">{t.label}</span>
              <span class="tab-s" aria-hidden="true">
                {t.short}
              </span>
              {t.id === 'okaeshi' && rows.length > 0 && <span class="count-badge">{rows.length}</span>}
              {t.id === 'kiroku' && kiroku.length > 0 && <span class="count-badge">{kiroku.length}</span>}
            </button>
          ))}
        </div>
        <div class="panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={-1} key={tab} ref={panelRef}>
          <h2 class="panel-h">{TABS.find((t) => t.id === tab)!.label}</h2>
          {tab === 'soba' && <Soba />}
          {tab === 'kakikata' && <Kakikata />}
          {tab === 'noshi' && <Noshigami />}
          {tab === 'okaeshi' && <Okaeshi />}
          {tab === 'kiroku' && <Kiroku />}
          <AdSlot />
        </div>
        <p class={`toast${toast ? ' is-on' : ''}`} role="status" aria-live="polite" data-testid="toast">
          {toast}
        </p>

        <dialog ref={dlg} class="dialog" aria-labelledby="settings-h" onClose={() => setOpen(false)} onCancel={() => setOpen(false)}>
          <h2 id="settings-h">設定</h2>
          <Seg
            label="画面の色（印刷するのし紙はいつも白）"
            name="theme"
            value={settings.theme}
            options={[
              { v: 'auto', label: '端末に合わせる' },
              { v: 'light', label: 'ライト' },
              { v: 'dark', label: 'ダーク' },
            ]}
            onChange={(v) => setSettings({ ...settings, theme: v })}
          />
          <p class="small">場面・金額・名前と住所・のし紙の入力・お返しの一覧・記録帳は、この端末のブラウザにだけ保存されます。外部には送信しません。</p>
          <div class="actions">
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                if (!confirm('保存した内容（お返しの一覧・記録帳を含む）をすべて消しますか？')) return;
                clearAll();
                setRowsState([]);
                setKirokuState([]);
                stRef.current = initState();
                nsRef.current = initNoshi();
                setSt(stRef.current);
                setNsState(nsRef.current);
                setSettingsState(loadSettings());
                applyTheme('auto');
                setCleared('保存した内容をすべて消しました。');
              }}
            >
              保存した内容をすべて消す
            </button>
          </div>
          <p class="status" role="status">
            {cleared}
          </p>
          <h3 class="h-small">キーボード操作</h3>
          <ul class="small keys">
            <li>
              <kbd>1</kbd>〜<kbd>5</kbd> タブを切り替え（入力欄の外で）
            </li>
            <li>
              <kbd>/</kbd> 記録帳の検索欄へ
            </li>
            <li>
              <kbd>←</kbd>
              <kbd>→</kbd> タブの上で前後のタブへ
            </li>
          </ul>
          <div class="actions end">
            <button type="button" class="btn primary" onClick={() => setOpen(false)}>
              閉じる
            </button>
          </div>
        </dialog>
      </div>
    </Ctx.Provider>
  );
}
