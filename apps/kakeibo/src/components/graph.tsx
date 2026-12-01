import { useEffect, useState } from 'preact/hooks';
import { parts, periodOf, shiftPeriod } from '../core/date.ts';
import { num, pct, yen } from '../core/money.ts';
import { budgetSummary, byCategory, fixedSplit, monthSeries, savingRate, sum, yearSeries } from '../core/stats.ts';
import { useApp } from './ctx.ts';
import { Section } from './ui.tsx';

const color = (i: number) => `var(--c${i % 10})`;

function Donut(props: { rows: { label: string; value: number }[]; total: number; center: string }) {
  const R = 60;
  const C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <svg viewBox="0 0 160 160" class="donut" role="img" aria-label={`カテゴリ別の割合。${props.rows.map((r) => `${r.label} ${pct(r.value / (props.total || 1))}`).join('、')}`}>
      <circle cx="80" cy="80" r={R} fill="none" stroke="var(--surface-2)" stroke-width="26" />
      {props.total > 0 &&
        props.rows.map((r, i) => {
          const len = (r.value / props.total) * C;
          const el = <circle key={r.label} cx="80" cy="80" r={R} fill="none" stroke={color(i)} stroke-width="26" stroke-dasharray={`${Math.max(0, len - 1)} ${C}`} stroke-dashoffset={-acc} transform="rotate(-90 80 80)" />;
          acc += len;
          return el;
        })}
      <text x="80" y="76" text-anchor="middle" class="donut-k">
        支出
      </text>
      <text x="80" y="96" text-anchor="middle" class="donut-v">
        {props.center}
      </text>
    </svg>
  );
}

function Bars(props: { rows: { label: string; spent: number; income: number; current?: boolean }[]; title: string }) {
  const max = Math.max(1, ...props.rows.map((r) => Math.max(r.spent, r.income)));
  const W = 320;
  const H = 150;
  const bw = W / props.rows.length;
  return (
    <figure class="bars">
      <svg viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label={`${props.title}。${props.rows.map((r) => `${r.label} 支出 ${yen(r.spent)} 収入 ${yen(r.income)}`).join('、')}`}>
        {[0.5, 1].map((g) => (
          <line key={g} x1="0" x2={W} y1={H - H * g * 0.92} y2={H - H * g * 0.92} class="grid" />
        ))}
        {props.rows.map((r, i) => {
          const hs = (r.spent / max) * H * 0.92;
          const hi = (r.income / max) * H * 0.92;
          const x = i * bw;
          return (
            <g key={r.label}>
              <rect x={x + bw * 0.18} y={H - hi} width={bw * 0.3} height={hi} class="bar-in" rx="2" />
              <rect x={x + bw * 0.5} y={H - hs} width={bw * 0.32} height={hs} class={`bar-out ${r.current ? 'cur' : ''}`} rx="2" />
              <text x={x + bw / 2} y={H + 16} text-anchor="middle" class="bar-label">
                {r.label}
              </text>
            </g>
          );
        })}
        <line x1="0" x2={W} y1={H} y2={H} class="axis" />
      </svg>
      <figcaption class="legend-inline">
        <span class="key-in" aria-hidden="true" /> 収入　<span class="key-out" aria-hidden="true" /> 支出
      </figcaption>
    </figure>
  );
}

function Diff(props: { cur: number; prev: number }) {
  if (!props.prev && !props.cur) return null;
  if (!props.prev) return <span class="diff">前月なし</span>;
  const d = props.cur - props.prev;
  const r = d / props.prev;
  if (Math.abs(r) < 0.005) return <span class="diff">前月と同じ</span>;
  return (
    <span class={`diff ${d > 0 ? 'up' : 'down'}`}>
      前月比 {d > 0 ? '+' : '−'}
      {yen(Math.abs(d)).replace('−', '')}（{d > 0 ? '+' : '−'}
      {Math.abs(Math.round(r * 100))}%）
    </span>
  );
}

export function GraphView() {
  const { book, today, section, go } = useApp();
  const ms = book.settings.monthStart;
  const [mode, setMode] = useState<'month' | 'year'>('month');
  const [offset, setOffset] = useState(0);
  const [year, setYear] = useState(parts(today)[0]);
  const cur = shiftPeriod(periodOf(today, ms), offset, ms);
  useEffect(() => {
    if (section === 'fixed') document.getElementById('fixed')?.scrollIntoView();
  }, []);

  const s = budgetSummary(book, today, cur);
  const rows = byCategory(book, cur).filter((r) => r.spent > 0 || r.prev > 0);
  const prevP = shiftPeriod(cur, -1, ms);
  const prevSpent = sum(book.entries.filter((e) => e.date >= prevP.start && e.date <= prevP.end));
  const split = fixedSplit(book, cur);
  const rate = savingRate(s.income, s.spent);
  const series = monthSeries(book, cur, 6);
  const ys = yearSeries(book, year);
  const yearSpent = ys.reduce((a, r) => a + r.spent, 0);
  const yearIncome = ys.reduce((a, r) => a + r.income, 0);
  const monthsWith = ys.filter((r) => r.spent > 0).length;
  const yearRate = savingRate(yearIncome, yearSpent);
  const spentRows = rows.filter((r) => r.spent > 0);

  return (
    <div class="view-graph">
      <div class="seg" role="radiogroup" aria-label="月か年か">
        <button type="button" role="radio" aria-checked={mode === 'month'} class={mode === 'month' ? 'on' : ''} onClick={() => setMode('month')}>
          月
        </button>
        <button type="button" role="radio" aria-checked={mode === 'year'} class={mode === 'year' ? 'on' : ''} onClick={() => setMode('year')} data-testid="mode-year">
          年
        </button>
      </div>
      {mode === 'month' ? (
        <>
          <section class="card" aria-labelledby="g-h">
            <div class="month-nav">
              <button type="button" class="icon-btn" aria-label="前の月" onClick={() => setOffset(offset - 1)}>
                ‹
              </button>
              <h2 id="g-h" aria-live="polite">
                {cur.label}
              </h2>
              <button type="button" class="icon-btn" aria-label="次の月" onClick={() => setOffset(offset + 1)} disabled={offset >= 0}>
                ›
              </button>
            </div>
            <dl class="kpis">
              <div>
                <dt>支出</dt>
                <dd data-testid="g-spent">{yen(s.spent)}</dd>
                <dd class="kpi-sub">
                  <Diff cur={s.spent} prev={prevSpent} />
                </dd>
              </div>
              <div>
                <dt>収入</dt>
                <dd>{yen(s.income)}</dd>
              </div>
              <div>
                <dt>貯金率</dt>
                <dd data-testid="g-rate">{rate === null ? '—' : pct(rate)}</dd>
                <dd class="kpi-sub">{rate === null ? '収入を記録すると出ます' : `残り ${yen(s.income - s.spent)}`}</dd>
              </div>
            </dl>
            {spentRows.length ? (
              <div class="donut-wrap">
                <Donut rows={spentRows.map((r) => ({ label: r.cat.name, value: r.spent }))} total={s.spent} center={yen(s.spent)} />
                <table class="legend" data-testid="cat-table">
                  <caption class="sr-only">カテゴリ別の支出と前月比</caption>
                  <thead class="sr-only">
                    <tr>
                      <th scope="col">カテゴリ（割合・前月比）</th>
                      <th scope="col">金額</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const ci = spentRows.indexOf(r);
                      return (
                        <tr key={r.cat.id}>
                          <th scope="row">
                            <span class="swatch" style={{ background: ci >= 0 ? color(ci) : 'transparent' }} aria-hidden="true" />
                            {r.cat.icon} {r.cat.name}
                            <span class="legend-sub">
                              {pct(r.ratio)} ・ <Diff cur={r.spent} prev={r.prev} />
                            </span>
                          </th>
                          <td class="num">{yen(r.spent)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p class="empty">この月の支出はまだありません。</p>
            )}
          </section>
          <Section title="固定費と変動費" id="split">
            <div class="split" role="img" aria-label={`固定費 ${yen(split.fixed)}、変動費 ${yen(split.variable)}`}>
              <span class="split-fixed" style={{ flexGrow: split.fixed || 0.0001 }} />
              <span class="split-var" style={{ flexGrow: split.variable || 0.0001 }} />
            </div>
            <p class="split-legend">
              <span>
                <span class="key-fixed" aria-hidden="true" /> 固定費 <strong data-testid="g-fixed">{yen(split.fixed)}</strong>
                {s.spent > 0 && `（${pct(split.fixed / s.spent)}）`}
              </span>
              <span>
                <span class="key-var" aria-hidden="true" /> 変動費 <strong>{yen(split.variable)}</strong>
              </span>
            </p>
          </Section>
          <Section title="月ごとの収入と支出（6か月）" id="trend">
            <Bars title="月ごとの収入と支出" rows={series.map((r, i) => ({ label: `${Number(r.period.key.slice(5))}月`, spent: r.spent, income: r.income, current: i === series.length - 1 }))} />
          </Section>
        </>
      ) : (
        <section class="card" aria-labelledby="y-h">
          <div class="month-nav">
            <button type="button" class="icon-btn" aria-label="前の年" onClick={() => setYear(year - 1)}>
              ‹
            </button>
            <h2 id="y-h" aria-live="polite">
              {year}年
            </h2>
            <button type="button" class="icon-btn" aria-label="次の年" onClick={() => setYear(year + 1)} disabled={year >= parts(today)[0]}>
              ›
            </button>
          </div>
          <dl class="kpis">
            <div>
              <dt>年間の支出</dt>
              <dd data-testid="y-spent">{yen(yearSpent)}</dd>
              <dd class="kpi-sub">月平均 {yen(monthsWith ? yearSpent / monthsWith : 0)}</dd>
            </div>
            <div>
              <dt>年間の収入</dt>
              <dd>{yen(yearIncome)}</dd>
            </div>
            <div>
              <dt>貯金率</dt>
              <dd>{yearRate === null ? '—' : pct(yearRate)}</dd>
            </div>
          </dl>
          <Bars title={`${year}年の月ごとの収入と支出`} rows={ys.map((r) => ({ label: String(r.month), spent: r.spent, income: r.income }))} />
          <p class="muted small">年のグラフは暦の月（1日〜月末）で集計します。</p>
        </section>
      )}
      <Section title="固定費の見直し" id="fixed" desc="毎月かならず出ていくお金（家賃・通信費・保険・サブスクなど）。一度見直すと、何もしなくても毎月効きます。">
        {split.fixedRows.length ? (
          <table class="tbl" data-testid="fixed-table">
            <caption class="sr-only">固定費の一覧と 1 年あたりの額</caption>
            <thead>
              <tr>
                <th scope="col">固定費</th>
                <th scope="col">この月</th>
                <th scope="col">1年で</th>
              </tr>
            </thead>
            <tbody>
              {split.fixedRows.map((r) => (
                <tr key={r.cat.id}>
                  <th scope="row">
                    {r.cat.icon} {r.cat.name}
                  </th>
                  <td class="num">{yen(r.amount)}</td>
                  <td class="num">{yen(r.amount * 12)}</td>
                </tr>
              ))}
              <tr class="total">
                <th scope="row">合計</th>
                <td class="num">{yen(split.fixed)}</td>
                <td class="num">{yen(split.fixed * 12)}</td>
              </tr>
            </tbody>
          </table>
        ) : (
          <p class="empty">この月の固定費はまだありません。家賃や通信費は「定期」に登録すると毎月自動で入ります。</p>
        )}
        <ul class="tips">
          <li>通信費: 格安プランへの乗り換えで、月 3,000〜5,000 円下がることがあります。</li>
          <li>サブスク: この 1 か月で使わなかったものは、いったん解約しても困りません。</li>
          <li>保険: 保障の重なり（共済・会社の保障・クレジットカードの付帯保険）を確かめます。</li>
          <li>電気・ガス: 契約のアンペア数や料金プランを見直します。</li>
        </ul>
        <p>
          月 {num(3000)} 円の見直しで、1 年で {yen(36000)}、10 年で {yen(360000)} になります。{' '}
          <button type="button" class="link-btn" onClick={() => go('settings', 'recurring')}>
            定期の支出を登録する
          </button>
        </p>
      </Section>
    </div>
  );
}
