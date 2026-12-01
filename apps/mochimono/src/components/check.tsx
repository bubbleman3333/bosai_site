import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { condText, progress, qtyLabel } from '../core/build.ts';
import { dueState, dueText, mdw } from '../core/dates.ts';
import type { Item, List, SortMode, Store } from '../core/types.ts';
import { tplById } from '../data/templates.ts';
import { Modal, ProgressBar, Stepper } from './ui.tsx';

type Props = {
  list: List;
  settings: Store['settings'];
  today: string;
  setSettings: (p: Partial<Store['settings']>) => void;
  update: (fn: (l: List) => List) => void;
  onToggleStar: (item: Item) => void;
  onDeleteItem: (item: Item) => void;
  onAction: (a: 'share' | 'print' | 'ics' | 'saveTpl' | 'dup' | 'reset' | 'conds' | 'rename' | 'delete') => void;
};

const SORT_LABEL: Record<SortMode, string> = { manual: 'カテゴリ順', undone: '未チェックを上に', name: '名前順', due: '期限の順' };

function DueTag(props: { item: Item; base?: string; today: string }) {
  const d = dueState(props.item, props.base, props.today);
  if (!d) return props.item.due !== undefined ? <span class="due">{dueText(props.item.due)}</span> : null;
  const left = d.state === 'done' ? '' : d.left < 0 ? `・${-d.left}日過ぎています` : d.left === 0 ? '・今日まで' : `・あと${d.left}日`;
  return <span class={`due due-${d.state}`}>{`${mdw(d.date)}まで${left}`}</span>;
}

/** 1 項目 */
function Row(props: { item: Item; list: List; today: string; onToggle: () => void; onStar: () => void; onEdit: () => void }) {
  const { item } = props;
  const q = qtyLabel(item);
  const cid = `it-${item.id}`;
  return (
    <li class={`item ${item.done ? 'done' : ''} ${item.star ? 'starred' : ''}`} data-item={item.name}>
      <label class="item-main" for={cid}>
        <input id={cid} type="checkbox" class="item-check" checked={item.done} onChange={props.onToggle} />
        <span class="box" aria-hidden="true" />
        <span class="item-text">
          <span class="item-name">{item.name}</span>
          {q && <span class="qty-tag">{q}</span>}
          {(item.due !== undefined || item.note) && (
            <span class="item-sub">
              {item.due !== undefined && <DueTag item={item} base={props.list.date} today={props.today} />}
              {item.note && <span class="note">{item.note}</span>}
            </span>
          )}
        </span>
      </label>
      <button type="button" class="star-btn" aria-pressed={!!item.star} aria-label={`${item.name}を毎回忘れる物にする`} title="毎回忘れる物" onClick={props.onStar}>
        {item.star ? '★' : '☆'}
      </button>
      <button type="button" class="more-btn" aria-label={`${item.name}を編集`} onClick={props.onEdit}>
        ⋯
      </button>
    </li>
  );
}

/** 項目の編集（名前・数量・単位・カテゴリ・メモ・期限・並び・削除） */
function ItemEditor(props: { item: Item; list: List; onClose: () => void; onSave: (it: Item) => void; onMove: (dir: -1 | 1) => void; onDelete: () => void }) {
  const [it, setIt] = useState<Item>({ ...props.item });
  const set = (p: Partial<Item>) => setIt((x) => ({ ...x, ...p }));
  return (
    <Modal title="項目を編集" onClose={props.onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!it.name.trim()) return;
          props.onSave({ ...it, name: it.name.trim().slice(0, 80), unit: it.unit.trim().slice(0, 8) });
        }}
      >
        <div class="field">
          <label for="ed-name">名前</label>
          <input id="ed-name" data-autofocus value={it.name} maxLength={80} required onInput={(e) => set({ name: (e.currentTarget as HTMLInputElement).value })} />
        </div>
        <div class="cond-grid">
          <Stepper id="ed-qty" label="数量" value={it.qty} min={1} max={999} onChange={(qty) => set({ qty })} />
          <div class="field">
            <label for="ed-unit">単位</label>
            <input id="ed-unit" value={it.unit} maxLength={8} placeholder="枚・本 など" onInput={(e) => set({ unit: (e.currentTarget as HTMLInputElement).value })} />
          </div>
        </div>
        <div class="field">
          <label for="ed-cat">カテゴリ</label>
          <select id="ed-cat" value={it.cat} onChange={(e) => set({ cat: (e.currentTarget as HTMLSelectElement).value })}>
            {props.list.cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {props.list.kind === 'todo' && (
          <div class="field">
            <label for="ed-due">基準日の何日前まで（あとは −）</label>
            <input id="ed-due" type="number" inputMode="numeric" min={-365} max={3650} value={it.due ?? ''} onInput={(e) => {
              const v = (e.currentTarget as HTMLInputElement).value;
              set({ due: v === '' ? undefined : Math.round(Number(v)) });
            }} />
          </div>
        )}
        <div class="field">
          <label for="ed-note">メモ</label>
          <input id="ed-note" value={it.note ?? ''} maxLength={200} onInput={(e) => set({ note: (e.currentTarget as HTMLInputElement).value || undefined })} />
        </div>
        <div class="btn-row">
          <button type="submit" class="btn primary">
            保存
          </button>
          <button type="button" class="btn" onClick={() => props.onMove(-1)}>
            ↑ 上へ
          </button>
          <button type="button" class="btn" onClick={() => props.onMove(1)}>
            ↓ 下へ
          </button>
          <button type="button" class="btn danger" data-testid="delete-item" onClick={props.onDelete}>
            削除
          </button>
        </div>
      </form>
    </Modal>
  );
}

function sortItems(items: Item[], mode: SortMode): Item[] {
  if (mode === 'undone') return [...items].sort((a, b) => Number(a.done) - Number(b.done));
  if (mode === 'name') return [...items].sort((a, b) => a.name.localeCompare(b.name, 'ja'));
  if (mode === 'due') return [...items].sort((a, b) => (b.due ?? -9999) - (a.due ?? -9999));
  return items;
}

/** 印刷用（画面には出さない） */
export function PrintSheet(props: { list: List }) {
  const { list } = props;
  const t = tplById(list.tpl);
  return (
    <div class="print-sheet" aria-hidden="true">
      <h2>{list.title}</h2>
      <p class="print-meta">
        {t && list.cond ? condText(t, list.cond) : ''}
        {list.date ? `　${list.kind === 'todo' ? (t?.dateLabel ?? '基準日') : ''} ${mdw(list.date)}` : ''}
      </p>
      <div class="print-cols">
        {list.cats.map((c) => {
          const mine = list.items.filter((i) => i.cat === c.id);
          if (!mine.length) return null;
          return (
            <section key={c.id} class="print-cat">
              <h3>{c.name}</h3>
              <ul>
                {mine.map((i) => (
                  <li key={i.id}>
                    <span class="pbox">{i.done ? '☑' : '☐'}</span> {i.name}
                    {qtyLabel(i) && ` ×${qtyLabel(i)}`}
                    {list.date && i.due !== undefined && <span class="pdue">（{mdw(dueStateDate(list.date, i.due))}まで）</span>}
                    {i.star && ' ★'}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {t?.sources?.length ? <p class="print-src">出典: {t.sources.map((s) => s.label).join(' ／ ')}</p> : null}
      <p class="print-foot">Mochimono（もちもの） 持ち物・やることのチェックリスト</p>
    </div>
  );
}
const dueStateDate = (base: string, due: number) => dueState({ due, done: false }, base, base)!.date;

export function CheckView(props: Props) {
  const { list, settings } = props;
  const [editing, setEditing] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState(list.cats[0]?.id ?? '');
  const addRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const tpl = tplById(list.tpl);
  const p = progress(list.items);
  const sort: SortMode = settings.sort === 'due' && list.kind !== 'todo' ? 'manual' : settings.sort;
  const visible = useMemo(() => list.items.filter((i) => !settings.hideDone || !i.done), [list.items, settings.hideDone]);
  const editItem = list.items.find((i) => i.id === editing);

  useEffect(() => {
    if (!list.cats.some((c) => c.id === newCat)) setNewCat(list.cats[0]?.id ?? '');
  }, [list.id]);

  // キーボード: N で追加、H で未チェックだけ、↑↓ で項目を移動
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal')) return;
      const tgt = e.target as HTMLElement;
      const typing = tgt.matches('input:not([type=checkbox]):not([type=radio]),textarea,select');
      if (!typing && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        addRef.current?.focus();
      } else if (!typing && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        props.setSettings({ hideDone: !settings.hideDone });
      } else if (tgt.classList.contains('item-check') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        const all = [...(rootRef.current?.querySelectorAll<HTMLInputElement>('.item-check') ?? [])];
        const i = all.indexOf(tgt as HTMLInputElement);
        all[Math.min(all.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [settings.hideDone]);

  const toggle = (id: string) => props.update((l) => ({ ...l, items: l.items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) }));
  const move = (id: string, dir: -1 | 1) =>
    props.update((l) => {
      const it = l.items.find((i) => i.id === id)!;
      const same = l.items.filter((i) => i.cat === it.cat);
      const k = same.indexOf(it);
      const other = same[k + dir];
      if (!other) return l;
      const items = [...l.items];
      const a = items.indexOf(it);
      const b = items.indexOf(other);
      [items[a], items[b]] = [items[b], items[a]];
      return { ...l, items };
    });
  const add = (e: Event) => {
    e.preventDefault();
    const name = newName.trim().slice(0, 80);
    if (!name) return;
    const m = /^(.*?)\s*[×x*]\s*(\d{1,3})\s*(\S{0,4})$/.exec(name);
    const item: Item = { id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name: m ? m[1] : name, cat: newCat || list.cats[0].id, qty: m ? Number(m[2]) : 1, unit: m ? m[3] : '', done: false };
    props.update((l) => ({ ...l, items: [...l.items, item] }));
    setNewName('');
    addRef.current?.focus();
  };

  const groups = sort === 'due' ? [{ id: '_all', name: '期限の順', items: sortItems(visible, 'due') }] : list.cats.map((c) => ({ id: c.id, name: c.name, items: sortItems(visible.filter((i) => i.cat === c.id), sort) }));
  const catProgress = (id: string) => progress(list.items.filter((i) => i.cat === id));

  return (
    <div class="check" ref={rootRef}>
      <section class="card list-head" aria-labelledby="list-title">
        <div class="list-title-row">
          <h2 id="list-title" class="list-title">
            {tpl?.emoji ?? '📝'} {list.title}
          </h2>
          <button type="button" class="link-btn" onClick={() => props.onAction('rename')}>
            名前を変える
          </button>
        </div>
        {tpl && list.cond && (
          <p class="cond-line">
            {condText(tpl, list.cond)}
            <button type="button" class="link-btn" data-testid="change-cond" onClick={() => props.onAction('conds')}>
              条件を変える
            </button>
          </p>
        )}
        {list.kind === 'todo' && (
          <div class="field inline">
            <label for="list-date">{tpl?.dateLabel ?? '基準日'}</label>
            <input
              id="list-date"
              type="date"
              value={list.date ?? ''}
              onChange={(e) => {
                const v = (e.currentTarget as HTMLInputElement).value;
                props.update((l) => ({ ...l, date: v || undefined, ...(l.cond ? { cond: { ...l.cond, date: v || undefined } } : {}) }));
              }}
            />
          </div>
        )}
        <div class="progress-row">
          <ProgressBar done={p.done} total={p.total} label="進み具合" />
          <p class="progress-text" data-testid="progress" aria-live="polite">
            <strong>{p.done}</strong> / {p.total}（{p.pct}%）
          </p>
        </div>
        {p.total > 0 && p.done === p.total && (
          <p class="complete" role="status">
            🎉 全部チェックしました。次も使えるように「自分のテンプレートに保存」や「複製」がおすすめです。
          </p>
        )}
        {tpl?.caution && <p class="caution small">{tpl.caution}</p>}
      </section>

      <div class="toolbar" role="toolbar" aria-label="表示の切り替え">
        <label class="switch">
          <input type="checkbox" data-testid="hide-done" checked={settings.hideDone} onChange={(e) => props.setSettings({ hideDone: (e.currentTarget as HTMLInputElement).checked })} />
          <span>未チェックだけ</span>
        </label>
        <label class="sort">
          <span class="sr-only">並べ替え</span>
          <select data-testid="sort" value={sort} aria-label="並べ替え" onChange={(e) => props.setSettings({ sort: (e.currentTarget as HTMLSelectElement).value as SortMode })}>
            {(Object.keys(SORT_LABEL) as SortMode[])
              .filter((m) => m !== 'due' || list.kind === 'todo')
              .map((m) => (
                <option key={m} value={m}>
                  {SORT_LABEL[m]}
                </option>
              ))}
          </select>
        </label>
      </div>

      <div class="groups" data-testid="items">
        {groups.map((g) => {
          if (g.id === '_all' ? !g.items.length : !list.items.some((i) => i.cat === g.id)) return null;
          const cp = g.id === '_all' ? null : catProgress(g.id);
          return (
            <section key={g.id} class="group" aria-labelledby={`g-${g.id}`}>
              <h3 id={`g-${g.id}`} class="group-h">
                <span>{g.name}</span>
                {cp && (
                  <span class={`group-count ${cp.done === cp.total ? 'all' : ''}`}>
                    {cp.done}/{cp.total}
                    {cp.done === cp.total ? ' ✓' : ''}
                  </span>
                )}
              </h3>
              {g.items.length ? (
                <ul class="items">
                  {g.items.map((i) => (
                    <Row key={i.id} item={i} list={list} today={props.today} onToggle={() => toggle(i.id)} onStar={() => props.onToggleStar(i)} onEdit={() => setEditing(i.id)} />
                  ))}
                </ul>
              ) : (
                <p class="muted small group-empty">このカテゴリはすべてチェック済み</p>
              )}
            </section>
          );
        })}
        {settings.hideDone && visible.length === 0 && p.total > 0 && <p class="empty">未チェックの項目はありません。</p>}
      </div>

      <form class="add-form card" onSubmit={add} aria-labelledby="add-h">
        <h3 id="add-h" class="add-h">
          項目を追加
        </h3>
        <div class="add-row">
          <label for="add-name" class="sr-only">
            追加する項目の名前
          </label>
          <input id="add-name" ref={addRef} value={newName} maxLength={80} placeholder="例: 日傘 ×2本" enterKeyHint="done" autoComplete="off" onInput={(e) => setNewName((e.currentTarget as HTMLInputElement).value)} />
          <label for="add-cat" class="sr-only">
            カテゴリ
          </label>
          <select id="add-cat" value={newCat} onChange={(e) => setNewCat((e.currentTarget as HTMLSelectElement).value)}>
            {list.cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button type="submit" class="btn primary" data-testid="add">
            追加
          </button>
        </div>
        <p class="muted small">「名前 ×数 単位」で数量も入ります。パソコンでは N で追加、H で未チェックだけ、↑↓ で項目を移動。</p>
      </form>

      <section class="card actions" aria-labelledby="act-h">
        <h3 id="act-h" class="add-h">共有・保存</h3>
        <div class="action-grid">
          <button type="button" class="act" data-testid="share" onClick={() => props.onAction('share')}>
            <span aria-hidden="true">🔗</span>共有・LINE
          </button>
          <button type="button" class="act" data-testid="print" onClick={() => props.onAction('print')}>
            <span aria-hidden="true">🖨️</span>印刷
          </button>
          {list.kind === 'todo' && (
            <button type="button" class="act" data-testid="ics" onClick={() => props.onAction('ics')}>
              <span aria-hidden="true">📅</span>カレンダーに追加
            </button>
          )}
          <button type="button" class="act" data-testid="save-tpl" onClick={() => props.onAction('saveTpl')}>
            <span aria-hidden="true">⭐</span>自分のテンプレートに保存
          </button>
          <button type="button" class="act" data-testid="dup" onClick={() => props.onAction('dup')}>
            <span aria-hidden="true">📄</span>複製（次の旅行に）
          </button>
          <button type="button" class="act" data-testid="reset" onClick={() => props.onAction('reset')}>
            <span aria-hidden="true">↺</span>チェックを全部外す
          </button>
          <button type="button" class="act danger" data-testid="delete-list" onClick={() => props.onAction('delete')}>
            <span aria-hidden="true">🗑</span>このリストを削除
          </button>
        </div>
      </section>

      <div class="bottom-bar" aria-label="すばやい操作">
        <span class="bb-progress" aria-hidden="true">
          {p.done}/{p.total}
        </span>
        <button type="button" class="btn small-btn" aria-pressed={settings.hideDone} onClick={() => props.setSettings({ hideDone: !settings.hideDone })}>
          未チェックだけ
        </button>
        <button type="button" class="btn primary small-btn" onClick={() => {
          addRef.current?.focus();
          addRef.current?.scrollIntoView({ block: 'center' });
        }}>
          ＋ 追加
        </button>
      </div>

      {editItem && (
        <ItemEditor
          item={editItem}
          list={list}
          onClose={() => setEditing(null)}
          onSave={(it) => {
            props.update((l) => ({ ...l, items: l.items.map((x) => (x.id === it.id ? it : x)) }));
            setEditing(null);
          }}
          onMove={(dir) => move(editItem.id, dir)}
          onDelete={() => {
            setEditing(null);
            props.onDeleteItem(editItem);
          }}
        />
      )}
      <PrintSheet list={list} />
    </div>
  );
}
