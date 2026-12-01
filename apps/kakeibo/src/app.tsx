import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { periodOf, shiftPeriod, todayStr } from './core/date.ts';
import { BADGES, addDay, entriesCount, streak, updateBadges } from './core/habit.ts';
import { applyRecurring } from './core/recurring.ts';
import { inPeriod, savingRate, sum } from './core/stats.ts';
import { hashPin, load, save } from './core/store.ts';
import type { Book, Store } from './core/types.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { BudgetView } from './components/budget.tsx';
import { AppCtx, type Ctx, type Toast, type View } from './components/ctx.ts';
import { GraphView } from './components/graph.tsx';
import { Home } from './components/home.tsx';
import { ListView } from './components/list.tsx';
import { SettingsView } from './components/settings.tsx';

const TABS: { id: View; label: string; icon: string }[] = [
  { id: 'home', label: '記帳', icon: '✏️' },
  { id: 'list', label: 'カレンダー', icon: '📅' },
  { id: 'graph', label: 'グラフ', icon: '📊' },
  { id: 'budget', label: '予算', icon: '🎯' },
  { id: 'settings', label: '設定', icon: '⚙️' },
];

function parseInit(init: string | undefined): { view: View; section: string } {
  const q = new URLSearchParams(init ?? '');
  const url = new URLSearchParams(location.search);
  const v = (url.get('v') ?? q.get('v') ?? 'home') as View;
  return { view: TABS.some((t) => t.id === v) ? v : 'home', section: url.get('s') ?? q.get('s') ?? '' };
}

/** 開いたとき: 全部の家計簿の定期を今日の分まで追加する */
function catchUp(s: Store, today: string): { store: Store; added: number } {
  let added = 0;
  const books = s.books.map((b) => {
    const r = applyRecurring(b, today);
    added += r.added.length;
    return r.book;
  });
  return { store: added || books.some((b, i) => b !== s.books[i]) ? { ...s, books } : s, added };
}

function badgeFacts(s: Store, today: string) {
  const book = s.books.find((b) => b.id === s.current) ?? s.books[0];
  const ms = book.settings.monthStart;
  const prev = shiftPeriod(periodOf(today, ms), -1, ms);
  const list = inPeriod(book.entries, prev);
  const spent = sum(list);
  const income = sum(list, 'income');
  const rate = savingRate(income, spent);
  return {
    streakBest: streak(s.habit.days, today).best,
    entries: entriesCount(s.books),
    hasBudget: s.books.some((b) => b.settings.budget > 0),
    keptMonth: book.settings.budget > 0 && spent > 0 && spent <= book.settings.budget,
    saver20: rate !== null && rate >= 0.2,
    hasRecurring: s.books.some((b) => b.recurring.length > 0),
    backedUp: !!s.habit.lastBackup,
    reviewed: !!s.habit.reviewed,
  };
}

function LockScreen(props: { lock: { salt: string; hash: string }; onOpen: () => void }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <section class="card lock" aria-labelledby="lock-h">
      <h2 id="lock-h">🔒 パスコードを入れてください</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if ((await hashPin(pin, props.lock.salt)) === props.lock.hash) props.onOpen();
          else {
            setErr('パスコードが違います');
            setPin('');
          }
        }}
      >
        <div class="field">
          <label for="unlock">パスコード</label>
          <input id="unlock" ref={ref} type="password" inputMode="numeric" autoComplete="current-password" value={pin} maxLength={8} onInput={(e) => setPin((e.currentTarget as HTMLInputElement).value.replace(/\D/g, ''))} aria-describedby="unlock-err" />
        </div>
        <p id="unlock-err" class="error" role="alert">
          {err}
        </p>
        <button type="submit" class="btn primary">
          開く
        </button>
      </form>
      <p class="muted small">端末内の簡易ロックです。忘れた場合はブラウザのこのサイトのデータを消すと解除できますが、記録も消えます。</p>
    </section>
  );
}

export function App(props: { init?: string }) {
  const initial = useMemo(() => parseInit(props.init), []);
  const [today, setToday] = useState(() => todayStr());
  const [store, setStore] = useState<Store>(() => catchUp(load(), todayStr()).store);
  const [view, setView] = useState<View>(initial.view);
  const [section, setSection] = useState(initial.section);
  const [toast, setToast] = useState<Toast | null>(null);
  const [locked, setLocked] = useState(() => !!store.settings.lock);
  const first = useRef(true);

  // 保存（初回の描画は、定期の追加があったときだけ）
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (store !== load()) save(store);
      return;
    }
    save(store);
  }, [store]);

  // テーマ
  useEffect(() => {
    const t = store.settings.theme;
    if (t === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
  }, [store.settings.theme]);

  // 日付が変わったら（開いたまま夜をこえたとき・戻ってきたとき）定期を追加し直す
  useEffect(() => {
    const check = () => {
      const t = todayStr();
      if (t !== today) {
        setToday(t);
        setStore((s) => catchUp(s, t).store);
      }
    };
    const id = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, [today]);

  // バッジ
  useEffect(() => {
    const r = updateBadges(store.habit, badgeFacts(store, today), today);
    if (!r.fresh.length) return;
    setStore((s) => ({ ...s, habit: { ...s.habit, badges: { ...s.habit.badges, ...r.habit.badges } } }));
    const names = r.fresh.map((id) => BADGES.find((b) => b.id === id)!).map((b) => `${b.icon} ${b.name}`);
    const msg = `バッジを獲得: ${names.join('、')}`;
    // 記帳のお知らせ（取り消すボタンつき）が出ているときは、消さずに書き足す
    if (toast && Date.now() - toast.id < 3000) setToast({ ...toast, msg: `${toast.msg}。${msg}` });
    else showToast(msg, { label: '見る', run: () => go('home', 'habit') });
  }, [store]);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function showToast(msg: string, action?: Toast['action']) {
    clearTimeout(toastTimer.current);
    setToast({ msg, action, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), action ? 7000 : 4000);
  }

  function go(v: View, s = '') {
    setView(v);
    setSection(s);
    requestAnimationFrame(() => {
      if (s) return document.getElementById(s)?.scrollIntoView({ block: 'start' });
      // タブは上に固定なので、画面の先頭（#app の上端）まで戻す。すでに上にいるときは動かさない
      const top = (document.getElementById('app')?.getBoundingClientRect().top ?? 0) + window.scrollY;
      if (window.scrollY > top) window.scrollTo({ top });
    });
  }

  const book: Book = store.books.find((b) => b.id === store.current) ?? store.books[0];
  const ctx: Ctx = {
    store,
    book,
    today,
    update: (fn) => setStore((s) => fn(s)),
    updateBook: (fn) => setStore((s) => ({ ...s, books: s.books.map((b) => (b.id === (s.books.find((x) => x.id === s.current) ?? s.books[0]).id ? fn(b) : b)) })),
    toast: showToast,
    go,
    section,
    logToday: () => setStore((s) => (s.habit.days.includes(todayStr()) ? s : { ...s, habit: { ...s.habit, days: addDay(s.habit.days, todayStr()) } })),
  };

  if (locked && store.settings.lock) return <LockScreen lock={store.settings.lock} onOpen={() => setLocked(false)} />;

  return (
    <AppCtx.Provider value={ctx}>
      <div class="app-top" id="tabs">
        {store.books.length > 1 && (
          <div class="book-switch">
            <label for="book-sel">家計簿</label>
            <select id="book-sel" value={store.current} onChange={(e) => setStore((s) => ({ ...s, current: (e.currentTarget as HTMLSelectElement).value }))}>
              {store.books.map((b) => (
                <option value={b.id} key={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div class="tabs" role="tablist" aria-label="画面の切り替え">
          {TABS.map((t) => (
            <button type="button" role="tab" id={`tab-${t.id}`} aria-selected={view === t.id} aria-controls="panel" tabIndex={view === t.id ? 0 : -1} key={t.id} class="tab" onClick={() => go(t.id)} onKeyDown={(e) => {
              const i = TABS.findIndex((x) => x.id === view);
              const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
              if (!d) return;
              e.preventDefault();
              const n = TABS[(i + d + TABS.length) % TABS.length];
              setView(n.id);
              setSection('');
              requestAnimationFrame(() => document.getElementById(`tab-${n.id}`)?.focus());
            }}>
              <span class="tab-icon" aria-hidden="true">
                {t.icon}
              </span>
              <span class="tab-label">{t.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div id="panel" role="tabpanel" aria-labelledby={`tab-${view}`} class="panel" key={`${view}-${store.current}`}>
        {view === 'home' && <Home />}
        {view === 'list' && <ListView />}
        {view === 'graph' && <GraphView />}
        {view === 'budget' && <BudgetView />}
        {view === 'settings' && <SettingsView />}
      </div>
      <AdSlot />
      <div class="toast-area" role="status" aria-live="polite">
        {toast && (
          <div class="toast" key={toast.id} data-testid="toast">
            <span>{toast.msg}</span>
            {toast.action && (
              <button
                type="button"
                class="toast-btn"
                onClick={() => {
                  toast.action!.run();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </AppCtx.Provider>
  );
}
