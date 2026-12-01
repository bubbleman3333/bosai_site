import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { todayStr } from './core/remind.ts';
import { load, save, type Car, type Data, type Theme } from './core/store.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { Basis } from './components/basis.tsx';
import { AppCtx, type Ctx, type TabId } from './components/ctx.ts';
import { Gas } from './components/gas.tsx';
import { Hikaku } from './components/hikaku.tsx';
import { Iji } from './components/iji.tsx';
import { Log } from './components/log.tsx';
import { Memo, RemindBanner } from './components/memo.tsx';

const TABS: { id: TabId; label: string; short: string }[] = [
  { id: 'gas', label: 'ガソリン代', short: 'ガソリン代' },
  { id: 'log', label: '給油記録', short: '給油記録' },
  { id: 'iji', label: '税・維持費', short: '維持費' },
  { id: 'hikaku', label: '比較・ローン', short: 'ローン' },
  { id: 'memo', label: '点検・データ', short: '点検' },
];

/** data-init（例: t=iji&f=zei&p=kei）を読む */
function parseInit(init?: string): { tab: TabId; focus: string; preset: string } {
  const q = new URLSearchParams(init ?? '');
  const t = q.get('t') as TabId;
  return { tab: TABS.some((x) => x.id === t) ? t : 'gas', focus: q.get('f') ?? '', preset: q.get('p') ?? '' };
}

function applyTheme(t: Theme) {
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}

type Toast = { id: number; msg: string; undo?: () => void };

export function App({ init, appsRoot }: { init?: string; appsRoot: string }) {
  const first = useMemo(() => parseInit(init), [init]);
  const [data, setData] = useState<Data>(() => load());
  const [tab, setTab] = useState<TabId>(first.tab);
  const [focus, setFocus] = useState<{ id: string; n: number }>({ id: first.focus, n: 0 });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const base = import.meta.env.BASE_URL;
  const today = useMemo(() => todayStr(), []);

  // 描画と同時に保存する（useEffect だと保存の前に再読み込み・タブを閉じると、最後の変更が残らないことがある）
  useLayoutEffect(() => {
    save(data);
  }, [data]);
  useEffect(() => applyTheme(data.theme), [data.theme]);

  // ランディングの「最初の場所」へ
  useEffect(() => {
    if (!focus.id) return;
    const el = document.getElementById(focus.id);
    if (!el) return;
    el.scrollIntoView({ block: 'start' });
    if (el instanceof HTMLDetailsElement) el.open = true;
  }, [focus, tab]);

  const toast = (msg: string, undo?: () => void) => {
    const id = Date.now() + Math.random();
    // 「元に戻す」は最新の操作だけ（古い操作を戻すと、その後の変更まで消えてしまうため）
    setToasts((t) => [...t.filter((x) => !undo || !x.undo).slice(-2), { id, msg, undo }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), undo ? 8000 : 4000);
  };

  const go = (t: TabId, f?: string) => {
    setTab(t);
    setFocus({ id: f ?? 'app-tabs', n: Date.now() });
  };

  // 数字キー 1〜5 で画面を切り替え（入力欄の中では使わない）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable]')) return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < TABS.length) {
        setTab(TABS[i].id);
        tabRefs.current[TABS[i].id]?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = TABS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    setTab(TABS[j].id);
    tabRefs.current[TABS[j].id]?.focus();
  };

  const car = data.cars.find((c) => c.id === data.carId) ?? data.cars[0];
  const updateCar = (f: (c: Car) => Car) => setData((d) => ({ ...d, cars: d.cars.map((c) => (c.id === d.carId ? f(c) : c)) }));
  const ctx: Ctx = { data, update: (f) => setData((d) => f(d)), car, updateCar, go, toast, preset: first.preset, appsRoot, base, today };
  const themeNext: Record<Theme, Theme> = { auto: 'dark', dark: 'light', light: 'auto' };
  const themeLabel: Record<Theme, string> = { auto: '自動', dark: 'ダーク', light: 'ライト' };

  return (
    <AppCtx.Provider value={ctx}>
      <div class="app-bar">
        <p class="privacy-chip">入力は外部に送信しません</p>
        <button type="button" class="btn small ghost" data-testid="theme" onClick={() => ctx.update((d) => ({ ...d, theme: themeNext[d.theme] }))} aria-label={`画面の色: ${themeLabel[data.theme]}（押すと切り替え）`}>
          色: {themeLabel[data.theme]}
        </button>
      </div>
      <RemindBanner />
      <div class="tabs" role="tablist" aria-label="計算の種類" id="app-tabs">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[t.id] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-controls={`panel-${t.id}`}
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            class={tab === t.id ? 'on' : ''}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onTabKey(e as unknown as KeyboardEvent, i)}
          >
            <span class="tab-num" aria-hidden="true">
              {i + 1}
            </span>
            <span class="tab-label">{t.label}</span>
            <span class="tab-short" aria-hidden="true">
              {t.short}
            </span>
            {t.id === 'log' && car.fills.length > 0 && <span class="count">{car.fills.length}</span>}
          </button>
        ))}
      </div>
      <div class="panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} data-testid={`panel-${tab}`}>
        {tab === 'gas' && <Gas />}
        {tab === 'log' && <Log />}
        {tab === 'iji' && <Iji />}
        {tab === 'hikaku' && <Hikaku />}
        {tab === 'memo' && <Memo />}
      </div>
      <AdSlot />
      <Basis />
      <p class="kbd-hint">キーボード: 数字キー 1〜5 で画面を切り替え、タブの上では ← → で移動できます。</p>
      <div class="toast-area" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div class="toast" key={t.id}>
            <span>{t.msg}</span>
            {t.undo && (
              <button
                type="button"
                class="btn small"
                onClick={() => {
                  t.undo!();
                  setToasts((x) => x.filter((y) => y.id !== t.id));
                }}
              >
                元に戻す
              </button>
            )}
          </div>
        ))}
      </div>
    </AppCtx.Provider>
  );
}
