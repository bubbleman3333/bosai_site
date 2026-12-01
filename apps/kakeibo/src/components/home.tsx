import { useEffect, useMemo, useState } from 'preact/hooks';
import { addDays, periodOf, shiftPeriod, shortLabel } from '../core/date.ts';
import { PAY_LABEL } from '../core/defaults.ts';
import { BADGES, nudge, streak } from '../core/habit.ts';
import { evalExpr, hasOp, num, pressKey, yen } from '../core/money.ts';
import { newId } from '../core/recurring.ts';
import { budgetSummary, catOrder, frequent, lastManual, type BudgetSummary } from '../core/stats.ts';
import type { Entry, Kind, PayMethod } from '../core/types.ts';
import { useApp } from './ctx.ts';
import { EntryEdit, EntryRow } from './entryEdit.tsx';
import { Meter, PayPicker, levelText } from './ui.tsx';

export function SummaryCard(props: { s: BudgetSummary; compact?: boolean }) {
  const { go } = useApp();
  const s = props.s;
  const hasBudget = s.budget > 0;
  return (
    <section class={`summary lv-${s.level}`} aria-labelledby="sum-h" data-testid="summary">
      <div class="summary-top">
        <h2 id="sum-h">{s.period.label}</h2>
        <span class="summary-days">あと {s.daysLeft} 日</span>
      </div>
      <div class="summary-grid">
        <div>
          <p class="k">{hasBudget ? '予算の残り' : '収入 − 支出'}</p>
          <p class="v big" data-testid="remaining">
            {yen(s.remaining)}
          </p>
        </div>
        <div>
          <p class="k">1日あたり使える</p>
          <p class="v" data-testid="per-day">
            {hasBudget || s.income ? yen(s.perDay) : '—'}
          </p>
        </div>
        <div>
          <p class="k">今月の支出</p>
          <p class="v" data-testid="spent">
            {yen(s.spent)}
          </p>
        </div>
      </div>
      {hasBudget ? (
        <>
          <Meter spent={s.spent} budget={s.budget} level={s.level} label="月の予算の使用率" />
          <p class="summary-note">
            予算 {yen(s.budget)} のうち {Math.round((s.spent / s.budget) * 100)}% 使用
            {s.level !== 'none' && <strong class={`lv-text lv-${s.level}`}>（{levelText(s.level)}）</strong>}
            {s.level === 'warn' && s.forecast > s.budget && <span> このペースだと月末に {yen(s.forecast)} になりそうです。</span>}
          </p>
        </>
      ) : (
        !props.compact && (
          <p class="summary-note">
            <button type="button" class="link-btn" onClick={() => go('budget')}>
              月の予算を決める
            </button>
            と、残りと「1日あたり使える額」がわかります。
          </p>
        )
      )}
    </section>
  );
}

const KEYS = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '0', '00', '⌫', '+'];
const KEY_LABEL: Record<string, string> = { '÷': '割る', '×': 'かける', '-': 'ひく', '+': 'たす', '⌫': '1文字消す' };

function dateChoices(today: string) {
  return [
    { d: today, label: '今日' },
    { d: addDays(today, -1), label: '昨日' },
    { d: addDays(today, -2), label: 'おととい' },
  ];
}

/** 最速の記帳: 金額 → カテゴリ（ワンタップで保存） */
export function QuickEntry(props: { date: string; setDate: (d: string) => void }) {
  const { book, today, updateBook, toast, logToday, store, update } = useApp();
  const [expr, setExpr] = useState('');
  const [kind, setKind] = useState<Kind>('expense');
  const [pay, setPay] = useState<PayMethod>('cash');
  const [cardId, setCardId] = useState<string>('');
  const [memo, setMemo] = useState('');
  const [more, setMore] = useState(false);
  const [hint, setHint] = useState('');
  const value = evalExpr(expr);
  const cats = useMemo(() => catOrder(book, kind), [book, kind]);
  const freq = useMemo(() => frequent(book.entries, today), [book.entries, today]);
  const last = useMemo(() => lastManual(book.entries), [book.entries]);

  const add = (o: Omit<Entry, 'id' | 'at'>) => {
    const entry: Entry = { ...o, id: newId(), at: Date.now() };
    if (entry.pay === 'card') {
      const cid = entry.cardId || book.cards[0]?.id;
      if (cid) entry.cardId = cid;
      else delete entry.cardId;
    } else delete entry.cardId;
    updateBook((b) => ({ ...b, entries: [...b.entries, entry] }));
    logToday();
    const c = book.categories.find((x) => x.id === entry.cat);
    toast(`${entry.date === today ? '' : shortLabel(entry.date) + ' '}${c?.name ?? ''} ${yen(entry.amount)} を記録しました`, {
      label: '取り消す',
      run: () => updateBook((b) => ({ ...b, entries: b.entries.filter((x) => x.id !== entry.id) })),
    });
    return entry;
  };

  const commit = (cat: string) => {
    if (!value) {
      setHint('先に金額を入れてください');
      document.getElementById('amount')?.focus();
      return;
    }
    add({ date: props.date, amount: value, kind, cat, pay, cardId, memo: memo.trim() });
    setExpr('');
    setMemo('');
    setHint('');
    if (!store.settings.stayAfterSave) props.setDate(today);
  };

  // キーボードでも入力できる（記帳の画面で、入力欄にフォーカスがないとき）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || t.closest('input,select,textarea,[role=dialog]')) return;
      const map: Record<string, string> = { '*': '×', '/': '÷', Backspace: '⌫', Escape: 'C', Enter: '=' };
      const k = map[e.key] ?? e.key;
      if (/^[0-9]$/.test(k) || ['+', '-', '×', '÷', '⌫', 'C'].includes(k) || (k === '=' && hasOp(expr))) {
        e.preventDefault();
        setExpr((x) => pressKey(x, k));
        setHint('');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [expr]);

  const choices = dateChoices(today);
  const isPreset = choices.some((c) => c.d === props.date);
  return (
    <section class="card entry-card" aria-labelledby="qe-h" id="entry">
      <div class="card-head">
        <h2 id="qe-h">記帳する</h2>
        <div class="seg small" role="radiogroup" aria-label="支出か収入か">
          {(['expense', 'income'] as const).map((k) => (
            <button type="button" role="radio" aria-checked={kind === k} class={kind === k ? 'on' : ''} key={k} onClick={() => setKind(k)} data-testid={`kind-${k}`}>
              {k === 'expense' ? '支出' : '収入'}
            </button>
          ))}
        </div>
      </div>
      <div class="date-row" role="group" aria-label="日付">
        {choices.map((c) => (
          <button type="button" class={`chip ${props.date === c.d ? 'on' : ''}`} aria-pressed={props.date === c.d} key={c.d} onClick={() => props.setDate(c.d)}>
            {c.label}
          </button>
        ))}
        <label class={`chip date-pick ${!isPreset ? 'on' : ''}`}>
          <span>{isPreset ? '日付を選ぶ' : shortLabel(props.date)}</span>
          <input type="date" aria-label="日付を選ぶ" value={props.date} max={addDays(today, 366)} onInput={(e) => (e.currentTarget as HTMLInputElement).value && props.setDate((e.currentTarget as HTMLInputElement).value)} />
        </label>
      </div>
      <div class={`amount-box ${kind}`}>
        <label for="amount" class="amount-label">
          金額
        </label>
        <input
          id="amount"
          class="amount"
          data-testid="amount"
          inputMode="none"
          autoComplete="off"
          value={expr}
          placeholder="0"
          aria-describedby="amount-hint"
          onInput={(e) => {
            const raw = (e.currentTarget as HTMLInputElement).value.normalize('NFKC').replace(/\*/g, '×').replace(/\//g, '÷').replace(/[^\d+\-×÷]/g, '');
            setExpr(raw.slice(0, 40));
            setHint('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              setExpr((x) => pressKey(x, '='));
            }
          }}
        />
        <span class="amount-yen" aria-hidden="true">
          円
        </span>
        <p id="amount-hint" class={`amount-hint ${hint ? 'warn' : ''}`} aria-live="polite">
          {hint || (hasOp(expr) ? (value ? `= ${yen(value)}` : '式を確かめてください') : value ? '下のカテゴリを押すと記録します' : '金額を入れて、カテゴリを押すだけ')}
        </p>
      </div>
      <div class="keypad" role="group" aria-label="電卓">
        {KEYS.map((k) => (
          <button
            type="button"
            key={k}
            class={`key ${/\d/.test(k) ? 'num' : 'op'}`}
            aria-label={KEY_LABEL[k]}
            data-key={k}
            onClick={() => {
              setExpr((x) => pressKey(x, k));
              setHint('');
            }}
          >
            {k === '-' ? '−' : k}
          </button>
        ))}
        {expr && (
          <button type="button" class="key op wide" onClick={() => setExpr('')}>
            クリア
          </button>
        )}
        {hasOp(expr) && (
          <button type="button" class="key eq wide" onClick={() => setExpr((x) => pressKey(x, '='))}>
            ＝ 計算
          </button>
        )}
      </div>
      <h3 class="sub-h" id="cats-h">
        カテゴリを押して記録
      </h3>
      <div class="cats" role="group" aria-labelledby="cats-h" data-testid="cats">
        {cats.map((c) => (
          <button type="button" class="cat" key={c.id} onClick={() => commit(c.id)} data-cat={c.id}>
            <span class="cat-icon" aria-hidden="true">
              {c.icon}
            </span>
            <span class="cat-name">{c.name}</span>
          </button>
        ))}
      </div>
      <details class="more" open={more} onToggle={(e) => setMore((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>
          メモ・支払方法
          <span class="more-now">
            （{PAY_LABEL[pay]}
            {memo ? `・${memo}` : ''}）
          </span>
        </summary>
        <div class="field">
          <label for="memo">メモ（任意）</label>
          <input id="memo" value={memo} maxLength={100} placeholder="例: ランチ、コーヒー" onInput={(e) => setMemo((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <fieldset class="field">
          <legend>支払方法</legend>
          <PayPicker value={pay} onChange={setPay} name="pay" />
        </fieldset>
        {pay === 'card' && (
          <div class="field">
            {book.cards.length ? (
              <>
                <label for="qe-card">カード</label>
                <select id="qe-card" value={cardId || book.cards[0].id} onChange={(e) => setCardId((e.currentTarget as HTMLSelectElement).value)}>
                  {book.cards.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <p class="hint">設定の「クレジットカード」でカードを登録すると、引き落とし日と金額がわかります。</p>
            )}
          </div>
        )}
        <label class="check">
          <input type="checkbox" checked={store.settings.stayAfterSave} onChange={(e) => update((s) => ({ ...s, settings: { ...s.settings, stayAfterSave: (e.currentTarget as HTMLInputElement).checked } }))} />
          記録したあとも日付を変えない（レシートをまとめてつけるとき）
        </label>
      </details>
      {(freq.length > 0 || last) && (
        <div class="quick">
          <h3 class="sub-h">ワンタップで記録</h3>
          <ul class="quick-list">
            {last && (
              <li>
                <button type="button" class="quick-btn" data-testid="same-as-last" onClick={() => add({ date: props.date, amount: last.amount, kind: last.kind, cat: last.cat, pay: last.pay, cardId: last.cardId, memo: last.memo })}>
                  <span class="quick-k">前回と同じ</span>
                  <span>
                    {book.categories.find((c) => c.id === last.cat)?.icon} {book.categories.find((c) => c.id === last.cat)?.name ?? ''} {yen(last.amount)}
                    {last.memo ? `（${last.memo}）` : ''}
                  </span>
                </button>
              </li>
            )}
            {freq.map((f) => {
              const c = book.categories.find((x) => x.id === f.cat);
              return (
                <li key={`${f.cat}|${f.amount}|${f.memo}`}>
                  <button type="button" class="quick-btn" onClick={() => add({ date: props.date, amount: f.amount, kind: f.kind, cat: f.cat, pay: f.pay, memo: f.memo })}>
                    <span class="quick-k">よく使う・{f.count}回</span>
                    <span>
                      {c?.icon} {f.memo || c?.name} {yen(f.amount)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

/** つけ忘れのやさしい案内（開いたときの状態で 1 回だけ決める） */
function NudgeCard(props: { setDate: (d: string) => void }) {
  const { store, book, today, logToday, toast } = useApp();
  const [n] = useState(() => nudge(store.habit.days, today, book.entries.length > 0));
  const [closed, setClosed] = useState(false);
  if (closed || n.kind === 'none' || store.habit.days.includes(today)) return null;
  const text =
    n.kind === 'welcome'
      ? 'ようこそ。金額を入れて、カテゴリを押すだけで記帳できます。データはこの端末の中だけに保存されます。'
      : n.kind === 'yesterday'
        ? '今日の分はこれからでも大丈夫。昨日の分を思い出したら、日付を「昨日」にしてつけられます。'
        : `おかえりなさい。${n.days}日ぶりです。全部でなくて大丈夫。覚えている分だけつけて、また今日から始めましょう。`;
  return (
    <aside class="nudge" aria-label="お知らせ" data-testid="nudge">
      <p>{text}</p>
      <p class="row-actions">
        {n.kind !== 'welcome' && (
          <button
            type="button"
            class="btn small"
            onClick={() => {
              props.setDate(addDays(today, -1));
              document.getElementById('amount')?.focus();
              setClosed(true);
            }}
          >
            昨日の分をつける
          </button>
        )}
        <button
          type="button"
          class="btn small"
          data-testid="no-spend"
          onClick={() => {
            logToday();
            toast('今日は「支出なし」として記録しました。連続記録が続きます');
            setClosed(true);
          }}
        >
          今日は支出なし
        </button>
        <button type="button" class="btn small ghost" onClick={() => setClosed(true)}>
          閉じる
        </button>
      </p>
    </aside>
  );
}

function ReviewPrompt() {
  const { book, today, store, go } = useApp();
  const ms = book.settings.monthStart;
  const cur = periodOf(today, ms);
  const prev = shiftPeriod(cur, -1, ms);
  const s = budgetSummary(book, today);
  const hasPrev = book.entries.some((e) => e.date >= prev.start && e.date <= prev.end);
  if (s.daysLeft <= 3 && s.spent > 0)
    return (
      <aside class="nudge review-nudge" aria-label="ふりかえり">
        <p>今月もあと {s.daysLeft} 日。使いすぎたカテゴリと、来月の予算の提案を見てみませんか。</p>
        <button type="button" class="btn small" onClick={() => go('budget', 'review')}>
          今月をふりかえる
        </button>
      </aside>
    );
  if (hasPrev && store.habit.reviewed !== prev.key && s.daysLeft >= s.days - 7)
    return (
      <aside class="nudge review-nudge" aria-label="ふりかえり" data-testid="review-nudge">
        <p>新しい月が始まりました。先月（{prev.label}）のふりかえりができます。</p>
        <button type="button" class="btn small" onClick={() => go('budget', 'review')}>
          先月をふりかえる
        </button>
      </aside>
    );
  return null;
}

export function HabitCard() {
  const { store, today } = useApp();
  const st = streak(store.habit.days, today);
  const got = BADGES.filter((b) => store.habit.badges[b.id]);
  return (
    <section class="card habit" id="habit" aria-labelledby="habit-h">
      <div class="card-head">
        <h2 id="habit-h">続けるきろく</h2>
      </div>
      <div class="streak" data-testid="streak">
        <p class="streak-n">
          <span class="flame" aria-hidden="true">
            🔥
          </span>
          <strong>{st.current}</strong> 日連続
        </p>
        <p class="muted">
          {st.todayDone ? '今日の記録は済んでいます。' : st.current ? '今日つけると連続記録がのびます。' : '今日から始めましょう。支出がない日は「今日は支出なし」でも続きます。'} いちばん長い記録: {st.best} 日
        </p>
      </div>
      <h3 class="sub-h">
        バッジ（{got.length} / {BADGES.length}）
      </h3>
      <ul class="badges">
        {BADGES.map((b) => {
          const on = !!store.habit.badges[b.id];
          return (
            <li class={`badge ${on ? 'on' : ''}`} key={b.id} data-badge={b.id}>
              <span class="badge-icon" aria-hidden="true">
                {on ? b.icon : '・'}
              </span>
              <span class="badge-name">{b.name}</span>
              <span class="badge-desc">{on ? `${store.habit.badges[b.id].replace(/-/g, '/')} 獲得` : b.desc}</span>
              <span class="sr-only">{on ? '（獲得済み）' : '（未獲得）'}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Home() {
  const { book, today, section } = useApp();
  const [date, setDate] = useState(today);
  const [editing, setEditing] = useState<Entry | null>(null);
  const s = budgetSummary(book, today);
  const recent = [...book.entries].sort((a, b) => b.at - a.at || b.date.localeCompare(a.date)).slice(0, 6);
  useEffect(() => {
    if (section === 'habit') document.getElementById('habit')?.scrollIntoView();
  }, []);
  return (
    <div class="view-home">
      <NudgeCard setDate={setDate} />
      <ReviewPrompt />
      <SummaryCard s={s} />
      <QuickEntry date={date} setDate={setDate} />
      {recent.length > 0 && (
        <section class="card" aria-labelledby="recent-h">
          <div class="card-head">
            <h2 id="recent-h">最近の記録</h2>
          </div>
          <ul class="entries" data-testid="recent">
            {recent.map((e) => (
              <EntryRow e={e} key={e.id} onEdit={setEditing} showDate />
            ))}
          </ul>
          <p class="muted small">押すと金額・日付・カテゴリを直せます。今月の記録は {num(book.entries.filter((e) => e.date >= s.period.start && e.date <= s.period.end).length)} 件です。</p>
        </section>
      )}
      <HabitCard />
      {editing && <EntryEdit entry={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
