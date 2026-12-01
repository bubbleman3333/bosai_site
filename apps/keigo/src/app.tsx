import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { TABS, type Tab } from './tabs.ts';
import { Ctx, type AppCtx } from './ctx.ts';
import { KEYS, clearAll, loadDrafts, loadFavs, loadSettings, saveSettings, toggleFav, upsertDraft, write, type Draft, type Fav, type Settings } from './lib/storage.ts';
import { Jisho } from './components/Jisho.tsx';
import { Check } from './components/Check.tsx';
import { Mail } from './components/Mail.tsx';
import { Kotoba } from './components/Kotoba.tsx';
import { Saved } from './components/Saved.tsx';
import { AdSlot } from './components/AdSlot.tsx';
import { Seg } from './components/ui.tsx';

function applyTheme(t: Settings['theme']) {
  const el = document.documentElement;
  if (t === 'auto') delete el.dataset.theme;
  else el.dataset.theme = t;
}

const ICON: Record<Tab, string> = {
  jisho: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm0 13a3 3 0 0 1 3-3h11M9 8h6',
  check: 'M4 6h12M4 11h9M4 16h6m6 0 2.5 2.5L22 14',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  kotoba: 'M4 5h16v11H9l-5 4V5ZM8 9h8M8 12h5',
  saved: 'M6 3h12v18l-6-4-6 4V3Z',
};

export function App({ tab: tab0, mode, q }: { tab?: string; mode?: string; q?: string }) {
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings());
  const [favs, setFavs] = useState<Fav[]>(() => loadFavs());
  const [drafts, setDrafts] = useState<Draft[]>(() => loadDrafts());
  const [tab, setTab] = useState<Tab>(() => (TABS.find((t) => t.id === tab0)?.id ?? 'jisho') as Tab);
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [cleared, setCleared] = useState('');
  const pending = useRef<string | null>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const panelRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(0);
  const now = useMemo(() => new Date(), []);

  useEffect(() => applyTheme(settings.theme), [settings.theme]);

  const setSettings = (s: Settings) => {
    saveSettings(s);
    setSettingsState(s);
  };
  const notify = (msg: string) => {
    setToast('');
    window.clearTimeout(timer.current);
    requestAnimationFrame(() => setToast(msg));
    timer.current = window.setTimeout(() => setToast(''), 3000);
  };

  const select = (t: Tab) => {
    setTab(t);
    // 下までスクロールした状態で切り替えたら、パネルの先頭に戻す
    requestAnimationFrame(() => {
      const el = panelRef.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
    });
  };

  const ctx: AppCtx = {
    favs,
    isFav: (text) => favs.some((f) => f.text === text),
    toggleFav: (text, from) => {
      const l = toggleFav(favs, text, from);
      setFavs(l);
      write(KEYS.favs, l);
    },
    removeFav: (text) => {
      const l = favs.filter((f) => f.text !== text);
      setFavs(l);
      write(KEYS.favs, l);
    },
    drafts,
    saveDraft: (d) => {
      const l = upsertDraft(drafts, d);
      setDrafts(l);
      write(KEYS.drafts, l);
    },
    removeDraft: (id) => {
      const l = drafts.filter((d) => d.id !== id);
      setDrafts(l);
      write(KEYS.drafts, l);
    },
    notify,
    openInCheck: (text) => {
      pending.current = text;
      select('check');
      tabRefs.current.check?.focus();
    },
    takePendingCheck: () => {
      const t = pending.current;
      pending.current = null;
      return t;
    },
  };

  // 1〜5 でタブを切り替え、/ で辞書の検索欄へ（入力欄の外で）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.closest('input, select, textarea, [contenteditable="true"]') || el.closest('dialog[open]'))) return;
      if (e.key === '/') {
        e.preventDefault();
        setTab('jisho');
        requestAnimationFrame(() => document.getElementById('jisho-q')?.focus());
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

  // ランディングで指定したモード（分類・目的など）は、そのページのタブで使う
  const modeFor = (t: Tab) => (t === tab0 ? mode : undefined);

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
              {t.id === 'saved' && favs.length + drafts.length > 0 && <span class="count-badge">{favs.length + drafts.length}</span>}
            </button>
          ))}
        </div>
        <div class="panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={-1} key={tab} ref={panelRef}>
          <h2 class="panel-h">{TABS.find((t) => t.id === tab)!.label}</h2>
          {tab === 'jisho' && <Jisho mode={modeFor('jisho')} q0={tab0 === 'jisho' ? q : undefined} />}
          {tab === 'check' && <Check />}
          {tab === 'mail' && <Mail mode={modeFor('mail')} />}
          {tab === 'kotoba' && <Kotoba mode={modeFor('kotoba')} month={now.getMonth() + 1} />}
          {tab === 'saved' && <Saved />}
          <AdSlot />
        </div>
        <p class={`toast${toast ? ' is-on' : ''}`} role="status" aria-live="polite" data-testid="toast">
          {toast}
        </p>

        <dialog ref={dlg} class="dialog" aria-labelledby="settings-h" onClose={() => setOpen(false)} onCancel={() => setOpen(false)}>
          <h2 id="settings-h">設定</h2>
          <Seg
            label="画面の色"
            name="theme"
            value={settings.theme}
            options={[
              { v: 'auto', label: '端末に合わせる' },
              { v: 'light', label: 'ライト' },
              { v: 'dark', label: 'ダーク' },
            ]}
            onChange={(v) => setSettings({ ...settings, theme: v })}
          />
          <p class="small">お気に入り・保存した文・メールの差し込み欄・チェック中の文は、この端末のブラウザにだけ保存されます。外部には送信しません。</p>
          <div class="actions">
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                clearAll();
                setFavs([]);
                setDrafts([]);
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
              <kbd>/</kbd> 辞書の検索欄へ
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
