import { useState } from 'preact/hooks';
import { shortLabel } from '../core/date.ts';
import { PAY_LABEL } from '../core/defaults.ts';
import { evalExpr, yen } from '../core/money.ts';
import type { Entry } from '../core/types.ts';
import { useApp } from './ctx.ts';
import { Modal, PayPicker, catLabel } from './ui.tsx';

/** 記録の修正・削除 */
export function EntryEdit(props: { entry: Entry; onClose: () => void }) {
  const { book, updateBook, toast } = useApp();
  const [e, setE] = useState<Entry>({ ...props.entry });
  const [amount, setAmount] = useState(String(props.entry.amount));
  const cats = book.categories.filter((c) => c.kind === e.kind && (!c.hidden || c.id === e.cat));
  const v = evalExpr(amount);
  const save = () => {
    if (!v) return;
    const next = { ...e, amount: v, cardId: e.pay === 'card' ? (e.cardId ?? book.cards[0]?.id) : undefined };
    if (!next.cardId) delete next.cardId;
    updateBook((b) => ({ ...b, entries: b.entries.map((x) => (x.id === e.id ? next : x)) }));
    toast('記録を直しました');
    props.onClose();
  };
  const remove = () => {
    const old = props.entry;
    updateBook((b) => ({ ...b, entries: b.entries.filter((x) => x.id !== old.id) }));
    toast(`${shortLabel(old.date)} ${yen(old.amount)} を削除しました`, { label: '元に戻す', run: () => updateBook((b) => ({ ...b, entries: [...b.entries, old] })) });
    props.onClose();
  };
  return (
    <Modal title="記録を直す" onClose={props.onClose}>
      <form
        class="form"
        onSubmit={(ev) => {
          ev.preventDefault();
          save();
        }}
      >
        <div class="seg" role="radiogroup" aria-label="種類">
          {(['expense', 'income'] as const).map((k) => (
            <button
              type="button"
              role="radio"
              aria-checked={e.kind === k}
              class={e.kind === k ? 'on' : ''}
              key={k}
              onClick={() => setE({ ...e, kind: k, cat: book.categories.find((c) => c.kind === k && !c.hidden)!.id })}
            >
              {k === 'expense' ? '支出' : '収入'}
            </button>
          ))}
        </div>
        <div class="field">
          <label for="ed-amount">金額（円）</label>
          <input id="ed-amount" data-autofocus inputMode="decimal" value={amount} onInput={(x) => setAmount((x.currentTarget as HTMLInputElement).value)} aria-invalid={!v} aria-describedby="ed-amount-hint" />
          <p class="hint" id="ed-amount-hint">
            {v ? yen(v) : '金額を入れてください（300+450 のような式も使えます）'}
          </p>
        </div>
        <div class="field">
          <label for="ed-date">日付</label>
          <input id="ed-date" type="date" value={e.date} required onInput={(x) => (x.currentTarget as HTMLInputElement).value && setE({ ...e, date: (x.currentTarget as HTMLInputElement).value })} />
        </div>
        <div class="field">
          <label for="ed-cat">カテゴリ</label>
          <select id="ed-cat" value={e.cat} onChange={(x) => setE({ ...e, cat: (x.currentTarget as HTMLSelectElement).value })}>
            {cats.map((c) => (
              <option value={c.id} key={c.id}>
                {catLabel(c)}
              </option>
            ))}
            {!cats.some((c) => c.id === e.cat) && <option value={e.cat}>{catLabel(undefined)}</option>}
          </select>
        </div>
        <fieldset class="field">
          <legend>支払方法</legend>
          <PayPicker value={e.pay} onChange={(p) => setE({ ...e, pay: p })} name="ed-pay" />
        </fieldset>
        {e.pay === 'card' && book.cards.length > 0 && (
          <div class="field">
            <label for="ed-card">カード</label>
            <select id="ed-card" value={e.cardId ?? book.cards[0].id} onChange={(x) => setE({ ...e, cardId: (x.currentTarget as HTMLSelectElement).value })}>
              {book.cards.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div class="field">
          <label for="ed-memo">メモ</label>
          <input id="ed-memo" value={e.memo} maxLength={100} onInput={(x) => setE({ ...e, memo: (x.currentTarget as HTMLInputElement).value })} />
        </div>
        {e.recurId && <p class="hint">定期の自動追加で入った記録です（{PAY_LABEL[e.pay]}）。</p>}
        <div class="row-actions">
          <button type="submit" class="btn primary" disabled={!v}>
            保存
          </button>
          <button type="button" class="btn danger" onClick={remove}>
            削除
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function EntryRow(props: { e: Entry; onEdit: (e: Entry) => void; showDate?: boolean }) {
  const { book } = useApp();
  const c = book.categories.find((x) => x.id === props.e.cat);
  const card = props.e.cardId ? book.cards.find((k) => k.id === props.e.cardId) : undefined;
  return (
    <li class={`entry ${props.e.kind}`}>
      <button type="button" class="entry-btn" onClick={() => props.onEdit(props.e)}>
        <span class="entry-icon" aria-hidden="true">
          {c?.icon ?? '❔'}
        </span>
        <span class="entry-main">
          <span class="entry-cat">
            {props.showDate && <span class="entry-date">{shortLabel(props.e.date)}</span>}
            {c?.name ?? '（削除したカテゴリ）'}
            {props.e.recurId && <span class="tag">定期</span>}
            {props.e.src === 'csv' && <span class="tag">CSV</span>}
          </span>
          <span class="entry-sub">
            {PAY_LABEL[props.e.pay]}
            {card ? `（${card.name}）` : ''}
            {props.e.memo ? ` ・ ${props.e.memo}` : ''}
          </span>
        </span>
        <span class="entry-amt">
          {props.e.kind === 'income' ? '+' : ''}
          {yen(props.e.amount)}
        </span>
      </button>
    </li>
  );
}
