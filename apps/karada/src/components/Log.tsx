import { useRef, useState } from 'preact/hooks';
import { JASSO_BANDS, bandOf, bmi, inRange, isNum } from '../lib/body.ts';
import { addDays, jpDate, toDays, todayYmd } from '../lib/dates.ts';
import { downloadText } from '../lib/image.ts';
import { entryOnOrBefore, fromCsv, movingAvg, toCsv, upsert, type Entry, type Profile } from '../lib/storage.ts';
import { Badge, Card, Empty, NumField, Seg, fmt } from './ui.tsx';

type Range = '30' | '90' | '365' | 'all';

function Chart({ log, goal, range }: { log: Entry[]; goal: number | null; range: Range }) {
  const end = log[log.length - 1].date;
  const start = range === 'all' ? log[0].date : addDays(end, -Number(range) + 1);
  const avgAll = movingAvg(log);
  const pts = log.map((e, i) => ({ e, avg: avgAll[i] })).filter((p) => p.e.date >= start);
  if (pts.length === 0) return <Empty>この期間の記録はありません。</Empty>;
  const W = 480;
  const H = 240;
  const P = { l: 46, r: 10, t: 16, b: 30 };
  const ys = pts.map((p) => p.e.weight).concat(isNum(goal) ? [goal] : []);
  let lo = Math.min(...ys);
  let hi = Math.max(...ys);
  if (hi - lo < 2) {
    lo -= 1;
    hi += 1;
  }
  lo = Math.floor(lo - 0.5);
  hi = Math.ceil(hi + 0.5);
  // 期間より記録が短いときは、最初の記録から描く（右端に詰まらないように）
  const from = pts[0].e.date;
  const d0 = toDays(from);
  const d1 = Math.max(toDays(end), d0 + 1);
  const x = (d: string) => P.l + ((toDays(d) - d0) / (d1 - d0)) * (W - P.l - P.r);
  const y = (w: number) => P.t + ((hi - w) / (hi - lo)) * (H - P.t - P.b);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.e.date).toFixed(1)},${y(p.e.weight).toFixed(1)}`).join('');
  const avgPts = pts.filter((p) => p.avg !== null);
  const avg = avgPts.map((p, i) => `${i ? 'L' : 'M'}${x(p.e.date).toFixed(1)},${y(p.avg!).toFixed(1)}`).join('');
  const step = Math.max(1, Math.ceil((hi - lo) / 5));
  const ticks: number[] = [];
  for (let v = lo; v <= hi; v += step) ticks.push(v);
  const first = pts[0].e;
  const last = pts[pts.length - 1].e;
  const label = `体重のグラフ。${jpDate(first.date, false)} ${fmt(first.weight)} kg から ${jpDate(last.date, false)} ${fmt(last.weight)} kg まで、${pts.length} 件の記録。`;
  return (
    <figure class="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} data-testid="log-chart">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} class="grid" />
            <text x={P.l - 6} y={y(t) + 4} class="tick" text-anchor="end">
              {t}
            </text>
          </g>
        ))}
        <text x={P.l} y={H - 8} class="tick">
          {jpDate(from, false).replace(/^\d+年/, '')}
        </text>
        <text x={W - P.r} y={H - 8} class="tick" text-anchor="end">
          {jpDate(end, false).replace(/^\d+年/, '')}
        </text>
        {isNum(goal) && (
          <>
            <line x1={P.l} x2={W - P.r} y1={y(goal)} y2={y(goal)} class="goal" />
            <text x={W - P.r - 4} y={y(goal) - 6} class="tick goal-t" text-anchor="end">
              目標 {fmt(goal)}
            </text>
          </>
        )}
        <path d={line} class="wline" />
        {avg && <path d={avg} class="aline" />}
        {pts.map((p) => (
          <circle cx={x(p.e.date)} cy={y(p.e.weight)} r={pts.length > 60 ? 2 : 3.5} class="dot" key={p.e.date} />
        ))}
      </svg>
      <figcaption class="legend">
        <span class="lg-w">体重</span>
        <span class="lg-a">移動平均（直近 7 回）</span>
        {isNum(goal) && <span class="lg-g">目標</span>}
      </figcaption>
    </figure>
  );
}

export function LogTool({ log, setLog, profile, goal, setGoal }: { log: Entry[]; setLog: (l: Entry[]) => void; profile: Profile; goal: number | null; setGoal: (g: number | null) => void }) {
  const today = todayYmd();
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState<number | null>(log.length ? log[log.length - 1].weight : profile.weight);
  const [fat, setFat] = useState<number | null>(null);
  const [waist, setWaist] = useState<number | null>(null);
  const [memo, setMemo] = useState('');
  const [range, setRange] = useState<Range>('90');
  const [msg, setMsg] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const save = (e: Event) => {
    e.preventDefault();
    if (!isNum(weight) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setMsg('日付と体重を入れてください。');
      return;
    }
    const exists = log.some((x) => x.date === date);
    setLog(upsert(log, { date, weight, fat: fat ?? undefined, waist: waist ?? undefined, memo }));
    setMsg(`${jpDate(date)}の記録を${exists ? '上書き' : '保存'}しました。`);
    setMemo('');
  };

  const last = log[log.length - 1];
  const prev = log.length > 1 ? log[log.length - 2] : null;
  const ago30 = last ? entryOnOrBefore(log, addDays(last.date, -30)) : null;
  const h = profile.height;
  const lastBmi = last && inRange(h, { min: 100, max: 250 }) ? bmi(h, last.weight) : null;
  const diff = (a: number, b: number) => `${a - b >= 0 ? '+' : '−'}${fmt(Math.abs(a - b))} kg`;

  const exportCsv = () => {
    downloadText('﻿' + toCsv(log), `karada-weight-${today}.csv`);
    setMsg(`${log.length} 件を CSV で書き出しました。`);
  };
  const importCsv = async (f: File) => {
    const text = await f.text();
    const { entries, skipped } = fromCsv(text);
    let next = log;
    for (const e of entries) next = upsert(next, e);
    setLog(next);
    setMsg(`${entries.length} 件を読み込みました${skipped ? `（読めなかった行 ${skipped} 件）` : ''}。`);
  };

  const rows = [...log].reverse();
  return (
    <div class="tool">
      <Card title="きょうの記録">
        <form class="log-form" onSubmit={save}>
          <div class="field">
            <label for="log-date">日付</label>
            <input id="log-date" type="date" value={date} max={addDays(today, 1)} onInput={(e) => setDate((e.target as HTMLInputElement).value)} />
          </div>
          <NumField label="体重" unit="kg" value={weight} onChange={setWeight} min={2} max={300} step={0.1} testId="log-weight" />
          <details class="more">
            <summary>体脂肪率・腹囲・メモ（任意）</summary>
            <NumField label="体脂肪率" unit="%" value={fat} onChange={setFat} min={1} max={79} step={0.1} testId="log-fat" />
            <NumField label="腹囲" unit="cm" value={waist} onChange={setWaist} min={30} max={250} step={0.5} testId="log-waist" />
            <div class="field">
              <label for="log-memo">メモ</label>
              <input id="log-memo" type="text" maxLength={200} value={memo} onInput={(e) => setMemo((e.target as HTMLInputElement).value)} />
            </div>
          </details>
          <button type="submit" class="btn primary wide">
            記録する
          </button>
        </form>
        <p class="status" role="status" data-testid="log-msg">
          {msg}
        </p>
      </Card>

      <Card title="変化を見る">
        {log.length === 0 ? (
          <Empty>まだ記録がありません。体重を入れて「記録する」を押すと、ここにグラフが出ます。</Empty>
        ) : (
          <>
            <dl class="stats">
              <div>
                <dt>最新</dt>
                <dd data-testid="log-latest">{fmt(last.weight)} kg</dd>
              </div>
              <div>
                <dt>前回から</dt>
                <dd>{prev ? diff(last.weight, prev.weight) : '—'}</dd>
              </div>
              <div>
                <dt>30 日前から</dt>
                <dd>{ago30 ? diff(last.weight, ago30.weight) : '—'}</dd>
              </div>
              <div>
                <dt>BMI</dt>
                <dd>
                  {lastBmi !== null ? (
                    <>
                      {fmt(lastBmi)} <Badge level={bandOf(JASSO_BANDS, lastBmi).level}>{bandOf(JASSO_BANDS, lastBmi).label}</Badge>
                    </>
                  ) : (
                    <span class="small">身長を入れると表示</span>
                  )}
                </dd>
              </div>
              {isNum(goal) && (
                <div>
                  <dt>目標まで</dt>
                  <dd>{diff(last.weight, goal)}</dd>
                </div>
              )}
            </dl>
            <Seg
              label="グラフの期間"
              name="log-range"
              value={range}
              options={[
                { v: '30', label: '30 日' },
                { v: '90', label: '90 日' },
                { v: '365', label: '1 年' },
                { v: 'all', label: 'すべて' },
              ]}
              onChange={setRange}
            />
            <Chart log={log} goal={goal} range={range} />
          </>
        )}
        <NumField label="目標体重（任意・グラフに線を出す）" unit="kg" value={goal} onChange={setGoal} min={20} max={300} step={0.5} testId="log-goal" />
        {isNum(goal) && inRange(h, { min: 100, max: 250 }) && bmi(h, goal) < 18.5 && <p class="inline-note">目標体重の BMI は {fmt(bmi(h, goal))} で「低体重」にあたります。目標を見直してください。</p>}
      </Card>

      {log.length > 0 && (
        <Card title={`記録の一覧（${log.length} 件）`}>
          <div class="table-wrap" tabIndex={0} role="region" aria-label="記録の一覧">
            <table class="table" data-testid="log-table">
              <caption class="sr-only">体重の記録（新しい順）</caption>
              <thead>
                <tr>
                  <th scope="col">日付</th>
                  <th scope="col">体重</th>
                  <th scope="col">体脂肪率</th>
                  <th scope="col">腹囲</th>
                  <th scope="col">メモ</th>
                  <th scope="col">
                    <span class="sr-only">操作</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {(showAll ? rows : rows.slice(0, 14)).map((e) => (
                  <tr key={e.date}>
                    <th scope="row">{jpDate(e.date)}</th>
                    <td>{fmt(e.weight)} kg</td>
                    <td>{e.fat !== undefined ? `${fmt(e.fat)}%` : '—'}</td>
                    <td>{e.waist !== undefined ? `${fmt(e.waist)} cm` : '—'}</td>
                    <td class="memo">{e.memo ?? ''}</td>
                    <td>
                      <button type="button" class="btn small ghost" aria-label={`${jpDate(e.date)}の記録を削除`} onClick={() => setLog(log.filter((x) => x.date !== e.date))}>
                        削除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 14 && (
            <button type="button" class="btn ghost" onClick={() => setShowAll(!showAll)}>
              {showAll ? '新しい 14 件だけ表示' : `すべて表示（${rows.length} 件）`}
            </button>
          )}
        </Card>
      )}

      <Card title="書き出し・読み込み">
        <div class="actions">
          <button type="button" class="btn" onClick={exportCsv} disabled={log.length === 0}>
            CSV で書き出す
          </button>
          <button type="button" class="btn ghost" onClick={() => fileRef.current?.click()}>
            CSV を読み込む
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            class="sr-only"
            tabIndex={-1}
            aria-label="CSV ファイルを選ぶ"
            data-testid="log-file"
            onChange={(e) => {
              const f = (e.target as HTMLInputElement).files?.[0];
              if (f) void importCsv(f);
              (e.target as HTMLInputElement).value = '';
            }}
          />
          {log.length > 0 &&
            (confirmClear ? (
              <>
                <button
                  type="button"
                  class="btn danger"
                  onClick={() => {
                    setLog([]);
                    setConfirmClear(false);
                    setMsg('記録をすべて消しました。');
                  }}
                >
                  本当に消す
                </button>
                <button type="button" class="btn ghost" onClick={() => setConfirmClear(false)}>
                  やめる
                </button>
              </>
            ) : (
              <button type="button" class="btn ghost" onClick={() => setConfirmClear(true)}>
                記録をすべて消す
              </button>
            ))}
        </div>
        <p class="small">記録はこの端末のブラウザにだけ保存され、外部には送信されません。機種変更やブラウザのデータ削除に備えて、ときどき CSV で書き出しておくと安心です（列: 日付, 体重, 体脂肪率, 腹囲, メモ）。</p>
      </Card>
    </div>
  );
}
