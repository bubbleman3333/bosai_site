import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Actions } from '../app.tsx';
import type { Tab } from '../route.ts';
import { routeToSearch } from '../route.ts';
import { CURRENCIES, currencyInfo, formatMoney } from '../lib/money.ts';
import { UNIT_OPTIONS, expenseShares, expenseTotal, memberInUse, nameOf, participants, settlementPlan } from '../lib/settle.ts';
import { shareUrl } from '../lib/share.ts';
import { lineShareUrl, shareText, transferMemo } from '../lib/shareText.ts';
import { categoryOf, guessCategory } from '../lib/categories.ts';
import { categoryTotals, dailyTotals } from '../lib/stats.ts';
import { duplicateGroup } from '../lib/group.ts';
import { canvasToBlob, drawSettleImage } from './settleImage.ts';
import { expensesCsv } from '../lib/csv.ts';
import { newId, today } from '../lib/id.ts';
import type { Expense, Group } from '../lib/types.ts';
import { AdSlot } from './AdSlot.tsx';
import { Avatar, copyText, downloadFile } from './ui.tsx';

const TAB_LABEL: Record<Tab, string> = { records: '記録', settle: '精算', stats: '集計', settings: '設定' };

export function GroupView({ group, tab, pro, actions }: { group: Group; tab: Tab; pro: boolean; actions: Actions }) {
  const plan = useMemo(() => settlementPlan(group), [group]);
  return (
    <div class="group-view">
      <div class="group-head">
        <a
          class="back"
          href={location.pathname}
          onClick={(e) => {
            e.preventDefault();
            actions.nav({ view: 'home' });
          }}
        >
          ‹ グループ一覧
        </a>
        <h1 class="group-title">{group.name}</h1>
        <p class="group-sub">
          {group.members.length}人・合計 <span class="num">{formatMoney(plan.total, group.base)}</span>
        </p>
      </div>
      <nav class="tabs" aria-label="グループのメニュー">
        {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
          <a
            key={t}
            href={location.pathname + routeToSearch({ view: 'group', groupId: group.id, tab: t })}
            aria-current={t === tab ? 'page' : undefined}
            onClick={(e) => {
              e.preventDefault();
              actions.nav({ view: 'group', groupId: group.id, tab: t }, { replace: true });
            }}
          >
            {TAB_LABEL[t]}
            {t === 'settle' && plan.transfers.length > 0 && <span class="badge" aria-label={`未精算 ${plan.transfers.length} 件`}>{plan.transfers.length}</span>}
          </a>
        ))}
      </nav>
      {tab === 'records' && <RecordsTab group={group} actions={actions} />}
      {tab === 'settle' && <SettleTab group={group} plan={plan} pro={pro} actions={actions} />}
      {tab === 'stats' && <StatsTab group={group} plan={plan} />}
      {tab === 'settings' && <SettingsTab group={group} actions={actions} />}
    </div>
  );
}

// ---------------- 記録 ----------------

function RecordsTab({ group, actions }: { group: Group; actions: Actions }) {
  const sorted = [...group.expenses].sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
  const byDate = new Map<string, Expense[]>();
  for (const e of sorted) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  const add = () => actions.nav({ view: 'expense', groupId: group.id, expenseId: 'new' });
  return (
    <section aria-label="立替の記録">
      {group.expenses.length === 0 ? (
        <div class="empty card">
          <p class="empty-title">まだ立替の記録がありません</p>
          <p>だれかが払ったら、「立替を記録」から金額と対象のメンバーを入れましょう。</p>
        </div>
      ) : (
        [...byDate.entries()].map(([date, list]) => (
          <div class="day" key={date}>
            <h2 class="day-h">
              <span>{formatDate(date)}</span>
              <span class="num">{formatMoney(dayTotal(list, group), group.base)}</span>
            </h2>
            <ul class="expense-list">
              {list.map((e) => (
                <ExpenseRow key={e.id} e={e} group={group} actions={actions} />
              ))}
            </ul>
          </div>
        ))
      )}
      <button type="button" class="fab" onClick={add}>
        <span aria-hidden="true">＋</span> 立替を記録
      </button>
    </section>
  );
}

function dayTotal(list: Expense[], group: Group): number {
  let t = 0;
  for (const e of list) {
    try {
      t += expenseTotal(e, group);
    } catch {
      /* 換算できないものは数えない */
    }
  }
  return t;
}

function ExpenseRow({ e, group, actions }: { e: Expense; group: Group; actions: Actions }) {
  let converted = '';
  try {
    if (e.currency !== group.base) converted = `≈ ${formatMoney(expenseTotal(e, group), group.base)}`;
  } catch {
    converted = '換算レート未設定';
  }
  const who = participants(e);
  const modeLabel = e.split.mode === 'equal' ? '均等' : e.split.mode === 'amount' ? '金額指定' : '比率指定';
  const payer = nameOf(group.members, e.payerId);
  const cat = categoryOf(e.category ?? guessCategory(e.memo));
  return (
    <li>
      <a
        class="expense"
        href={location.pathname + routeToSearch({ view: 'expense', groupId: group.id, expenseId: e.id })}
        onClick={(ev) => {
          ev.preventDefault();
          actions.nav({ view: 'expense', groupId: group.id, expenseId: e.id });
        }}
      >
        <span class="cat-icon" style={{ background: cat.color }} aria-hidden="true">
          {cat.icon}
        </span>
        <span class="ex-main">
          <span class="ex-memo">
            {e.memo || cat.label}
            {e.recurringId && <span class="tag">毎月</span>}
          </span>
          <span class="ex-meta">
            {payer}が立替・{who.length === group.members.length ? '全員' : `${who.length}人`}で{modeLabel}
          </span>
        </span>
        <span class="ex-amount">
          <span class="num">{formatMoney(e.amount, e.currency)}</span>
          {converted && <span class="ex-conv">{converted}</span>}
        </span>
      </a>
    </li>
  );
}

function shortDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number);
  return `${m}/${day}（${'日月火水木金土'[new Date(y, m - 1, day).getDay()]}）`;
}

function formatDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number);
  const w = '日月火水木金土'[new Date(y, m - 1, day).getDay()];
  return `${m}月${day}日（${w}）`;
}

// ---------------- 精算 ----------------

function SettleTab({ group, plan, pro, actions }: { group: Group; plan: ReturnType<typeof settlementPlan>; pro: boolean; actions: Actions }) {
  const [url, setUrl] = useState('');
  const name = (id: string) => nameOf(group.members, id);
  useEffect(() => {
    let alive = true;
    shareUrl(group, location.origin + location.pathname).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [group]);
  const text = shareText(group, url || undefined);

  const settle = (t: { from: string; to: string; amount: number }) => {
    actions.updateGroup({ ...group, settlements: [...group.settlements, { id: newId('s'), ...t, date: today() }] }, `${name(t.from)} → ${name(t.to)} を精算済みにしました`);
  };
  const undo = (id: string) => {
    actions.updateGroup({ ...group, settlements: group.settlements.filter((s) => s.id !== id) }, '精算済みを取り消しました');
  };
  const copy = async (s: string, label: string) => actions.toast((await copyText(s)) ? `${label}をコピーしました` : 'コピーできませんでした');
  const saveImage = async () => {
    try {
      const blob = await canvasToBlob(drawSettleImage(group, plan));
      const file = new File([blob], 'tatekae-seisan.png', { type: 'image/png' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }) && !navigator.webdriver) {
        await navigator.share({ files: [file], title: `${group.name}の精算` });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'tatekae-seisan.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      actions.toast('画像を保存しました');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') actions.toast('画像を作れませんでした');
    }
  };

  return (
    <div class="settle">
      <section class="card receipt" aria-labelledby="transfers-h">
        <h2 id="transfers-h">精算のしかた</h2>
        {group.expenses.length === 0 ? (
          <p>立替を記録すると、ここに「誰が誰にいくら払えば終わるか」が出ます。</p>
        ) : plan.transfers.length === 0 ? (
          <p class="done">
            <span aria-hidden="true">🎉 </span>精算はすべて終わっています
          </p>
        ) : (
          <>
            <p class="hint">
              送金 <strong>{plan.transfers.length} 回</strong>で精算が終わります（最少回数）。「送金メモ」は PayPay などのメッセージ欄に貼れる文です。
            </p>
            <ul class="transfers">
              {plan.transfers.map((t) => (
                <li key={`${t.from}-${t.to}`} class="transfer">
                  <span class="tf-who">
                    <Avatar name={name(t.from)} size={28} />
                    <span class="tf-name">{name(t.from)}</span>
                    <span class="tf-arrow" aria-label="から">
                      →
                    </span>
                    <Avatar name={name(t.to)} size={28} />
                    <span class="tf-name">{name(t.to)}</span>
                  </span>
                  <span class="tf-amount num">{formatMoney(t.amount, group.base)}</span>
                  <span class="tf-actions">
                    <button
                      type="button"
                      class="btn small ghost"
                      onClick={() => copy(transferMemo(group, t), '送金メモ')}
                      aria-label={`${name(t.from)}から${name(t.to)}への送金メモをコピー`}
                    >
                      送金メモ
                    </button>
                    <button type="button" class="btn small check" onClick={() => settle(t)} aria-label={`${name(t.from)}から${name(t.to)}へ${formatMoney(t.amount, group.base)}を精算済みにする`}>
                      <span aria-hidden="true">✓ </span>精算済みにする
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {group.expenses.length > 0 && (
        <section class="card" aria-labelledby="share-h">
          <h2 id="share-h">みんなに共有</h2>
          <pre class="share-preview" aria-label="共有文のプレビュー">{shareText(group)}</pre>
          <div class="share-buttons">
            <a class="btn line" href={lineShareUrl(text)} target="_blank" rel="noopener noreferrer">
              LINE で送る
            </a>
            <button type="button" class="btn" onClick={() => copy(text, '共有文')}>
              共有文をコピー
            </button>
            <button type="button" class="btn" disabled={!url} onClick={() => copy(url, 'URL')}>
              URL をコピー
            </button>
            <button type="button" class="btn" onClick={saveImage}>
              画像で保存
            </button>
            {typeof navigator.share === 'function' && (
              <button type="button" class="btn ghost" onClick={() => navigator.share({ title: `${group.name}の精算`, text: shareText(group), url }).catch(() => {})}>
                ほかのアプリ
              </button>
            )}
          </div>
          <p class="hint">URL には記録の内容が圧縮して入っています（サーバーには保存されません）。開いた人は自分の端末に取り込めます。</p>
          <input type="hidden" data-testid="share-url" value={url} />
        </section>
      )}

      {group.expenses.length > 0 && (
        <section class="card" aria-labelledby="bal-h">
          <h2 id="bal-h">メンバーごとの収支</h2>
          <table class="balances">
            <thead>
              <tr>
                <th scope="col">メンバー</th>
                <th scope="col">立替</th>
                <th scope="col">負担</th>
                <th scope="col">差引</th>
              </tr>
            </thead>
            <tbody>
              {plan.balances.map((b) => (
                <tr key={b.memberId}>
                  <th scope="row">{name(b.memberId)}</th>
                  <td class="num">{formatMoney(b.paid, group.base)}</td>
                  <td class="num">{formatMoney(b.owed, group.base)}</td>
                  <td class={`num ${b.net > 0 ? 'plus' : b.net < 0 ? 'minus' : ''}`}>
                    {b.net > 0 ? `受取 ${formatMoney(b.net, group.base)}` : b.net < 0 ? `支払 ${formatMoney(-b.net, group.base)}` : '±0'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p class="hint">差引は、精算済みにした送金を反映した残りです。</p>
        </section>
      )}

      {group.settlements.length > 0 && (
        <section class="card" aria-labelledby="done-h">
          <h2 id="done-h">精算済み</h2>
          <ul class="settled">
            {group.settlements.map((s) => (
              <li key={s.id}>
                <span>
                  {name(s.from)} → {name(s.to)} <span class="num">{formatMoney(s.amount, group.base)}</span>
                  <span class="muted">（{formatDate(s.date)}）</span>
                </span>
                <button type="button" class="btn small ghost" onClick={() => undo(s.id)} aria-label={`${name(s.from)}から${name(s.to)}への精算済みを取り消す`}>
                  取り消す
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {group.expenses.length > 0 && (
        <section class="card" aria-labelledby="csv-h">
          <h2 id="csv-h">
            書き出し <span class="pro-badge inline">Pro</span>
          </h2>
          <p class="hint">立替の明細とメンバーごとの負担、精算結果を CSV（Excel で開けます）で保存します。</p>
          <button
            type="button"
            class="btn"
            onClick={() => (pro ? downloadFile(`tatekae-${group.name}.csv`, expensesCsv(group), 'text/csv;charset=utf-8') : actions.openPro('csv'))}
          >
            CSV で書き出す
          </button>
        </section>
      )}
      <AdSlot />
    </div>
  );
}

// ---------------- 設定 ----------------

function RecurringSection({ group, actions }: { group: Group; actions: Actions }) {
  const list = group.recurring ?? [];
  return (
    <section class="card" aria-labelledby="s-rec-h">
      <h2 id="s-rec-h">毎月の定期支出</h2>
      {list.length === 0 ? (
        <p class="hint">家賃や光熱費など毎月の支出は、立替の入力で「毎月くり返す」にチェックすると、毎月その日に自動で追加されます。</p>
      ) : (
        <ul class="settled">
          {list.map((r) => (
            <li key={r.id}>
              <span>
                毎月 {r.day} 日 {r.memo || categoryOf(r.category).label} <span class="num">{formatMoney(r.amount, r.currency)}</span>
                <span class="muted">（{nameOf(group.members, r.payerId)}が立替）</span>
              </span>
              <button
                type="button"
                class="btn small ghost"
                aria-label={`定期支出「${r.memo}」をやめる`}
                onClick={() => actions.updateGroup({ ...group, recurring: list.filter((x) => x.id !== r.id) }, '定期支出をやめました')}
              >
                やめる
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DuplicateSection({ group, actions }: { group: Group; actions: Actions }) {
  const [name, setName] = useState(`${group.name}（コピー）`);
  return (
    <section class="card" aria-labelledby="s-dup-h">
      <h2 id="s-dup-h">グループを複製</h2>
      <p class="hint">メンバー・通貨・端数の設定・定期支出をそのままに、記録が空の新しいグループを作ります（毎月の同居費用などに）。</p>
      <form
        class="inline-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const g = duplicateGroup(group, name);
          if (actions.addGroup(g)) {
            actions.toast(`「${g.name}」を作りました`);
            actions.nav({ view: 'group', groupId: g.id, tab: 'records' });
          }
        }}
      >
        <label for="s-dup" class="sr-only">
          複製したグループの名前
        </label>
        <input id="s-dup" value={name} maxLength={40} onInput={(e) => setName(e.currentTarget.value)} />
        <button type="submit" class="btn small">
          複製
        </button>
      </form>
    </section>
  );
}

// ---------------- 集計 ----------------

function StatsTab({ group, plan }: { group: Group; plan: ReturnType<typeof settlementPlan> }) {
  if (!group.expenses.length) {
    return (
      <div class="empty card">
        <p class="empty-title">集計する記録がまだありません</p>
        <p>立替を記録すると、メンバーごとの収支やカテゴリ別の内訳がグラフで見られます。</p>
      </div>
    );
  }
  const name = (id: string) => nameOf(group.members, id);
  const maxNet = Math.max(1, ...plan.balances.map((b) => Math.abs(b.net)));
  const maxPaid = Math.max(1, ...plan.balances.map((b) => Math.max(b.paid, b.owed)));
  const cats = categoryTotals(group);
  const catSum = cats.reduce((s, c) => s + c.total, 0) || 1;
  const days = dailyTotals(group);
  const maxDay = Math.max(1, ...days.map((d) => d.total));
  return (
    <div class="stats">
      <section class="card" aria-labelledby="st-bal-h">
        <h2 id="st-bal-h">メンバーごとの収支</h2>
        <ul class="chart diverging">
          {plan.balances.map((b) => (
            <li key={b.memberId}>
              <span class="chart-label">{name(b.memberId)}</span>
              <span class="dv-track" aria-hidden="true">
                <span class={`dv-bar ${b.net >= 0 ? 'plus' : 'minus'}`} style={{ width: `${(Math.abs(b.net) / maxNet) * 50}%` }} />
              </span>
              <span class={`chart-value num ${b.net > 0 ? 'plus' : b.net < 0 ? 'minus' : ''}`}>
                {b.net > 0 ? `+${formatMoney(b.net, group.base)}` : b.net < 0 ? formatMoney(b.net, group.base) : '±0'}
              </span>
            </li>
          ))}
        </ul>
        <p class="hint">＋は受け取る人、−は払う人です（精算済みの送金を反映）。</p>
      </section>

      <section class="card" aria-labelledby="st-pay-h">
        <h2 id="st-pay-h">立替と負担</h2>
        <ul class="chart pair">
          {plan.balances.map((b) => (
            <li key={b.memberId}>
              <span class="chart-label">{name(b.memberId)}</span>
              <span class="pair-bars" aria-hidden="true">
                <span class="bar paid" style={{ width: `${(b.paid / maxPaid) * 100}%` }} />
                <span class="bar owed" style={{ width: `${(b.owed / maxPaid) * 100}%` }} />
              </span>
              <span class="chart-value num small">
                立替 {formatMoney(b.paid, group.base)}
                <br />
                負担 {formatMoney(b.owed, group.base)}
              </span>
            </li>
          ))}
        </ul>
        <p class="legend" aria-hidden="true">
          <span class="sw paid" /> 立て替えた額 <span class="sw owed" /> 自分の負担
        </p>
      </section>

      <section class="card" aria-labelledby="st-cat-h">
        <h2 id="st-cat-h">カテゴリ別の内訳</h2>
        <div class="stack" aria-hidden="true">
          {cats.map((c) => (
            <span key={c.id} style={{ width: `${(c.total / catSum) * 100}%`, background: categoryOf(c.id).color }} />
          ))}
        </div>
        <ul class="chart">
          {cats.map((c) => {
            const cat = categoryOf(c.id);
            return (
              <li key={c.id}>
                <span class="chart-label">
                  <span aria-hidden="true">{cat.icon} </span>
                  {cat.label}
                </span>
                <span class="track" aria-hidden="true">
                  <span class="bar" style={{ width: `${(c.total / cats[0].total) * 100}%`, background: cat.color }} />
                </span>
                <span class="chart-value num">
                  {formatMoney(c.total, group.base)}
                  <span class="muted"> {Math.round((c.total / catSum) * 100)}%</span>
                </span>
              </li>
            );
          })}
        </ul>
        <p class="hint">カテゴリを選ばなかった立替は、メモから推測して分けています。</p>
      </section>

      <section class="card" aria-labelledby="st-day-h">
        <h2 id="st-day-h">日ごとの支出</h2>
        <ul class="chart">
          {days.map((d) => (
            <li key={d.date}>
              <span class="chart-label">{shortDate(d.date)}</span>
              <span class="track" aria-hidden="true">
                <span class="bar" style={{ width: `${(d.total / maxDay) * 100}%` }} />
              </span>
              <span class="chart-value num">
                {formatMoney(d.total, group.base)}
                <span class="muted"> {d.count}件</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function SettingsTab({ group, actions }: { group: Group; actions: Actions }) {
  const [newMember, setNewMember] = useState('');
  const [memberError, setMemberError] = useState('');
  const [cur, setCur] = useState('');
  const [rate, setRate] = useState('');
  const [curError, setCurError] = useState('');
  const up = (patch: Partial<Group>) => actions.updateGroup({ ...group, ...patch });
  const baseInfo = currencyInfo(group.base);
  const usedCodes = new Set(group.expenses.map((e) => e.currency));
  const addable = CURRENCIES.filter((c) => c.code !== group.base && !group.currencies.some((x) => x.code === c.code));

  const addMember = (e: Event) => {
    e.preventDefault();
    const n = newMember.trim();
    if (!n) return setMemberError('名前を入れてください');
    if (group.members.some((m) => m.name === n)) return setMemberError('同じ名前のメンバーがいます');
    if (group.members.length >= 50) return setMemberError('メンバーは 50 人までです');
    setMemberError('');
    up({ members: [...group.members, { id: newId('m'), name: n }] });
    setNewMember('');
  };

  const addCurrency = (e: Event) => {
    e.preventDefault();
    const r = Number(rate.replace(/,/g, ''));
    if (!cur) return setCurError('通貨を選んでください');
    if (!Number.isFinite(r) || r <= 0) return setCurError('換算レートを正しく入れてください（例: 150）');
    setCurError('');
    up({ currencies: [...group.currencies, { code: cur, rate: r }] });
    setCur('');
    setRate('');
  };

  return (
    <div class="settings">
      <section class="card" aria-labelledby="s-name-h">
        <h2 id="s-name-h">グループ名</h2>
        <label class="sr-only" for="s-name">
          グループ名
        </label>
        <input id="s-name" value={group.name} maxLength={40} onChange={(e) => up({ name: e.currentTarget.value.trim() || group.name })} />
      </section>

      <section class="card" aria-labelledby="s-mem-h">
        <h2 id="s-mem-h">メンバー</h2>
        <ul class="member-edit">
          {group.members.map((m) => {
            const inUse = memberInUse(group, m.id);
            return (
              <li key={m.id}>
                <Avatar name={m.name} />
                <input
                  aria-label={`${m.name} の名前`}
                  value={m.name}
                  maxLength={20}
                  onChange={(e) => {
                    const v = e.currentTarget.value.trim();
                    if (v) up({ members: group.members.map((x) => (x.id === m.id ? { ...x, name: v } : x)) });
                  }}
                />
                <button
                  type="button"
                  class="icon-btn"
                  aria-label={`${m.name} を削除`}
                  disabled={inUse}
                  title={inUse ? '立替や精算に使われているメンバーは削除できません' : undefined}
                  onClick={() => up({ members: group.members.filter((x) => x.id !== m.id) })}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
        <p class="hint">立替や精算に使われているメンバーは削除できません（名前の変更はできます）。</p>
        <form class="inline-form" onSubmit={addMember} noValidate>
          <label for="s-new-member" class="sr-only">
            追加するメンバーの名前
          </label>
          <input id="s-new-member" placeholder="追加するメンバーの名前" value={newMember} maxLength={20} onInput={(e) => setNewMember(e.currentTarget.value)} />
          <button type="submit" class="btn small">
            追加
          </button>
        </form>
        {memberError && (
          <p class="error" role="alert">
            {memberError}
          </p>
        )}
      </section>

      <section class="card" aria-labelledby="s-cur-h">
        <h2 id="s-cur-h">通貨と換算レート</h2>
        <div class="field">
          <label for="s-base">精算する通貨</label>
          <select id="s-base" value={group.base} disabled={group.expenses.length > 0} onChange={(e) => up({ base: e.currentTarget.value, currencies: group.currencies.filter((c) => c.code !== e.currentTarget.value) })}>
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}（{c.code}）
              </option>
            ))}
          </select>
          {group.expenses.length > 0 && <p class="hint">立替を記録したあとは変更できません。</p>}
        </div>
        {group.currencies.length > 0 && (
          <ul class="rates">
            {group.currencies.map((c) => (
              <li key={c.code}>
                <label for={`rate-${c.code}`}>
                  1 {c.code}（{currencyInfo(c.code).label}）=
                </label>
                <input
                  id={`rate-${c.code}`}
                  inputMode="decimal"
                  value={String(c.rate)}
                  onChange={(e) => {
                    const r = Number(e.currentTarget.value.replace(/,/g, ''));
                    if (Number.isFinite(r) && r > 0) up({ currencies: group.currencies.map((x) => (x.code === c.code ? { ...x, rate: r } : x)) });
                  }}
                />
                <span>{baseInfo.suffix ?? group.base}</span>
                <button
                  type="button"
                  class="icon-btn"
                  aria-label={`${c.code} を削除`}
                  disabled={usedCodes.has(c.code)}
                  title={usedCodes.has(c.code) ? 'この通貨の立替があるため削除できません' : undefined}
                  onClick={() => up({ currencies: group.currencies.filter((x) => x.code !== c.code) })}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <form class="inline-form wrap" onSubmit={addCurrency} noValidate>
          <label for="s-cur" class="sr-only">
            追加する通貨
          </label>
          <select id="s-cur" value={cur} onChange={(e) => setCur(e.currentTarget.value)}>
            <option value="">通貨を追加…</option>
            {addable.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}（{c.code}）
              </option>
            ))}
          </select>
          <label for="s-rate" class="sr-only">
            1 単位あたりの{baseInfo.label}
          </label>
          <input id="s-rate" inputMode="decimal" placeholder={`1単位 = ? ${baseInfo.suffix ?? group.base}`} value={rate} onInput={(e) => setRate(e.currentTarget.value)} />
          <button type="submit" class="btn small">
            追加
          </button>
        </form>
        {curError && (
          <p class="error" role="alert">
            {curError}
          </p>
        )}
        <p class="hint">レートは手入力です。両替した実際のレートやカード明細のレートを入れると、精算がぴったり合います。</p>
      </section>

      <section class="card" aria-labelledby="s-round-h">
        <h2 id="s-round-h">端数の扱い</h2>
        <div class="field">
          <label for="s-unit">1 人あたりの金額の単位（均等・比率のとき）</label>
          <select id="s-unit" value={String(group.unit)} onChange={(e) => up({ unit: Number(e.currentTarget.value) })}>
            {UNIT_OPTIONS.map((u) => (
              <option key={u} value={u}>
                {formatMoney(u, group.base)}単位
              </option>
            ))}
          </select>
        </div>
        <div class="field">
          <label for="s-rem">割り切れない端数を負担する人</label>
          <select id="s-rem" value={group.remainder} onChange={(e) => up({ remainder: e.currentTarget.value })}>
            <option value="payer">立て替えた人</option>
            <option value="auto">自動（なるべく均等に 1 単位ずつ）</option>
            {group.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <p class="hint">例: 1,000 円を 3 人で割ると 333 円ずつで 1 円余ります。その 1 円を誰が持つかを決めます。負担する人が対象に入っていない立替は自動で配ります。</p>
        </div>
      </section>

      <RecurringSection group={group} actions={actions} />
      <DuplicateSection group={group} actions={actions} />

      <section class="card danger" aria-labelledby="s-del-h">
        <h2 id="s-del-h">グループの削除</h2>
        <p class="hint">この端末からグループと記録を削除します（直後なら「元に戻す」で戻せます）。共有した URL は消えません。</p>
        <button
          type="button"
          class="btn danger"
          onClick={() => {
            actions.deleteGroup(group.id, `「${group.name}」を削除しました`);
            actions.nav({ view: 'home' }, { replace: true });
          }}
        >
          このグループを削除
        </button>
      </section>
    </div>
  );
}

/** 立替 1 件の負担の内訳（フォームのプレビュー用） */
export function sharesFor(e: Expense, group: Group): Array<{ id: string; amount: number }> | null {
  try {
    const s = expenseShares(e, group);
    return group.members.filter((m) => m.id in s).map((m) => ({ id: m.id, amount: s[m.id] }));
  } catch {
    return null;
  }
}
