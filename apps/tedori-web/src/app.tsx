import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { sanitizeBatch, type BatchRow } from './core/batch.ts';
import { calcResult, formatYen } from './core/calc.ts';
import { CHROME_EXT_URL } from './core/config.ts';
import { EMPTY_FORM, amount, decodeHash, encodeHash, isView, type Form, type View } from './core/form.ts';
import { addEntry, makeEntry, sanitizeHistory, type HistoryEntry } from './core/history.ts';
import { baseInput, resolveShip, switchShipForPlatform } from './core/resolve.ts';
import { effectivePlatforms, isPlatformId, platformOf, sanitizeSettings, type Settings } from './core/settings.ts';
import { effectiveShipping } from './core/shipping.ts';
import { KEYS, load, newId, save } from './core/storage.ts';
import type { PlatformId } from './core/types.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { BatchView, HistoryView, SettingsView } from './components/records.tsx';
import { copyText } from './components/ui.tsx';
import { CalcView, NesageView, ReverseView, ShippingView, type Ctx } from './components/views.tsx';

const TABS: { id: View; label: string; short: string }[] = [
  { id: 'calc', label: '手数料・利益計算', short: '計算' },
  { id: 'reverse', label: '逆算', short: '逆算' },
  { id: 'shipping', label: '送料比較', short: '送料' },
  { id: 'nesage', label: '値下げ', short: '値下げ' },
  { id: 'batch', label: 'まとめて', short: 'まとめて' },
  { id: 'history', label: '履歴', short: '履歴' },
  { id: 'settings', label: '設定', short: '設定' },
];

const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

function applyTheme(t: string) {
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

export function App({ pageView, pagePf }: { pageView?: string; pagePf?: string }) {
  const [settings, setSettingsState] = useState<Settings>(() => sanitizeSettings(load(KEYS.settings, null)));
  const platforms = useMemo(() => effectivePlatforms(settings), [settings]);
  const shipping = useMemo(() => effectiveShipping(settings.ship), [settings.ship]);

  // 初期値: 共有 URL（#…）> ランディングの指定 > 前回の入力 > 設定の既定
  const initial = useMemo(() => {
    const fromHash = decodeHash(location.hash);
    const saved = load<Partial<Form>>(KEYS.form, {});
    const hasHash = Object.keys(fromHash.form).length > 0;
    const pf: PlatformId = fromHash.form.pf ?? (isPlatformId(pagePf) ? pagePf : isPlatformId(saved.pf) ? saved.pf : settings.defaultPf);
    const form: Form = hasHash ? { ...EMPTY_FORM, sellerPays: settings.sellerPays, ...fromHash.form, pf } : { ...EMPTY_FORM, ...sanitizeSavedForm(saved), pf };
    // ランディングで出品先が決まっているときは、前回の配送方法を同じ大きさのものに読みかえる
    if (!hasHash && form.pf !== saved.pf) Object.assign(form, switchShipForPlatform(form, pf, shipping));
    const view: View = fromHash.view ?? (isView(pageView) ? pageView : 'calc');
    return { form, view };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [form, setForm] = useState<Form>(initial.form);
  const [view, setView] = useState<View>(initial.view);
  const [history, setHistoryState] = useState<HistoryEntry[]>(() => sanitizeHistory(load(KEYS.history, [])));
  const [batch, setBatchState] = useState<BatchRow[]>(() => sanitizeBatch(load(KEYS.batch, [])));
  const [theme, setThemeState] = useState<string>(() => load(KEYS.theme, ''));
  const [toastMsg, setToastMsg] = useState('');
  const [help, setHelpState] = useState(false);
  const helpRef = useRef(false);
  const setHelp = (v: boolean) => {
    helpRef.current = v;
    setHelpState(v);
  };
  const [memo, setMemo] = useState('');
  const toastTimer = useRef<number>(0);
  const firstRender = useRef(true);

  const toast = (s: string) => {
    setToastMsg(s);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(''), 3500);
  };
  const setSettings = (s: Settings) => {
    setSettingsState(s);
    save(KEYS.settings, s);
  };
  const setHistory = (l: HistoryEntry[]) => {
    setHistoryState(l);
    save(KEYS.history, l);
  };
  const setBatch = (rows: BatchRow[]) => {
    setBatchState(rows);
    save(KEYS.batch, rows);
  };
  const setTheme = (t: string) => {
    setThemeState(t);
    save(KEYS.theme, t);
    applyTheme(t);
  };

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const setPf = (pf: PlatformId) => setForm((f) => (f.pf === pf ? f : { ...f, pf, ...switchShipForPlatform(f, pf, shipping) }));
  const go = (v: View) => {
    setView(v);
    requestAnimationFrame(() => document.getElementById(`tab-${v}`)?.focus({ preventScroll: true }));
  };

  // 入力を保存し、URL の # に今の条件を入れる（共有・再読み込みでそのまま戻る。# より後ろはサーバーへ送られない）
  useEffect(() => {
    save(KEYS.form, form);
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    history_replace(encodeHash(view, form));
  }, [form, view]);

  // 共有 URL を同じタブで開き直したとき（# だけ変わったとき）
  useEffect(() => {
    const onHash = () => {
      const d = decodeHash(location.hash);
      if (Object.keys(d.form).length) setForm((f) => ({ ...f, ...d.form }));
      if (d.view) setView(d.view);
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
        return go(TABS[Number(e.code.slice(5)) - 1].id);
      }
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        if (view !== 'calc') setView('calc');
        requestAnimationFrame(() => (document.getElementById('price') as HTMLInputElement | null)?.focus());
      } else if (e.key === '?') {
        e.preventDefault();
        setHelp(true);
      } else if (e.key === 'd' || e.key === 'D') {
        setTheme(document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches) ? 'light' : 'dark');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const ctx: Ctx = {
    form,
    set,
    setPf,
    platforms,
    shipping,
    go,
    setRakumaRate: (permille) => setSettings({ ...settings, fees: { ...settings.fees, rakuma: permille } }),
  };

  // 計算タブの結果（履歴への保存・スマホの下部バーで使う）
  const p = platformOf(platforms, form.pf);
  const price = amount(form.price, Number.NaN);
  const base = baseInput(form, form.pf, shipping);
  const result = base && Number.isInteger(price) ? calcResult({ ...base, price }, p) : null;
  const shareUrl = () => `${location.origin}${location.pathname}${encodeHash(view === 'calc' || view === 'reverse' || view === 'nesage' || view === 'shipping' ? view : 'calc', form)}`;

  const saveHistory = () => {
    if (!result || !base) return toast('販売価格を入れてください');
    const e = makeEntry({ id: newId(), now: new Date(), platform: form.pf, memo: memo.trim(), price, cost: base.cost, otherCost: base.otherCost, shipName: resolveShip(form, form.pf, shipping).name, result });
    setHistory(addEntry(history, e));
    setMemo('');
    toast(`履歴に保存しました（${history.length + 1 > 200 ? 200 : history.length + 1} 件）`);
  };
  const copyUrl = async () => {
    const ok = await copyText(shareUrl());
    toast(ok ? 'URL をコピーしました。開くと同じ条件で計算できます' : 'コピーできませんでした。アドレスバーの URL を使ってください');
  };
  const share = async () => {
    const url = shareUrl();
    const text = result ? `${p.name}で${formatYen(price)}で売ると、手取り${formatYen(result.payout)}・利益${formatYen(result.profit)}` : 'フリマの手数料・利益の計算';
    try {
      await navigator.share({ title: 'Tedori（てどり）', text, url });
    } catch {
      /* キャンセル */
    }
  };
  const restore = (e: HistoryEntry) => {
    setForm((f) => ({ ...f, pf: e.platform, price: String(e.price), cost: String(e.cost), other: String(e.otherCost), shipId: 'manual', ship: String(e.shipping), sellerPays: true }));
    setMemo(e.memo);
    go('calc');
    toast('履歴の条件を計算に戻しました');
  };

  const actions = (
    <div class="tag-actions">
      <div class="memo-row">
        <label for="memo" class="sr-only">
          メモ（商品名など）
        </label>
        <input id="memo" type="text" placeholder="メモ（商品名など・任意）" value={memo} maxLength={80} onInput={(e) => setMemo((e.currentTarget as HTMLInputElement).value)} />
        <button type="button" class="btn" onClick={saveHistory} disabled={!result}>
          履歴に保存
        </button>
      </div>
      <div class="share-row">
        <button type="button" class="btn ghost" onClick={copyUrl} disabled={!result}>
          URL をコピー
        </button>
        {typeof navigator !== 'undefined' && 'share' in navigator && (
          <button type="button" class="btn ghost" onClick={share} disabled={!result}>
            共有
          </button>
        )}
      </div>
    </div>
  );

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = TABS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    go(TABS[j].id);
  };

  return (
    <div class="app" data-view={view}>
      <div class="toolbar">
        <div class="tabs" role="tablist" aria-label="機能">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-label={t.short !== t.label ? t.label : undefined}
              aria-selected={view === t.id}
              aria-controls="panel"
              tabIndex={view === t.id ? 0 : -1}
              onClick={() => setView(t.id)}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              <span class="tab-long">{t.label}</span>
              <span class="tab-short">{t.short}</span>
              {t.id === 'history' && history.length > 0 && (
                <span class="tab-count">
                  {history.length}
                  <span class="sr-only"> 件</span>
                </span>
              )}
            </button>
          ))}
        </div>
        <div class="tool-btns">
          <button type="button" class="icon-btn" aria-label="キーボード操作の一覧" onClick={() => setHelp(true)}>
            ?
          </button>
          <button type="button" class="icon-btn theme-btn" aria-label={`画面の明るさ（いまは${theme === 'dark' ? 'ダーク' : theme === 'light' ? 'ライト' : '端末に合わせる'}）`} onClick={() => setTheme(theme === '' ? 'dark' : theme === 'dark' ? 'light' : '')}>
            <ThemeIcon theme={theme} />
          </button>
        </div>
      </div>

      <div id="panel" role="tabpanel" aria-labelledby={`tab-${view}`} class="panel">
        {view === 'calc' && <CalcView ctx={ctx} actions={actions} />}
        {view === 'reverse' && <ReverseView ctx={ctx} />}
        {view === 'shipping' && <ShippingView ctx={ctx} />}
        {view === 'nesage' && <NesageView ctx={ctx} />}
        {view === 'batch' && <BatchView rows={batch} setRows={setBatch} platforms={platforms} defaultPf={settings.defaultPf} toast={toast} />}
        {view === 'history' && <HistoryView list={history} setList={setHistory} platforms={platforms} restore={restore} />}
        {view === 'settings' && (
          <SettingsView
            settings={settings}
            setSettings={setSettings}
            platforms={platforms}
            shipping={shipping}
            theme={theme}
            setTheme={setTheme}
            clearAll={() => {
              for (const k of [KEYS.history, KEYS.batch, KEYS.settings, KEYS.form]) save(k, null);
              setHistoryState([]);
              setBatchState([]);
              setSettingsState(sanitizeSettings(null));
              setForm({ ...EMPTY_FORM });
              toast('この端末のデータを消しました');
            }}
          />
        )}
      </div>

      <AdSlot />
      <ExtPromo />

      {view === 'calc' && result && (
        <div class="mobile-bar" aria-hidden="true">
          <span>
            手取り <strong>{formatYen(result.payout)}</strong>
          </span>
          <span>
            利益 <strong class={result.isLoss ? 'neg' : 'pos'}>{formatYen(result.profit)}</strong>
          </span>
        </div>
      )}

      <div class="toast" role="status" aria-live="polite">
        {toastMsg}
      </div>
      {help && <HelpDialog onClose={() => setHelp(false)} />}
    </div>
  );
}

function history_replace(hash: string) {
  try {
    history.replaceState(history.state, '', hash);
  } catch {
    /* file:// など */
  }
}

function sanitizeSavedForm(s: Partial<Form>): Partial<Form> {
  const out: Partial<Form> = {};
  for (const k of ['price', 'cost', 'ship', 'other', 'target', 'minProfit', 'shipId'] as const) if (typeof s[k] === 'string') out[k] = (s[k] as string).slice(0, 40);
  if (typeof s.sellerPays === 'boolean') out.sellerPays = s.sellerPays;
  if (s.targetMode === 'pct' || s.targetMode === 'yen') out.targetMode = s.targetMode;
  return out;
}

function ThemeIcon({ theme }: { theme: string }) {
  const common = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' as const, 'aria-hidden': 'true' as const };
  if (theme === 'dark') return <svg {...common}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>;
  if (theme === 'light')
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
    </svg>
  );
}

function ExtPromo() {
  return (
    <section class="ext card" aria-labelledby="ext-h">
      <h2 id="ext-h" class="card-h">
        Chrome 拡張版 Tedori{CHROME_EXT_URL ? '' : '（近日公開）'}
      </h2>
      <p>フリマのページで価格を選んで右クリックするだけで、手取りと利益をその場で計算。計算はパソコンの中だけで行います。</p>
      {CHROME_EXT_URL ? (
        <a class="btn" href={CHROME_EXT_URL} target="_blank" rel="noopener noreferrer">
          Chrome ウェブストアで見る<span class="sr-only">（新しいタブ）</span>
        </a>
      ) : (
        <p class="badge badge-soon" data-testid="ext-soon">
          近日公開
        </p>
      )}
    </section>
  );
}

function HelpDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector('button')?.focus();
    return () => prev?.focus?.();
  }, []);
  return (
    <div class="modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="help-h" ref={ref} onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onClose();
          } else if (e.key === 'Tab') {
            e.preventDefault();
            ref.current?.querySelector('button')?.focus();
          }
        }}>
        <h2 id="help-h">キーボード操作</h2>
        <dl class="keys">
          <div>
            <dt>
              <kbd>/</kbd>
            </dt>
            <dd>販売価格の入力へ</dd>
          </div>
          <div>
            <dt>
              <kbd>Alt</kbd> + <kbd>1</kbd>〜<kbd>7</kbd>
            </dt>
            <dd>タブを切り替え（計算・逆算・送料・値下げ・まとめて・履歴・設定）</dd>
          </div>
          <div>
            <dt>
              <kbd>←</kbd> <kbd>→</kbd>
            </dt>
            <dd>タブの上で、となりのタブへ</dd>
          </div>
          <div>
            <dt>
              <kbd>D</kbd>
            </dt>
            <dd>ライト／ダークの切り替え</dd>
          </div>
          <div>
            <dt>
              <kbd>?</kbd>
            </dt>
            <dd>この一覧</dd>
          </div>
          <div>
            <dt>
              <kbd>Esc</kbd>
            </dt>
            <dd>閉じる</dd>
          </div>
        </dl>
        <button type="button" class="btn" onClick={onClose}>
          閉じる
        </button>
      </div>
    </div>
  );
}
