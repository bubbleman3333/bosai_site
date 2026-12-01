import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BUILTIN_RECIPES } from './data/recipes.ts';
import { generateWeek, newSeed, todayYmd } from './core/menu.ts';
import { load, save } from './core/store.ts';
import type { Recipe, Store } from './core/types.ts';
import { appsRootFrom } from './retention/core.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { ConvertView, type ConvMode } from './components/convert.tsx';
import { AppCtx, type Ctx, type Tab } from './components/ctx.ts';
import { FridgeView } from './components/fridge.tsx';
import { MenuView, PrintWeek } from './components/menu.tsx';
import { MoreView } from './components/more.tsx';
import { RecipeForm, RecipeModal, RecipesView } from './components/recipes.tsx';
import { PrintShop, ShopView } from './components/shop.tsx';
import type { Toast } from './components/ui.tsx';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'convert', label: '換算', icon: '⚖️' },
  { id: 'menu', label: '献立', icon: '📅' },
  { id: 'shop', label: '買い物', icon: '🛒' },
  { id: 'recipes', label: 'レシピ', icon: '📖' },
  { id: 'fridge', label: '冷蔵庫', icon: '🧊' },
  { id: 'more', label: '設定', icon: '⚙️' },
];
const MODES: ConvMode[] = ['spoon', 'people', 'mold', 'watt', 'oven'];

/** ランディング・URL の初期化（tab=convert&m=spoon&food=satou、tab=menu&tk=1 など） */
function parseInit(init: string | undefined): { tab?: Tab; mode?: ConvMode; food?: string; tk?: boolean; auto?: boolean } {
  const url = new URLSearchParams(location.search);
  const q = url.get('tab') ? url : new URLSearchParams(init ?? '');
  const tab = TABS.find((t) => t.id === q.get('tab'))?.id;
  const m = q.get('m') as ConvMode | null;
  return { tab, mode: m && MODES.includes(m) ? m : undefined, food: q.get('food') ?? undefined, tk: q.get('tk') === '1', auto: q.get('auto') === '1' };
}

export function App(props: { init?: string }) {
  const today = useMemo(() => todayYmd(), []);
  const init = useMemo(() => parseInit(props.init), []);
  const [store, setStore] = useState<Store>(() => {
    const s = load();
    // 作り置き・自動作成のページから初めて来た人には、すぐ献立を見せる
    if (init.auto && !s.week) {
      const r = generateWeek(BUILTIN_RECIPES, { tsukurioki: init.tk }, newSeed(), today);
      if (!r.empty) s.week = r.week;
    }
    return s;
  });
  const [tab, setTab] = useState<Tab>(init.tab ?? (store.week ? 'menu' : 'convert'));
  const [mode, setMode] = useState<ConvMode>(init.mode ?? 'spoon');
  const [toast, setToast] = useState<Toast | null>(null);
  const [recipeId, setRecipeId] = useState<string | null>(null);
  const [edit, setEdit] = useState<{ base: Recipe | null; copy?: boolean } | null>(null);
  const toastTimer = useRef(0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current && !init.auto) {
      first.current = false;
      return;
    }
    first.current = false;
    if (!save(store)) notify('保存できませんでした（ブラウザの容量がいっぱいかもしれません）');
  }, [store]);

  useEffect(() => {
    const t = store.settings.theme;
    if (t === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
  }, [store.settings.theme]);

  // Ctrl+P でもその画面に合った紙が出るように
  useEffect(() => {
    document.body.dataset.print = tab === 'shop' ? 'shop' : 'week';
  }, [tab]);
  useEffect(() => {
    const after = () => (document.body.dataset.print = tab === 'shop' ? 'shop' : 'week');
    window.addEventListener('afterprint', after);
    return () => window.removeEventListener('afterprint', after);
  }, [tab]);

  const recipes = useMemo(() => [...store.myRecipes, ...BUILTIN_RECIPES], [store.myRecipes]);
  const byId = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);

  function notify(text: string, undo?: () => void) {
    clearTimeout(toastTimer.current);
    setToast({ text, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 7000 : 3500);
  }
  const go = (t: Tab) => {
    setTab(t);
    requestAnimationFrame(() => {
      const el = document.getElementById('app');
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
      document.getElementById(`tab-${t}`)?.focus({ preventScroll: true });
    });
  };

  const ctx: Ctx = {
    store,
    set: (fn) => setStore((s) => fn(s)),
    recipes,
    byId,
    notify,
    go,
    openRecipe: setRecipeId,
    today,
    appsRoot: appsRootFrom(import.meta.env.BASE_URL),
  };

  const onTabKey = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') n = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = TABS.length - 1;
    if (n < 0) return;
    e.preventDefault();
    setTab(TABS[n].id);
    document.getElementById(`tab-${TABS[n].id}`)?.focus();
  };

  return (
    <AppCtx.Provider value={ctx}>
      <div class="tabs" role="tablist" aria-label="機能" onKeyDown={onTabKey}>
        {TABS.map((t) => (
          <button
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            key={t.id}
            aria-selected={tab === t.id}
            aria-controls="panel"
            tabIndex={tab === t.id ? 0 : -1}
            class="tab"
            data-tab={t.id}
            onClick={() => setTab(t.id)}
          >
            <span class="tab-icon" aria-hidden="true">
              {t.icon}
            </span>
            <span class="tab-label">{t.label}</span>
            {t.id === 'shop' && store.week && <span class="tab-dot" aria-hidden="true" />}
          </button>
        ))}
      </div>
      <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'convert' && <ConvertView mode={mode} onMode={setMode} food={init.food} />}
        {tab === 'menu' && <MenuView />}
        {tab === 'shop' && <ShopView />}
        {tab === 'recipes' && <RecipesView onEdit={(base, copy) => setEdit({ base, copy })} />}
        {tab === 'fridge' && <FridgeView />}
        {tab === 'more' && <MoreView />}
      </div>
      <AdSlot />
      <PrintWeek />
      <PrintShop />
      {recipeId && (
        <RecipeModal
          id={recipeId}
          onClose={() => setRecipeId(null)}
          onEdit={(base, copy) => {
            setRecipeId(null);
            setEdit({ base, copy });
          }}
        />
      )}
      {edit && <RecipeForm base={edit.base} copy={edit.copy} onClose={() => setEdit(null)} />}
      <div class="toast-area" aria-live="polite" role="status">
        {toast && (
          <div class="toast">
            <span>{toast.text}</span>
            {toast.undo && (
              <button
                type="button"
                class="toast-undo"
                onClick={() => {
                  toast.undo!();
                  setToast(null);
                }}
              >
                元に戻す
              </button>
            )}
          </div>
        )}
      </div>
    </AppCtx.Provider>
  );
}
