import { useState } from 'preact/hooks';
import { inRange, isNum } from '../lib/body.ts';
import { addDays, diffDays, isYmd, jpDate, todayYmd } from '../lib/dates.ts';
import { EXTRA, EXTRA_LABEL, KCAL_PER_KG, PAL_DESC, PAL_LABEL, bmrAll, bmrNihn, bmrStandard, dailyKcalForDays, eer, palValue, weightPlan, type Extra, type Pal } from '../lib/energy.ts';
import { ProfileFields, type ProfileProps } from './Profile.tsx';
import { Card, Disclaimer, Empty, NumField, Result, Seg, Sources, Warn, fmt, fmt0 } from './ui.tsx';

type Mode = 'bmr' | 'eer' | 'plan';

export function EnergyTool({ profile, setProfile, mode: mode0 }: ProfileProps & { mode?: string }) {
  const [mode, setMode] = useState<Mode>(mode0 === 'eer' || mode0 === 'plan' ? mode0 : 'bmr');
  const [pal, setPal] = useState<Pal>(2);
  const [method, setMethod] = useState<'std' | 'nihn'>('std');
  const [extra, setExtra] = useState<Extra>('none');
  const [target, setTarget] = useState<number | null>(null);
  const [planBy, setPlanBy] = useState<'kcal' | 'date'>('kcal');
  const [daily, setDaily] = useState<number | null>(240);
  const [until, setUntil] = useState(() => addDays(todayYmd(), 90));

  const { sex, age, height, weight } = profile;
  const ok = inRange(age, { min: 1, max: 120 }) && inRange(height, { min: 100, max: 250 }) && inRange(weight, { min: 20, max: 300 });
  const input = ok ? { sex, age: age!, heightCm: height!, weightKg: weight! } : null;
  const rows = input ? bmrAll(input) : [];
  const adult = isNum(age) && age >= 18;
  const bmrForEer = input ? (method === 'std' ? bmrStandard(input) : bmrNihn(input)) : null;
  const palV = adult ? palValue(age!, pal) : null;
  const eerV = bmrForEer && palV ? eer(bmrForEer, palV, EXTRA[extra]) : null;

  const today = todayYmd();
  const days = isYmd(until) ? diffDays(today, until) : NaN;
  const dailyUsed = planBy === 'kcal' ? daily : target !== null && isNum(weight) && days > 0 ? dailyKcalForDays(weight - target, days) : null;
  const plan =
    isNum(height) && isNum(weight) && target !== null && dailyUsed !== null
      ? weightPlan({ heightCm: height, weightKg: weight, targetKg: target, dailyKcal: dailyUsed, eerKcal: input && adult ? eer(bmrNihn(input), palValue(age!, pal) ?? 1.75) : undefined, bmrKcal: input ? bmrNihn(input) : undefined })
      : null;

  return (
    <div class="tool">
      <Seg
        label="計算すること"
        name="energy-mode"
        value={mode}
        options={[
          { v: 'bmr', label: '基礎代謝' },
          { v: 'eer', label: '1 日の必要カロリー' },
          { v: 'plan', label: '目標体重までの期間' },
        ]}
        onChange={setMode}
        hideLabel
      />
      <Card title="基本情報">
        <ProfileFields profile={profile} setProfile={setProfile} need={['sex', 'age', 'height', 'weight']} name="energy" />
      </Card>

      {mode === 'bmr' && (
        <>
          <Result testId="bmr-result">
            {!input ? (
              <Empty>性別・年齢・身長・体重を入れると、4 つの式で基礎代謝量を計算します。</Empty>
            ) : (
              <>
                <div class="big-result">
                  <p class="big-label">基礎代謝量（国立健康・栄養研究所の式）</p>
                  <p class="big-num" data-testid="bmr-value">
                    {fmt0(rows[0].kcal)}
                    <span class="big-unit">kcal/日</span>
                  </p>
                  <p class="sub">
                    4 つの式の幅: {fmt0(Math.min(...rows.map((r) => r.kcal)))}〜{fmt0(Math.max(...rows.map((r) => r.kcal)))} kcal/日
                  </p>
                </div>
                <ul class="compare" data-testid="bmr-compare">
                  {rows.map((r) => {
                    const max = Math.max(...rows.map((x) => x.kcal));
                    return (
                      <li key={r.id}>
                        <div class="compare-head">
                          <span>{r.name}</span>
                          <strong>{fmt0(r.kcal)} kcal</strong>
                        </div>
                        <div class="bar" aria-hidden="true">
                          <span style={{ width: `${(r.kcal / max) * 100}%` }} />
                        </div>
                        <p class="small">{r.note}</p>
                      </li>
                    );
                  })}
                </ul>
                <Disclaimer>式による差が出るのは自然なことです。幅をもった目安として見てください。</Disclaimer>
              </>
            )}
          </Result>
          <Sources
            formulas={[
              '国立健康・栄養研究所の式: (0.0481W + 0.0234H − 0.0138A − 定数) × 1000 ÷ 4.186（定数 男性 0.4235・女性 0.9708）',
              '基礎代謝基準値（kcal/kg/日）× 体重',
              'ハリス・ベネディクト: 男性 66.47 + 13.75W + 5.0H − 6.76A／女性 655.1 + 9.56W + 1.85H − 4.68A',
              'ミフリン・セントジョー: 10W + 6.25H − 5A + 5（男性）／ −161（女性）　W = 体重(kg)・H = 身長(cm)・A = 年齢',
            ]}
            ids={['nihn', 'dri', 'hb', 'mifflin']}
            notes={['基礎代謝基準値は 2020 年版の値です。2025 年版での変更の有無は要確認です。']}
          />
        </>
      )}

      {mode === 'eer' && (
        <>
          <Card title="ふだんの活動量">
            <fieldset class="field pal">
              <legend>身体活動レベル</legend>
              {([1, 2, 3] as Pal[]).map((p) => (
                <label class={`pal-item${pal === p ? ' is-on' : ''}`} key={p}>
                  <input type="radio" name="pal" checked={pal === p} onChange={() => setPal(p)} />
                  <span>
                    <strong>{PAL_LABEL[p]}</strong>
                    <span class="small">{PAL_DESC[p]}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <Seg
              label="基礎代謝の計算方法"
              name="eer-method"
              value={method}
              options={[
                { v: 'std', label: '基礎代謝基準値 × 体重' },
                { v: 'nihn', label: '国立健康・栄養研究所の式' },
              ]}
              onChange={setMethod}
            />
            {sex === 'f' && (
              <div class="field">
                <label for="eer-extra">妊娠・授乳中の付加量</label>
                <select id="eer-extra" value={extra} onChange={(e) => setExtra((e.target as HTMLSelectElement).value as Extra)}>
                  {(Object.keys(EXTRA) as Extra[]).map((k) => (
                    <option value={k} key={k}>
                      {EXTRA_LABEL[k]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </Card>
          <Result testId="eer-result">
            {!input ? (
              <Empty>性別・年齢・身長・体重を入れると、1 日の推定エネルギー必要量を計算します。</Empty>
            ) : !adult ? (
              <Empty>18 歳未満は成長に使うエネルギーを加えて計算するため、このツールでは 18 歳以上を対象にしています。</Empty>
            ) : eerV === null ? (
              <Empty>75 歳以上の「高い（III）」は食事摂取基準で値が設定されていません。「低い」か「ふつう」を選んでください。</Empty>
            ) : (
              <>
                <div class="big-result">
                  <p class="big-label">1 日の推定エネルギー必要量</p>
                  <p class="big-num" data-testid="eer-value">
                    約 {fmt0(eerV)}
                    <span class="big-unit">kcal/日</span>
                  </p>
                  <p class="sub">
                    基礎代謝 {fmt0(bmrForEer!)} kcal × 身体活動レベル {palV!.toFixed(2)}
                    {EXTRA[extra] ? ` + 付加量 ${EXTRA[extra]} kcal` : ''}
                  </p>
                </div>
                <table class="table">
                  <caption>身体活動レベル別</caption>
                  <thead>
                    <tr>
                      <th scope="col">レベル</th>
                      <th scope="col">係数</th>
                      <th scope="col">kcal/日</th>
                    </tr>
                  </thead>
                  <tbody>
                    {([1, 2, 3] as Pal[]).map((p) => {
                      const v = palValue(age!, p);
                      return (
                        <tr key={p} class={p === pal ? 'is-current' : undefined}>
                          <th scope="row">{PAL_LABEL[p]}</th>
                          <td>{v ? v.toFixed(2) : '設定なし'}</td>
                          <td>{v ? fmt0(eer(bmrForEer!, v, EXTRA[extra])) : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {extra !== 'none' && <Warn level="info">妊娠中・授乳中の食事や体重の管理は、人によって大きく違います。必ず医師・助産師の指導に従ってください。</Warn>}
                <Disclaimer>体重が増えも減りもしないときは、おおむね必要量に近い量をとれていると考えられます。</Disclaimer>
              </>
            )}
          </Result>
          <Sources
            formulas={['推定エネルギー必要量 = 基礎代謝量 × 身体活動レベル（+ 妊娠・授乳の付加量）', '身体活動レベル 18〜64 歳: 1.50・1.75・2.00、65〜74 歳: 1.45・1.70・1.95、75 歳以上: 1.40・1.65', '付加量: 妊娠初期 +50・中期 +250・後期 +450・授乳中 +350 kcal']}
            ids={['dri', 'nihn']}
            notes={['身体活動レベルと付加量は 2020 年版の値です。2025 年版での変更の有無は要確認です。']}
          />
        </>
      )}

      {mode === 'plan' && (
        <>
          <Card title="目標と進め方">
            <NumField label="目標体重" unit="kg" value={target} onChange={setTarget} min={20} max={300} step={0.5} testId="plan-target" />
            <Seg
              label="決めること"
              name="plan-by"
              value={planBy}
              options={[
                { v: 'kcal', label: '1 日に減らすカロリー' },
                { v: 'date', label: '目標の日付' },
              ]}
              onChange={setPlanBy}
            />
            {planBy === 'kcal' ? (
              <NumField label="1 日に減らす（増やす）カロリー" unit="kcal" value={daily} onChange={setDaily} min={10} max={3000} step={10} digits={0} testId="plan-daily" hint="食事を少し減らす・運動を足すなど、合わせた量" />
            ) : (
              <div class="field">
                <label for="plan-until">目標の日付</label>
                <input id="plan-until" type="date" value={until} min={addDays(today, 1)} onInput={(e) => setUntil((e.target as HTMLInputElement).value)} />
              </div>
            )}
          </Card>
          <Result testId="plan-result">
            {!plan ? (
              <Empty>身長・いまの体重・目標体重を入れると、目標までの期間の目安を計算します。</Empty>
            ) : plan.diffKg === 0 ? (
              <Empty>目標体重といまの体重が同じです。</Empty>
            ) : (
              <>
                {plan.warnings.map((w) => (
                  <Warn level={w.level} key={w.text}>
                    {w.text}
                  </Warn>
                ))}
                <div class="big-result">
                  <p class="big-label">
                    {fmt(Math.abs(plan.diffKg))} kg {plan.diffKg > 0 ? '減らす' : '増やす'}までの計算上の目安
                  </p>
                  <p class="big-num" data-testid="plan-days">
                    約 {fmt0(plan.days)}
                    <span class="big-unit">日</span>
                  </p>
                  <p class="sub">
                    約 {fmt(plan.weeks)} 週間（{jpDate(addDays(today, plan.days))}ごろ）
                  </p>
                </div>
                <dl class="kv">
                  <div>
                    <dt>必要なエネルギーの差</dt>
                    <dd>
                      {fmt0(plan.totalKcal)} kcal（{fmt(Math.abs(plan.diffKg))} kg × {fmt0(KCAL_PER_KG)}）
                    </dd>
                  </div>
                  <div>
                    <dt>1 日あたり</dt>
                    <dd data-testid="plan-per-day">{fmt0(dailyUsed!)} kcal</dd>
                  </div>
                  <div>
                    <dt>1 週間のペース</dt>
                    <dd>約 {fmt(plan.perWeekKg, 2)} kg</dd>
                  </div>
                  <div>
                    <dt>目標体重の BMI</dt>
                    <dd>{fmt(plan.targetBmi)}</dd>
                  </div>
                  {plan.intakeKcal !== null && (
                    <div>
                      <dt>1 日にとる量の目安（必要量 {PAL_LABEL[pal]} から計算）</dt>
                      <dd>約 {fmt0(plan.intakeKcal)} kcal</dd>
                    </div>
                  )}
                </dl>
                <Disclaimer>実際の体重の変化には水分や筋肉の増減も含まれ、計算どおりに進むとは限りません。減量の結果を約束するものではありません。</Disclaimer>
              </>
            )}
          </Result>
          <Sources
            formulas={['必要なエネルギー差 = |いまの体重 − 目標体重| × 7,200 kcal', '日数 = エネルギー差 ÷ 1 日の差', '警告: 目標 BMI が 18.5 未満／1 週間に体重の 1% 超のペース／とる量が基礎代謝（国立健康・栄養研究所の式）を下回る']}
            ids={['jasso', 'dri', 'nihn']}
            notes={['体脂肪 1 kg ≒ 7,200 kcal は慣用の値で、実際の体の変化はより複雑です。']}
          />
        </>
      )}
    </div>
  );
}
