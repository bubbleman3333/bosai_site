/** 記録: 連続日数・最近の結果・苦手の分析・まちがえた問題 */
import type { Problem } from '../gen/types.ts';
import { fmtMs, streak, weakTags, type Session } from '../lib/records.ts';

export function Records({ records, missed, now, onMissed, onClear }: { records: Session[]; missed: Problem[]; now: number; onMissed: () => void; onClear: () => void }) {
  const st = streak(records, now);
  const weak = weakTags(records).filter((w) => w.rate < 1).slice(0, 5);
  const recent = records.slice(-5).reverse();
  return (
    <section class="card records" aria-labelledby="rec-h" id="records">
      <h2 class="card-h" id="rec-h">
        がんばりの記録
      </h2>
      {!records.length ? (
        <p class="muted">「画面で解く」で答え合わせをすると、連続日数・タイム・苦手な問題がここに記録されます（この端末の中だけに保存）。</p>
      ) : (
        <>
          <div class="stats">
            <p class="stat">
              <span class="stat-n">{st.days}</span>
              <span class="stat-l">日連続{st.today ? '' : '（今日はまだ）'}</span>
            </p>
            <p class="stat">
              <span class="stat-n">{records.length}</span>
              <span class="stat-l">回 取り組んだ</span>
            </p>
            <p class="stat">
              <span class="stat-n">{records.reduce((s, r) => s + r.correct, 0)}</span>
              <span class="stat-l">問 正解</span>
            </p>
          </div>
          {weak.length ? (
            <div class="weak">
              <h3>苦手かもしれない問題</h3>
              <ul>
                {weak.map((w) => (
                  <li key={w.tag}>
                    <span class="w-tag">{w.tag}</span>
                    <span class="w-bar" aria-hidden="true">
                      <span style={{ width: `${Math.round(w.rate * 100)}%` }} />
                    </span>
                    <span class="w-rate">
                      正答率 {Math.round(w.rate * 100)}%（{w.ok}/{w.total}）
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <h3>最近の結果</h3>
          <ul class="recent">
            {recent.map((r, i) => (
              <li key={i}>
                <span class="r-date">{new Date(r.at).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })}</span>
                <span class="r-title">{r.title}</span>
                <span class="r-score">
                  {r.correct}/{r.total}
                </span>
                <span class="r-time">{fmtMs(r.ms)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div class="rec-actions">
        {missed.length ? (
          <button type="button" class="btn primary" onClick={onMissed}>
            まちがえた問題を練習（{missed.length}問）
          </button>
        ) : null}
        {records.length || missed.length ? (
          <button type="button" class="btn ghost" onClick={onClear}>
            記録を消す
          </button>
        ) : null}
      </div>
    </section>
  );
}
