import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { createList, defaultCond, duplicateList, newId, normalizeCond, rebuild } from './core/build.ts';
import { buildIcs, icsCount, todayStr } from './core/dates.ts';
import { codeFromHash, decodeShare, type Shared } from './core/share.ts';
import { emptyStore, load, save, toggleForgot } from './core/store.ts';
import type { Cond, Item, List, MyTemplate, Store, Template } from './core/types.ts';
import { tplById } from './data/templates.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { CheckView } from './components/check.tsx';
import { MakeView, type Pick } from './components/make.tsx';
import { MineView } from './components/mine.tsx';
import { ShareDialog } from './components/share.tsx';
import { Modal, download, type Toast } from './components/ui.tsx';

type View = 'make' | 'check' | 'mine';
const TABS: { id: View; label: string; icon: string }[] = [
  { id: 'make', label: 'つくる', icon: '✏️' },
  { id: 'check', label: 'チェック', icon: '☑️' },
  { id: 'mine', label: 'マイリスト', icon: '📚' },
];

/** ランディング・URL の初期化（t=テンプレート&n=泊数&a=大人&k=子ども&o=オプション） */
function parseInit(init: string | undefined, today: string): Pick | null {
  const url = new URLSearchParams(location.search);
  const q = url.get('t') ? url : new URLSearchParams(init ?? '');
  const t = tplById(q.get('t') ?? '');
  if (!t) return null;
  const base = defaultCond(t, today);
  const num = (k: string) => (q.get(k) !== null && q.get(k) !== '' ? Number(q.get(k)) : undefined);
  const o = q.get('o');
  return { tpl: t.id, cond: normalizeCond(t, { ...base, n: num('n') ?? base.n, adults: num('a') ?? base.adults, kids: num('k') ?? base.kids, opts: o ? [...new Set([...base.opts, ...o.split(',')])] : base.opts }) };
}

type Dialog = { kind: 'share' } | { kind: 'rename' } | { kind: 'saveTpl' } | { kind: 'clear' } | null;

function NameDialog(props: { title: string; label: string; initial: string; submit: string; onClose: () => void; onSubmit: (v: string) => void }) {
  const [v, setV] = useState(props.initial);
  return (
    <Modal title={props.title} onClose={props.onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (v.trim()) props.onSubmit(v.trim().slice(0, 60));
        }}
      >
        <div class="field">
          <label for="name-input">{props.label}</label>
          <input id="name-input" data-autofocus value={v} maxLength={60} required onInput={(e) => setV((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <button type="submit" class="btn primary">
          {props.submit}
        </button>
      </form>
    </Modal>
  );
}

export function App(props: { init?: string }) {
  const today = useMemo(() => todayStr(), []);
  const [store, setStore] = useState<Store>(() => load());
  const initPick = useMemo(() => parseInit(props.init, today), []);
  const [view, setView] = useState<View>(() => (initPick || !store.current ? 'make' : 'check'));
  const [pick, setPick] = useState<Pick>(() => initPick ?? { tpl: 'ryokou', cond: null });
  const [toast, setToast] = useState<Toast | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [incoming, setIncoming] = useState<Shared | null>(null);
  const first = useRef(true);
  const toastTimer = useRef<number>(0);

  const current = store.lists.find((l) => l.id === store.current) ?? null;

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!save(store)) notify('保存できませんでした（ブラウザの容量がいっぱいかもしれません）');
  }, [store]);

  useEffect(() => {
    const t = store.settings.theme;
    if (t === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
  }, [store.settings.theme]);

  // 共有 URL（#l=…）で開いたとき
  useEffect(() => {
    const read = () => {
      const code = codeFromHash(location.hash);
      if (code) decodeShare(code).then((s) => (s ? setIncoming(s) : notify('共有 URL を読めませんでした。URL が途中で切れていないか確かめてください')));
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  function notify(text: string, undo?: () => void) {
    clearTimeout(toastTimer.current);
    setToast({ text, undo });
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 7000 : 3500);
  }

  const now = () => Date.now();
  const updateList = (fn: (l: List) => List) =>
    setStore((s) => ({ ...s, lists: s.lists.map((l) => (l.id === s.current ? { ...fn(l), updated: now() } : l)) }));
  const addList = (l: List) => {
    setStore((s) => ({ ...s, current: l.id, lists: [l, ...s.lists].slice(0, 60) }));
    setView('check');
    scrollToApp();
  };
  const scrollToApp = () => requestAnimationFrame(() => document.getElementById('app')?.scrollIntoView({ block: 'start' }));

  const onCreate = (t: Template, c: Cond) => {
    addList(createList(t, c, now(), store.forgot));
    notify(`「${t.name}」を作りました`);
  };
  const onCreateMine = (m: MyTemplate) => {
    const ts = now();
    addList({ id: newId('l'), title: m.name, tpl: `my:${m.id}`, kind: m.kind, cats: m.cats.map((c) => ({ ...c })), items: m.items.map((i) => ({ ...i, done: false })), created: ts, updated: ts });
    notify(`「${m.name}」から作りました`);
  };
  const onRebuild = (t: Template, c: Cond) => {
    updateList((l) => rebuild(l, t, c, now()));
    setView('check');
    notify('条件を変えて入れ直しました（チェックは残っています）');
  };

  const onToggleStar = (item: Item) => {
    const on = !item.star;
    setStore((s) => ({
      ...s,
      forgot: current ? toggleForgot(s.forgot, item.name, current.tpl, item.cat, on) : s.forgot,
      lists: s.lists.map((l) => (l.id === s.current ? { ...l, updated: now(), items: l.items.map((i) => (i.id === item.id ? { ...i, star: on || undefined } : i)) } : l)),
    }));
    if (on) notify(`「${item.name}」を毎回忘れる物にしました。次も最初から入ります`);
  };

  const onDeleteItem = (item: Item) => {
    const before = current!;
    updateList((l) => ({ ...l, items: l.items.filter((i) => i.id !== item.id) }));
    notify(`「${item.name}」を削除しました`, () => setStore((s) => ({ ...s, lists: s.lists.map((l) => (l.id === before.id ? before : l)) })));
  };

  const deleteList = (l: List) => {
    const snapshot = store;
    setStore((s) => {
      const lists = s.lists.filter((x) => x.id !== l.id);
      return { ...s, lists, current: s.current === l.id ? (lists[0]?.id ?? null) : s.current };
    });
    notify(`「${l.title}」を削除しました`, () => setStore(snapshot));
  };

  const onAction = (a: 'share' | 'print' | 'ics' | 'saveTpl' | 'dup' | 'reset' | 'conds' | 'rename' | 'delete') => {
    const l = current!;
    if (a === 'share' || a === 'rename' || a === 'saveTpl') setDialog({ kind: a });
    else if (a === 'print') window.print();
    else if (a === 'ics') {
      const n = icsCount(l);
      if (!l.date) return notify('先に基準日を入れてください');
      if (!n) return notify('カレンダーに入れる、未チェックの期限つきの項目がありません');
      download(`mochimono-${/^[a-z]+$/.test(l.tpl) ? l.tpl : 'list'}-${l.date.replace(/-/g, '')}.ics`, buildIcs(l, new Date()), 'text/calendar');
      notify(`${n} 件の予定を .ics にしました。開くとカレンダーに追加できます`);
    } else if (a === 'dup') {
      addList(duplicateList(l, now()));
      notify('複製しました（チェックは外れています）');
    } else if (a === 'reset') {
      const before = l;
      updateList((x) => ({ ...x, items: x.items.map((i) => ({ ...i, done: false })) }));
      notify('チェックを全部外しました', () => setStore((s) => ({ ...s, lists: s.lists.map((x) => (x.id === before.id ? before : x)) })));
    } else if (a === 'conds') {
      const t = tplById(l.tpl);
      if (t && l.cond) {
        setPick({ tpl: t.id, cond: normalizeCond(t, { ...l.cond, date: l.date }) });
        setView('make');
        requestAnimationFrame(() => document.getElementById('cond')?.scrollIntoView({ block: 'start' }));
      }
    } else if (a === 'delete') deleteList(l);
  };

  const importShared = (s: Shared) => {
    const ts = now();
    addList({ id: newId('l'), title: s.title, tpl: 'shared', kind: s.kind, cats: s.cats, items: s.items.map((i) => ({ ...i, id: newId('c') })), created: ts, updated: ts, ...(s.date ? { date: s.date } : {}) });
    setIncoming(null);
    history.replaceState(null, '', location.pathname + location.search);
    notify(`「${s.title}」をマイリストに追加しました`);
  };

  const setTab = (v: View) => {
    setView(v);
  };
  const onTabKey = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === view);
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!n) return;
    e.preventDefault();
    const next = TABS[(i + n + TABS.length) % TABS.length].id;
    setTab(next);
    requestAnimationFrame(() => document.getElementById(`tab-${next}`)?.focus());
  };

  return (
    <div class="app">
      {incoming && (
        <section class="card incoming" aria-labelledby="in-h" data-testid="incoming">
          <h2 id="in-h">共有されたリストを受け取りました</h2>
          <p>
            「{incoming.title}」（{incoming.items.length} 項目・{incoming.items.filter((i) => i.done).length} 項目チェック済み）
          </p>
          <div class="btn-row">
            <button type="button" class="btn primary" data-testid="import" onClick={() => importShared(incoming)}>
              マイリストに追加して開く
            </button>
            <button type="button" class="btn" onClick={() => setIncoming(null)}>
              閉じる
            </button>
          </div>
        </section>
      )}
      <div class="tabs" role="tablist" aria-label="画面の切り替え">
        {TABS.map((t) => (
          <button
            type="button"
            role="tab"
            key={t.id}
            id={`tab-${t.id}`}
            aria-selected={view === t.id}
            aria-controls="panel"
            tabIndex={view === t.id ? 0 : -1}
            class="tab"
            onClick={() => setTab(t.id)}
            onKeyDown={onTabKey}
          >
            <span aria-hidden="true">{t.icon}</span>
            <span class="tab-label">{t.label}</span>
            {t.id === 'mine' && store.lists.length > 0 && <span class="tab-badge">{store.lists.length}</span>}
          </button>
        ))}
      </div>
      <div id="panel" role="tabpanel" aria-labelledby={`tab-${view}`}>
        {view === 'make' && (
          <MakeView
            pick={pick}
            setPick={setPick}
            myTemplates={store.myTemplates}
            current={current}
            today={today}
            defaultCondOf={(t) => defaultCond(t, today)}
            onCreate={onCreate}
            onCreateMine={onCreateMine}
            onRebuild={onRebuild}
          />
        )}
        {view === 'check' &&
          (current ? (
            <CheckView
              list={current}
              settings={store.settings}
              today={today}
              setSettings={(p) => setStore((s) => ({ ...s, settings: { ...s.settings, ...p } }))}
              update={updateList}
              onToggleStar={onToggleStar}
              onDeleteItem={onDeleteItem}
              onAction={onAction}
            />
          ) : (
            <section class="card">
              <p>チェック中のリストはありません。</p>
              <button type="button" class="btn primary" onClick={() => setView('make')}>
                テンプレートから作る
              </button>
            </section>
          ))}
        {view === 'mine' && (
          <MineView
            store={store}
            onOpen={(l) => {
              setStore((s) => ({ ...s, current: l.id }));
              setView('check');
            }}
            onDup={(l) => {
              addList(duplicateList(l, now()));
              notify('複製しました（チェックは外れています）');
            }}
            onDelete={deleteList}
            onUseTpl={onCreateMine}
            onDeleteTpl={(m) => {
              const snapshot = store;
              setStore((s) => ({ ...s, myTemplates: s.myTemplates.filter((x) => x.id !== m.id) }));
              notify(`「${m.name}」を削除しました`, () => setStore(snapshot));
            }}
            onForget={(f) => setStore((s) => ({ ...s, forgot: toggleForgot(s.forgot, f.name, f.tpl, f.cat, false) }))}
            onTheme={(theme) => setStore((s) => ({ ...s, settings: { ...s.settings, theme } }))}
            onClearAll={() => setDialog({ kind: 'clear' })}
          />
        )}
      </div>
      <AdSlot />

      {dialog?.kind === 'share' && current && <ShareDialog list={current} onClose={() => setDialog(null)} notify={(t) => notify(t)} />}
      {dialog?.kind === 'rename' && current && (
        <NameDialog
          title="リストの名前"
          label="名前"
          initial={current.title}
          submit="変える"
          onClose={() => setDialog(null)}
          onSubmit={(v) => {
            updateList((l) => ({ ...l, title: v }));
            setDialog(null);
          }}
        />
      )}
      {dialog?.kind === 'saveTpl' && current && (
        <NameDialog
          title="自分のテンプレートに保存"
          label="テンプレートの名前"
          initial={current.title}
          submit="保存"
          onClose={() => setDialog(null)}
          onSubmit={(name) => {
            const m: MyTemplate = { id: newId('t'), name, kind: current.kind, cats: current.cats, items: current.items.map(({ done: _d, ...rest }) => rest), created: now() };
            setStore((s) => ({ ...s, myTemplates: [...s.myTemplates.filter((x) => x.name !== name), m] }));
            setDialog(null);
            notify(`「${name}」を自分のテンプレートに保存しました。「つくる」から使えます`);
          }}
        />
      )}
      {dialog?.kind === 'clear' && (
        <Modal title="この端末のデータをすべて消す" onClose={() => setDialog(null)}>
          <p>リスト・自分のテンプレート・毎回忘れる物の印・設定をすべて消します。元に戻せません。</p>
          <div class="btn-row">
            <button
              type="button"
              class="btn danger"
              data-testid="confirm-clear"
              onClick={() => {
                setStore(emptyStore());
                setDialog(null);
                setView('make');
                notify('すべて消しました');
              }}
            >
              すべて消す
            </button>
            <button type="button" class="btn" data-autofocus onClick={() => setDialog(null)}>
              やめる
            </button>
          </div>
        </Modal>
      )}

      <div class="toast-area" aria-live="polite" role="status">
        {toast && (
          <div class="toast">
            <span>{toast.text}</span>
            {toast.undo && (
              <button
                type="button"
                class="toast-btn"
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
    </div>
  );
}
