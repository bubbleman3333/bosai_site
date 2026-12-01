import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { Home } from './components/Home.tsx';
import { GroupView } from './components/GroupView.tsx';
import { ExpenseForm } from './components/ExpenseForm.tsx';
import { ImportDialog } from './components/ImportDialog.tsx';
import { ProDialog, type ProReason } from './components/ProDialog.tsx';
import { decodeGroup, payloadFromHash } from './lib/share.ts';
import { loadGroups, saveGroups } from './lib/storage.ts';
import { canCreateGroup, isPro } from './lib/plan.ts';
import { touch } from './lib/group.ts';
import { applyRecurring } from './lib/recurring.ts';
import { today } from './lib/id.ts';
import type { Group } from './lib/types.ts';
import { parseRoute, routeToSearch, type Route } from './route.ts';

export type Actions = {
  nav: (r: Route, opts?: { replace?: boolean }) => void;
  /** undo を渡すと、トーストに「元に戻す」を出す */
  updateGroup: (g: Group, undo?: string) => void;
  addGroup: (g: Group) => boolean;
  deleteGroup: (id: string, undo?: string) => void;
  setAllGroups: (gs: Group[]) => void;
  toast: (msg: string) => void;
  openPro: (reason: ProReason) => void;
};

type Toast = { text: string; undo?: Group[] };

/** 起動時に、定期支出のまだ追加していない分を追加する */
function initialGroups(): { groups: Group[]; added: number } {
  const t = today();
  let added = 0;
  const groups = loadGroups().map((g) => {
    const next = applyRecurring(g, t);
    added += next.expenses.length - g.expenses.length;
    return next === g ? g : touch(next);
  });
  return { groups, added };
}

export function App() {
  const [init] = useState(initialGroups);
  const [groups, setGroups] = useState<Group[]>(init.groups);
  const [route, setRoute] = useState<Route>(() => parseRoute(location.search));
  const [incoming, setIncoming] = useState<Group | null>(null);
  const [importError, setImportError] = useState('');
  const [pro, setPro] = useState<ProReason | null>(null);
  const [toastState, setToast] = useState<Toast | null>(init.added ? { text: `定期支出を ${init.added} 件追加しました` } : null);
  const setMessage = (text: string) => setToast(text ? { text } : null);
  const [saveOk, setSaveOk] = useState(true);
  const proUser = useMemo(() => isPro(), []);

  useEffect(() => setSaveOk(saveGroups(groups)), [groups]);

  useEffect(() => {
    const onPop = () => setRoute(parseRoute(location.search));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // 共有 URL（#import=…）から開いたとき
  useEffect(() => {
    const check = () => {
      const payload = payloadFromHash(location.hash);
      if (!payload) return;
      decodeGroup(payload)
        .then((g) => {
          setImportError('');
          setIncoming(g);
        })
        .catch((e: Error) => setImportError(e.message))
        .finally(() => history.replaceState(null, '', location.pathname + location.search));
    };
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('in-group', route.view !== 'home');
  }, [route.view]);

  useEffect(() => {
    if (!toastState) return;
    const t = setTimeout(() => setToast(null), toastState.undo ? 7000 : 3200);
    return () => clearTimeout(t);
  }, [toastState]);

  const nav = useCallback((r: Route, opts?: { replace?: boolean }) => {
    const url = location.pathname + routeToSearch(r);
    if (opts?.replace) history.replaceState(null, '', url);
    else history.pushState(null, '', url);
    setRoute(r);
    window.scrollTo(0, 0);
  }, []);

  const actions: Actions = {
    nav,
    updateGroup: (g, undo) => {
      if (undo) setToast({ text: undo, undo: groups });
      setGroups((gs) => gs.map((x) => (x.id === g.id ? touch(g) : x)));
    },
    addGroup: (g) => {
      if (!canCreateGroup(groups.length, proUser)) {
        setPro('groups');
        return false;
      }
      setGroups((gs) => [g, ...gs]);
      return true;
    },
    deleteGroup: (id, undo) => {
      if (undo) setToast({ text: undo, undo: groups });
      setGroups((gs) => gs.filter((x) => x.id !== id));
    },
    setAllGroups: setGroups,
    toast: setMessage,
    openPro: setPro,
  };

  const group = route.view === 'home' ? undefined : groups.find((g) => g.id === route.groupId);

  let body;
  if (route.view === 'home') {
    body = <Home groups={groups} pro={proUser} actions={actions} />;
  } else if (!group) {
    body = (
      <section class="card notfound">
        <h2>グループが見つかりません</h2>
        <p>この端末には、このグループが保存されていません。共有 URL から開き直すか、トップから選んでください。</p>
        <button type="button" class="btn" onClick={() => nav({ view: 'home' })}>
          グループ一覧へ
        </button>
      </section>
    );
  } else if (route.view === 'expense') {
    body = <ExpenseForm key={route.expenseId} group={group} expenseId={route.expenseId} actions={actions} />;
  } else {
    body = <GroupView group={group} tab={route.tab} pro={proUser} actions={actions} />;
  }

  return (
    <>
      {!saveOk && (
        <p class="banner warn" role="alert">
          この端末に保存できませんでした（プライベートブラウズや容量不足の可能性）。ページを閉じると記録が消えます。
        </p>
      )}
      {importError && (
        <div class="banner warn" role="alert">
          <p>{importError}</p>
          <button type="button" class="btn small ghost" onClick={() => setImportError('')}>
            閉じる
          </button>
        </div>
      )}
      {body}
      {incoming && (
        <ImportDialog
          incoming={incoming}
          groups={groups}
          pro={proUser}
          onClose={() => setIncoming(null)}
          onImport={(raw, mode) => {
            const g = applyRecurring(raw, today());
            setGroups((gs) => (mode === 'replace' ? gs.map((x) => (x.id === g.id ? { ...g, createdAt: x.createdAt } : x)) : [g, ...gs]));
            setIncoming(null);
            setMessage(`「${g.name}」を取り込みました`);
            nav({ view: 'group', groupId: g.id, tab: 'settle' }, { replace: true });
          }}
          onPro={() => {
            setIncoming(null);
            setPro('groups');
          }}
        />
      )}
      {pro && <ProDialog reason={pro} onClose={() => setPro(null)} />}
      <div class="toast" role="status" aria-live="polite">
        {toastState && (
          <p>
            <span>{toastState.text}</span>
            {toastState.undo && (
              <button
                type="button"
                class="toast-undo"
                onClick={() => {
                  setGroups(toastState.undo!);
                  setToast({ text: '元に戻しました' });
                }}
              >
                元に戻す
              </button>
            )}
          </p>
        )}
      </div>
    </>
  );
}
