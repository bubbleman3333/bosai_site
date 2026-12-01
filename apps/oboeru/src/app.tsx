import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ymd } from './core/date.ts';
import { addSample, sampleById } from './core/samples.ts';
import { bestStreak } from './core/stats.ts';
import { load, save, uid } from './core/store.ts';
import type { Data, Mode } from './core/types.ts';
import { Cards } from './components/cards.tsx';
import { AppCtx, type Ctx, type StudyStart, type Toast, type View } from './components/ctx.ts';
import { Home } from './components/home.tsx';
import { PrintView } from './components/print.tsx';
import { SettingsView } from './components/settings.tsx';
import { StatsView } from './components/stats.tsx';
import { Study } from './components/study.tsx';

const TABS: { id: View; label: string; icon: string }[] = [
  { id: 'home', label: 'ホーム', icon: '🏠' },
  { id: 'study', label: '学習', icon: '🃏' },
  { id: 'cards', label: 'カード', icon: '✏️' },
  { id: 'stats', label: '記録', icon: '📈' },
  { id: 'settings', label: '設定', icon: '⚙️' },
];
const VIEWS: View[] = ['home', 'study', 'cards', 'stats', 'settings', 'print'];
const MODES: Mode[] = ['flip', 'type', 'choice', 'cloze'];

type Init = { view: View; section: string; sample: string; mode?: Mode };

function parseInit(init: string | undefined): Init {
  const q = new URLSearchParams(init ?? '');
  const url = new URLSearchParams(location.search);
  const get = (k: string) => url.get(k) ?? q.get(k) ?? '';
  const v = get('v') as View;
  const m = get('mode') as Mode;
  return { view: VIEWS.includes(v) ? v : 'home', section: get('s'), sample: sampleById(get('sample')) ? get('sample') : '', mode: MODES.includes(m) ? m : undefined };
}

/** ランディングのサンプル指定: まだなければ追加して、そのデッキを選ぶ */
function boot(init: Init): { data: Data; deck: string; changed: boolean } {
  const d = load();
  // カードを作る画面から始まるランディングで、デッキがまだなければ 1 つ用意する
  if (!init.sample && init.view === 'cards' && d.decks.length === 0) {
    const id = uid('d');
    return { data: { ...d, decks: [{ id, name: 'わたしのデッキ', created: Date.now() }] }, deck: id, changed: true };
  }
  if (!init.sample) return { data: d, deck: '', changed: false };
  const r = addSample(d, init.sample);
  return { data: r.data, deck: r.deckId, changed: r.data !== d };
}

export function App(props: { init?: string }) {
  const initial = useMemo(() => parseInit(props.init), []);
  const booted = useMemo(() => boot(initial), []);
  const [today, setToday] = useState(() => ymd());
  const [data, setData] = useState<Data>(booted.data);
  const [view, setView] = useState<View>(initial.view);
  const [section, setSection] = useState(initial.section);
  const [deck, setDeck] = useState(booted.deck);
  const [study, setStudy] = useState<StudyStart | null>(() => (initial.view === 'study' && (booted.deck || initial.mode) ? { deck: booted.deck, mode: initial.mode ?? 'flip' } : null));
  const [nav, setNav] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const first = useRef(true);

  // 保存（描画の直後にすぐ。閉じる直前の評価も残す。初回の描画は、サンプルを追加したときだけ）
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      if (booted.changed) save(data);
      return;
    }
    const best = Math.max(data.best, bestStreak(data.log));
    if (best !== data.best) {
      setData({ ...data, best });
      return;
    }
    if (!save(data)) showToast('保存できませんでした。容量がいっぱいかもしれません。画像を減らすか、バックアップを書き出してください。');
  }, [data]);

  // テーマ
  useEffect(() => {
    const t = data.settings.theme;
    if (t === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
  }, [data.settings.theme]);

  // 開いたまま日付をこえたとき・戻ってきたとき
  useEffect(() => {
    const check = () => {
      const t = ymd();
      if (t !== today) setToday(t);
    };
    const id = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, [today]);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function showToast(msg: string, action?: Toast['action']) {
    clearTimeout(toastTimer.current);
    setToast({ msg, action, id: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), action ? 7000 : 4000);
  }

  function go(v: View, opt: { section?: string; deck?: string; study?: StudyStart } = {}) {
    setView(v);
    setSection(opt.section ?? '');
    if (opt.deck !== undefined) setDeck(opt.deck);
    setStudy(opt.study ?? null);
    setNav((n) => n + 1);
    requestAnimationFrame(() => {
      const top = (document.getElementById('app')?.getBoundingClientRect().top ?? 0) + window.scrollY;
      if (window.scrollY > top) window.scrollTo({ top });
    });
  }

  const ctx: Ctx = {
    data,
    today,
    update: (fn) => setData((d) => fn(d)),
    toast: showToast,
    go,
    deck,
    setDeck,
    section,
    study,
  };

  const tabOf = view === 'print' ? 'cards' : view;

  return (
    <AppCtx.Provider value={ctx}>
      <div class="app-top" id="tabs">
        <div class="tabs" role="tablist" aria-label="画面の切り替え">
          {TABS.map((t) => (
            <button
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tabOf === t.id}
              aria-controls="panel"
              tabIndex={tabOf === t.id ? 0 : -1}
              key={t.id}
              class="tab"
              onClick={() => go(t.id)}
              onKeyDown={(e) => {
                const i = TABS.findIndex((x) => x.id === tabOf);
                const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                const n = TABS[(i + d + TABS.length) % TABS.length];
                go(n.id);
                requestAnimationFrame(() => document.getElementById(`tab-${n.id}`)?.focus());
              }}
            >
              <span class="tab-icon" aria-hidden="true">
                {t.icon}
              </span>
              <span class="tab-label">{t.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div id="panel" role="tabpanel" aria-labelledby={`tab-${tabOf}`} class={`panel v-${view}`} key={`${view}-${nav}`}>
        {view === 'home' && <Home />}
        {view === 'study' && <Study />}
        {view === 'cards' && <Cards />}
        {view === 'stats' && <StatsView />}
        {view === 'settings' && <SettingsView />}
        {view === 'print' && <PrintView />}
      </div>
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
