import { useEffect, useState } from 'preact/hooks';
import { parseStats, statsView, type StatsView } from '../lib/stats';
import { t } from '../lib/i18n';
import { DEFAULT_SLUG } from '../quizzes/paths';
import { useQuiz } from './QuizContext';

let cache: Promise<unknown> | null = null;
function fetchStats(url: string): Promise<unknown> {
  // 同じサイト内の静的 JSON。失敗したら何も出さない
  cache ??= fetch(url, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return cache;
}

/** みんなの結果（条件を満たすときだけ表示）。me を渡すとそのタイプを強調 */
export function StatsBlock({ me }: { me?: string }) {
  const { def, ui, base, typeMap } = useQuiz();
  const [view, setView] = useState<StatsView | null>(null);
  useEffect(() => {
    if (def.slug !== DEFAULT_SLUG) return;
    let alive = true;
    fetchStats(`${base}stats.json`).then((v) => {
      if (alive) setView(statsView(parseStats(v), def.types.map((x) => x.id)));
    });
    return () => {
      alive = false;
    };
  }, [def]);
  if (!view) return null;
  const mine = me ? view.rows.find((r) => r.id === me) : undefined;
  const max = Math.max(...view.rows.map((r) => r.pct), 1);
  return (
    <section class="panel" aria-labelledby="stats-title" data-testid="stats">
      <h2 class="section-title" id="stats-title">{ui.statsTitle}</h2>
      {mine && (
        <p class="stats-mine" data-testid="stats-mine">
          <b>{typeMap[mine.id].name}</b>: {t(ui.statsRank, { pct: mine.pct, rank: mine.rank })}
        </p>
      )}
      <ul class="reset stats-list">
        {view.rows.map((r) => (
          <li key={r.id} class={r.id === me ? 'is-me' : ''}>
            <span class="name">{typeMap[r.id].name}</span>
            <span class="bar-track" aria-hidden="true">
              <span class="bar-fill" style={{ width: `${(r.pct / max) * 100}%`, display: 'block' }} />
            </span>
            <span class="pct">{r.pct}%</span>
          </li>
        ))}
      </ul>
      <p class="muted" style={{ margin: '10px 0 0', fontSize: '13px' }}>
        {t(ui.statsAsOf, { date: ui.formatDate(view.updatedAt), total: view.total.toLocaleString(ui.htmlLang) })}
      </p>
    </section>
  );
}
