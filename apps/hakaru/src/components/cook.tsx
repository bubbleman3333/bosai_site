import { useState } from 'preact/hooks';
import { COOKING_SOURCE, INGREDIENTS, MEASURES, OVEN, US_RECIPE, cookingConvert, measureAvailable, type Measure } from '../core/cooking.ts';
import { formatQ, readInput } from '../core/format.ts';
import { categoryById, convert, unitById } from '../core/units.ts';
import type { Ctx } from './ctx.ts';
import { NumField, Seg } from './ui.tsx';

const GROUPS = [...new Set(INGREDIENTS.map((i) => i.group))];

export function CookView({ ctx }: { ctx: Ctx }) {
  const { cook } = ctx.state;
  const ing = INGREDIENTS.find((i) => i.id === cook.ing) ?? INGREDIENTS[0];
  const measures = MEASURES.filter((m) => measureAvailable(ing, m.id));
  const m: Measure = measureAvailable(ing, cook.m) ? cook.m : measures[0].id;
  const r = readInput(cook.amt);
  const res = r.ok ? cookingConvert(ing, r.value, m) : null;
  const mName = MEASURES.find((x) => x.id === m)!.name;

  return (
    <div class="cook">
      <div class="cook-in">
        <p class="field">
          <label for="ing">食材</label>
          <select
            id="ing"
            value={ing.id}
            onChange={(e) => {
              const id = (e.currentTarget as HTMLSelectElement).value;
              const next = INGREDIENTS.find((i) => i.id === id)!;
              ctx.patch('cook', { ing: id, m: measureAvailable(next, cook.m) ? cook.m : next.tbsp ? 'tbsp' : 'go' });
            }}
          >
            {GROUPS.map((g) => (
              <optgroup key={g} label={g}>
                {INGREDIENTS.filter((i) => i.group === g).map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </p>
        <NumField id="cook-amt" label={`量（${mName}）`} value={cook.amt} onInput={(v) => ctx.patch('cook', { amt: v })} fmt={ctx.fmt} big hint="2.5 や 1/2 も入れられます" />
        <Seg name="measure" legend="量り方" value={m} options={measures} onChange={(v) => ctx.patch('cook', { m: v })} />
      </div>

      <div class="result-card" aria-live="polite" data-testid="cook-result">
        {res ? (
          <>
            <p class="cook-h">
              {ing.name} {m === 'g' ? `${formatQ(r.ok ? r.value : res.g!, ctx.fmt).text} g` : `${mName} ${formatQ(r.ok ? r.value : res.g!, ctx.fmt).text}`} は
            </p>
            <ul class="cook-grid">
              {[...MEASURES]
                .sort((a, b) => (a.id === 'g' ? -1 : b.id === 'g' ? 1 : 0))
                .filter((x) => x.id !== m && res[x.id])
                .map((x) => {
                const v = res[x.id];
                return (
                  <li key={x.id} class={x.id === 'g' ? 'main' : undefined} data-measure={x.id}>
                    <span class="cg-l">{x.name}</span>
                    <span class="cg-v">{v ? `${formatQ(v, ctx.fmt).exact ? '' : '約 '}${formatQ(v, ctx.fmt).text}` : '—'}</span>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p class="muted">量を入れてください。</p>
        )}
        <p class="src-note">
          <strong>目安</strong>です。出典: {COOKING_SOURCE}。すり切りで量ったときの値で、量り方・湿気・銘柄で変わります。小さじ 5 mL・大さじ 15 mL・カップ 200 mL（日本の計量器）、合は 180 mL。
        </p>
      </div>

      <Oven ctx={ctx} />

      <section class="seo-like" aria-labelledby="ing-table-h">
        <h2 id="ing-table-h">食材別の重さ（g・目安）</h2>
        <div class="table-wrap" role="region" aria-labelledby="ing-table-h" tabindex={0}>
          <table class="data-table">
            <thead>
              <tr>
                <th scope="col">食材</th>
                <th scope="col">小さじ 1</th>
                <th scope="col">大さじ 1</th>
                <th scope="col">カップ 1</th>
              </tr>
            </thead>
            <tbody>
              {INGREDIENTS.map((i) => (
                <tr key={i.id} class={i.id === ing.id ? 'cur' : undefined}>
                  <th scope="row">
                    <button type="button" class="linkish" onClick={() => ctx.patch('cook', { ing: i.id, m: i.tbsp ? (measureAvailable(i, cook.m) ? cook.m : 'tbsp') : 'go' })}>
                      {i.name}
                    </button>
                  </th>
                  <td class="num">{i.tsp || '—'}</td>
                  <td class="num">{i.tbsp || '—'}</td>
                  <td class="num">{i.cup ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section class="seo-like" aria-labelledby="us-h">
        <h2 id="us-h">海外レシピの量（目安）</h2>
        <ul class="us-list">
          {US_RECIPE.map((x) => (
            <li key={x.name}>
              <strong>{x.name}</strong> = {x.value}
              <span class="muted">（{x.note}）</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Oven({ ctx }: { ctx: Ctx }) {
  const [st, setSt] = useState<{ side: 'c' | 'f'; x: string }>({ side: 'c', x: ctx.state.cook.ovenC || '180' });
  const temp = categoryById('temp')!;
  const C = unitById(temp, 'c')!;
  const F = unitById(temp, 'f')!;
  const r = readInput(st.x);
  const out = r.ok ? convert(r.value, st.side === 'c' ? C : F, st.side === 'c' ? F : C) : null;
  const outText = out ? formatQ(out, { digits: 'p1', group: false }).plain.replace(/\.0$/, '') : '';
  const cVal = st.side === 'c' ? st.x : outText;
  const fVal = st.side === 'f' ? st.x : outText;
  const cNum = Number(st.side === 'c' ? (r.ok ? formatQ(r.value, { digits: 'p1', group: false }).plain : NaN) : outText);
  const near = Number.isFinite(cNum) ? OVEN.reduce((a, b) => (Math.abs(b.c - cNum) < Math.abs(a.c - cNum) ? b : a)) : null;
  return (
    <section class="oven" aria-labelledby="oven-h">
      <h2 id="oven-h">オーブンの温度（°C ⇔ °F）</h2>
      <div class="pair small">
        <NumField id="oven-c" label="摂氏（°C）" value={cVal} computed={st.side !== 'c'} onInput={(v) => setSt({ side: 'c', x: v })} suffix="°C" fmt={ctx.fmt} />
        <NumField id="oven-f" label="華氏（°F）" value={fVal} computed={st.side !== 'f'} onInput={(v) => setSt({ side: 'f', x: v })} suffix="°F" fmt={ctx.fmt} />
      </div>
      <div class="table-wrap" role="region" aria-labelledby="oven-h" tabindex={0}>
        <table class="data-table" data-testid="oven-table">
          <thead>
            <tr>
              <th scope="col">°C</th>
              <th scope="col">°F</th>
              <th scope="col">ガスマーク</th>
              <th scope="col">目安</th>
            </tr>
          </thead>
          <tbody>
            {OVEN.map((o) => (
              <tr key={o.c} class={near === o ? 'cur' : undefined} aria-current={near === o ? 'true' : undefined}>
                <th scope="row">{o.c}</th>
                <td class="num">{o.f}</td>
                <td class="num">{o.gas}</td>
                <td>{o.label}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="muted small">レシピの °F は切りのいい値に丸めた目安です（350 °F ≈ 176.7 °C → 日本のオーブンでは 180 °C）。ファン付き（コンベクション）は 10〜20 °C 低めが目安です。</p>
    </section>
  );
}
