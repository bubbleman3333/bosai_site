import { useState } from 'preact/hooks';
import { csvToFills, fillsToCsv } from '../core/csv.ts';
import { analyze, byPeriod, quickNenpi, summarize, type Fill } from '../core/fuel.ts';
import { MAX_FILLS, newId } from '../core/store.ts';
import { MonthBars, NenpiChart } from './chart.tsx';
import { useApp, useForm } from './ctx.ts';
import { Big, Card, Check, Note, Num, Seg, Select, TextIn, download, fmt, fmtFixed, pickFile, yen } from './ui.tsx';

type Draft = { date: string; odo: number; liters: number; amount: number; unit: number; full: boolean; missed: boolean; memo: string };

export function Log() {
  const { car, data, update, updateCar, toast, today } = useApp();
  const ev = car.power === 'ev';
  const lu = ev ? 'kWh' : 'L';
  const nu = ev ? 'km/kWh' : 'km/L';
  const blank = (): Draft => ({ date: today, odo: 0, liters: 0, amount: 0, unit: 0, full: true, missed: false, memo: '' });
  const [d, setD] = useState<Draft>(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useForm('quick', { km: 0, liters: 0 });
  const [view, setView] = useForm('logview', { period: 'month' as 'month' | 'year', chart: 'nenpi' as 'nenpi' | 'money' });

  const { rows, intervals } = analyze(car.fills);
  const s = summarize(car.fills);
  const periods = byPeriod(car.fills, view.period);
  const monthly = byPeriod(car.fills, 'month');
  const lastOdo = s.lastOdo;
  const amount = d.amount || (d.unit && d.liters ? Math.round(d.unit * d.liters) : 0);
  const unitShown = d.liters > 0 && amount > 0 ? Math.round((amount / d.liters) * 10) / 10 : 0;
  const qn = quickNenpi(q.km, q.liters);

  const submit = (e: Event) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return setErr('日付を入れてください');
    if (!(d.odo > 0)) return setErr('走行距離（オドメーターの値）を入れてください');
    if (!(d.liters > 0)) return setErr(`給油量（${lu}）を入れてください`);
    if (!editing && car.fills.length >= MAX_FILLS) return setErr(`1 台に記録できるのは ${MAX_FILLS} 件までです`);
    setErr('');
    const fill: Fill = { id: editing ?? newId('f'), date: d.date, odo: Math.round(d.odo), liters: d.liters, amount, full: d.full, missed: d.missed, memo: d.memo.slice(0, 100) };
    const before = car.fills;
    updateCar((c) => ({ ...c, fills: editing ? c.fills.map((x) => (x.id === editing ? fill : x)) : [...c.fills, fill] }));
    toast(editing ? '記録を直しました' : `記録しました（${fmt(d.liters, 2)} ${lu}・${yen(amount)}）`, () => updateCar((c) => ({ ...c, fills: before })));
    setEditing(null);
    setD(blank());
  };

  const edit = (f: Fill) => {
    setEditing(f.id);
    setD({ date: f.date, odo: f.odo, liters: f.liters, amount: f.amount, unit: 0, full: f.full, missed: !!f.missed, memo: f.memo ?? '' });
    document.getElementById('kyuuyu-form')?.scrollIntoView({ block: 'start' });
  };
  const remove = (f: Fill) => {
    const before = car.fills;
    updateCar((c) => ({ ...c, fills: c.fills.filter((x) => x.id !== f.id) }));
    toast(`${f.date} の記録を削除しました`, () => updateCar((c) => ({ ...c, fills: before })));
  };

  const exportCsv = () => {
    // ファイル名は英数字だけにする（日本語のファイル名は一部のブラウザで「download」になってしまう）
    const n = data.cars.findIndex((c) => c.id === car.id) + 1;
    download(`kuruma-kyuuyu${n > 1 ? `-car${n}` : ''}-${today}.csv`, fillsToCsv(car.fills), 'text/csv;charset=utf-8');
    toast('CSV を保存しました');
  };
  const importCsv = async () => {
    const text = await pickFile('.csv,text/csv');
    if (text === null) return;
    const r = csvToFills(text);
    if (!r.fills.length) return toast(`読み込めませんでした。${r.errors[0] ?? ''}`);
    const have = new Set(car.fills.map((f) => `${f.date}|${f.odo}|${f.liters}`));
    const add = r.fills.filter((f) => !have.has(`${f.date}|${f.odo}|${f.liters}`)).slice(0, MAX_FILLS - car.fills.length);
    const before = car.fills;
    updateCar((c) => ({ ...c, fills: [...c.fills, ...add.map((f) => ({ ...f, id: newId('f') }))] }));
    toast(`${add.length} 件を読み込みました${r.fills.length - add.length ? `（同じ記録 ${r.fills.length - add.length} 件は飛ばしました）` : ''}${r.errors.length ? `。読めない行 ${r.errors.length} 行` : ''}`, () => updateCar((c) => ({ ...c, fills: before })));
  };

  const recent = [...rows].reverse();

  return (
    <div class="stack">
      {data.cars.length > 1 && (
        <div class="car-switch">
          <Select
            label="記録する車"
            testid="car-select"
            value={car.id}
            options={data.cars.map((c) => ({ value: c.id, label: c.name }))}
            onChange={(v) => update((x) => ({ ...x, carId: v }))}
          />
        </div>
      )}

      <Card title={`給油を記録（${car.name}）`} id="kyuuyu-form" class="fill-card" lead="給油のたびに、オドメーター（総走行距離）と給油量・金額を入れるだけ。満タン法で燃費を自動で計算します。">
        <form onSubmit={submit} class="fill-form" noValidate>
          <div class="grid fill-grid">
            <TextIn label="日付" type="date" value={d.date} onChange={(v) => setD({ ...d, date: v })} testid="f-date" />
            <Num label="総走行距離" unit="km" value={d.odo} onChange={(v) => setD({ ...d, odo: v })} testid="f-odo" max={9_999_999} big hint={lastOdo !== null ? `前回 ${lastOdo.toLocaleString('ja-JP')} km${d.odo > lastOdo ? `（+${(d.odo - lastOdo).toLocaleString('ja-JP')} km）` : ''}` : 'メーターの ODO（オドメーター）の値'} />
            <Num label={`給油量`} unit={lu} digits={2} value={d.liters} onChange={(v) => setD({ ...d, liters: v })} testid="f-liters" max={10000} big />
            <Num label="金額" unit="円" value={d.amount} onChange={(v) => setD({ ...d, amount: v })} testid="f-amount" max={10_000_000} big hint={unitShown ? `単価 ${fmt(unitShown, 1)} 円/${lu}` : '金額のかわりに単価でも入れられます'} />
            {!d.amount && <Num label={`単価（金額のかわりに）`} unit={`円/${lu}`} digits={1} value={d.unit} onChange={(v) => setD({ ...d, unit: v })} testid="f-unit" max={1000} hint={d.unit && d.liters ? `金額 ${yen(amount)}` : undefined} />}
          </div>
          <div class="checks">
            <Check label="満タンにした" checked={d.full} onChange={(v) => setD({ ...d, full: v })} testid="f-full" />
            <Check label="この前の給油を記録し忘れた" checked={d.missed} onChange={(v) => setD({ ...d, missed: v })} testid="f-missed" />
          </div>
          <details class="more">
            <summary>メモを付ける</summary>
            <TextIn label="メモ（給油した場所など）" value={d.memo} onChange={(v) => setD({ ...d, memo: v })} max={100} testid="f-memo" />
          </details>
          {err && (
            <p class="err" role="alert">
              {err}
            </p>
          )}
          <div class="sticky-submit">
            <button type="submit" class="btn primary wide" data-testid="f-save">
              {editing ? '直した内容で保存' : '記録する'}
            </button>
            {editing && (
              <button type="button" class="btn ghost" onClick={() => (setEditing(null), setD(blank()))}>
                やめる
              </button>
            )}
          </div>
        </form>
        <p class="hint">継ぎ足し給油（満タンにしない）は「満タンにした」を外して記録すると、次の満タンのときにまとめて燃費を計算します。</p>
      </Card>

      <Card title="燃費のまとめ" id="nenpi-summary">
        <div class="kpis">
          <Big label="平均燃費（満タン法）" value={s.avg ? `${fmtFixed(s.avg, 1)} ${nu}` : '—'} testid="avg-nenpi" sub={intervals.length ? `満タン区間 ${intervals.length} 回の合計から` : '満タンの給油が 2 回以上あると出ます'} />
          <Big label="最新の燃費" value={s.latest ? `${fmtFixed(s.latest, 1)} ${nu}` : '—'} tone="plain" testid="latest-nenpi" sub={s.best ? `最高 ${fmtFixed(s.best, 1)}・最低 ${fmtFixed(s.worst!, 1)}` : undefined} />
          <Big label="燃料代の合計" value={yen(s.amount)} tone="plain" testid="sum-amount" sub={`${s.count} 回・${fmt(s.liters, 1)} ${lu}${s.perKm ? `・1 km あたり ${fmt(s.perKm, 1)} 円` : ''}`} />
        </div>
        {car.fills.length > 0 && (
          <>
            <Seg
              label="グラフ"
              hideLabel
              testid="chart-mode"
              value={view.chart}
              options={[
                { value: 'nenpi', label: '燃費の推移' },
                { value: 'money', label: '月ごとの金額' },
              ]}
              onChange={(v) => setView({ chart: v })}
            />
            {view.chart === 'nenpi' ? (
              intervals.length ? <NenpiChart points={intervals.map((i) => ({ date: i.date, v: i.nenpi }))} avg={s.avg} unit={nu} /> : <p class="empty">満タンの給油を 2 回記録すると、燃費のグラフが出ます。</p>
            ) : (
              <MonthBars months={monthly.map((m) => ({ key: m.key, amount: m.amount }))} />
            )}
          </>
        )}
      </Card>

      {car.fills.length > 0 && (
        <Card title="月別・年別の集計" id="shuukei">
          <Seg
            label="集計の単位"
            testid="period"
            value={view.period}
            options={[
              { value: 'month', label: '月別' },
              { value: 'year', label: '年別' },
            ]}
            onChange={(v) => setView({ period: v })}
          />
          <div class="table-wrap" tabIndex={0} role="region" aria-label="集計の表">
            <table class="data" data-testid="period-table">
              <thead>
                <tr>
                  <th scope="col">{view.period === 'month' ? '月' : '年'}</th>
                  <th scope="col">給油</th>
                  <th scope="col">金額</th>
                  <th scope="col">量</th>
                  <th scope="col">走行</th>
                  <th scope="col">燃費</th>
                </tr>
              </thead>
              <tbody>
                {periods.map((p) => (
                  <tr key={p.key}>
                    <th scope="row">{view.period === 'month' ? `${p.key.slice(0, 4)}年${Number(p.key.slice(5))}月` : `${p.key}年`}</th>
                    <td>{p.count} 回</td>
                    <td>{yen(p.amount)}</td>
                    <td>
                      {fmt(p.liters, 1)} {lu}
                    </td>
                    <td>{p.distance.toLocaleString('ja-JP')} km</td>
                    <td>{p.nenpi ? fmtFixed(p.nenpi, 1) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card title={`給油の記録（${car.fills.length} 件）`} id="kiroku-list">
        {recent.length ? (
          <ul class="fill-list" data-testid="fill-list">
            {recent.slice(0, 60).map((r) => (
              <li key={r.fill.id} class={r.warn ? 'warn' : ''}>
                <div class="fl-main">
                  <span class="fl-date">{r.fill.date.replace(/-/g, '/')}</span>
                  <span class="fl-odo">{r.fill.odo.toLocaleString('ja-JP')} km</span>
                  <span>
                    {fmt(r.fill.liters, 2)} {lu}
                  </span>
                  <span>{yen(r.fill.amount)}</span>
                  {!r.fill.full && <span class="tag">継ぎ足し</span>}
                  {r.fill.missed && <span class="tag">記録漏れの後</span>}
                  {r.nenpi !== null && (
                    <span class="fl-nenpi">
                      {fmtFixed(r.nenpi, 1)} {nu}
                    </span>
                  )}
                </div>
                {(r.warn || r.fill.memo) && <p class="fl-sub">{r.warn ?? r.fill.memo}</p>}
                <div class="fl-ops">
                  <button type="button" class="btn small ghost" onClick={() => edit(r.fill)} aria-label={`${r.fill.date} の記録を直す`}>
                    直す
                  </button>
                  <button type="button" class="btn small ghost" onClick={() => remove(r.fill)} aria-label={`${r.fill.date} の記録を削除`}>
                    削除
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p class="empty">まだ記録がありません。上の欄から給油を記録してください。CSV からも読み込めます。</p>
        )}
        {recent.length > 60 && <p class="hint">新しい 60 件を表示しています。すべての記録は CSV で保存できます。</p>}
        <div class="actions">
          <button type="button" class="btn" onClick={exportCsv} disabled={!car.fills.length} data-testid="csv-export">
            CSV で保存
          </button>
          <button type="button" class="btn" onClick={importCsv} data-testid="csv-import">
            CSV を読み込む
          </button>
        </div>
        <p class="hint">CSV の列: 日付, 走行距離(km), 給油量, 金額(円), 単価(円), 満タン（○）, 記録漏れ（○）, メモ。表計算ソフトで作った記録も、見出しの名前が合えば読み込めます。</p>
      </Card>

      <Card title="燃費をその場で計算" id="nenpi-quick" lead="トリップメーターの距離と給油量から、今回の燃費を計算します（記録はしません）。">
        <div class="grid">
          <Num label="走った距離" unit="km" digits={1} value={q.km} onChange={(v) => setQ({ km: v })} testid="q-km" max={100000} />
          <Num label="給油量" unit={lu} digits={2} value={q.liters} onChange={(v) => setQ({ liters: v })} testid="q-liters" max={10000} />
        </div>
        <Big label="燃費" value={qn ? `${fmtFixed(qn, 2)} ${nu}` : '—'} testid="q-nenpi" tone="plain" sub={qn ? `${fmt(q.km, 1)} km ÷ ${fmt(q.liters, 2)} ${lu}` : '満タンにしてから次の満タンまでの距離と、2 回目に入れた量を入れます'} />
        <Note>カタログ燃費（WLTC モード）は決まった条件で測った値で、実際の燃費はエアコン・渋滞・短距離の走行などで低くなりがちです。</Note>
      </Card>
    </div>
  );
}
