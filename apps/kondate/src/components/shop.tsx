import { useMemo, useState } from 'preact/hooks';
import { AISLES, AISLE_ORDER, aisleOf } from '../data/aisles.ts';
import { dishesForShopping } from '../core/menu.ts';
import { inStock, normalizeName, shareText, shoppingFromRecipes, sortByAisle, type ShopItem } from '../core/shopping.ts';
import { newId } from '../core/store.ts';
import { useApp } from './ctx.ts';
import { Stepper, copyText, printSheet } from './ui.tsx';

export type ShopView = { items: ShopItem[]; hidden: ShopItem[]; stocked: ShopItem[]; have: ShopItem[] };

/** 画面と印刷で同じ買い物リストを使う */
export function useShopping(): ShopView {
  const { store, recipes } = useApp();
  return useMemo(() => {
    const base = store.week ? shoppingFromRecipes(dishesForShopping(recipes, store.week), store.servings) : [];
    const extras: ShopItem[] = store.extras.map((e) => ({ key: `+${e.id}`, name: e.name, amount: e.amount, aisle: aisleOf(normalizeName(e.name)), from: ['自分で追加'], seasoning: false }));
    const all = sortByAisle([...base, ...extras], AISLE_ORDER);
    const stockNames = store.stock.map((s) => s.name);
    const items: ShopItem[] = [];
    const hidden: ShopItem[] = [];
    const stocked: ShopItem[] = [];
    const have: ShopItem[] = [];
    for (const i of all) {
      if (store.have.includes(i.key)) have.push(i);
      else if (store.settings.hideSeasoning && i.seasoning) hidden.push(i);
      else if (store.settings.useStock && !i.key.startsWith('+') && inStock(i.name, stockNames)) stocked.push(i);
      else items.push(i);
    }
    return { items, hidden, stocked, have };
  }, [store.week, store.servings, store.extras, store.have, store.stock, store.settings.hideSeasoning, store.settings.useStock, recipes]);
}

export function ShopView() {
  const { store, set, notify, go } = useApp();
  const v = useShopping();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const checked = new Set(store.checked);
  const done = v.items.filter((i) => checked.has(i.key)).length;

  const toggle = (key: string) => set((s) => ({ ...s, checked: s.checked.includes(key) ? s.checked.filter((k) => k !== key) : [...s.checked, key] }));
  const markHave = (i: ShopItem) => {
    set((s) => ({ ...s, have: [...s.have.filter((k) => k !== i.key), i.key] }));
    notify(`「${i.name}」を家にある物にしました`, () => set((s) => ({ ...s, have: s.have.filter((k) => k !== i.key) })));
  };
  const unHave = (key: string) => set((s) => ({ ...s, have: s.have.filter((k) => k !== key) }));
  const removeExtra = (key: string) => set((s) => ({ ...s, extras: s.extras.filter((e) => `+${e.id}` !== key), checked: s.checked.filter((k) => k !== key) }));
  const setting = (p: Partial<typeof store.settings>) => set((s) => ({ ...s, settings: { ...s.settings, ...p } }));

  const groups = AISLES.map((a) => ({ ...a, items: v.items.filter((i) => i.aisle === a.id) })).filter((g) => g.items.length);
  const text = () => shareText(`買い物リスト（${store.servings} 人分）`, groups.map((g) => ({ name: g.name, items: g.items.map((i) => ({ name: i.name, amount: i.amount, checked: checked.has(i.key) })) })));
  const share = async () => {
    const t = text();
    if (navigator.share) {
      try {
        await navigator.share({ text: t });
        return;
      } catch {
        /* キャンセルなど。コピーにする */
      }
    }
    notify((await copyText(t)) ? '買い物リストをテキストでコピーしました。LINE やメモに貼れます' : 'コピーできませんでした');
  };

  return (
    <section aria-labelledby="shop-h" class="panel">
      <h2 id="shop-h" class="panel-h">
        買い物リスト
      </h2>
      {!store.week && (
        <div class="empty">
          <p>献立を作ると、材料を合計した買い物リストが自動でできます。自分で足した物だけのリストとしても使えます。</p>
          <button type="button" class="btn primary" onClick={() => go('menu')}>
            献立を作る
          </button>
        </div>
      )}
      <div class="field-row">
        <Stepper id="shop-servings" label="人数" value={store.servings} min={1} max={12} unit="人分" onChange={(n) => set((s) => ({ ...s, servings: n }))} />
        <div class="checks">
          <label class="check">
            <input type="checkbox" data-testid="hide-seasoning" checked={store.settings.hideSeasoning} onChange={(e) => setting({ hideSeasoning: (e.currentTarget as HTMLInputElement).checked })} />
            調味料は家にある物として除く
          </label>
          <label class="check">
            <input type="checkbox" checked={store.settings.useStock} onChange={(e) => setting({ useStock: (e.currentTarget as HTMLInputElement).checked })} />
            冷蔵庫の在庫にある物を除く
          </label>
        </div>
      </div>
      {v.items.length > 0 && (
        <p class="progress" aria-live="polite" data-testid="shop-progress">
          {v.items.length} 品中 <strong>{done}</strong> 品を買いました
        </p>
      )}
      <div class="shop" data-testid="shop-list">
        {groups.map((g) => (
          <section class="aisle" key={g.id} aria-labelledby={`aisle-${g.id}`}>
            <h3 id={`aisle-${g.id}`}>
              <span aria-hidden="true">{g.icon}</span> {g.name}
            </h3>
            <ul>
              {g.items.map((i) => (
                <li key={i.key} class={`shop-item ${checked.has(i.key) ? 'done' : ''}`} data-item={i.name}>
                  <label class="shop-main">
                    <input type="checkbox" checked={checked.has(i.key)} onChange={() => toggle(i.key)} />
                    <span class="shop-name">{i.name}</span>
                    <span class="shop-amt">{i.amount}</span>
                  </label>
                  {i.key.startsWith('+') ? (
                    <button type="button" class="icon-btn small" aria-label={`${i.name}を削除`} onClick={() => removeExtra(i.key)}>
                      ✕
                    </button>
                  ) : (
                    <button type="button" class="link-btn" aria-label={`${i.name}は家にある`} onClick={() => markHave(i)}>
                      家にある
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <form
        class="add-row"
        onSubmit={(e) => {
          e.preventDefault();
          const n = name.trim();
          if (!n) return;
          set((s) => ({ ...s, extras: [...s.extras, { id: newId('e'), name: n.slice(0, 40), amount: amount.trim().slice(0, 20) }] }));
          setName('');
          setAmount('');
        }}
      >
        <div class="field grow">
          <label for="extra-name">買う物を足す</label>
          <input id="extra-name" value={name} placeholder="例: 牛乳・パン・洗剤" onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <div class="field">
          <label for="extra-amt">数・量</label>
          <input id="extra-amt" value={amount} placeholder="例: 1本" onInput={(e) => setAmount((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <button type="submit" class="btn">
          追加
        </button>
      </form>
      {(v.hidden.length > 0 || v.stocked.length > 0 || v.have.length > 0) && (
        <details class="excluded">
          <summary>
            除いている物（調味料 {v.hidden.length}・在庫 {v.stocked.length}・家にある {v.have.length}）
          </summary>
          {v.have.length > 0 && (
            <>
              <h3 class="small-h">家にある物（押すとリストに戻します）</h3>
              <ul class="tag-list">
                {v.have.map((i) => (
                  <li key={i.key}>
                    <button type="button" class="tag" onClick={() => unHave(i.key)} aria-label={`${i.name}をリストに戻す`}>
                      {i.name} ↩
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {v.stocked.length > 0 && (
            <p>
              <strong>冷蔵庫の在庫にある物:</strong> {v.stocked.map((i) => `${i.name}（${i.amount}）`).join('、')}
            </p>
          )}
          {v.hidden.length > 0 && (
            <p>
              <strong>調味料:</strong> {v.hidden.map((i) => `${i.name}（${i.amount}）`).join('、')}
            </p>
          )}
        </details>
      )}
      <div class="actions">
        <button type="button" class="btn primary" data-testid="shop-share" onClick={share}>
          📤 共有・コピー
        </button>
        <button type="button" class="btn" onClick={() => printSheet('shop')}>
          🖨 印刷
        </button>
        <button type="button" class="btn" disabled={!store.checked.length} onClick={() => set((s) => ({ ...s, checked: [] }))}>
          チェックを全部外す
        </button>
      </div>
      <p class="note">同じ材料は単位をそろえて合計します（大さじ・小さじは大さじ・小さじで、g は g で）。作り置きの副菜は 1 回分だけ数えます。分量は目安なので、パックの大きさに合わせて買ってください。</p>
    </section>
  );
}

export function PrintShop() {
  const { store } = useApp();
  const v = useShopping();
  const all = v.items;
  if (!all.length) return null;
  return (
    <div class="print-sheet print-shop" data-kind="shop" aria-hidden="true">
      <h2>買い物リスト（{store.servings} 人分）</h2>
      <div class="print-cols">
        {AISLES.map((a) => {
          const xs = all.filter((i) => i.aisle === a.id);
          return xs.length ? (
            <div class="print-cat" key={a.id}>
              <h3>{a.name}</h3>
              <ul>
                {xs.map((i) => (
                  <li key={i.key}>
                    □ {i.name}
                    {i.amount && <span> {i.amount}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ) : null;
        })}
      </div>
    </div>
  );
}
