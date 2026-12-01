import { useState } from 'preact/hooks';
import { EMPTY_SW, elapsed, isRunning, lap, lapRows, recordsCsv, toggle } from '../core/clockwork.ts';
import { formatClock } from '../core/duration.ts';
import { newId } from '../core/state.ts';
import type { Ctx } from './ctx.ts';
import { download } from './ui.tsx';

const fmtDate = (t: number) => {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

export const swActions = {
  toggle: (c: Ctx) => c.update((s) => ({ ...s, sw: { ...s.sw, run: toggle(s.sw.run, Date.now()) } })),
  lapOrReset: (c: Ctx) => c.update((s) => (isRunning(s.sw.run) ? { ...s, sw: lap(s.sw, Date.now()) } : { ...s, sw: EMPTY_SW })),
};

export function StopwatchView({ c }: { c: Ctx }) {
  const { s, now } = c;
  const sw = s.sw;
  const t = elapsed(sw.run, now);
  const running = isRunning(sw.run);
  const rows = lapRows(sw.laps);
  const curLap = t - (sw.laps.length ? sw.laps[sw.laps.length - 1] : 0);
  const [name, setName] = useState('');

  const save = () => {
    const rec = { id: newId(), name: name.trim() || `記録 ${s.records.length + 1}`, at: Date.now(), total: t, laps: sw.laps };
    c.update((x) => ({ ...x, records: [rec, ...x.records].slice(0, 50) }));
    setName('');
    c.toast(`「${rec.name}」を保存しました`);
  };

  return (
    <div class="view view-sw">
      <section class="card display-card" aria-labelledby="sw-h">
        <h2 id="sw-h" class="visually-hidden">
          ストップウォッチ
        </h2>
        <p class="big-num num" data-testid="sw-time">
          {formatClock(t, { hundredths: true })}
        </p>
        {sw.laps.length > 0 && (
          <p class="sub-num num" data-testid="sw-lap-now">
            ラップ {sw.laps.length + 1}: {formatClock(curLap, { hundredths: true })}
          </p>
        )}
        <div class="actions actions-big">
          <button type="button" class="btn btn-round" data-testid="sw-lap" onClick={() => swActions.lapOrReset(c)} disabled={!running && t === 0}>
            {running ? 'ラップ' : 'リセット'}
          </button>
          <button type="button" class={`btn btn-round ${running ? 'btn-alert' : 'btn-primary'}`} data-testid="sw-toggle" onClick={() => swActions.toggle(c)}>
            {running ? 'ストップ' : t > 0 ? '再開' : 'スタート'}
          </button>
        </div>
        <div class="actions">
          <button type="button" class="btn btn-ghost" onClick={() => c.openBig({ kind: 'sw' })}>
            全画面
          </button>
        </div>
      </section>

      {rows.length > 0 && (
        <section class="card" aria-labelledby="laps-h">
          <h2 id="laps-h" class="card-h">
            ラップ（{rows.length}）
          </h2>
          <div class="table-wrap" role="region" aria-labelledby="laps-h" tabindex={0}>
            <table class="data-table" data-testid="laps">
              <thead>
                <tr>
                  <th scope="col">周</th>
                  <th scope="col">ラップ</th>
                  <th scope="col">スプリット（通算）</th>
                </tr>
              </thead>
              <tbody>
                {[...rows].reverse().map((r) => (
                  <tr class={r.best ? 'is-best' : r.worst ? 'is-worst' : ''}>
                    <th scope="row">{r.n}</th>
                    <td class="num">
                      {formatClock(r.lap, { hundredths: true })}
                      {r.best && <span class="tag tag-ok">最速</span>}
                      {r.worst && <span class="tag tag-warn">最遅</span>}
                    </td>
                    <td class="num">{formatClock(r.split, { hundredths: true })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section class="card" aria-labelledby="rec-h">
        <h2 id="rec-h" class="card-h">
          記録の保存
        </h2>
        <div class="inline-form">
          <label for="rec-name">記録の名前</label>
          <input id="rec-name" type="text" maxLength={40} placeholder="例: 朝のランニング" value={name} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
          <button type="button" class="btn" data-testid="sw-save" onClick={save} disabled={running || t === 0}>
            いまの記録を保存
          </button>
        </div>
        <p class="hint">止めてから保存できます。記録はこの端末のブラウザにだけ残ります（最大 50 件）。</p>
        {s.records.length > 0 && (
          <>
            <ul class="records" data-testid="records">
              {s.records.map((r) => (
                <li>
                  <span class="rec-name">{r.name}</span>
                  <span class="num rec-total">{formatClock(r.total, { hundredths: true })}</span>
                  <span class="rec-meta">
                    {fmtDate(r.at)}・ラップ {r.laps.length}
                  </span>
                  <button type="button" class="icon-btn" aria-label={`記録「${r.name}」を削除`} onClick={() => c.update((x) => ({ ...x, records: x.records.filter((y) => y.id !== r.id) }))}>
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <div class="actions">
              <button type="button" class="btn" data-testid="sw-csv" onClick={() => download('tokei-stopwatch.csv', recordsCsv(s.records, fmtDate))}>
                CSV で保存
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
