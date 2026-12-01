import { useEffect, useRef, useState } from 'preact/hooks';
import { readStatement, decodeBytes, toCsv, type ImportRow } from '../core/csv.ts';
import { shortLabel } from '../core/date.ts';
import { PAY_LABEL, newBook } from '../core/defaults.ts';
import { yen } from '../core/money.ts';
import { applyRecurring, initialDone, newId, nextOccurrence, upcomingStatements } from '../core/recurring.ts';
import { fromBackup, hashPin, toBackup } from '../core/store.ts';
import type { Card, Category, Kind, PayMethod, Recurring, Theme } from '../core/types.ts';
import { ADS } from './AdSlot.tsx';
import { useApp } from './ctx.ts';
import { Modal, PayPicker, Section, catLabel, download } from './ui.tsx';

const dayOptions = (lastLabel = '月末') =>
  [...Array.from({ length: 28 }, (_, i) => i + 1), 31].map((d) => (
    <option value={String(d)} key={d}>
      {d === 31 ? lastLabel : `${d}日`}
    </option>
  ));

function RecurringForm(props: { initial?: Recurring; onClose: () => void }) {
  const { book, today, updateBook, toast } = useApp();
  const init: Recurring = props.initial ?? { id: newId('r'), kind: 'expense', amount: 0, cat: 'rent', pay: 'bank', memo: '', every: 'monthly', day: 27, month: 1, start: today, done: initialDone(today) };
  const [r, setR] = useState<Recurring>(init);
  const cats = book.categories.filter((c) => c.kind === r.kind && !c.hidden);
  const ok = r.amount > 0 && cats.some((c) => c.id === r.cat);
  const save = () => {
    const next: Recurring = { ...r, cardId: r.pay === 'card' ? (r.cardId ?? book.cards[0]?.id) : undefined };
    if (!next.cardId) delete next.cardId;
    if (!props.initial) next.done = initialDone(next.start);
    let added = 0;
    updateBook((b) => {
      const list = props.initial ? b.recurring.map((x) => (x.id === next.id ? next : x)) : [...b.recurring, next];
      const res = applyRecurring({ ...b, recurring: list }, today);
      added = res.added.length;
      return res.book;
    });
    toast(props.initial ? '定期を直しました' : `定期を登録しました${added ? `（${added} 件を追加）` : ''}`);
    props.onClose();
  };
  return (
    <Modal title={props.initial ? '定期を直す' : '定期の支出・収入を登録'} onClose={props.onClose}>
      <form
        class="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) save();
        }}
      >
        <div class="seg" role="radiogroup" aria-label="種類">
          {(['expense', 'income'] as Kind[]).map((k) => (
            <button type="button" role="radio" aria-checked={r.kind === k} class={r.kind === k ? 'on' : ''} key={k} onClick={() => setR({ ...r, kind: k, cat: book.categories.find((c) => c.kind === k && !c.hidden && (k === 'income' ? c.id === 'salary' : c.fixed))?.id ?? book.categories.find((c) => c.kind === k)!.id })}>
              {k === 'expense' ? '支出' : '収入'}
            </button>
          ))}
        </div>
        <div class="field">
          <label for="rc-memo">名前（例: 家賃・スマホ代・給料）</label>
          <input id="rc-memo" data-autofocus value={r.memo} maxLength={40} onInput={(e) => setR({ ...r, memo: (e.currentTarget as HTMLInputElement).value })} />
        </div>
        <div class="field">
          <label for="rc-amount">金額（円）</label>
          <input id="rc-amount" inputMode="numeric" value={r.amount || ''} onInput={(e) => setR({ ...r, amount: Math.min(99_999_999, Number((e.currentTarget as HTMLInputElement).value.normalize('NFKC').replace(/[^\d]/g, '')) || 0) })} />
        </div>
        <div class="field">
          <label for="rc-cat">カテゴリ</label>
          <select id="rc-cat" value={r.cat} onChange={(e) => setR({ ...r, cat: (e.currentTarget as HTMLSelectElement).value })}>
            {cats.map((c) => (
              <option value={c.id} key={c.id}>
                {catLabel(c)}
              </option>
            ))}
          </select>
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="rc-every">くり返し</label>
            <select id="rc-every" value={r.every} onChange={(e) => setR({ ...r, every: (e.currentTarget as HTMLSelectElement).value as Recurring['every'] })}>
              <option value="monthly">毎月</option>
              <option value="yearly">毎年</option>
            </select>
          </div>
          {r.every === 'yearly' && (
            <div class="field">
              <label for="rc-month">月</label>
              <select id="rc-month" value={String(r.month)} onChange={(e) => setR({ ...r, month: Number((e.currentTarget as HTMLSelectElement).value) })}>
                {Array.from({ length: 12 }, (_, i) => (
                  <option value={String(i + 1)} key={i}>
                    {i + 1}月
                  </option>
                ))}
              </select>
            </div>
          )}
          <div class="field">
            <label for="rc-day">日</label>
            <select id="rc-day" value={String(r.day)} onChange={(e) => setR({ ...r, day: Number((e.currentTarget as HTMLSelectElement).value) })}>
              {dayOptions()}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="rc-start">いつから</label>
          <input id="rc-start" type="date" value={r.start} disabled={!!props.initial} onInput={(e) => (e.currentTarget as HTMLInputElement).value && setR({ ...r, start: (e.currentTarget as HTMLInputElement).value })} />
          <p class="hint">過去の日付にすると、その日からの分をまとめて追加します。</p>
        </div>
        <fieldset class="field">
          <legend>支払方法</legend>
          <PayPicker value={r.pay} onChange={(p: PayMethod) => setR({ ...r, pay: p })} name="rc-pay" />
        </fieldset>
        {r.pay === 'card' && book.cards.length > 0 && (
          <div class="field">
            <label for="rc-card">カード</label>
            <select id="rc-card" value={r.cardId ?? book.cards[0].id} onChange={(e) => setR({ ...r, cardId: (e.currentTarget as HTMLSelectElement).value })}>
              {book.cards.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div class="row-actions">
          <button type="submit" class="btn primary" disabled={!ok}>
            保存
          </button>
          {props.initial && (
            <>
              <button
                type="button"
                class="btn"
                onClick={() => {
                  updateBook((b) => ({ ...b, recurring: b.recurring.map((x) => (x.id === r.id ? { ...x, paused: !x.paused, done: x.paused ? today : x.done } : x)) }));
                  props.onClose();
                }}
              >
                {props.initial.paused ? '再開する' : '一時停止'}
              </button>
              <button
                type="button"
                class="btn danger"
                onClick={() => {
                  updateBook((b) => ({ ...b, recurring: b.recurring.filter((x) => x.id !== r.id) }));
                  toast('定期を削除しました（追加済みの記録は残ります）');
                  props.onClose();
                }}
              >
                削除
              </button>
            </>
          )}
        </div>
      </form>
    </Modal>
  );
}

function RecurringSection() {
  const { book, today } = useApp();
  const [edit, setEdit] = useState<Recurring | 'new' | null>(null);
  const cats = new Map(book.categories.map((c) => [c.id, c]));
  const monthly = book.recurring.filter((r) => !r.paused && r.every === 'monthly');
  const out = monthly.filter((r) => r.kind === 'expense').reduce((a, r) => a + r.amount, 0);
  return (
    <Section
      title="定期の支出・収入"
      id="recurring"
      desc="家賃・通信費・サブスク・給料などを登録すると、その日になったとき（アプリを開いたとき）に自動で記録します。"
      actions={
        <button type="button" class="btn small" onClick={() => setEdit('new')} data-testid="add-recurring">
          ＋ 登録
        </button>
      }
    >
      {book.recurring.length === 0 ? (
        <p class="empty">まだありません。</p>
      ) : (
        <>
          <ul class="rows" data-testid="recurring-list">
            {book.recurring.map((r) => {
              const next = r.paused ? null : nextOccurrence(r, today);
              return (
                <li key={r.id}>
                  <button type="button" class="row-btn" onClick={() => setEdit(r)}>
                    <span>
                      {cats.get(r.cat)?.icon} {r.memo || cats.get(r.cat)?.name}
                      <span class="muted small">
                        {' '}
                        {r.every === 'monthly' ? '毎月' : `毎年${r.month}月`}
                        {r.day === 31 ? '月末' : `${r.day}日`}・{PAY_LABEL[r.pay]}
                        {r.paused ? '・一時停止中' : next ? `・次は ${shortLabel(next)}` : ''}
                      </span>
                    </span>
                    <span class={r.kind === 'income' ? 'in' : ''}>
                      {r.kind === 'income' ? '+' : ''}
                      {yen(r.amount)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p class="muted small">毎月の定期の支出: {yen(out)}（1年で {yen(out * 12)}）</p>
        </>
      )}
      {edit && <RecurringForm initial={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </Section>
  );
}

function CardForm(props: { initial?: Card; onClose: () => void }) {
  const { updateBook, toast } = useApp();
  const [c, setC] = useState<Card>(props.initial ?? { id: newId('k'), name: '', close: 31, pay: 27, lag: 1 });
  return (
    <Modal title={props.initial ? 'カードを直す' : 'クレジットカードを登録'} onClose={props.onClose}>
      <form
        class="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!c.name.trim()) return;
          updateBook((b) => ({ ...b, cards: props.initial ? b.cards.map((x) => (x.id === c.id ? c : x)) : [...b.cards, { ...c, name: c.name.trim() }] }));
          toast(props.initial ? 'カードを直しました' : 'カードを登録しました');
          props.onClose();
        }}
      >
        <div class="field">
          <label for="cd-name">カードの名前（例: いつものカード）</label>
          <input id="cd-name" data-autofocus value={c.name} maxLength={30} required onInput={(e) => setC({ ...c, name: (e.currentTarget as HTMLInputElement).value })} />
          <p class="hint">カード番号は入れないでください。名前だけで大丈夫です。</p>
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="cd-close">締め日</label>
            <select id="cd-close" value={String(c.close)} onChange={(e) => setC({ ...c, close: Number((e.currentTarget as HTMLSelectElement).value) })}>
              {dayOptions('月末（末締め）')}
            </select>
          </div>
          <div class="field">
            <label for="cd-lag">引き落とし</label>
            <select id="cd-lag" value={String(c.lag)} onChange={(e) => setC({ ...c, lag: Number((e.currentTarget as HTMLSelectElement).value) })}>
              <option value="1">翌月</option>
              <option value="2">翌々月</option>
              <option value="0">同じ月</option>
            </select>
          </div>
          <div class="field">
            <label for="cd-pay">引き落とし日</label>
            <select id="cd-pay" value={String(c.pay)} onChange={(e) => setC({ ...c, pay: Number((e.currentTarget as HTMLSelectElement).value) })}>
              {dayOptions()}
            </select>
          </div>
        </div>
        <p class="hint">引き落とし日が土日・祝日のときは、翌営業日になることが多いです（カード会社によります）。</p>
        <div class="row-actions">
          <button type="submit" class="btn primary">
            保存
          </button>
          {props.initial && (
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                updateBook((b) => ({ ...b, cards: b.cards.filter((x) => x.id !== c.id) }));
                props.onClose();
              }}
            >
              削除
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}

function CardsSection() {
  const { book, today } = useApp();
  const [edit, setEdit] = useState<Card | 'new' | null>(null);
  return (
    <Section
      title="クレジットカード"
      id="cards"
      desc="締め日と引き落とし日を登録すると、カード払いで記録した分から、次の引き落とし額がわかります。使った日に記録するので、予算は使った月で数えます。"
      actions={
        <button type="button" class="btn small" onClick={() => setEdit('new')} data-testid="add-card">
          ＋ 登録
        </button>
      }
    >
      {book.cards.length === 0 ? (
        <p class="empty">まだありません。</p>
      ) : (
        <ul class="rows" data-testid="cards">
          {book.cards.map((c) => (
            <li key={c.id} class="card-item">
              <button type="button" class="row-btn" onClick={() => setEdit(c)}>
                <span>
                  💳 {c.name}
                  <span class="muted small">
                    {' '}
                    {c.close === 31 ? '月末' : `${c.close}日`}締め・{c.lag === 0 ? '当月' : c.lag === 2 ? '翌々月' : '翌月'}
                    {c.pay === 31 ? '末' : `${c.pay}日`}払い
                  </span>
                </span>
              </button>
              <ul class="statements">
                {upcomingStatements(book, c, today).map((s) => (
                  <li key={s.payDate} data-testid="statement">
                    {shortLabel(s.payDate)} 引き落とし <strong>{yen(s.amount)}</strong>
                    <span class="muted small">
                      （{shortLabel(s.from)}〜{shortLabel(s.to)} の利用 {s.count} 件{s.to >= today ? '・利用中' : ''}）
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {edit && <CardForm initial={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </Section>
  );
}

function CategoriesSection() {
  const { book, updateBook } = useApp();
  const [kind, setKind] = useState<Kind>('expense');
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('📦');
  const list = book.categories.filter((c) => c.kind === kind);
  const set = (id: string, patch: Partial<Category>) => updateBook((b) => ({ ...b, categories: b.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  return (
    <Section title="カテゴリ" id="categories" desc="名前・アイコン・固定費かどうかを変えられます。使わないものは「隠す」と記帳の画面から消えます（過去の記録は残ります）。">
      <div class="seg small" role="radiogroup" aria-label="支出か収入か">
        {(['expense', 'income'] as Kind[]).map((k) => (
          <button type="button" role="radio" aria-checked={kind === k} class={kind === k ? 'on' : ''} key={k} onClick={() => setKind(k)}>
            {k === 'expense' ? '支出' : '収入'}
          </button>
        ))}
      </div>
      <ul class="cat-edit">
        {list.map((c) => (
          <li key={c.id} class={c.hidden ? 'hidden-cat' : ''}>
            <input class="icon-in" aria-label={`${c.name}のアイコン`} value={c.icon} maxLength={4} onChange={(e) => set(c.id, { icon: (e.currentTarget as HTMLInputElement).value || '📦' })} />
            <input aria-label={`${c.name}の名前`} value={c.name} maxLength={20} onChange={(e) => (e.currentTarget as HTMLInputElement).value.trim() && set(c.id, { name: (e.currentTarget as HTMLInputElement).value.trim() })} />
            {kind === 'expense' && (
              <label class="check small">
                <input type="checkbox" checked={c.fixed} onChange={(e) => set(c.id, { fixed: (e.currentTarget as HTMLInputElement).checked })} />
                固定費
              </label>
            )}
            <button type="button" class="btn small ghost" onClick={() => set(c.id, { hidden: !c.hidden })} aria-label={`${c.name}を${c.hidden ? '表示する' : '隠す'}`}>
              {c.hidden ? '表示' : '隠す'}
            </button>
          </li>
        ))}
      </ul>
      <form
        class="add-cat"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          updateBook((b) => ({ ...b, categories: [...b.categories, { id: newId('c'), name: name.trim(), icon: icon || '📦', kind, fixed: false }] }));
          setName('');
        }}
      >
        <input class="icon-in" aria-label="新しいカテゴリのアイコン" value={icon} maxLength={4} onInput={(e) => setIcon((e.currentTarget as HTMLInputElement).value)} />
        <input aria-label="新しいカテゴリの名前" placeholder="新しいカテゴリ" value={name} maxLength={20} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
        <button type="submit" class="btn small">
          追加
        </button>
      </form>
    </Section>
  );
}

function BooksSection() {
  const { store, update, toast } = useApp();
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <Section title="家計簿の切り替え（自分・家族）" id="books" desc="「自分のおこづかい」と「家族の生活費」のように分けて記録できます。カテゴリ・予算・定期は家計簿ごとです。">
      <ul class="rows" data-testid="books">
        {store.books.map((b) => (
          <li key={b.id} class="book-row">
            <label class="radio">
              <input type="radio" name="book" checked={store.current === b.id} onChange={() => update((s) => ({ ...s, current: b.id }))} />
              <span>{b.name}</span>
              <span class="muted small">（{b.entries.length} 件）</span>
            </label>
            <span class="row-actions">
              <button
                type="button"
                class="btn small ghost"
                aria-label={`${b.name}の名前を変える`}
                onClick={() => {
                  const n = prompt('家計簿の名前', b.name)?.trim();
                  if (n) update((s) => ({ ...s, books: s.books.map((x) => (x.id === b.id ? { ...x, name: n.slice(0, 30) } : x)) }));
                }}
              >
                名前
              </button>
              {store.books.length > 1 && (
                <button type="button" class="btn small ghost" aria-label={`${b.name}を削除`} onClick={() => setConfirm(b.id)}>
                  削除
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <form
        class="add-cat"
        onSubmit={(e) => {
          e.preventDefault();
          const n = name.trim();
          if (!n) return;
          const id = newId('b');
          update((s) => ({ ...s, books: [...s.books, newBook(id, n.slice(0, 30))], current: id }));
          setName('');
          toast(`「${n}」を作って切り替えました`);
        }}
      >
        <input aria-label="新しい家計簿の名前" placeholder="例: 家族の生活費" value={name} maxLength={30} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
        <button type="submit" class="btn small" data-testid="add-book">
          作る
        </button>
      </form>
      <p class="muted small">夫婦で同じ家計簿を見るには、片方の端末でバックアップを書き出し、もう片方で復元します（自動では同期しません）。</p>
      {confirm && (
        <Modal title="家計簿を削除しますか？" onClose={() => setConfirm(null)}>
          <p>「{store.books.find((b) => b.id === confirm)?.name}」の記録・予算・定期がすべて消えます。元に戻せません。心配なら先にバックアップを書き出してください。</p>
          <div class="row-actions">
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                update((s) => {
                  const books = s.books.filter((b) => b.id !== confirm);
                  return { ...s, books, current: s.current === confirm ? books[0].id : s.current };
                });
                setConfirm(null);
              }}
            >
              削除する
            </button>
            <button type="button" class="btn" onClick={() => setConfirm(null)}>
              やめる
            </button>
          </div>
        </Modal>
      )}
    </Section>
  );
}

function CsvImport() {
  const { book, updateBook, toast, logToday } = useApp();
  const [rows, setRows] = useState<(ImportRow & { use: boolean })[] | null>(null);
  const [info, setInfo] = useState('');
  const [pay, setPay] = useState<PayMethod>('card');
  const [text, setText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const read = (t: string, p: PayMethod) => {
    setText(t);
    const r = readStatement(t, book, p);
    setRows(r.rows.map((x) => ({ ...x, use: !x.dup })));
    setInfo(r.rows.length ? `${r.rows.length} 件を読みました（${r.format}）。${r.skipped ? `日付や金額のない ${r.skipped} 行は飛ばしました。` : ''}${r.rows.some((x) => x.dup) ? '同じ日・同じ金額の記録がすでにある行は、はじめからチェックを外しています。' : ''}` : '取り込める行が見つかりませんでした。日付と金額の列がある CSV を選んでください。');
  };
  const cats = (k: Kind) => book.categories.filter((c) => c.kind === k && !c.hidden);
  const n = rows?.filter((r) => r.use).length ?? 0;
  return (
    <div class="sub" id="csv">
      <h3 class="sub-h">CSV を読み込む（銀行・カードの明細）</h3>
      <p class="muted small">ネットバンキングやカード会社のサイトから明細を CSV で保存して選びます。日付・摘要（ご利用店名）・金額（お引出し・お預入れ・ご利用金額など）の列を自動で見つけ、店名からカテゴリを推測します。ファイルはこの端末の中で読むだけで、送信しません。</p>
      <fieldset class="field">
        <legend>明細の種類（支払方法）</legend>
        <PayPicker
          value={pay}
          onChange={(p) => {
            setPay(p);
            if (text) read(text, p);
          }}
          name="csv-pay"
        />
      </fieldset>
      <div class="field">
        <label for="csv-file">CSV ファイル</label>
        <input
          id="csv-file"
          ref={fileRef}
          type="file"
          accept=".csv,.txt,text/csv"
          data-testid="csv-file"
          onChange={async (e) => {
            const f = (e.currentTarget as HTMLInputElement).files?.[0];
            if (!f) return;
            read(decodeBytes(await f.arrayBuffer()), pay);
          }}
        />
      </div>
      {info && (
        <p class="info" role="status">
          {info}
        </p>
      )}
      {rows && rows.length > 0 && (
        <>
          <div class="tbl-wrap" role="region" aria-label="取り込む行の確認" tabIndex={0}>
            <table class="tbl csv-preview" data-testid="csv-preview">
              <thead>
                <tr>
                  <th scope="col">取込</th>
                  <th scope="col">日付</th>
                  <th scope="col">内容</th>
                  <th scope="col">金額</th>
                  <th scope="col">カテゴリ</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} class={r.dup ? 'dup' : ''}>
                    <td>
                      <input type="checkbox" aria-label={`${r.date} ${r.memo} ${yen(r.amount)} を取り込む`} checked={r.use} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, use: (e.currentTarget as HTMLInputElement).checked } : x)))} />
                    </td>
                    <td class="nowrap">{Number(r.date.slice(5, 7))}/{Number(r.date.slice(8))}</td>
                    <td>
                      {r.memo}
                      {r.dup && <span class="tag">重複?</span>}
                    </td>
                    <td class={`num ${r.kind === 'income' ? 'in' : ''}`}>
                      {r.kind === 'income' ? '+' : ''}
                      {yen(r.amount)}
                    </td>
                    <td>
                      <select aria-label={`${r.memo || r.date} のカテゴリ`} value={r.cat} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, cat: (e.currentTarget as HTMLSelectElement).value } : x)))}>
                        {cats(r.kind).map((c) => (
                          <option value={c.id} key={c.id}>
                            {catLabel(c)}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div class="row-actions">
            <button
              type="button"
              class="btn primary"
              disabled={!n}
              data-testid="csv-import"
              onClick={() => {
                const add = rows.filter((r) => r.use).map((r) => ({ id: newId(), date: r.date, amount: r.amount, kind: r.kind, cat: r.cat, pay: r.pay, memo: r.memo, src: 'csv' as const, at: Date.now(), ...(r.pay === 'card' && book.cards[0] ? { cardId: book.cards[0].id } : {}) }));
                updateBook((b) => ({ ...b, entries: [...b.entries, ...add] }));
                logToday();
                toast(`${add.length} 件を取り込みました`);
                setRows(null);
                setInfo('');
                setText('');
                if (fileRef.current) fileRef.current.value = '';
              }}
            >
              {n} 件を取り込む
            </button>
            <button
              type="button"
              class="btn"
              onClick={() => {
                setRows(null);
                setInfo('');
              }}
            >
              やめる
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function DataSection() {
  const { store, book, today, update, toast } = useApp();
  const [restore, setRestore] = useState<{ text: string; books: number; entries: number } | null>(null);
  const [err, setErr] = useState('');
  const [wipe, setWipe] = useState(false);
  return (
    <Section title="データ（CSV・バックアップ）" id="data" desc="データはこの端末のブラウザの中だけにあり、外部には送信しません。機種変更やブラウザのデータ消去で消えるので、ときどきバックアップを書き出してください。">
      <CsvImport />
      <div class="sub">
        <h3 class="sub-h">書き出す</h3>
        <div class="row-actions">
          <button
            type="button"
            class="btn"
            data-testid="csv-export"
            onClick={() => {
              download(`kakeibo-${book.name}-${today}.csv`, '﻿' + toCsv(book), 'text/csv;charset=utf-8');
              toast('CSV を書き出しました（Excel・スプレッドシートで開けます）');
            }}
          >
            CSV を書き出す（{book.name}）
          </button>
          <button
            type="button"
            class="btn primary"
            data-testid="backup"
            onClick={() => {
              download(`kakeibo-backup-${today}.json`, toBackup(store, today), 'application/json');
              update((s) => ({ ...s, habit: { ...s.habit, lastBackup: today } }));
              toast('バックアップを書き出しました。クラウドのドライブやメールに保存しておくと安心です');
            }}
          >
            バックアップを書き出す（すべての家計簿）
          </button>
        </div>
        <p class="muted small">{store.habit.lastBackup ? `前回のバックアップ: ${store.habit.lastBackup.replace(/-/g, '/')}` : 'まだバックアップしていません。'}</p>
      </div>
      <div class="sub">
        <h3 class="sub-h">復元する・端末を変えるとき</h3>
        <p class="muted small">古い端末で「バックアップを書き出す」→ ファイルを新しい端末に送る（メール・AirDrop・クラウドなど）→ 新しい端末でここから選ぶ、の順です。復元すると、この端末のデータはバックアップの内容に置き換わります。パスコードは引き継がないので、必要なら設定し直してください。</p>
        <div class="field">
          <label for="restore-file">バックアップのファイル（.json）</label>
          <input
            id="restore-file"
            type="file"
            accept=".json,application/json"
            data-testid="restore-file"
            onChange={async (e) => {
              const input = e.currentTarget as HTMLInputElement;
              const f = input.files?.[0];
              if (!f) return;
              const text = decodeBytes(await f.arrayBuffer());
              const r = fromBackup(text);
              input.value = '';
              if (!r.ok) {
                setErr(r.error);
                return;
              }
              setErr('');
              setRestore({ text, books: r.books, entries: r.entries });
            }}
          />
        </div>
        {err && (
          <p class="error" role="alert">
            {err}
          </p>
        )}
      </div>
      <div class="sub">
        <button type="button" class="btn danger small" onClick={() => setWipe(true)}>
          この端末のデータをすべて消す
        </button>
      </div>
      {restore && (
        <Modal title="バックアップから復元しますか？" onClose={() => setRestore(null)}>
          <p>
            家計簿 {restore.books} 冊・記録 {restore.entries} 件に置き換えます。いまのデータ（記録 {store.books.reduce((a, b) => a + b.entries.length, 0)} 件）は消えます。
          </p>
          <div class="row-actions">
            <button
              type="button"
              class="btn primary"
              data-testid="restore-ok"
              onClick={() => {
                const r = fromBackup(restore.text);
                if (r.ok) update((s) => ({ ...r.store, settings: { ...r.store.settings, lock: s.settings.lock } }));
                setRestore(null);
                toast('復元しました');
              }}
            >
              復元する
            </button>
            <button type="button" class="btn" onClick={() => setRestore(null)}>
              やめる
            </button>
          </div>
        </Modal>
      )}
      {wipe && (
        <Modal title="すべてのデータを消しますか？" onClose={() => setWipe(false)}>
          <p>すべての家計簿・記録・設定がこの端末から消えます。元に戻せません。</p>
          <div class="row-actions">
            <button
              type="button"
              class="btn danger"
              onClick={() => {
                try {
                  localStorage.removeItem('kakeibo:v1:data');
                } catch {
                  /* 無視 */
                }
                location.reload();
              }}
            >
              消す
            </button>
            <button type="button" class="btn" onClick={() => setWipe(false)}>
              やめる
            </button>
          </div>
        </Modal>
      )}
    </Section>
  );
}

function LockSection() {
  const { store, update, toast } = useApp();
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const ok = /^\d{4,8}$/.test(pin) && pin === pin2;
  return (
    <Section title="パスコード（簡易ロック）" id="lock" desc="開くときに 4〜8 桁の数字を聞きます。家族や友だちにちらっと見られないためのもので、データは暗号化していません。ブラウザの開発者ツールなどを使えば中身を見られます。忘れたときは、ブラウザのこのサイトのデータを消す（記録も消えます）しかないので、先にバックアップを。">
      {store.settings.lock ? (
        <button
          type="button"
          class="btn"
          onClick={() => {
            update((s) => {
              const settings = { ...s.settings };
              delete settings.lock;
              return { ...s, settings };
            });
            toast('パスコードを解除しました');
          }}
        >
          パスコードを解除する
        </button>
      ) : (
        <form
          class="form-grid"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!ok) return;
            const salt = Math.random().toString(36).slice(2, 12);
            const hash = await hashPin(pin, salt);
            update((s) => ({ ...s, settings: { ...s.settings, lock: { salt, hash } } }));
            setPin('');
            setPin2('');
            toast('パスコードを設定しました。次に開くときから聞きます');
          }}
        >
          <div class="field">
            <label for="pin1">パスコード（数字 4〜8 桁）</label>
            <input id="pin1" type="password" inputMode="numeric" autoComplete="new-password" value={pin} maxLength={8} onInput={(e) => setPin((e.currentTarget as HTMLInputElement).value.replace(/\D/g, ''))} />
          </div>
          <div class="field">
            <label for="pin2">もう一度</label>
            <input id="pin2" type="password" inputMode="numeric" autoComplete="new-password" value={pin2} maxLength={8} onInput={(e) => setPin2((e.currentTarget as HTMLInputElement).value.replace(/\D/g, ''))} />
          </div>
          <div class="field">
            <button type="submit" class="btn" disabled={!ok}>
              設定する
            </button>
          </div>
        </form>
      )}
    </Section>
  );
}

export function SettingsView() {
  const { store, update, section } = useApp();
  useEffect(() => {
    if (section) document.getElementById(section)?.scrollIntoView();
  }, []);
  return (
    <div class="view-settings">
      <nav class="toc" aria-label="設定の目次">
        {[
          ['recurring', '定期'],
          ['cards', 'カード'],
          ['books', '家計簿の切り替え'],
          ['categories', 'カテゴリ'],
          ['data', 'CSV・バックアップ'],
          ['display', '表示'],
          ['lock', 'パスコード'],
        ].map(([id, l]) => (
          <a href={`#${id}`} key={id}>
            {l}
          </a>
        ))}
      </nav>
      <RecurringSection />
      <CardsSection />
      <BooksSection />
      <CategoriesSection />
      <DataSection />
      <Section title="表示" id="display">
        <fieldset class="field">
          <legend>画面の色</legend>
          <div class="chips" role="radiogroup" aria-label="画面の色">
            {(
              [
                ['auto', '端末に合わせる'],
                ['light', 'ライト'],
                ['dark', 'ダーク'],
              ] as [Theme, string][]
            ).map(([t, l]) => (
              <button type="button" role="radio" aria-checked={store.settings.theme === t} class={`chip ${store.settings.theme === t ? 'on' : ''}`} key={t} onClick={() => update((s) => ({ ...s, settings: { ...s.settings, theme: t } }))} data-theme-btn={t}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>
      </Section>
      <LockSection />
      <Section title="Kakeibo Pro（準備中）" id="pro">
        <p>家族の端末との同期、レシートの読み取り、広告なし などを検討しています。いまある機能はすべて無料のまま使えます。</p>
        <p class="muted small">{ADS.enabled ? 'このサイトは広告で運営しています。' : '現在、広告は表示していません。'}</p>
      </Section>
    </div>
  );
}
