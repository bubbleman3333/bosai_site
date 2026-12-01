import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { todayStr } from './core/date.ts';
import { load, save } from './core/store.ts';
import type { Pet, Store } from './core/types.ts';
import { AgeView } from './components/age.tsx';
import { CareView } from './components/care.tsx';
import { AppCtx, type Ctx, type Toast, type View } from './components/ctx.ts';
import { FoodView } from './components/food.tsx';
import { Home, PetSwitcher } from './components/home.tsx';
import { MoreView, type Sub } from './components/more.tsx';
import { PetForm } from './components/petForm.tsx';
import { RecordView } from './components/record.tsx';

const TABS: { id: View; label: string; icon: string }[] = [
  { id: 'home', label: 'ホーム', icon: '🏠' },
  { id: 'age', label: '年齢', icon: '🎂' },
  { id: 'food', label: 'ごはん', icon: '🍚' },
  { id: 'record', label: '記録', icon: '📈' },
  { id: 'care', label: '予定', icon: '📅' },
  { id: 'more', label: 'もっと', icon: '➕' },
];
const SUBS: Sub[] = ['sim', 'flyer', 'sheet', 'bousai', 'data'];

function parseInit(init: string | undefined) {
  const q = new URLSearchParams(init ?? '');
  const url = new URLSearchParams(location.search);
  const get = (k: string) => url.get(k) ?? q.get(k) ?? '';
  const v = get('v') as View;
  return { view: TABS.some((t) => t.id === v) ? v : 'home', sp: get('sp'), size: get('size'), section: get('s') };
}

const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName));

export function App(props: { init?: string }) {
  const initial = useMemo(() => parseInit(props.init), []);
  const [today, setToday] = useState(() => todayStr());
  const [store, setStore] = useState<Store>(() => load());
  const [view, setView] = useState<View>(initial.view);
  const [section, setSection] = useState(initial.section);
  const [sub, setSub] = useState<Sub>(SUBS.includes(initial.section as Sub) ? (initial.section as Sub) : 'sim');
  const [toast, setToast] = useState<Toast | null>(null);
  const [petForm, setPetForm] = useState<{ id?: string } | null>(null);
  const [saveErr, setSaveErr] = useState(false);
  const first = useRef(true);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSaveErr(!save(store));
  }, [store]);

  useEffect(() => {
    const t = store.settings.theme;
    if (t === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
  }, [store.settings.theme]);

  // 開いたまま日付が変わったとき
  useEffect(() => {
    const check = () => {
      const t = todayStr();
      if (t !== today) setToday(t);
    };
    const id = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, [today]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), toast.action ? 6000 : 3500);
    return () => clearTimeout(id);
  }, [toast]);

  // 場所の指定（ランディング・ボタンから）: 描画のあとでその場所へ
  useEffect(() => {
    if (!section || SUBS.includes(section as Sub)) return;
    const el = document.getElementById(section);
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
    setSection('');
  }, [section, view]);

  const go = (v: View, s = '') => {
    setView(v);
    if (v === 'more' && SUBS.includes(s as Sub)) {
      setSub(s as Sub);
      s = '';
    }
    setSection(s);
    if (!s) document.getElementById('app')?.scrollIntoView({ block: 'start' });
  };

  // 1〜6 のキーで画面を切り替え
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || document.body.classList.contains('modal-open')) return;
      const n = Number(e.key);
      if (n >= 1 && n <= TABS.length) {
        go(TABS[n - 1].id);
        tabRefs.current[n - 1]?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const pet = store.pets.find((p) => p.id === store.current) ?? store.pets[0] ?? null;
  const ctx: Ctx = {
    store,
    today,
    pet,
    update: (f) => setStore((s) => f(s)),
    updatePet: (id: string, f: (p: Pet) => Pet) => setStore((s) => ({ ...s, pets: s.pets.map((p) => (p.id === id ? f(p) : p)) })),
    go,
    toast: (msg, action) => setToast({ id: Date.now(), msg, action }),
    openPetForm: (id) => setPetForm({ id }),
    init: { sp: initial.sp, size: initial.size, section: initial.section },
  };

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = TABS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    go(TABS[j].id);
    tabRefs.current[j]?.focus();
  };

  return (
    <AppCtx.Provider value={ctx}>
      <div class="app-top">
        <PetSwitcher />
      </div>
      <div class="tabs" role="tablist" aria-label="画面の切り替え">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={view === t.id}
            aria-controls="panel"
            tabIndex={view === t.id ? 0 : -1}
            class={`tab ${view === t.id ? 'on' : ''}`}
            onClick={() => go(t.id)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            <span class="tab-icon" aria-hidden="true">
              {t.icon}
            </span>
            <span class="tab-label">{t.label}</span>
          </button>
        ))}
      </div>
      {saveErr && (
        <p class="warn-box" role="alert">
          保存できませんでした（ブラウザの保存容量がいっぱいの可能性があります）。写真を外すか、バックアップを書き出してください。
        </p>
      )}
      <div class="panel" id="panel" role="tabpanel" aria-labelledby={`tab-${view}`}>
        {view === 'home' && <Home />}
        {view === 'age' && <AgeView />}
        {view === 'food' && <FoodView />}
        {view === 'record' && <RecordView />}
        {view === 'care' && <CareView />}
        {view === 'more' && <MoreView sub={sub} setSub={setSub} />}
      </div>
      <div class="toast-area" aria-live="polite">
        {toast && (
          <div class="toast" key={toast.id}>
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
      {petForm && <PetForm id={petForm.id} onClose={() => setPetForm(null)} />}
    </AppCtx.Provider>
  );
}
