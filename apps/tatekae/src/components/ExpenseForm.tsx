import { useMemo, useRef, useState } from 'preact/hooks';
import type { Actions } from '../app.tsx';
import { decimalsOf, formatMoney, isExpression, parseAmountInput, toInputString } from '../lib/money.ts';
import { CATEGORIES, guessCategory } from '../lib/categories.ts';
import { recentAmounts, recentMemos } from '../lib/stats.ts';
import { recurringFrom } from '../lib/recurring.ts';
import { nameOf, validateExpense } from '../lib/settle.ts';
import { newId, today } from '../lib/id.ts';
import type { Expense, Group, Split } from '../lib/types.ts';
import { sharesFor } from './GroupView.tsx';

type Mode = Split['mode'];
const MODES: Array<{ v: Mode; label: string }> = [
  { v: 'equal', label: '均等' },
  { v: 'amount', label: '金額指定' },
  { v: 'ratio', label: '比率指定' },
];

export function ExpenseForm({ group, expenseId, actions }: { group: Group; expenseId: string; actions: Actions }) {
  const existing = group.expenses.find((e) => e.id === expenseId);
  const isNew = !existing;
  const lastPayer = group.expenses[group.expenses.length - 1]?.payerId;
  const init = existing;

  const [memo, setMemo] = useState(init?.memo ?? '');
  const [currency, setCurrency] = useState(init?.currency ?? group.base);
  const [amountStr, setAmountStr] = useState(init ? toInputString(init.amount, init.currency) : '');
  const [payerId, setPayerId] = useState(init?.payerId ?? lastPayer ?? group.members[0]?.id ?? '');
  const [date, setDate] = useState(init?.date ?? today());
  const [mode, setMode] = useState<Mode>(init?.split.mode ?? 'equal');
  const [selected, setSelected] = useState<string[]>(
    init?.split.mode === 'equal' ? init.split.memberIds : init ? Object.keys(init.split.mode === 'amount' ? init.split.shares : init.split.weights) : group.members.map((m) => m.id),
  );
  const [amounts, setAmounts] = useState<Record<string, string>>(
    init?.split.mode === 'amount' ? Object.fromEntries(Object.entries(init.split.shares).map(([k, v]) => [k, toInputString(v, init.currency)])) : {},
  );
  const [weights, setWeights] = useState<Record<string, string>>(
    init?.split.mode === 'ratio' ? Object.fromEntries(Object.entries(init.split.weights).map(([k, v]) => [k, String(v)])) : {},
  );
  // 既存の比率指定で書かれていない人は 0（対象外）、新規は 1
  const defaultW = init?.split.mode === 'ratio' ? '0' : '1';
  const [remainder, setRemainder] = useState<string>(init?.remainder ?? '');
  const [category, setCategory] = useState<string>(init?.category ?? '');
  const [repeat, setRepeat] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const amountRef = useRef<HTMLInputElement>(null);
  const errRef = useRef<HTMLDivElement>(null);

  const amount = parseAmountInput(amountStr, currency);
  const memos = useMemo(() => recentMemos(group, 6), [group]);
  const amountsRecent = useMemo(() => recentAmounts(group, currency, 4), [group, currency]);
  const effectiveCategory = category || guessCategory(memo);
  const appendOp = (op: string) => {
    setAmountStr((s) => (s && !/[+\-×÷]$/.test(s) ? s + op : s));
    amountRef.current?.focus();
  };
  const currencies = [group.base, ...group.currencies.map((c) => c.code)];

  const split: Split = useMemo(() => {
    if (mode === 'equal') return { mode, memberIds: group.members.map((m) => m.id).filter((id) => selected.includes(id)) };
    if (mode === 'amount') {
      const shares: Record<string, number> = {};
      for (const m of group.members) {
        const s = (amounts[m.id] ?? '').trim();
        if (!s) continue;
        const v = parseAmountInput(s, currency);
        shares[m.id] = v ?? Number.NaN;
      }
      return { mode, shares };
    }
    const ws: Record<string, number> = {};
    for (const m of group.members) {
      const s = (weights[m.id] ?? defaultW).trim();
      ws[m.id] = s === '' ? 0 : Number(s.replace(/[０-９．]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0)));
    }
    return { mode, weights: ws };
  }, [mode, selected, amounts, weights, currency, group.members, defaultW]);

  const expense: Expense = {
    id: existing?.id ?? newId('e'),
    payerId,
    amount: amount ?? 0,
    currency,
    memo: memo.trim(),
    date,
    split,
    ...(remainder ? { remainder } : {}),
    ...(effectiveCategory ? { category: effectiveCategory } : {}),
    ...(existing?.recurringId ? { recurringId: existing.recurringId } : {}),
  };
  const preview = amount ? sharesFor(expense, group) : null;
  const amountSum = mode === 'amount' ? Object.values(split.mode === 'amount' ? split.shares : {}).reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0) : 0;

  const save = (e: Event) => {
    e.preventDefault();
    const errs = amount === null ? ['金額を正しく入力してください' + (decimalsOf(currency) === 0 ? '（小数は使えません）' : '')] : [];
    for (const x of validateExpense(expense, group)) if (!errs.includes(x) && !(amount === null && x.startsWith('金額'))) errs.push(x);
    setErrors(errs);
    if (errs.length) {
      requestAnimationFrame(() => errRef.current?.focus());
      return;
    }
    const expenses = existing ? group.expenses.map((x) => (x.id === existing.id ? expense : x)) : [...group.expenses, expense];
    const recurring = isNew && repeat ? [...(group.recurring ?? []), recurringFrom(expense)] : group.recurring;
    const saved = isNew && repeat ? { ...expense, recurringId: recurring![recurring!.length - 1].id } : expense;
    actions.updateGroup(
      { ...group, expenses: isNew && repeat ? [...group.expenses, saved] : expenses, ...(recurring ? { recurring } : {}) },
      isNew ? (repeat ? '立替を記録しました（毎月くり返します）' : '立替を記録しました') : '立替を更新しました',
    );
    actions.nav({ view: 'group', groupId: group.id, tab: 'records' }, { replace: true });
  };

  const remove = () => {
    if (!existing) return;
    actions.updateGroup({ ...group, expenses: group.expenses.filter((x) => x.id !== existing.id) }, '立替を削除しました');
    actions.nav({ view: 'group', groupId: group.id, tab: 'records' }, { replace: true });
  };

  const back = () => actions.nav({ view: 'group', groupId: group.id, tab: 'records' }, { replace: true });

  return (
    <section class="expense-form" aria-labelledby="ef-h">
      <div class="group-head">
        <a
          class="back"
          href={`${location.pathname}?g=${group.id}`}
          onClick={(e) => {
            e.preventDefault();
            back();
          }}
        >
          ‹ {group.name}
        </a>
        <h1 id="ef-h" class="group-title">
          {isNew ? '立替を記録' : '立替を編集'}
        </h1>
      </div>
      <form class="card" onSubmit={save} noValidate>
        <fieldset class="field">
          <legend>カテゴリ</legend>
          <div class="cat-chips">
            {CATEGORIES.map((c) => (
              <label key={c.id} class="cat-chip">
                <input
                  type="radio"
                  name="category"
                  value={c.id}
                  checked={effectiveCategory === c.id}
                  onChange={() => {
                    setCategory(c.id);
                    if (!memo.trim()) setMemo(c.label);
                  }}
                />
                <span>
                  <span class="cat-emoji" aria-hidden="true">
                    {c.icon}
                  </span>
                  {c.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div class="field">
          <label for="ef-memo">なにに払った？</label>
          <input id="ef-memo" list="memo-suggest" value={memo} maxLength={60} placeholder="例: 夕食、タクシー、ホテル" onInput={(e) => setMemo(e.currentTarget.value)} />
          <datalist id="memo-suggest">
            {memos.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          {memos.length > 0 && (
            <div class="chips small" role="group" aria-label="最近のメモ">
              {memos.slice(0, 4).map((m) => (
                <button type="button" class="chip" key={m} onClick={() => setMemo(m)}>
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>

        <div class="field">
          <label for="ef-amount">金額</label>
          <div class="amount-row">
            <input
              id="ef-amount"
              ref={amountRef}
              class="amount-input"
              inputMode="decimal"
              aria-describedby="ef-amount-help"
              autoComplete="off"
              value={amountStr}
              placeholder="0"
              onInput={(e) => setAmountStr(e.currentTarget.value)}
            />
            {currencies.length > 1 ? (
              <select aria-label="通貨" value={currency} onChange={(e) => setCurrency(e.currentTarget.value)}>
                {currencies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            ) : (
              <span class="unit-label">{currency === 'JPY' ? '円' : currency}</span>
            )}
          </div>
          <div class="calc-keys" role="group" aria-label="計算キー">
            {[
              ['+', 'たす'],
              ['-', 'ひく'],
              ['×', 'かける'],
              ['÷', 'わる'],
            ].map(([op, label]) => (
              <button type="button" key={op} class="calc-key" aria-label={label} onClick={() => appendOp(op)}>
                {op === '-' ? '−' : op}
              </button>
            ))}
            <button type="button" class="calc-key wide" aria-label="消す" onClick={() => setAmountStr('')}>
              C
            </button>
          </div>
          <p id="ef-amount-help" class="hint">
            {isExpression(amountStr) ? (
              amount !== null ? (
                <strong class="calc-result">= {formatMoney(amount, currency)}</strong>
              ) : (
                '計算式を確認してください'
              )
            ) : (
              '「1200+800」のような計算式も使えます'
            )}
          </p>
          {amountsRecent.length > 0 && !amountStr && (
            <div class="chips small" role="group" aria-label="最近の金額">
              {amountsRecent.map((a) => (
                <button type="button" class="chip" key={a} onClick={() => setAmountStr(toInputString(a, currency))}>
                  {formatMoney(a, currency)}
                </button>
              ))}
            </div>
          )}
          {amount !== null && currency !== group.base && preview && (
            <p class="hint">≈ {formatMoney(preview.reduce((s, x) => s + x.amount, 0), group.base)}（設定のレートで換算）</p>
          )}
        </div>

        <fieldset class="field">
          <legend>立て替えた人</legend>
          <div class="chips">
            {group.members.map((m) => (
              <label key={m.id} class="chip-radio">
                <input type="radio" name="payer" value={m.id} checked={payerId === m.id} onChange={() => setPayerId(m.id)} />
                <span>{m.name}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div class="field">
          <label for="ef-date">日付</label>
          <input id="ef-date" type="date" value={date} onInput={(e) => setDate(e.currentTarget.value)} />
        </div>

        <fieldset class="field">
          <legend>割り方</legend>
          <div class="segmented">
            {MODES.map((m) => (
              <label key={m.v}>
                <input type="radio" name="mode" value={m.v} checked={mode === m.v} onChange={() => setMode(m.v)} />
                <span>{m.label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {mode === 'equal' && (
          <fieldset class="field">
            <legend>だれの分？</legend>
            <div class="chips">
              {group.members.map((m) => (
                <label key={m.id} class="chip-check">
                  <input
                    type="checkbox"
                    checked={selected.includes(m.id)}
                    onChange={(e) => {
                      const on = e.currentTarget.checked;
                      setSelected((s) => (on ? [...s, m.id] : s.filter((x) => x !== m.id)));
                    }}
                  />
                  <span>{m.name}</span>
                </label>
              ))}
            </div>
            <div class="mini-actions">
              <button type="button" class="link-btn" onClick={() => setSelected(group.members.map((m) => m.id))}>
                全員
              </button>
              <button type="button" class="link-btn" onClick={() => setSelected([])}>
                全員はずす
              </button>
            </div>
          </fieldset>
        )}

        {mode === 'amount' && (
          <fieldset class="field">
            <legend>各自の金額（{currency}）</legend>
            <ul class="split-inputs">
              {group.members.map((m) => (
                <li key={m.id}>
                  <label for={`amt-${m.id}`}>
                    {m.name}
                    <span class="sr-only"> の金額</span>
                  </label>
                  <input
                    id={`amt-${m.id}`}
                    inputMode={decimalsOf(currency) ? 'decimal' : 'numeric'}
                    placeholder="0"
                    value={amounts[m.id] ?? ''}
                    onInput={(e) => {
                      const v = e.currentTarget.value;
                      setAmounts((a) => ({ ...a, [m.id]: v }));
                    }}
                  />
                </li>
              ))}
            </ul>
            {amount !== null && (
              <p class={`remain ${amountSum === amount ? 'ok' : 'ng'}`} aria-live="polite">
                {amountSum === amount ? '合計が総額と一致しています' : amountSum < amount ? `あと ${formatMoney(amount - amountSum, currency)} 足りません` : `${formatMoney(amountSum - amount, currency)} 多すぎます`}
              </p>
            )}
          </fieldset>
        )}

        {mode === 'ratio' && (
          <fieldset class="field">
            <legend>比率（0 の人は対象外）</legend>
            <ul class="split-inputs">
              {group.members.map((m) => (
                <li key={m.id}>
                  <label for={`w-${m.id}`}>
                    {m.name}
                    <span class="sr-only"> の比率</span>
                  </label>
                  <input
                    id={`w-${m.id}`}
                    inputMode="decimal"
                    value={weights[m.id] ?? defaultW}
                    onInput={(e) => {
                      const v = e.currentTarget.value;
                      setWeights((w) => ({ ...w, [m.id]: v }));
                    }}
                  />
                </li>
              ))}
            </ul>
          </fieldset>
        )}

        {mode !== 'amount' && (
          <div class="field">
            <label for="ef-rem">端数を負担する人</label>
            <select id="ef-rem" value={remainder} onChange={(e) => setRemainder(e.currentTarget.value)}>
              <option value="">グループの設定どおり</option>
              <option value="payer">立て替えた人</option>
              <option value="auto">自動（なるべく均等）</option>
              {group.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {isNew && (
          <div class="field">
            <label class="check-row">
              <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.currentTarget.checked)} />
              <span>毎月くり返す（家賃・サブスクなど。毎月この日に自動で追加）</span>
            </label>
          </div>
        )}

        {preview && preview.length > 0 && (
          <div class="preview" aria-live="polite">
            <p class="preview-h">負担の内訳（{group.base === 'JPY' ? '円' : group.base}）</p>
            <ul>
              {preview.map((p) => (
                <li key={p.id}>
                  <span>{nameOf(group.members, p.id)}</span>
                  <span class="num">{formatMoney(p.amount, group.base)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div ref={errRef} tabIndex={-1} class="errors" role={errors.length ? 'alert' : undefined}>
          {errors.length > 0 && (
            <ul>
              {errors.map((x) => (
                <li key={x} class="error">
                  {x}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div class="actions sticky">
          <button type="submit" class="btn primary">
            {isNew ? '記録する' : '更新する'}
          </button>
          <button type="button" class="btn ghost" onClick={back}>
            やめる
          </button>
          {!isNew && (
            <button type="button" class="btn danger ghost" onClick={remove}>
              削除
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
