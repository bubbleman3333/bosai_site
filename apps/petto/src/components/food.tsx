import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { kindOf, stageOf, type Species } from '../core/age.ts';
import { monthsBetween } from '../core/date.ts';
import { DEFAULT_GRAMS_PER_CUP, defaultFactorId, factorById, factorsFor, foodPlan, per100g, TREAT_RATE } from '../core/food.ts';
import { sortWeights } from '../core/records.ts';
import { AppCtx } from './ctx.ts';
import { fmtNum, NumField, Section, Segmented } from './ui.tsx';

export function FoodView() {
  const { pet, today, init, store, updatePet } = useContext(AppCtx);
  const fromPet = !!pet && (!init.sp || init.sp === pet.species);
  const months = fromPet && pet?.birthday ? monthsBetween(pet.birthday, today) : null;
  const latestKg = fromPet && pet ? sortWeights(store.weights.filter((w) => w.petId === pet.id)).pop()?.kg : undefined;
  const pf = fromPet ? pet?.food : undefined;
  const initSp: Species = fromPet && pet ? pet.species : init.sp === 'cat' ? 'cat' : 'dog';
  const senior = fromPet && pet && months !== null ? ['senior', 'highSenior'].includes(stageOf(kindOf(pet.species, pet.size), months)) : false;

  const [sp, setSp] = useState<Species>(initSp);
  const [kg, setKg] = useState<number>(pf?.targetKg ?? latestKg ?? (initSp === 'cat' ? 4 : 5));
  const [factorId, setFactorId] = useState(pf?.factorId && factorById(pf.factorId)?.species === initSp ? pf.factorId : defaultFactorId(initSp, months, fromPet ? !!pet?.neutered : true, senior));
  const [custom, setCustom] = useState<number>(NaN);
  const [kcal, setKcal] = useState<number>(pf?.kcal100 ?? (initSp === 'cat' ? 380 : 350));
  const [unit, setUnit] = useState<'100g' | 'kg'>('100g');
  const [times, setTimes] = useState<number>(pf?.times ?? 2);
  const [treat, setTreat] = useState<number>(pf?.treatKcal ?? 0);
  const [cup, setCup] = useState<number>(pf?.gramsPerCup ?? DEFAULT_GRAMS_PER_CUP);

  const changeSp = (v: Species) => {
    setSp(v);
    setFactorId(defaultFactorId(v, null, true));
    setKcal(v === 'cat' ? 380 : 350);
  };

  const f = factorById(factorId);
  const factor = custom > 0 ? custom : (f?.value ?? 1);
  const kcal100 = per100g(kcal, unit);
  const ok = kg > 0 && kcal100 > 0;
  const r = foodPlan({ kg: kg > 0 ? kg : 0, factor, kcal100: kcal100 > 0 ? kcal100 : 0, times, treatKcal: treat > 0 ? treat : 0, gramsPerCup: cup > 0 ? cup : 0 });

  // 登録したペットの計算なら、条件を覚えておく（次に開いたときにそのまま出る）
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!fromPet || !pet || sp !== pet.species) return;
    updatePet(pet.id, (p) => ({ ...p, food: { kcal100: kcal100 > 0 ? kcal100 : undefined, times, factorId, gramsPerCup: cup > 0 ? cup : undefined, treatKcal: treat > 0 ? treat : 0, targetKg: f?.id.endsWith('Diet') && kg > 0 ? kg : undefined } }));
  }, [kcal100, times, factorId, cup, treat, kg]);

  return (
    <>
      <Section id="food-calc" title={`ごはんの量を計算${fromPet && pet ? `（${pet.name}）` : ''}`}>
        {!fromPet && <Segmented<Species> name="food-sp" label="種類" value={sp} onChange={changeSp} options={[{ value: 'dog', label: '🐕 犬' }, { value: 'cat', label: '🐈 猫' }]} testid="food-sp" />}
        <NumField id="food-kg" testid="food-kg" label={f?.id.endsWith('Diet') ? '目標体重' : '体重'} unit="kg" value={kg} onChange={setKg} min={0} hint={latestKg ? `記録の最新は ${latestKg}kg` : undefined} />
        <div class="field">
          <label for="food-factor">生活の段階（係数）</label>
          <select id="food-factor" data-testid="food-factor" value={factorId} onChange={(e) => setFactorId((e.currentTarget as HTMLSelectElement).value)} aria-describedby="food-factor-hint">
            {factorsFor(sp).map((x) => (
              <option value={x.id} key={x.id}>
                {x.label}（×{x.value}）
              </option>
            ))}
          </select>
          <p class="hint" id="food-factor-hint">
            {f?.note ?? '係数は一般的な目安です。'}
            {f?.id.endsWith('Diet') && ' 減量中は、いまの体重ではなく目標体重で計算します。'}
          </p>
        </div>
        <details class="more">
          <summary>係数を自分で入れる</summary>
          <NumField id="food-custom" label="係数（入れるとこちらを優先）" value={custom} onChange={setCustom} min={0} step="0.1" hint="獣医師に係数を指示されたときなど" />
        </details>
        <div class="row2">
          <NumField id="food-kcal" testid="food-kcal" label="フードのカロリー" unit={unit === 'kg' ? 'kcal/kg' : 'kcal/100g'} value={kcal} onChange={setKcal} min={0} />
          <div class="field">
            <label for="food-unit">表示の単位</label>
            <select id="food-unit" value={unit} onChange={(e) => setUnit((e.currentTarget as HTMLSelectElement).value as '100g' | 'kg')}>
              <option value="100g">100g あたり</option>
              <option value="kg">1kg あたり</option>
            </select>
          </div>
        </div>
        <NumField id="food-times" testid="food-times" label="1 日の回数" unit="回" value={times} onChange={setTimes} min={1} max={8} step="1" inputMode="numeric" />

        <div class="result" aria-live="polite" data-testid="food-result">
          {ok ? (
            <>
              <p class="result-main">
                1 日 <b class="big" data-testid="food-day">約{fmtNum(r.perDay, r.perDay < 20 ? 1 : 0)}g</b>
              </p>
              <p class="result-sub">
                1 回 <b data-testid="food-meal">約{fmtNum(r.perMeal, r.perMeal < 20 ? 1 : 0)}g</b>（{r.times}回に分けて）
                {r.cups !== null && (
                  <>
                    {' '}
                    ・ 計量カップ 1 日 約{fmtNum(r.cups, 1)}杯（1 回 約{fmtNum(r.cups / r.times, 2)}杯）
                  </>
                )}
              </p>
              <p class="muted small">
                1 日に必要なエネルギー {r.der}kcal{treat > 0 ? ` − おやつなど ${Math.round(treat)}kcal = フードで ${r.foodKcal}kcal` : ''}
              </p>
            </>
          ) : (
            <p class="muted">体重とフードのカロリーを入れてください。</p>
          )}
        </div>
        <p class="note">一般的な計算式にもとづく目安です。パッケージの表示と獣医師の指示を優先してください。2〜4 週間ごとに体重と体つきを見て調整します。</p>
      </Section>

      <Section id="energy" title="必要なエネルギーの内訳">
        <dl class="kv" data-testid="energy">
          <div>
            <dt>安静時（RER）</dt>
            <dd>
              70 × {kg > 0 ? fmtNum(kg, 2) : '—'}kg<sup>0.75</sup> = <b>{r.rer}kcal</b>
            </dd>
          </div>
          <div>
            <dt>1 日（DER）</dt>
            <dd>
              {r.rer} × {fmtNum(factor, 2)} = <b data-testid="food-der">{r.der}kcal</b>
            </dd>
          </div>
        </dl>
        <div class="table-wrap" role="region" aria-labelledby="energy-h" tabindex={0}>
          <table class="tbl">
            <caption class="visually-hidden">係数の目安</caption>
            <thead>
              <tr>
                <th scope="col">生活の段階</th>
                <th scope="col">係数</th>
                <th scope="col">この体重だと</th>
              </tr>
            </thead>
            <tbody>
              {factorsFor(sp).map((x) => (
                <tr key={x.id} class={x.id === factorId && !(custom > 0) ? 'hl' : ''}>
                  <th scope="row">{x.label}</th>
                  <td>×{x.value}</td>
                  <td>{kg > 0 ? `${Math.round(r.rer * x.value)}kcal` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="treat" title="おやつ・ほかのごはん">
        <NumField id="food-treat" testid="food-treat" label="今日のおやつ・トッピング・ウェットなど" unit="kcal" value={treat} onChange={setTreat} min={0} hint="袋の「1 本あたり ○kcal」を足して入れます。そのぶんフードを減らして計算します。" />
        <p class={`treat ${r.treatOver ? 'over' : ''}`} data-testid="treat-limit" aria-live="polite">
          おやつの上限の目安（1 日の {Math.round(TREAT_RATE * 100)}%）: <b>約{r.treatLimit}kcal</b>
          {r.treatOver && ' ・ 上限の目安をこえています。おやつを減らすか、量を見直しましょう'}
        </p>
      </Section>

      <Section id="cup" title="計量カップの目安">
        <NumField id="food-cup" testid="food-cup" label="計量カップ（200mL）1 杯の重さ" unit="g" value={cup} onChange={setCup} min={0} hint={`粒の大きさで変わります（初期値 ${DEFAULT_GRAMS_PER_CUP}g）。一度キッチンスケールで量って入れ直すと正確です。0 にするとカップの表示を消します。`} />
      </Section>
    </>
  );
}
