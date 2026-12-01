/**
 * 画面のまとめ役。
 * - クエリ（?v=…）で幹事の画面を切り替える
 * - #e=… はイベント（参加者の回答画面）、#a=… は回答（幹事の端末で開くと取り込み）
 * データはすべて端末内（localStorage）。外部へは送らない。
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { decodeAnswer, decodeEvent, parseHash } from './lib/codec.ts';
import { demoRecord } from './lib/demo.ts';
import { applyEdit, attendanceFromDecided, duplicateRecord, newRecord } from './lib/event.ts';
import { KEYS, FREE_LIMIT, applyTheme, getItem, getTheme, isPro, loadEvents, loadMine, saveEvents, saveMine, setItem, type Theme } from './lib/storage.ts';
import { mergeAnswers, type MergeResult } from './lib/tally.ts';
import type { Answer, EventDef, EventRecord, MyAnswer } from './lib/types.ts';
import { appsRootFrom } from './retention/core.ts';
import { TABS, parseRoute, routeToSearch, type Route, type Tab } from './route.ts';
import { EventForm } from './components/EventForm.tsx';
import { Home, ProDialog } from './components/Home.tsx';
import { Organizer } from './components/Organizer.tsx';
import { Participant } from './components/Participant.tsx';
import { Dialog, Toaster, toast } from './components/ui.tsx';

const EMAIL = import.meta.env.VITE_CONTACT_EMAIL ?? '';
const APPS_ROOT = appsRootFrom(import.meta.env.BASE_URL);

type HashState =
  | { kind: 'none' }
  | { kind: 'loading' }
  | { kind: 'event'; def: EventDef }
  | { kind: 'orphan'; answer: Answer }
  | { kind: 'error'; message: string; what: 'event' | 'answer' };

export function App({ pageTpl }: { pageTpl?: string }) {
  const [events, setEvents] = useState<EventRecord[]>(() => loadEvents());
  const [mine, setMine] = useState<MyAnswer[]>(() => loadMine());
  const [route, setRoute] = useState<Route>(() => parseRoute(location.search));
  const [hash, setHash] = useState<HashState>(() => (parseHash(location.hash) ? { kind: 'loading' } : { kind: 'none' }));
  const [lastMerge, setLastMerge] = useState<MergeResult | null>(null);
  const [guide, setGuide] = useState(() => getItem(KEYS.guide) !== '1');
  const [theme, setThemeState] = useState<Theme>(getTheme);
  const [help, setHelp] = useState(false);
  const [limit, setLimit] = useState(false);
  const pro = useMemo(isPro, []);

  const persist = (list: EventRecord[]) => {
    setEvents(list);
    if (!saveEvents(list)) toast('この端末に保存できませんでした（容量不足やプライベートモードの可能性）');
  };
  const upsert = (rec: EventRecord) => persist([...events.filter((e) => e.def.id !== rec.def.id), { ...rec, updatedAt: Date.now() }]);
  const find = (id: string) => events.find((e) => e.def.id === id);

  const go = (r: Route, replace = false) => {
    const url = `${location.pathname}${routeToSearch(r)}`;
    if (replace) history.replaceState(null, '', url);
    else history.pushState(null, '', url);
    setRoute(r);
    setHash({ kind: 'none' });
    setLastMerge(null);
    window.scrollTo({ top: 0 });
  };

  // #e= / #a= を読む
  const readHash = async (list: EventRecord[]) => {
    const h = parseHash(location.hash);
    if (!h) {
      setHash({ kind: 'none' });
      return;
    }
    setHash({ kind: 'loading' });
    if (h.type === 'event') {
      try {
        setHash({ kind: 'event', def: await decodeEvent(h.code) });
      } catch (e) {
        setHash({ kind: 'error', what: 'event', message: (e as Error).message });
      }
      return;
    }
    let a: Answer;
    try {
      a = await decodeAnswer(h.code);
    } catch (e) {
      setHash({ kind: 'error', what: 'answer', message: (e as Error).message });
      return;
    }
    const rec = list.find((e) => e.def.id === a.eventId);
    if (!rec) {
      setHash({ kind: 'orphan', answer: a });
      return;
    }
    const r = mergeAnswers(rec.answers, [a], rec.def, rec.versions);
    const next = list.map((e) => (e.def.id === rec.def.id ? { ...rec, answers: r.answers, updatedAt: Date.now() } : e));
    setEvents(next);
    saveEvents(next);
    const route: Route = { view: 'event', id: rec.def.id, tab: 'import' };
    history.replaceState(null, '', `${location.pathname}${routeToSearch(route)}`);
    setRoute(route);
    setHash({ kind: 'none' });
    setLastMerge(r);
    toast(r.added.length ? `${a.name} さんの回答を追加しました` : r.updated.length ? `${a.name} さんの回答を更新しました` : `${a.name} さんの回答: ${r.skipped[0]?.reason ?? '変更なし'}`);
  };

  useEffect(() => {
    readHash(events);
    const onPop = () => {
      setRoute(parseRoute(location.search));
      readHash(loadEvents());
    };
    const onHash = () => readHash(loadEvents());
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  // 本文（説明）はホームのときだけ見せる。作業中の画面は集中できるように
  const view = hash.kind !== 'none' ? 'answer' : route.view;
  useEffect(() => {
    document.body.dataset.view = view;
  }, [view]);

  // キーボード操作（リスナーは 1 回だけ登録し、最新の状態は ref から読む）
  const keyState = useRef({ route, hash, pageTpl, go, startNew: (_?: string) => {} });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { route, hash, pageTpl, go, startNew } = keyState.current;
      const t = e.target as HTMLElement;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
      if (e.altKey && /^[1-5]$/.test(e.key) && route.view === 'event' && hash.kind === 'none') {
        e.preventDefault();
        go({ ...route, tab: TABS[Number(e.key) - 1] }, true);
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '?') {
        e.preventDefault();
        setHelp(true);
      } else if ((e.key === 'n' || e.key === 'N') && route.view === 'home' && hash.kind === 'none') {
        e.preventDefault();
        startNew(pageTpl);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const canAdd = () => {
    if (pro || events.length < FREE_LIMIT) return true;
    setLimit(true);
    return false;
  };
  const startNew = (tpl?: string) => {
    if (canAdd()) go({ view: 'new', tpl });
  };
  keyState.current = { route, hash, pageTpl, go, startNew };
  const closeGuide = () => {
    setGuide(false);
    setItem(KEYS.guide, '1');
  };
  const demo = () => {
    if (!canAdd()) return;
    closeGuide();
    const r = demoRecord();
    persist([...events, r]);
    go({ view: 'event', id: r.def.id, tab: 'tally' });
    toast('サンプルのイベントを作りました');
  };

  const saveMyAnswer = (def: EventDef, a: Answer) => {
    const list = [...mine.filter((m) => m.def.id !== def.id), { def, answer: a, savedAt: Date.now() }];
    setMine(list);
    saveMine(list);
    setItem(KEYS.lastName, a.name);
  };

  let body;
  if (hash.kind === 'loading') body = <p class="card muted">読み込んでいます…</p>;
  else if (hash.kind === 'error')
    body = (
      <section class="card" role="alert">
        <h2 class="view-h">{hash.what === 'event' ? 'イベントの URL を読み込めませんでした' : '回答を読み込めませんでした'}</h2>
        <p>{hash.message}。LINE などで URL が途中で切れていないか確かめて、幹事さん（参加者さん）にもう一度送ってもらってください。</p>
        <button type="button" class="btn" onClick={() => go({ view: 'home' })}>
          ホームへ
        </button>
      </section>
    );
  else if (hash.kind === 'orphan')
    body = (
      <section class="card">
        <h2 class="view-h">この端末にはないイベントへの回答です</h2>
        <p>
          <strong>{hash.answer.name}</strong> さんの回答です。イベントを作った幹事の端末（ブラウザ）で開くと取り込めます。幹事さんに、この URL か回答コードを送ってください。
        </p>
        <button type="button" class="btn" onClick={() => go({ view: 'home' })}>
          ホームへ
        </button>
      </section>
    );
  else if (hash.kind === 'event') {
    const def = hash.def;
    const owner = find(def.id);
    body = (
      <Participant
        key={def.id}
        def={def}
        mine={mine.find((m) => m.def.id === def.id)}
        lastName={getItem(KEYS.lastName) ?? ''}
        isOwner={!!owner}
        onOpenOwner={() => go({ view: 'event', id: def.id, tab: 'share' })}
        onAnswered={(a) => saveMyAnswer(def, a)}
        onImportOwn={(a) => owner && upsert({ ...owner, answers: mergeAnswers(owner.answers, [a], owner.def, owner.versions).answers })}
      />
    );
  } else if (route.view === 'new' || route.view === 'edit') {
    const rec = route.view === 'edit' ? find(route.id) : undefined;
    body =
      route.view === 'edit' && !rec ? (
        <NotFound onHome={() => go({ view: 'home' })} />
      ) : (
        <EventForm
          record={rec}
          tpl={route.view === 'new' ? (route.tpl ?? pageTpl) : undefined}
          onCancel={() => (rec ? go({ view: 'event', id: rec.def.id, tab: 'share' }) : go({ view: 'home' }))}
          onSave={(def, invitees) => {
            if (rec) {
              upsert({ ...applyEdit(rec, def), invitees });
              go({ view: 'event', id: def.id, tab: 'share' }, true);
              toast('保存しました');
            } else {
              if (!canAdd()) return;
              upsert({ ...newRecord(def), invitees });
              go({ view: 'event', id: def.id, tab: 'share' }, true);
              toast('イベントを作りました。URL を参加者に送りましょう');
            }
          }}
        />
      );
  } else if (route.view === 'event') {
    const rec = find(route.id);
    body = !rec ? (
      <NotFound onHome={() => go({ view: 'home' })} />
    ) : (
      <Organizer
        rec={rec}
        tab={route.tab}
        appsRoot={APPS_ROOT}
        lastMerge={lastMerge}
        onTab={(t: Tab) => go({ ...route, tab: t }, true)}
        onChange={upsert}
        onEdit={() => go({ view: 'edit', id: rec.def.id })}
        onDuplicate={() => {
          if (!canAdd()) return;
          const d = duplicateRecord(rec);
          persist([...events, d]);
          go({ view: 'edit', id: d.def.id });
          toast('複製しました。候補日などを直して保存してください');
        }}
        onDelete={() => {
          persist(events.filter((e) => e.def.id !== rec.def.id));
          go({ view: 'home' });
          toast('イベントを削除しました');
        }}
        onAttendance={() => {
          if (!canAdd()) return;
          const a = attendanceFromDecided(rec);
          if (!a) return;
          persist([...events, a]);
          go({ view: 'event', id: a.def.id, tab: 'share' });
          toast('出欠確認を作りました。URL を送りましょう');
        }}
      />
    );
  } else if (route.view === 'mine') {
    const m = mine.find((x) => x.def.id === route.id);
    body = !m ? (
      <NotFound onHome={() => go({ view: 'home' })} />
    ) : (
      <Participant
        key={m.def.id}
        def={m.def}
        mine={m}
        lastName={m.answer.name}
        isOwner={!!find(m.def.id)}
        onOpenOwner={() => go({ view: 'event', id: m.def.id, tab: 'share' })}
        onAnswered={(a) => saveMyAnswer(m.def, a)}
        onImportOwn={(a) => {
          const o = find(m.def.id);
          if (o) upsert({ ...o, answers: mergeAnswers(o.answers, [a], o.def, o.versions).answers });
        }}
      />
    );
  } else {
    body = (
      <Home
        events={events}
        mine={mine}
        pro={pro}
        tpl={pageTpl}
        guide={guide}
        theme={theme}
        email={EMAIL}
        onTheme={(t) => {
          applyTheme(t);
          setThemeState(t);
        }}
        onCloseGuide={closeGuide}
        onNew={startNew}
        onDemo={demo}
        onOpen={(id) => go({ view: 'event', id, tab: 'share' })}
        onOpenMine={(id) => go({ view: 'mine', id })}
        onDeleteMine={(id) => {
          const list = mine.filter((m) => m.def.id !== id);
          setMine(list);
          saveMine(list);
        }}
        onHelp={() => setHelp(true)}
      />
    );
  }

  return (
    <>
      {view !== 'home' && (
        <nav class="back-bar" aria-label="画面の移動">
          <button type="button" class="link-btn" onClick={() => go({ view: 'home' })}>
            ‹ ホーム（イベント一覧）
          </button>
        </nav>
      )}
      {body}
      <Toaster />
      <Dialog open={help} onClose={() => setHelp(false)} title="キーボード操作">
        <dl class="keys">
          <div>
            <dt>
              <kbd>N</kbd>
            </dt>
            <dd>イベントを作る（ホームで）</dd>
          </div>
          <div>
            <dt>
              <kbd>Alt</kbd> + <kbd>1</kbd>〜<kbd>5</kbd>
            </dt>
            <dd>幹事の画面のタブ（共有・取り込み・集計・参加者・決定）</dd>
          </div>
          <div>
            <dt>
              <kbd>←</kbd> <kbd>→</kbd>
            </dt>
            <dd>タブの移動（タブにフォーカスがあるとき）</dd>
          </div>
          <div>
            <dt>
              <kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd> / <kbd>PageUp</kbd> <kbd>PageDown</kbd>
            </dt>
            <dd>カレンダーの日付・月の移動（Enter で候補に追加）</dd>
          </div>
          <div>
            <dt>
              <kbd>?</kbd>
            </dt>
            <dd>この一覧</dd>
          </div>
        </dl>
      </Dialog>
      <ProDialog open={limit} onClose={() => setLimit(false)} email={EMAIL} limitHit />
    </>
  );
}

function NotFound({ onHome }: { onHome: () => void }) {
  return (
    <section class="card">
      <h2 class="view-h">イベントが見つかりません</h2>
      <p>この端末には保存されていないか、削除されたイベントです。</p>
      <button type="button" class="btn" onClick={onHome}>
        ホームへ
      </button>
    </section>
  );
}

