import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { createPortal } from 'preact/compat';
import { TABS, PRINT_KINDS, type PrintKind, type Tab } from './tabs.ts';
import { Ctx, type AppCtx } from './ctx.ts';
import { History } from './lib/history.ts';
import { KEYS, clearAll, loadEvents, loadSettings, newEvent, read, saveEvents, saveSettings, write, type Settings } from './lib/store.ts';
import type { EventKind, SekijiEvent } from './lib/types.ts';
import { Guests } from './components/Guests.tsx';
import { Seating } from './components/Seating.tsx';
import { PrintPanel } from './components/PrintPanel.tsx';
import { PrintDoc, pageCss } from './components/PrintDoc.tsx';
import { Events } from './components/Events.tsx';
import { AdSlot } from './components/AdSlot.tsx';
import { Seg } from './components/ui.tsx';

function applyTheme(t: Settings['theme']) {
  const el = document.documentElement;
  if (t === 'auto') delete el.dataset.theme;
  else el.dataset.theme = t;
}

const ICON: Record<Tab, string> = {
  guests: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M19 15c2 .6 3 2.4 3 5',
  seating: 'M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M5.6 18.4l1.5-1.5M16.9 7.1l1.5-1.5',
  print: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z',
  events: 'M4 4h16v16H4zM4 9h16M9 4v5M8 13h8M8 16h5',
};

const KIND_OF_PAGE: Record<string, EventKind> = { party: 'party', meeting: 'meeting' };

function initEvents(kind?: string): { list: SekijiEvent[]; current: string } {
  const list = loadEvents();
  if (!list.length) list.push(newEvent(KIND_OF_PAGE[kind ?? ''] ?? 'wedding'));
  const cur = read<string>(KEYS.current, '');
  return { list, current: list.some((e) => e.id === cur) ? cur : list[0].id };
}

export function App(p: { tab?: string; mode?: string; kind?: string }) {
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings());
  const init = useMemo(() => initEvents(p.kind), []);
  const [events, setEventsState] = useState<SekijiEvent[]>(init.list);
  const [currentId, setCurrentId] = useState(init.current);
  const [tab, setTab] = useState<Tab>(() => (TABS.find((t) => t.id === p.tab)?.id ?? 'guests') as Tab);
  const [printKind, setPrintKind] = useState<PrintKind>(() => (PRINT_KINDS.find((k) => k.id === p.mode)?.id ?? 'sekiji') as PrintKind);
  const [picked, setPicked] = useState('');
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [cleared, setCleared] = useState('');
  const [, force] = useState(0);
  const dlg = useRef<HTMLDialogElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const panelRef = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const eventsRef = useRef(events);
  const hist = useRef(new Map<string, History<SekijiEvent>>());
  const lastKey = useRef<{ key: string; at: number }>({ key: '', at: 0 });

  const ev = events.find((e) => e.id === currentId) ?? events[0];
  const history = () => {
    let h = hist.current.get(ev.id);
    if (!h) {
      h = new History<SekijiEvent>(80);
      hist.current.set(ev.id, h);
    }
    return h;
  };

  useEffect(() => applyTheme(settings.theme), [settings.theme]);
  useEffect(() => {
    write(KEYS.current, ev.id);
  }, [ev.id]);

  const setEvents = (list: SekijiEvent[]) => {
    eventsRef.current = list;
    // 保存は変更と同時に（再読み込みが速くても消えないように）
    if (!saveEvents(list)) notify('保存できませんでした（ブラウザの保存容量がいっぱいか、保存が許可されていません）');
    setEventsState(list);
  };

  const notify = (msg: string) => {
    setToast('');
    window.clearTimeout(timer.current);
    requestAnimationFrame(() => setToast(msg));
    timer.current = window.setTimeout(() => setToast(''), 3500);
  };

  const replaceCurrent = (next: SekijiEvent) => setEvents(eventsRef.current.map((e) => (e.id === next.id ? next : e)));

  const update: AppCtx['update'] = (fn, key) => {
    const cur = eventsRef.current.find((e) => e.id === ev.id)!;
    const next = { ...fn(cur), updatedAt: Date.now() };
    const now = Date.now();
    const same = key && lastKey.current.key === key && now - lastKey.current.at < 1500;
    if (!same) history().push(cur);
    lastKey.current = { key: key ?? '', at: now };
    replaceCurrent(next);
  };

  const undo = () => {
    const cur = eventsRef.current.find((e) => e.id === ev.id)!;
    const prev = history().undo(cur);
    lastKey.current = { key: '', at: 0 };
    if (prev) {
      replaceCurrent(prev);
      notify('元に戻しました');
    } else force((n) => n + 1);
  };
  const redo = () => {
    const cur = eventsRef.current.find((e) => e.id === ev.id)!;
    const nx = history().redo(cur);
    lastKey.current = { key: '', at: 0 };
    if (nx) {
      replaceCurrent(nx);
      notify('やり直しました');
    }
  };

  const select = (t: Tab, focusId?: string) => {
    setTab(t);
    requestAnimationFrame(() => {
      const el = panelRef.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start' });
      if (focusId) document.getElementById(focusId)?.focus();
    });
  };

  const ctx: AppCtx = { ev, update, notify, go: select, printKind, setPrintKind, picked, setPicked };

  // キーボード: 1〜4 タブ、/ 検索、Ctrl+Z 元に戻す、Ctrl+Y・Ctrl+Shift+Z やり直し
  const undoRef = useRef(undo);
  const redoRef = useRef(redo);
  undoRef.current = undo;
  redoRef.current = redo;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const el = e.target as HTMLElement | null;
      const typing = !!el?.closest('input, select, textarea, [contenteditable="true"]');
      const inDialog = !!el?.closest('dialog[open]');
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !typing) {
        const k = e.key.toLowerCase();
        if (k === 'z' && !e.shiftKey) {
          e.preventDefault();
          undoRef.current();
        } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
          e.preventDefault();
          redoRef.current();
        }
        return;
      }
      if (e.key === 'Escape' && !inDialog) {
        setPicked('');
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || typing || inDialog) return;
      if (e.key === '/') {
        e.preventDefault();
        select('guests', 'guest-q');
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

  // 印刷用の紙の大きさ（@page）
  useEffect(() => {
    let st = document.getElementById('sekiji-page') as HTMLStyleElement | null;
    if (!st) {
      st = document.createElement('style');
      st.id = 'sekiji-page';
      document.head.appendChild(st);
    }
    st.textContent = `@page { size: ${pageCss(ev, printKind)}; margin: 0; }`;
  }, [ev.print, printKind]);

  const h = history();
  const printRoot = typeof document !== 'undefined' ? document.getElementById('print-root') : null;

  return (
    <Ctx.Provider value={ctx}>
      <div class="app">
        <div class="toolbar">
          <div class="ev-switch">
            <label for="ev-select" class="sr-only">
              編集するイベント
            </label>
            <select id="ev-select" value={ev.id} onChange={(e) => setCurrentId((e.target as HTMLSelectElement).value)} data-testid="ev-select">
              {events.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          </div>
          <div class="tool-btns">
            <button type="button" class="btn small ghost" onClick={undo} disabled={!h.canUndo} aria-keyshortcuts="Control+Z" data-testid="undo">
              <span aria-hidden="true">↶</span> 元に戻す
            </button>
            <button type="button" class="btn small ghost" onClick={redo} disabled={!h.canRedo} aria-keyshortcuts="Control+Y" data-testid="redo">
              <span aria-hidden="true">↷</span> やり直す
            </button>
            <button type="button" class="btn small ghost" onClick={() => setOpen(true)} aria-haspopup="dialog">
              <span aria-hidden="true">⚙</span> 設定
            </button>
          </div>
        </div>
        <p class="privacy-note">
          <span aria-hidden="true">🔒</span> 名前・肩書き・アレルギーなどの入力は、この端末のブラウザにだけ保存し、外部には送信しません
        </p>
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
              {t.id === 'guests' && ev.guests.length > 0 && <span class="count-badge">{ev.guests.length}</span>}
            </button>
          ))}
        </div>
        <div class="panel" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={-1} key={tab} ref={panelRef}>
          <h2 class="panel-h">{TABS.find((t) => t.id === tab)!.label}</h2>
          {tab === 'guests' && <Guests />}
          {tab === 'seating' && <Seating />}
          {tab === 'print' && <PrintPanel />}
          {tab === 'events' && (
            <Events
              events={events}
              currentId={ev.id}
              onSelect={(id) => setCurrentId(id)}
              onChange={(list, nextId) => {
                setEvents(list);
                if (nextId) setCurrentId(nextId);
              }}
            />
          )}
          <AdSlot />
        </div>
        <p class={`toast${toast ? ' is-on' : ''}`} role="status" aria-live="polite" data-testid="toast">
          {toast}
        </p>

        <dialog ref={dlg} class="dialog" aria-labelledby="settings-h" onClose={() => setOpen(false)} onCancel={() => setOpen(false)}>
          <h2 id="settings-h">設定</h2>
          <Seg
            label="画面の色（印刷はいつも白い紙）"
            name="theme"
            value={settings.theme}
            options={[
              { v: 'auto', label: '端末に合わせる' },
              { v: 'light', label: 'ライト' },
              { v: 'dark', label: 'ダーク' },
            ]}
            onChange={(v) => {
              const s = { ...settings, theme: v };
              saveSettings(s);
              setSettingsState(s);
            }}
          />
          <p class="small">招待客リスト・席・デザインは、この端末のブラウザにだけ保存されます。外部には送信しません。別の端末へ移すときは「イベント・保存」の JSON バックアップを使ってください。</p>
          <div class="actions">
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                if (!confirm('保存したイベント（招待客リスト・席を含む）をすべて消しますか？元に戻せません。')) return;
                clearAll();
                hist.current.clear();
                const fresh = newEvent('wedding');
                setEvents([fresh]);
                setCurrentId(fresh.id);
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
              <kbd>1</kbd>〜<kbd>4</kbd> タブを切り替え（入力欄の外で）
            </li>
            <li>
              <kbd>/</kbd> 招待客の検索欄へ
            </li>
            <li>
              <kbd>Ctrl</kbd>+<kbd>Z</kbd> 元に戻す、<kbd>Ctrl</kbd>+<kbd>Y</kbd> やり直す
            </li>
            <li>
              席の配置: 招待客を選んで <kbd>Enter</kbd>、席の上で <kbd>Enter</kbd> で着席、<kbd>Esc</kbd> で選ぶのをやめる
            </li>
            <li>
              <kbd>Ctrl</kbd>+<kbd>P</kbd> 「印刷・デザイン」で選んでいるものを印刷
            </li>
          </ul>
          <div class="actions end">
            <button type="button" class="btn primary" onClick={() => setOpen(false)}>
              閉じる
            </button>
          </div>
        </dialog>
      </div>
      {printRoot && createPortal(<PrintDoc ev={ev} kind={printKind} />, printRoot)}
    </Ctx.Provider>
  );
}
