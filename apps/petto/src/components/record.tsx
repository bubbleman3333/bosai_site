import { useContext, useState } from 'preact/hooks';
import { addDays, jaDate, parts } from '../core/date.ts';
import { byCategory, COST_LABEL, COST_ORDER, isBigChange, monthlyTotals, periodTotal, sortWeights, weightChange } from '../core/records.ts';
import { uid } from '../core/store.ts';
import type { CostCat } from '../core/types.ts';
import { AppCtx } from './ctx.ts';
import { WeightChart } from './graph.tsx';
import { fmtNum, Section, Segmented, yen } from './ui.tsx';

type Range = '3m' | '1y' | 'all';

function WeightSection() {
  const { store, pet, today, update, toast } = useContext(AppCtx);
  const [date, setDate] = useState(today);
  const [kg, setKg] = useState('');
  const [range, setRange] = useState<Range>('1y');
  if (!pet) return null;
  const all = sortWeights(store.weights.filter((w) => w.petId === pet.id));
  const from = range === '3m' ? addDays(today, -92) : range === '1y' ? addDays(today, -366) : '';
  const shown = all.filter((w) => w.date >= from);
  const changes = ([['前回', 0], ['1か月', 30], ['1年', 365]] as const)
    .map(([label, d]) => ({ label, c: weightChange(all, d) }))
    // くらべる記録が同じなら 1 つにまとめる
    .filter((x, i, a) => !x.c || a.findIndex((y) => y.c?.from.id === x.c!.from.id) === i);
  return (
    <Section id="weight" title={`${pet.name}の体重`}>
      <form
        class="inline-form wrap"
        onSubmit={(e) => {
          e.preventDefault();
          const v = parseFloat(kg);
          if (!(v > 0 && v < 200)) return toast('体重を kg で入れてください（例: 5.2）');
          update((s) => ({ ...s, weights: [...s.weights.filter((w) => !(w.petId === pet.id && w.date === date)), { id: uid(), petId: pet.id, date, kg: Math.round(v * 100) / 100 }] }));
          setKg('');
          toast(`${jaDate(date, false)} ${v}kg を記録しました`);
        }}
      >
        <label for="w-date">日付</label>
        <input id="w-date" type="date" max={today} value={date} onInput={(e) => setDate((e.currentTarget as HTMLInputElement).value || today)} />
        <label for="w-kg">体重</label>
        <input id="w-kg" data-testid="w-kg" type="number" inputMode="decimal" step="0.01" min="0" value={kg} placeholder="例: 5.2" onInput={(e) => setKg((e.currentTarget as HTMLInputElement).value)} />
        <span class="unit">kg</span>
        <button type="submit" class="btn primary" data-testid="w-add">
          記録
        </button>
      </form>
      <p class="hint">同じ日に記録すると上書きします。週 1 回くらい、同じ時間帯にはかると変化が読みやすくなります。</p>
      <Segmented<Range> name="w-range" label="期間" value={range} onChange={setRange} options={[{ value: '3m', label: '3か月' }, { value: '1y', label: '1年' }, { value: 'all', label: 'すべて' }]} />
      <WeightChart list={shown} label={`${pet.name}の体重`} />
      {all.length >= 2 && (
        <ul class="changes" data-testid="w-changes">
          {changes.map(({ label, c }) =>
            c ? (
              <li key={label} class={isBigChange(c) ? 'big' : ''}>
                <span>{label === '前回' ? '前回から' : `${label}前から`}</span>
                <b>
                  {c.diff > 0 ? '+' : ''}
                  {fmtNum(c.diff, 2)}kg（{c.pct !== null && c.pct > 0 ? '+' : ''}
                  {c.pct}%）
                </b>
              </li>
            ) : null,
          )}
        </ul>
      )}
      {changes.some((x) => isBigChange(x.c)) && <p class="warn-box">1 か月で ±5% 以上の変化があります。食欲や元気、水を飲む量なども見て、気になるときは獣医師に相談してください（この表示は病気かどうかを判断するものではありません）。</p>}
      {all.length > 0 && (
        <details class="more">
          <summary>記録の一覧（{all.length}件）</summary>
          <ul class="rec-list">
            {[...all].reverse().map((w) => (
              <li key={w.id}>
                <span>{jaDate(w.date, false)}</span>
                <b>{fmtNum(w.kg, 2)}kg</b>
                <button type="button" class="icon-btn" aria-label={`${jaDate(w.date, false)}の記録を削除`} onClick={() => update((s) => ({ ...s, weights: s.weights.filter((x) => x.id !== w.id) }))}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}

function CostSection() {
  const { store, pet, today, update, toast } = useContext(AppCtx);
  const [date, setDate] = useState(today);
  const [amount, setAmount] = useState('');
  const [cat, setCat] = useState<CostCat>('food');
  const [memo, setMemo] = useState('');
  const [scope, setScope] = useState<'pet' | 'all'>('pet');
  const [year, setYear] = useState(parts(today)[0]);
  if (!pet) return null;
  const pid = scope === 'pet' ? pet.id : undefined;
  const ym = today.slice(0, 7);
  const t = monthlyTotals(store.costs, year, pid);
  const maxM = Math.max(...t.months, 1);
  const cats = byCategory(store.costs, String(year), pid);
  const list = store.costs.filter((c) => (!pid || c.petId === pid) && c.date.startsWith(String(year))).sort((a, b) => (a.date < b.date ? 1 : -1));
  const name = (id: string) => store.pets.find((p) => p.id === id)?.name ?? '';
  return (
    <Section id="costs" title="費用の記録">
      <form
        class="form grid-form"
        onSubmit={(e) => {
          e.preventDefault();
          const v = Math.round(parseFloat(amount));
          if (!(v > 0)) return toast('金額を入れてください');
          update((s) => ({ ...s, costs: [...s.costs, { id: uid(), petId: pet.id, date, amount: v, cat, memo: memo.trim() }] }));
          setAmount('');
          setMemo('');
          toast(`${COST_LABEL[cat]} ${yen(v)} を記録しました`);
        }}
      >
        <div class="field">
          <label for="c-amount">金額</label>
          <div class="with-unit">
            <input id="c-amount" data-testid="c-amount" type="number" inputMode="numeric" min="0" value={amount} onInput={(e) => setAmount((e.currentTarget as HTMLInputElement).value)} />
            <span class="unit">円</span>
          </div>
        </div>
        <div class="field">
          <label for="c-cat">カテゴリ</label>
          <select id="c-cat" data-testid="c-cat" value={cat} onChange={(e) => setCat((e.currentTarget as HTMLSelectElement).value as CostCat)}>
            {COST_ORDER.map((c) => (
              <option value={c} key={c}>
                {COST_LABEL[c]}
              </option>
            ))}
          </select>
        </div>
        <div class="field">
          <label for="c-date">日付</label>
          <input id="c-date" type="date" value={date} onInput={(e) => setDate((e.currentTarget as HTMLInputElement).value || today)} />
        </div>
        <div class="field">
          <label for="c-memo">メモ</label>
          <input id="c-memo" value={memo} maxLength={60} placeholder="例: 狂犬病の注射" onInput={(e) => setMemo((e.currentTarget as HTMLInputElement).value)} />
        </div>
        <button type="submit" class="btn primary" data-testid="c-add">
          記録
        </button>
      </form>

      <div class="cost-head">
        {store.pets.length > 1 && <Segmented<'pet' | 'all'> name="c-scope" label="集計" value={scope} onChange={setScope} options={[{ value: 'pet', label: pet.name }, { value: 'all', label: 'すべてのペット' }]} />}
        <div class="year-nav">
          <button type="button" class="icon-btn" aria-label="前の年" onClick={() => setYear(year - 1)}>
            ‹
          </button>
          <span>{year}年</span>
          <button type="button" class="icon-btn" aria-label="次の年" onClick={() => setYear(year + 1)}>
            ›
          </button>
        </div>
      </div>
      <div class="totals" data-testid="cost-totals">
        <div>
          <span>今月</span>
          <b>{yen(periodTotal(store.costs, ym, pid))}</b>
        </div>
        <div>
          <span>{year}年の合計</span>
          <b data-testid="cost-year">{yen(t.total)}</b>
        </div>
      </div>
      <figure class="bars" aria-label={`${year}年の月ごとの費用`}>
        <ol>
          {t.months.map((v, i) => (
            <li key={i}>
              <span class="bar" style={{ height: `${Math.round((v / maxM) * 100)}%` }} />
              <span class="bar-l">{i + 1}月</span>
              <span class="visually-hidden">{yen(v)}</span>
            </li>
          ))}
        </ol>
      </figure>
      {cats.length > 0 && (
        <ul class="cat-list">
          {cats.map((c) => (
            <li key={c.cat}>
              <span>{COST_LABEL[c.cat]}</span>
              <b>{yen(c.amount)}</b>
              <span class="muted small">{Math.round((c.amount / t.total) * 100)}%</span>
            </li>
          ))}
        </ul>
      )}
      {list.length > 0 && (
        <details class="more">
          <summary>{year}年の記録（{list.length}件）</summary>
          <ul class="rec-list">
            {list.map((c) => (
              <li key={c.id}>
                <span>
                  {jaDate(c.date, false)} {COST_LABEL[c.cat]}
                  {c.memo ? `・${c.memo}` : ''}
                  {!pid && store.pets.length > 1 ? `（${name(c.petId)}）` : ''}
                </span>
                <b>{yen(c.amount)}</b>
                <button type="button" class="icon-btn" aria-label="この記録を削除" onClick={() => update((s) => ({ ...s, costs: s.costs.filter((x) => x.id !== c.id) }))}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </Section>
  );
}

export function RecordView() {
  const { pet, openPetForm } = useContext(AppCtx);
  if (!pet)
    return (
      <section class="card">
        <h2>記録するには、ペットを登録してください</h2>
        <button type="button" class="btn primary big" onClick={() => openPetForm()}>
          ＋ ペットを登録する
        </button>
      </section>
    );
  return (
    <>
      <WeightSection />
      <CostSection />
    </>
  );
}
