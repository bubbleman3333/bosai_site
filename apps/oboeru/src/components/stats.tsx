import { addDays, labelMd, parseYmd } from '../core/date.ts';
import { plain } from '../core/markup.ts';
import { LEVEL_LABEL, type Level } from '../core/srs.ts';
import { accuracy, bestStreak, distribution, forecast, history, streak, weakRanking } from '../core/stats.ts';
import { AdSlot } from './AdSlot.tsx';
import { useApp } from './ctx.ts';
import { Rich, Section, Stat } from './ui.tsx';

const LEVELS: Level[] = ['new', 'learning', 'young', 'mature'];
const WD = ['日', '月', '火', '水', '木', '金', '土'];

/** 復習予定のカレンダー（今週の日曜から 6 週間。色の濃さと数字で枚数） */
function ForecastCalendar(props: { today: string; plan: { date: string; n: number }[] }) {
  const start = addDays(props.today, -parseYmd(props.today).getDay());
  const map = new Map(props.plan.map((x) => [x.date, x.n]));
  const max = Math.max(1, ...props.plan.map((x) => x.n));
  const cw = 46;
  const ch = 44;
  const top = 22;
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const total7 = props.plan.slice(0, 7).reduce((a, x) => a + x.n, 0);
  return (
    <figure class="cal">
      <svg viewBox={`0 0 ${cw * 7} ${top + ch * 6}`} role="img" aria-labelledby="cal-t cal-d" data-testid="forecast">
        <title id="cal-t">復習予定のカレンダー</title>
        <desc id="cal-d">{`今日から 7 日間の復習は ${total7} 枚。${props.plan
          .filter((x) => x.n > 0)
          .slice(0, 10)
          .map((x) => `${labelMd(x.date)} ${x.n} 枚`)
          .join('、')}`}</desc>
        {WD.map((w, i) => (
          <text x={i * cw + cw / 2} y={14} class={`cal-wd ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}`} text-anchor="middle" key={w}>
            {w}
          </text>
        ))}
        {cells.map((d, i) => {
          const n = map.get(d) ?? 0;
          const past = d < props.today;
          const x = (i % 7) * cw;
          const y = top + Math.floor(i / 7) * ch;
          const op = n ? 0.18 + 0.82 * (n / max) : 0;
          const day = Number(d.slice(8));
          return (
            <g key={d} data-date={d} data-n={n}>
              <rect x={x + 2} y={y + 2} width={cw - 4} height={ch - 4} rx={7} class={`cal-cell ${past ? 'past' : ''} ${d === props.today ? 'today' : ''}`} />
              {n > 0 && <rect x={x + 2} y={y + 2} width={cw - 4} height={ch - 4} rx={7} class="cal-fill" fill-opacity={op} />}
              <text x={x + 7} y={y + 15} class={`cal-day ${n && op > 0.55 ? 'on-fill' : ''}`}>
                {day === 1 || i === 0 ? `${Number(d.slice(5, 7))}/${day}` : day}
              </text>
              {n > 0 && (
                <text x={x + cw - 7} y={y + ch - 9} text-anchor="end" class={`cal-n ${op > 0.55 ? 'on-fill' : ''}`}>
                  {n}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption class="muted small">数字はその日に復習する枚数（期限を過ぎたものは今日に数えています）。</figcaption>
    </figure>
  );
}

/** 直近 14 日の学習数（覚えていた・忘れた） */
function HistoryBars(props: { rows: { date: string; n: number; ok: number }[] }) {
  const max = Math.max(5, ...props.rows.map((r) => r.n));
  const w = 22;
  const h = 110;
  const sum = props.rows.reduce((a, r) => a + r.n, 0);
  return (
    <figure class="bars">
      <svg viewBox={`0 0 ${w * props.rows.length} ${h + 18}`} role="img" aria-labelledby="hb-t" data-testid="history">
        <title id="hb-t">{`直近 14 日の学習: 合計 ${sum} 回。${props.rows
          .filter((r) => r.n)
          .map((r) => `${labelMd(r.date)} ${r.n} 回（覚えていた ${r.ok}）`)
          .join('、')}`}</title>
        <line x1={0} x2={w * props.rows.length} y1={h} y2={h} class="axis" />
        {props.rows.map((r, i) => {
          const okH = (r.ok / max) * (h - 6);
          const ngH = ((r.n - r.ok) / max) * (h - 6);
          return (
            <g key={r.date}>
              <rect x={i * w + 4} y={h - okH} width={w - 8} height={okH} class="bar-ok" rx={2} />
              <rect x={i * w + 4} y={h - okH - ngH} width={w - 8} height={ngH} class="bar-ng" rx={2} />
              {(i % 2 === 1 || i === props.rows.length - 1) && (
                <text x={i * w + w / 2} y={h + 13} text-anchor="middle" class="bar-x">
                  {Number(r.date.slice(8))}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption class="legend small">
        <span class="key ok" /> 覚えていた <span class="key ng" /> 忘れた・難しい
      </figcaption>
    </figure>
  );
}

export function StatsView() {
  const { data, today, go } = useApp();
  const st = streak(data.log, today);
  const best = Math.max(data.best, bestStreak(data.log));
  const acc7 = accuracy(data.log, today, 7);
  const acc30 = accuracy(data.log, today, 30);
  const dist = distribution(data.cards);
  const total = data.cards.length || 1;
  const plan = forecast(data.cards, today, 42 - parseYmd(today).getDay());
  const weak = weakRanking(data.cards, 10);
  const studied = data.log[today]?.n ?? 0;
  const deckName = (id: string) => data.decks.find((d) => d.id === id)?.name ?? '';
  return (
    <div class="stack">
      <Section id="summary" title="記録">
        <div class="stats-grid">
          <Stat label="連続日数" value={<span class="num">{st.days}</span>} sub={`いちばん長い ${best} 日${st.todayDone || !st.days ? '' : '・今日まだ'}`} testid="stat-streak" />
          <Stat label="今日の目標" value={<span class="num">{`${studied}/${data.settings.goal}`}</span>} sub={studied >= data.settings.goal ? '達成！' : `あと ${data.settings.goal - studied} 枚`} testid="stat-goal" />
          <Stat label="正答率（7 日）" value={<span class="num">{acc7 === null ? '—' : `${acc7}%`}</span>} sub={`30 日 ${acc30 === null ? '—' : `${acc30}%`}`} testid="stat-acc" />
          <Stat label="カード" value={<span class="num">{data.cards.length}</span>} sub={`定着 ${dist.mature} 枚`} />
        </div>
      </Section>
      <Section id="levels" title="習熟度の分布">
        <div class="dist" role="img" aria-label={LEVELS.map((l) => `${LEVEL_LABEL[l]} ${dist[l]} 枚`).join('、')} data-testid="dist">
          {LEVELS.map((l) => (dist[l] ? <span key={l} class={`dist-seg lv-${l}`} style={{ flexGrow: dist[l] / total }} /> : null))}
        </div>
        <ul class="dist-legend">
          {LEVELS.map((l) => (
            <li key={l} data-level={l}>
              <span class={`key lv-${l}`} aria-hidden="true" />
              {LEVEL_LABEL[l]} <b class="num">{dist[l]}</b>
            </li>
          ))}
        </ul>
        <p class="muted small">覚えはじめ = 間隔 7 日未満、定着中 = 21 日未満、定着 = 21 日以上。</p>
      </Section>
      <Section id="calendar" title="復習予定のカレンダー">
        <ForecastCalendar today={today} plan={plan} />
      </Section>
      <Section id="history" title="この 2 週間">
        <HistoryBars rows={history(data.log, today, 14)} />
      </Section>
      <Section
        id="weak"
        title="苦手ランキング"
        actions={
          weak.length > 0 ? (
            <button type="button" class="btn small" onClick={() => go('study', { study: { deck: '', weak: true } })} data-testid="study-weak">
              苦手だけ練習
            </button>
          ) : undefined
        }
      >
        {weak.length === 0 ? (
          <p class="muted">まだ苦手なカードはありません。忘れたカードや正答率の低いカードがここに出ます。</p>
        ) : (
          <ol class="weak-list" data-testid="weak-list">
            {weak.map((c) => (
              <li key={c.id}>
                <span class="weak-front">
                  <Rich text={c.front} cloze="show" />
                </span>
                <span class="weak-back">{plain(c.back)}</span>
                <span class="muted small">
                  {deckName(c.deck)}・忘れた {c.srs.lapses} 回・正答 {c.seen ? Math.round((c.ok / c.seen) * 100) : 0}%
                </span>
              </li>
            ))}
          </ol>
        )}
      </Section>
      <AdSlot />
    </div>
  );
}
