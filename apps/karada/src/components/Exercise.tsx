import { useState } from 'preact/hooks';
import { ACTIVITIES, CATS, FOODS, activityById, type Cat } from '../data/mets.ts';
import { PACES, distanceToSteps, exerciseKcal, exerciseNetKcal, metsHours, minutesFor, stepsToKcal, strideCm } from '../lib/activity.ts';
import { inRange, isNum } from '../lib/body.ts';
import { ProfileFields, type ProfileProps } from './Profile.tsx';
import { Card, Disclaimer, Empty, NumField, Result, Seg, Sources, fmt, fmt0 } from './ui.tsx';

type Mode = 'mets' | 'steps';

const minText = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} 時間 ${Math.round(m % 60)} 分` : `${Math.round(m)} 分`);

/** 食べた量との比較 */
function FoodCompare({ kcal, mets, weight }: { kcal: number; mets: number; weight: number }) {
  const [food, setFood] = useState(FOODS[0].id);
  const [custom, setCustom] = useState<number | null>(null);
  const f = FOODS.find((x) => x.id === food)!;
  const eaten = food === 'custom' ? custom : f?.kcal ?? null;
  return (
    <Card title="食べた量と比べる" class="food">
      <div class="field">
        <label for="food-sel">食べたもの</label>
        <select id="food-sel" value={food} onChange={(e) => setFood((e.target as HTMLSelectElement).value)}>
          {FOODS.map((x) => (
            <option value={x.id} key={x.id}>
              {x.name}（約 {x.kcal} kcal）
            </option>
          ))}
          <option value="custom">kcal を自分で入れる</option>
        </select>
      </div>
      {food === 'custom' && <NumField label="食べた量" unit="kcal" value={custom} onChange={setCustom} min={1} max={5000} step={10} digits={0} testId="food-kcal" />}
      {isNum(eaten) && eaten > 0 && (
        <p class="food-out" data-testid="food-compare">
          この運動の消費（{fmt0(kcal)} kcal）は、{food === 'custom' ? `${fmt0(eaten)} kcal` : f.name.replace(/（.*?）/, '')}の<strong>約 {fmt(kcal / eaten)} 個（杯）分</strong>。
          <br />
          {fmt0(eaten)} kcal を使うには、この運動で<strong>約 {minText(minutesFor(eaten, mets, weight))}</strong>です。
        </p>
      )}
      <p class="small">食べ物のエネルギーは日本食品標準成分表（八訂）をもとにした概算で、商品・量で変わります（要確認）。</p>
    </Card>
  );
}

export function ExerciseTool({ profile, setProfile, mode: mode0 }: ProfileProps & { mode?: string }) {
  const [mode, setMode] = useState<Mode>(mode0 === 'steps' ? 'steps' : 'mets');
  const [cat, setCat] = useState<Cat>('walk');
  const [act, setAct] = useState('walk-48');
  const [minutes, setMinutes] = useState<number | null>(30);
  const [steps, setSteps] = useState<number | null>(8000);
  const [pace, setPace] = useState('normal');
  const [stride, setStride] = useState<number | null>(null);
  const [km, setKm] = useState<number | null>(null);

  const { height, weight } = profile;
  const okW = inRange(weight, { min: 20, max: 300 });
  const okH = inRange(height, { min: 100, max: 250 });
  const a = activityById(act) ?? ACTIVITIES[0];
  const p = PACES.find((x) => x.id === pace) ?? PACES[1];
  const sr = okH && okW && isNum(steps) ? stepsToKcal(steps, height, weight, p, stride ?? undefined) : null;

  return (
    <div class="tool">
      <Seg
        label="計算すること"
        name="ex-mode"
        value={mode}
        options={[
          { v: 'mets', label: '運動を選んで計算' },
          { v: 'steps', label: '歩数から計算' },
        ]}
        onChange={setMode}
        hideLabel
      />
      <Card title="基本情報">
        <ProfileFields profile={profile} setProfile={setProfile} need={mode === 'steps' ? ['height', 'weight'] : ['weight']} name="ex" />
      </Card>

      {mode === 'mets' && (
        <>
          <Card title="運動と時間">
            <div class="chips" role="group" aria-label="運動の種類">
              {CATS.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  class={`chip${cat === c.id ? ' is-on' : ''}`}
                  aria-pressed={cat === c.id}
                  onClick={() => {
                    setCat(c.id);
                    setAct(ACTIVITIES.find((x) => x.cat === c.id)!.id);
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div class="field">
              <label for="ex-act">運動・活動</label>
              <select id="ex-act" value={act} onChange={(e) => setAct((e.target as HTMLSelectElement).value)} data-testid="ex-activity">
                {ACTIVITIES.filter((x) => x.cat === cat).map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.name}（{x.mets} メッツ）
                  </option>
                ))}
              </select>
            </div>
            <NumField label="時間" unit="分" value={minutes} onChange={setMinutes} min={1} max={1440} step={5} digits={0} testId="ex-minutes" />
            <div class="chips" role="group" aria-label="時間をすぐ選ぶ">
              {[10, 15, 30, 45, 60, 90].map((m) => (
                <button type="button" class={`chip${minutes === m ? ' is-on' : ''}`} aria-pressed={minutes === m} key={m} onClick={() => setMinutes(m)}>
                  {m} 分
                </button>
              ))}
            </div>
          </Card>
          <Result testId="ex-result">
            {!okW || !isNum(minutes) ? (
              <Empty>体重と時間を入れると、消費カロリーを計算します。</Empty>
            ) : (
              <>
                <div class="big-result">
                  <p class="big-label">
                    {a.name}・{minText(minutes)}
                  </p>
                  <p class="big-num" data-testid="ex-kcal">
                    約 {fmt0(exerciseKcal(a.mets, minutes, weight))}
                    <span class="big-unit">kcal</span>
                  </p>
                  <p class="sub">
                    安静時の分を除いた正味: 約 {fmt0(exerciseNetKcal(a.mets, minutes, weight))} kcal ／ {a.mets} メッツ × {fmt(minutes / 60, 2)} 時間 = {fmt(metsHours(a.mets, minutes))} メッツ・時
                  </p>
                </div>
                <Disclaimer>持病のある方や運動を始めたばかりの方は、体調に合わせて無理のない範囲で。</Disclaimer>
              </>
            )}
          </Result>
          {okW && isNum(minutes) && <FoodCompare kcal={exerciseKcal(a.mets, minutes, weight)} mets={a.mets} weight={weight} />}
          <details class="card table-card">
            <summary>メッツ（METs）表を見る（{ACTIVITIES.length} 種類）</summary>
            <div class="table-wrap" tabIndex={0} role="region" aria-label="メッツ表">
              <table class="table">
                <caption class="sr-only">運動・活動ごとのメッツと、30 分あたりの消費カロリー</caption>
                <thead>
                  <tr>
                    <th scope="col">運動・活動</th>
                    <th scope="col">メッツ</th>
                    <th scope="col">30 分あたり{okW ? `（${fmt(weight)} kg）` : ''}</th>
                  </tr>
                </thead>
                <tbody>
                  {ACTIVITIES.map((x) => (
                    <tr key={x.id}>
                      <th scope="row">{x.name}</th>
                      <td>{x.mets}</td>
                      <td>{okW ? `${fmt0(exerciseKcal(x.mets, 30, weight))} kcal` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <Sources
            formulas={['消費カロリー(kcal) ≒ 1.05 × METs × 時間(h) × 体重(kg)', '正味 ≒ 1.05 ×（METs − 1）× 時間 × 体重', '必要な時間(分) = kcal ÷（1.05 × METs × 体重）× 60']}
            ids={['mets', 'exguide', 'foods']}
            notes={['メッツの値は代表値です。版や強度で異なるため、個々の値は原典で確認してください。', '食べ物のエネルギーは概算です。']}
          />
        </>
      )}

      {mode === 'steps' && (
        <>
          <Card title="歩数と速さ">
            <NumField label="歩数" unit="歩" value={steps} onChange={setSteps} min={1} max={200000} step={500} digits={0} testId="steps" />
            <div class="chips" role="group" aria-label="歩数をすぐ選ぶ">
              {[3000, 5000, 8000, 10000, 15000].map((s) => (
                <button type="button" class={`chip${steps === s ? ' is-on' : ''}`} aria-pressed={steps === s} key={s} onClick={() => setSteps(s)}>
                  {s.toLocaleString('ja-JP')} 歩
                </button>
              ))}
            </div>
            <div class="field">
              <label for="ex-pace">歩く速さ</label>
              <select id="ex-pace" value={pace} onChange={(e) => setPace((e.target as HTMLSelectElement).value)}>
                {PACES.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.label}・{x.mets} メッツ
                  </option>
                ))}
              </select>
            </div>
            <NumField
              label="歩幅（任意）"
              unit="cm"
              value={stride}
              onChange={setStride}
              min={20}
              max={150}
              step={1}
              digits={0}
              testId="stride"
              hint={okH ? `空欄なら身長 × ${p.kmh >= 5.6 ? '0.5' : '0.45'} = ${fmt(strideCm(height, p.kmh >= 5.6))} cm で計算` : '空欄なら身長から計算します'}
            />
          </Card>
          <Result testId="steps-result">
            {!sr ? (
              <Empty>身長・体重・歩数を入れると、距離・時間・消費カロリーを計算します。</Empty>
            ) : (
              <>
                <div class="big-result">
                  <p class="big-label">{steps!.toLocaleString('ja-JP')} 歩の消費カロリー</p>
                  <p class="big-num" data-testid="steps-kcal">
                    約 {fmt0(sr.kcal)}
                    <span class="big-unit">kcal</span>
                  </p>
                  <p class="sub">正味（安静時の分を除く）: 約 {fmt0(sr.netKcal)} kcal</p>
                </div>
                <dl class="kv">
                  <div>
                    <dt>距離</dt>
                    <dd data-testid="steps-km">約 {fmt(sr.distanceKm, 2)} km</dd>
                  </div>
                  <div>
                    <dt>時間（{p.label}）</dt>
                    <dd>約 {minText(sr.minutes)}</dd>
                  </div>
                  <div>
                    <dt>歩幅</dt>
                    <dd>{fmt(sr.strideCm)} cm</dd>
                  </div>
                </dl>
                <p class="small">1 日の目安: 成人は 1 日約 8,000 歩以上、高齢者は約 6,000 歩以上（健康づくりのための身体活動・運動ガイド 2023）。体調に合わせて、できる範囲で。</p>
              </>
            )}
          </Result>
          {sr && <FoodCompare kcal={sr.kcal} mets={p.mets} weight={weight!} />}
          <Card title="距離から歩数へ">
            <NumField label="距離" unit="km" value={km} onChange={setKm} min={0.1} max={100} step={0.5} testId="km" />
            {isNum(km) && (okH || isNum(stride)) && (
              <p class="food-out" aria-live="polite" data-testid="km-steps">
                {fmt(km)} km は約 <strong>{distanceToSteps(km, stride ?? strideCm(height!, p.kmh >= 5.6)).toLocaleString('ja-JP')} 歩</strong>です。
              </p>
            )}
          </Card>
          <Sources
            formulas={['歩幅 ≒ 身長 × 0.45（速歩きは × 0.5）', '距離(km) = 歩数 × 歩幅(cm) ÷ 100,000', '時間 = 距離 ÷ 速さ', '消費カロリー ≒ 1.05 × METs × 時間(h) × 体重(kg)']}
            ids={['mets', 'exguide', 'activeguide']}
            notes={['歩幅の係数（0.45・0.5）は一般的な目安です。']}
          />
        </>
      )}
    </div>
  );
}
