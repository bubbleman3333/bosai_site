import { useEffect, useMemo, useState } from 'preact/hooks';
import { pad, parts, shortLabel } from '../core/date.ts';
import { yen } from '../core/money.ts';
import { calendarGrid, dailyTotals, sum } from '../core/stats.ts';
import type { Entry } from '../core/types.ts';
import { useApp } from './ctx.ts';
import { EntryEdit, EntryRow } from './entryEdit.tsx';

const WD = ['月', '火', '水', '木', '金', '土', '日'];

/** カレンダーと一覧（暦の月ごと） */
export function ListView() {
  const { book, today } = useApp();
  const [ym, setYm] = useState<[number, number]>(() => {
    const [y, m] = parts(today);
    return [y, m];
  });
  const [sel, setSel] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Entry | null>(null);
  const [y, m] = ym;
  const start = `${y}-${pad(m)}-01`;
  const end = `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
  const monthEntries = useMemo(() => book.entries.filter((e) => e.date >= start && e.date <= end), [book.entries, start, end]);
  const totals = useMemo(() => dailyTotals(monthEntries, start, end), [monthEntries, start, end]);
  const grid = calendarGrid(y, m);
  const max = Math.max(1, ...[...totals.values()].map((t) => t.spent));
  const cats = new Map(book.categories.map((c) => [c.id, c]));
  const query = q.trim().toLowerCase();
  const shown = monthEntries
    .filter((e) => (!sel || e.date === sel) && (!query || e.memo.toLowerCase().includes(query) || (cats.get(e.cat)?.name ?? '').includes(query) || String(e.amount).includes(query)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  const move = (n: number) => {
    const t = new Date(Date.UTC(y, m - 1 + n, 1));
    setYm([t.getUTCFullYear(), t.getUTCMonth() + 1]);
    setSel(null);
  };
  useEffect(() => setSel(null), [y, m]);
  const groups = new Map<string, Entry[]>();
  for (const e of shown) groups.set(e.date, [...(groups.get(e.date) ?? []), e]);
  return (
    <div class="view-list">
      <section class="card" aria-labelledby="cal-h">
        <div class="month-nav">
          <button type="button" class="icon-btn" aria-label="前の月" onClick={() => move(-1)}>
            ‹
          </button>
          <h2 id="cal-h" aria-live="polite">
            {y}年{m}月
          </h2>
          <button type="button" class="icon-btn" aria-label="次の月" onClick={() => move(1)}>
            ›
          </button>
        </div>
        <p class="month-total">
          支出 <strong data-testid="list-spent">{yen(sum(monthEntries))}</strong> ・ 収入 <strong>{yen(sum(monthEntries, 'income'))}</strong>
        </p>
        <table class="cal" data-testid="calendar">
          <caption class="sr-only">
            {y}年{m}月の日ごとの支出。日付を押すとその日の記録だけを表示します
          </caption>
          <thead>
            <tr>
              {WD.map((w, i) => (
                <th scope="col" key={w} class={i === 5 ? 'sat' : i === 6 ? 'sun' : ''}>
                  {w}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((week, wi) => (
              <tr key={wi}>
                {week.map((d, i) => {
                  if (!d) return <td key={i} />;
                  const t = totals.get(d)!;
                  const heat = t.spent ? Math.max(0.12, t.spent / max) : 0;
                  return (
                    <td key={d}>
                      <button
                        type="button"
                        class={`day ${d === today ? 'today' : ''} ${sel === d ? 'sel' : ''} ${i === 5 ? 'sat' : i === 6 ? 'sun' : ''}`}
                        aria-pressed={sel === d}
                        style={{ '--heat': String(heat) }}
                        onClick={() => setSel(sel === d ? null : d)}
                        data-day={d}
                      >
                        <span class="sr-only">{m}月</span>
                        <span class="day-n">{Number(d.slice(8))}</span>
                        <span class="sr-only">日{d === today ? '（今日）' : ''} 支出</span>
                        <span class="day-amt">{t.spent ? (t.spent >= 10000 ? `${Math.round(t.spent / 1000) / 10}万` : t.spent.toLocaleString('ja-JP')) : ''}</span>
                        <span class="sr-only">{t.spent ? '円' : 'なし'}{t.income ? ` 収入 ${yen(t.income)}` : ''}</span>
                        {t.income > 0 && <span class="day-in" aria-hidden="true" />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p class="muted small">色が濃い日ほど多く使っています。緑の点は収入のあった日です。</p>
      </section>
      <section class="card" aria-labelledby="list-h">
        <div class="card-head">
          <h2 id="list-h">{sel ? `${shortLabel(sel)}の記録` : `${m}月の記録`}</h2>
          {sel && (
            <button type="button" class="btn small ghost" onClick={() => setSel(null)}>
              月全体を見る
            </button>
          )}
        </div>
        <div class="field">
          <label for="search">さがす（メモ・カテゴリ・金額）</label>
          <input id="search" type="search" value={q} onInput={(e) => setQ((e.currentTarget as HTMLInputElement).value)} />
        </div>
        {shown.length === 0 ? (
          <p class="empty">記録はまだありません。</p>
        ) : (
          [...groups].map(([d, list]) => (
            <div class="day-group" key={d}>
              <h3 class="day-h">
                <span>{shortLabel(d)}</span>
                <span>{yen(sum(list))}</span>
              </h3>
              <ul class="entries">
                {list.map((e) => (
                  <EntryRow e={e} key={e.id} onEdit={setEditing} />
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
      {editing && <EntryEdit entry={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
