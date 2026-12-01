import { useMemo, useState } from 'preact/hooks';
import { KEEP_GUIDE, KEEP_NOTE, KEEP_RULES } from '../data/guides.ts';
import { addDays } from '../core/menu.ts';
import { normalizeName } from '../core/shopping.ts';
import { daysLeft, newId, sortStock } from '../core/store.ts';
import type { Stock } from '../core/types.ts';
import { useApp } from './ctx.ts';

const PLACE: Record<Stock['place'], string> = { fridge: '冷蔵', freezer: '冷凍', pantry: '常温' };

export function leftText(d: number | null): { text: string; cls: string } {
  if (d === null) return { text: '期限なし', cls: '' };
  if (d < 0) return { text: `${-d} 日過ぎ`, cls: 'over' };
  if (d === 0) return { text: '今日まで', cls: 'today' };
  if (d <= 2) return { text: `あと ${d} 日`, cls: 'soon' };
  return { text: `あと ${d} 日`, cls: '' };
}

export function FridgeView() {
  const { store, set, recipes, openRecipe, notify, today } = useApp();
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const [date, setDate] = useState(addDays(today, 3));
  const [place, setPlace] = useState<Stock['place']>('fridge');
  const list = sortStock(store.stock);
  const soon = list.filter((s) => {
    const d = daysLeft(s.date, today);
    return d !== null && d <= 3;
  });
  const ideas = useMemo(() => {
    const names = soon.map((s) => normalizeName(s.name));
    if (!names.length) return [];
    return recipes
      .map((r) => ({ r, hit: r.ings.filter(([n]) => names.some((x) => normalizeName(n).includes(x) || x.includes(normalizeName(n)))).length }))
      .filter((x) => x.hit > 0)
      .sort((a, b) => b.hit - a.hit || a.r.time - b.r.time)
      .slice(0, 6);
  }, [soon.map((s) => s.name).join('|'), recipes]);

  const add = (e: Event) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    set((s) => ({ ...s, stock: [...s.stock, { id: newId('s'), name: n.slice(0, 40), qty: qty.trim().slice(0, 20), date, place }] }));
    setName('');
    setQty('');
  };
  const remove = (st: Stock) => {
    const prev = store.stock;
    set((s) => ({ ...s, stock: s.stock.filter((x) => x.id !== st.id) }));
    notify(`「${st.name}」を使い切りました`, () => set((s) => ({ ...s, stock: prev })));
  };

  return (
    <section aria-labelledby="fridge-h" class="panel">
      <h2 id="fridge-h" class="panel-h">
        冷蔵庫の在庫メモ
      </h2>
      <form class="stock-form" onSubmit={add}>
        <div class="field grow">
          <label for="stock-name">食品</label>
          <input id="stock-name" data-testid="stock-name" value={name} placeholder="例: 牛乳・鶏もも肉・作り置きのきんぴら" onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <div class="field">
          <label for="stock-qty">量</label>
          <input id="stock-qty" value={qty} placeholder="例: 1本" onInput={(e) => setQty((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <div class="field">
          <label for="stock-date">期限（賞味・消費）</label>
          <input id="stock-date" data-testid="stock-date" type="date" value={date} onChange={(e) => setDate((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <div class="field">
          <label for="stock-place">場所</label>
          <select id="stock-place" value={place} onChange={(e) => setPlace((e.currentTarget as HTMLSelectElement).value as Stock['place'])}>
            {(Object.keys(PLACE) as Stock['place'][]).map((p) => (
              <option value={p} key={p}>
                {PLACE[p]}
              </option>
            ))}
          </select>
        </div>
        <div class="quick-dates" role="group" aria-label="期限をすぐ入れる">
          {[0, 1, 3, 7].map((n) => (
            <button type="button" class="tag" key={n} onClick={() => setDate(addDays(today, n))}>
              {n === 0 ? '今日' : `${n}日後`}
            </button>
          ))}
        </div>
        <button type="submit" class="btn primary" data-testid="stock-add">
          追加
        </button>
      </form>
      {list.length ? (
        <ul class="stock-list" data-testid="stock-list">
          {list.map((s) => {
            const l = leftText(daysLeft(s.date, today));
            return (
              <li key={s.id} class={`stock ${l.cls}`} data-stock={s.name}>
                <span class="stock-place">{PLACE[s.place]}</span>
                <span class="stock-name">
                  {s.name}
                  {s.qty && <span class="stock-qty"> {s.qty}</span>}
                </span>
                <span class={`stock-left ${l.cls}`}>{l.text}</span>
                <button type="button" class="link-btn" onClick={() => remove(s)} aria-label={`${s.name}を使い切った`}>
                  使い切った
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p class="empty">冷蔵庫にある物と期限を入れると、期限の近い順に並びます。買い物リストでは在庫にある物を除けます。</p>
      )}
      {ideas.length > 0 && (
        <div class="ideas">
          <h3 class="small-h">期限の近い物を使うレシピ</h3>
          <ul class="tag-list">
            {ideas.map(({ r }) => (
              <li key={r.id}>
                <button type="button" class="tag" onClick={() => openRecipe(r.id)}>
                  {r.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <details class="keep-guide" data-testid="keep-guide">
        <summary>作り置きの保存日数の目安</summary>
        <p class="caution">{KEEP_NOTE}</p>
        <div class="quick-wrap" role="region" aria-labelledby="keep-cap" tabindex={0}>
          <table class="quick">
            <caption id="keep-cap">作り置きの保存の目安（家庭の冷蔵庫・冷凍庫）</caption>
            <thead>
              <tr>
                <th scope="col">料理</th>
                <th scope="col">冷蔵</th>
                <th scope="col">冷凍</th>
              </tr>
            </thead>
            <tbody>
              {KEEP_GUIDE.map((k) => (
                <tr key={k.kind}>
                  <th scope="row">{k.kind}</th>
                  <td>{k.fridge}</td>
                  <td>{k.freezer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul class="rules">
          {KEEP_RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
