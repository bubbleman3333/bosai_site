import { useState } from 'preact/hooks';
import { BADGES, RANKS, goalProgress, rankOf, weakKeys, type RecordItem } from '../lib/stats.ts';
import type { KeyStats } from '../lib/session.ts';
import type { Layout } from '../lib/keyboard.ts';
import { Keyboard } from './Keyboard.tsx';

type Props = {
  history: RecordItem[];
  keyStats: KeyStats;
  streak: { current: number; best: number; today: boolean };
  msToday: number;
  goalMin: number;
  badges: Record<string, number>;
  layout: Layout;
  onGoal: (min: number) => void;
  onExport: () => void;
  onClear: () => void;
  onWeak: () => void;
};

const fmtDate = (t: number) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** 1 系列の折れ線（KPM・正確さを別々のグラフに。軸は 1 つ） */
function LineChart({ id, title, values, labels, max, unit }: { id: string; title: string; values: number[]; labels: string[]; max: number; unit: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600;
  const H = 180;
  const pl = 40;
  const pr = 12;
  const pt = 26;
  const pb = 24;
  const n = values.length;
  const x = (i: number) => (n <= 1 ? pl + (W - pl - pr) / 2 : pl + (i / (n - 1)) * (W - pl - pr));
  const y = (v: number) => pt + (1 - v / max) * (H - pt - pb);
  const ticks = [0, max / 2, max];
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = values[n - 1];
  return (
    <figure class="chart" aria-labelledby={`${id}-cap`}>
      <figcaption id={`${id}-cap`} class="chart-cap">
        {title}（直近 {n} 回）
        {hover !== null && (
          <span class="chart-tip" role="status">
            {labels[hover]}: {values[hover]}
            {unit}
          </span>
        )}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} class="chart-svg" role="img" aria-label={`${title}。最新 ${last}${unit}、最高 ${Math.max(...values)}${unit}`} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pl} x2={W - pr} y1={y(t)} y2={y(t)} class="grid" />
            <text x={pl - 6} y={y(t) + 4} class="axis" text-anchor="end">
              {Math.round(t)}
            </text>
          </g>
        ))}
        <polyline points={pts} class="line" />
        {values.map((v, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(v)} r={hover === i ? 5 : 3.5} class="dot" />
            <rect
              x={x(i) - (W - pl - pr) / Math.max(2, n) / 2}
              y={pt}
              width={(W - pl - pr) / Math.max(2, n)}
              height={H - pt - pb}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
            >
              <title>
                {labels[i]}: {v}
                {unit}
              </title>
            </rect>
          </g>
        ))}
        <text x={x(n - 1)} y={y(last) - 10} class="label" text-anchor="end">
          {last}
          {unit}
        </text>
      </svg>
    </figure>
  );
}

export function Growth(p: Props) {
  const h = p.history;
  const recent = h.slice(-30);
  const bestScore = h.slice(-10).reduce((m, r) => Math.max(m, r.score), 0);
  const rank = rankOf(bestScore);
  const g = goalProgress(p.msToday, p.goalMin);
  const totalKeys = h.reduce((s, r) => s + r.correct, 0);
  const totalMin = Math.round(h.reduce((s, r) => s + r.ms, 0) / 60000);
  const heat: Record<string, number> = {};
  for (const [k, [hit, miss]] of Object.entries(p.keyStats)) if (hit + miss >= 3) heat[k] = miss / (hit + miss);
  const weak = weakKeys(p.keyStats);
  const [showAll, setShowAll] = useState(false);
  const rows = h.slice().reverse().slice(0, showAll ? 200 : 15);

  return (
    <div class="growth">
      <h2 class="sr-only">記録と成長</h2>
      <div class="cards">
        <div class="card stat-card">
          <p class="sc-k">いまの段位</p>
          <p class="sc-v" data-testid="g-rank">
            Lv.{rank.lv} {rank.name}
          </p>
          <p class="sc-s">
            {rank.group}・最近 10 回の最高スコア {bestScore}
          </p>
        </div>
        <div class="card stat-card">
          <p class="sc-k">連続練習</p>
          <p class="sc-v" data-testid="g-streak">
            {p.streak.current} 日
          </p>
          <p class="sc-s">
            最長 {p.streak.best} 日{p.streak.current > 0 && !p.streak.today ? '・今日練習すると続きます' : ''}
          </p>
        </div>
        <div class="card stat-card">
          <p class="sc-k">今日の目標</p>
          <p class="sc-v">
            {g.min} / {p.goalMin} 分{g.done ? ' 達成' : ''}
          </p>
          <div class="meter" role="progressbar" aria-label="今日の目標の進み具合" aria-valuemin={0} aria-valuemax={100} aria-valuenow={g.pct}>
            <span style={{ width: `${g.pct}%` }} />
          </div>
          <label class="goal-sel">
            目標
            <select value={String(p.goalMin)} onChange={(e) => p.onGoal(Number((e.currentTarget as HTMLSelectElement).value))}>
              {[3, 5, 10, 15, 20, 30].map((m) => (
                <option key={m} value={m}>
                  {m} 分
                </option>
              ))}
            </select>
          </label>
        </div>
        <div class="card stat-card">
          <p class="sc-k">これまで</p>
          <p class="sc-v">{h.length} 回</p>
          <p class="sc-s">
            累計 {totalKeys.toLocaleString('ja-JP')} 打・{totalMin} 分
          </p>
        </div>
      </div>

      {h.length === 0 ? (
        <p class="empty">まだ記録がありません。測定や練習を 1 回終えると、ここにグラフ・苦手キー・バッジが出ます。</p>
      ) : (
        <div class="charts">
          <LineChart id="ch-kpm" title="KPM の推移" values={recent.map((r) => Math.round(r.kpm))} labels={recent.map((r) => `${fmtDate(r.at)} ${r.label}`)} max={Math.max(100, Math.ceil(Math.max(...recent.map((r) => r.kpm)) / 100) * 100)} unit="" />
          <LineChart id="ch-acc" title="正確さの推移（%）" values={recent.map((r) => r.acc)} labels={recent.map((r) => `${fmtDate(r.at)} ${r.label}`)} max={100} unit="%" />
        </div>
      )}

      <section class="card" aria-labelledby="heat-h">
        <h3 id="heat-h" class="card-h">
          苦手キーのヒートマップ
        </h3>
        <p class="hint">ミスの多いキーほど濃い色です。キーにマウスを重ねるとミス率が出ます。</p>
        <div role="img" aria-label={weak.length ? `ミスの多いキー: ${weak.map((w) => `${w.key.toUpperCase()} ${Math.round(w.rate * 100)}%`).join('、')}` : 'まだ苦手キーのデータがありません'}>
          <Keyboard layout={p.layout} heat={heat} />
        </div>
        {weak.length > 0 ? (
          <p class="weak-list">
            ミス率の高いキー:{' '}
            {weak.map((w) => (
              <kbd key={w.key} class="mk">
                {w.key.toUpperCase()} {Math.round(w.rate * 100)}%
              </kbd>
            ))}
            <button type="button" class="btn btn-small" onClick={p.onWeak}>
              苦手キー集中で練習
            </button>
          </p>
        ) : (
          <p class="hint">5 回以上打ったキーでミスがあると、ここに出ます。</p>
        )}
      </section>

      <section class="card" aria-labelledby="badge-h">
        <h3 id="badge-h" class="card-h">
          バッジ（{Object.keys(p.badges).length} / {BADGES.length}）
        </h3>
        <ul class="badges">
          {BADGES.map((b) => {
            const on = p.badges[b.id];
            return (
              <li key={b.id} class={`badge${on ? ' is-on' : ''}`} data-badge={b.id}>
                <span class="badge-icon" aria-hidden="true">
                  {on ? '★' : '☆'}
                </span>
                <span class="badge-name">{b.name}</span>
                <span class="badge-desc">
                  {b.desc}
                  {on ? '（獲得済み）' : '（未獲得）'}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section class="card" aria-labelledby="ranks-h">
        <h3 id="ranks-h" class="card-h">
          段位の一覧
        </h3>
        <p class="hint">スコア = KPM × 正確さ²（正確さ 100% なら KPM と同じ）。ミスが多いと下がります。</p>
        <ol class="ranks">
          {RANKS.map((r, i) => (
            <li key={r.name} class={i + 1 === rank.lv ? 'is-cur' : ''}>
              <span class="r-lv">Lv.{i + 1}</span> <span class="r-name">{r.name}</span> <span class="r-group">{r.group}</span>
              <span class="r-min">スコア {r.min}〜</span>
            </li>
          ))}
        </ol>
      </section>

      <section class="card" aria-labelledby="hist-h">
        <h3 id="hist-h" class="card-h">
          履歴
        </h3>
        {h.length === 0 ? (
          <p class="hint">まだありません。</p>
        ) : (
          <div class="table-wrap" tabIndex={0} role="region" aria-labelledby="hist-h">
            <table class="hist" data-testid="history">
              <thead>
                <tr>
                  <th scope="col">日時</th>
                  <th scope="col">コース</th>
                  <th scope="col">KPM</th>
                  <th scope="col">WPM</th>
                  <th scope="col">正確さ</th>
                  <th scope="col">ミス</th>
                  <th scope="col">段位</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.at}>
                    <td>{fmtDate(r.at)}</td>
                    <td>{r.label}</td>
                    <td>{Math.round(r.kpm)}</td>
                    <td>{Math.round(r.wpm)}</td>
                    <td>{r.acc}%</td>
                    <td>{r.miss}</td>
                    <td>{rankOf(r.score).name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {h.length > 15 && (
          <button type="button" class="btn btn-small" onClick={() => setShowAll(!showAll)}>
            {showAll ? '最近 15 件だけ表示' : 'すべて表示'}
          </button>
        )}
        <div class="data-actions">
          <button type="button" class="btn btn-small" onClick={p.onExport} disabled={h.length === 0}>
            記録を書き出す（JSON）
          </button>
          <button type="button" class="btn btn-small btn-danger" onClick={p.onClear} disabled={h.length === 0}>
            記録をすべて消す
          </button>
        </div>
        <p class="hint">記録はこのブラウザにだけ保存されています。外部には送信しません。</p>
      </section>
    </div>
  );
}
