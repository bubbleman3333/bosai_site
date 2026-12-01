import { createPortal } from 'preact/compat';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { AdSlot } from './components/AdSlot.tsx';
import { Auto } from './components/Auto.tsx';
import { Grid } from './components/Grid.tsx';
import { Kibou } from './components/Kibou.tsx';
import { Members } from './components/Members.tsx';
import { Output } from './components/Output.tsx';
import { Patterns } from './components/Patterns.tsx';
import { PrintSheet } from './components/PrintSheet.tsx';
import { SheetBar } from './components/SheetBar.tsx';
import { Summary } from './components/Summary.tsx';
import { isTab, TABS, type Tab } from './components/ui.tsx';
import { addMonth, monthDays, weeksOfMonth } from './lib/calendar.ts';
import { History } from './lib/history.ts';
import { pageCss } from './lib/print.ts';
import { createSheet } from './lib/sheet.ts';
import { deleteSheet, loadAll, loadCurrentId, loadIndex, loadPrefs, loadSheet, saveSheet, savePrefs, setCurrentId, type Prefs, type SheetMeta } from './lib/store.ts';
import type { Sheet } from './lib/types.ts';
import { isError, validate } from './lib/validate.ts';

type Props = { page?: string; pageTab?: string; pageTemplate?: string; pageView?: string };

function firstSheet(template?: string): Sheet {
  const idx = loadIndex();
  const cur = loadCurrentId();
  const s = (cur && loadSheet(cur)) || (idx[0] && loadSheet(idx[0].id));
  if (s) return s;
  // はじめての人: 来月のシフト表を、このページ向けのテンプレートと見本のメンバーで用意する
  const now = new Date();
  const n = addMonth(now.getFullYear(), now.getMonth() + 1, 1);
  const fresh = createSheet({ year: n.year, month: n.month, template: template || 'simple', sample: true });
  return fresh;
}

export function App({ page, pageTab, pageTemplate, pageView }: Props) {
  const [sheet, setSheet] = useState<Sheet>(() => firstSheet(pageTemplate));
  const [index, setIndex] = useState<SheetMeta[]>(() => loadIndex());
  const [tab, setTab] = useState<Tab>(isTab(pageTab) ? pageTab : 'grid');
  const [view, setView] = useState<'month' | 'week'>(pageView === 'week' ? 'week' : 'month');
  const [week, setWeek] = useState(0);
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs());
  const [toast, setToast] = useState('');
  const [, setTick] = useState(0);
  const hist = useRef(new History<Sheet>(150));
  const toastTimer = useRef<number>(0);
  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;

  const notify = useCallback((m: string) => {
    setToast(m);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3500);
  }, []);

  // 保存（変更のたびに端末へ）
  const firstSave = useRef(true);
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false;
      // はじめての人の表は、何か変えるまで保存しない（ランディングを見ただけで表が増えないように）
      if (!loadIndex().some((m) => m.id === sheet.id)) return;
    }
    if (!saveSheet(sheet)) notify('ブラウザに保存できませんでした（容量がいっぱいかもしれません）');
    setIndex(loadIndex());
  }, [sheet]);

  const update = useCallback((next: Sheet, history = true) => {
    if (history) hist.current.push(sheetRef.current);
    const s = { ...next, updatedAt: Date.now() };
    sheetRef.current = s;
    setSheet(s);
    setTick((t) => t + 1);
  }, []);
  const undo = useCallback(() => {
    const p = hist.current.undo(sheetRef.current);
    if (p) {
      sheetRef.current = p;
      setSheet(p);
      setTick((t) => t + 1);
    }
  }, []);
  const redo = useCallback(() => {
    const p = hist.current.redo(sheetRef.current);
    if (p) {
      sheetRef.current = p;
      setSheet(p);
      setTick((t) => t + 1);
    }
  }, []);

  const switchTo = (s: Sheet) => {
    hist.current.clear();
    sheetRef.current = s;
    setSheet(s);
    setWeek(0);
    setTick((t) => t + 1);
  };
  const open = (id: string) => {
    const s = loadSheet(id);
    if (s) {
      setCurrentId(id);
      switchTo(s);
    }
  };
  const create = (s: Sheet) => {
    saveSheet({ ...s, updatedAt: Date.now() });
    setIndex(loadIndex());
    switchTo(s);
    setTab('grid');
    notify(`「${s.title}」を作りました`);
  };
  const remove = () => {
    const idx = deleteSheet(sheet.id);
    setIndex(idx);
    const nextS = idx[0] ? loadSheet(idx[0].id) : null;
    if (nextS) {
      setCurrentId(nextS.id);
      switchTo(nextS);
    } else {
      const n = createSheet({ year: sheet.year, month: sheet.month, template: 'simple', sample: true });
      saveSheet(n);
      setIndex(loadIndex());
      switchTo(n);
    }
    notify('削除しました');
  };
  const importSheets = (list: Sheet[]) => {
    const ids = new Set(loadIndex().map((m) => m.id));
    let added = 0;
    for (const s of list) {
      saveSheet(ids.has(s.id) ? s : { ...s });
      added++;
    }
    setIndex(loadIndex());
    switchTo(list[0]);
    saveSheet(list[0]);
    notify(`${added} 件のシフト表を読み込みました`);
  };
  const setPref = (p: Partial<Prefs>) => {
    const n = { ...prefs, ...p };
    setPrefs(n);
    savePrefs(n);
  };

  const violations = useMemo(() => validate(sheet), [sheet]);
  const errorCount = violations.filter(isError).length;
  const days = monthDays(sheet.year, sheet.month);
  const weeks = weeksOfMonth(sheet.year, sheet.month);
  const wk = Math.min(week, weeks.length - 1);
  const [from, to] = view === 'week' ? weeks[wk] : [1, days.length];

  // 印刷の用紙（@page）
  useEffect(() => {
    let el = document.getElementById('page-size') as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = 'page-size';
      document.head.append(el);
    }
    el.textContent = pageCss(prefs.paper);
  }, [prefs.paper]);

  // タブの矢印キー移動
  const onTabKey = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = TABS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    setTab(TABS[j].id);
    requestAnimationFrame(() => document.getElementById(`tab-${TABS[j].id}`)?.focus());
  };

  const printRoot = typeof document !== 'undefined' ? document.getElementById('print-root') : null;

  return (
    <div class="app" data-page={page}>
      <SheetBar sheet={sheet} index={index.length ? index : [{ id: sheet.id, title: sheet.title, year: sheet.year, month: sheet.month, updatedAt: 0 }]} onOpen={open} onCreate={create} onDelete={remove} onRename={(t) => update({ ...sheet, title: t })} suggest={pageTemplate && pageTemplate !== 'simple' ? pageTemplate : undefined} />
      <div class="tabs-wrap">
        <div class="tabs" role="tablist" aria-label="機能" onKeyDown={onTabKey}>
          {TABS.map((t) => (
            <button
              type="button"
              role="tab"
              key={t.id}
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              class={`tab ${tab === t.id ? 'on' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.id === 'auto' && errorCount > 0 && (
                <span class="badge" aria-label={`違反 ${errorCount} 件`}>
                  {errorCount}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      <div class="panel-area" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'grid' && (
          <>
            <div class="grid-head">
              <h2 class="month-h">
                {sheet.year}年{sheet.month}月{view === 'week' && <span class="week-range">（{sheet.month}/{from}〜{sheet.month}/{to}）</span>}
              </h2>
              <div class="seg" role="radiogroup" aria-label="表示">
                <button type="button" role="radio" aria-checked={view === 'month'} class={`seg-b ${view === 'month' ? 'on' : ''}`} onClick={() => setView('month')}>
                  月間
                </button>
                <button type="button" role="radio" aria-checked={view === 'week'} class={`seg-b ${view === 'week' ? 'on' : ''}`} onClick={() => setView('week')}>
                  週間
                </button>
              </div>
              {view === 'week' && (
                <div class="week-nav">
                  <button type="button" class="btn sm" onClick={() => setWeek(Math.max(0, wk - 1))} disabled={wk === 0}>
                    ← 前の週
                  </button>
                  <span class="week-no">
                    第 {wk + 1} 週 / {weeks.length}
                  </span>
                  <button type="button" class="btn sm" onClick={() => setWeek(Math.min(weeks.length - 1, wk + 1))} disabled={wk >= weeks.length - 1}>
                    次の週 →
                  </button>
                </div>
              )}
              <button type="button" class={`btn sm status ${errorCount ? 'bad' : 'good'}`} onClick={() => setTab('auto')}>
                {errorCount ? `守れていない条件 ${errorCount} 件` : '✓ 条件はすべて守れています'}
              </button>
            </div>
            <Grid
              sheet={sheet}
              from={from}
              to={to}
              autoLock={prefs.autoLock}
              violations={violations}
              onChange={update}
              onUndo={undo}
              onRedo={redo}
              canUndo={hist.current.canUndo}
              canRedo={hist.current.canRedo}
              onAutoLock={(v) => setPref({ autoLock: v })}
              notify={notify}
            />
            <p class="hint">
              はじめての方へ: 「メンバー」で名前を入れ、「自動作成」でシフトを作り、ここで手直しして「印刷・出力」へ。手で入れたセルは固定され、作り直しても残ります。
            </p>
          </>
        )}
        {tab === 'members' && <Members sheet={sheet} onChange={update} notify={notify} />}
        {tab === 'patterns' && <Patterns sheet={sheet} onChange={update} notify={notify} />}
        {tab === 'auto' && <Auto sheet={sheet} violations={violations} onChange={update} notify={notify} goGrid={() => setTab('grid')} />}
        {tab === 'summary' && <Summary sheet={sheet} latePremium={prefs.latePremium} onLatePremium={(v) => setPref({ latePremium: v })} />}
        {tab === 'kibou' && <Kibou sheet={sheet} onChange={update} notify={notify} />}
        {tab === 'output' && <Output sheet={sheet} prefs={prefs} onPrefs={setPref} onChange={update} allSheets={() => { const all = loadAll(); return all.some((x) => x.id === sheet.id) ? all.map((x) => (x.id === sheet.id ? sheet : x)) : [sheet, ...all]; }} onImport={importSheets} notify={notify} />}
      </div>
      <AdSlot />
      <div class="toast" role="status" aria-live="polite">
        {toast && <p class="toast-msg">{toast}</p>}
      </div>
      {printRoot && createPortal(<PrintSheet sheet={sheet} paper={prefs.paper} color={prefs.color} summary={prefs.printSummary} note={prefs.printNote} />, printRoot)}
    </div>
  );
}
