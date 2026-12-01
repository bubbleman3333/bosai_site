import { JASSO_BANDS, WHO_BANDS, bandOf, bmi, idealWeights, inRange, obesityDegree, targetBmiRange, weightAtBmi } from '../lib/body.ts';
import { jpDate, todayYmd } from '../lib/dates.ts';
import { downloadCanvas, drawResultImage, isDark } from '../lib/image.ts';
import { ProfileFields, type ProfileProps } from './Profile.tsx';
import { Badge, Card, Disclaimer, Empty, Result, Sources, fmt } from './ui.tsx';

const GAUGE = { min: 15, max: 40 };

/** BMI の目盛り（区分の色帯と、いまの位置） */
function Gauge({ value }: { value: number }) {
  const pos = (x: number) => ((Math.min(GAUGE.max, Math.max(GAUGE.min, x)) - GAUGE.min) / (GAUGE.max - GAUGE.min)) * 100;
  return (
    <div class="gauge" aria-hidden="true">
      <div class="gauge-bar">
        {JASSO_BANDS.map((b) => (
          <span class={`gauge-seg lv-${b.level}`} style={{ left: `${pos(b.min)}%`, width: `${pos(b.max) - pos(b.min)}%` }} key={b.label} />
        ))}
        <span class="gauge-mark" style={{ left: `${pos(value)}%` }} />
      </div>
      <div class="gauge-ticks">
        {[18.5, 25, 30, 35].map((t) => (
          <span style={{ left: `${pos(t)}%` }} key={t}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

export function BmiTool({ profile, setProfile, mode, goKodomo }: ProfileProps & { mode?: string; goKodomo: () => void }) {
  const { height, weight, age } = profile;
  const okH = inRange(height, { min: 100, max: 250 });
  const okW = inRange(weight, { min: 20, max: 300 });
  const value = okH && okW ? bmi(height, weight) : null;
  const band = value !== null ? bandOf(JASSO_BANDS, value) : null;
  const who = value !== null ? bandOf(WHO_BANDS, value) : null;
  const ideal = okH ? idealWeights(height) : null;
  const target = age !== null ? targetBmiRange(age) : null;
  const child = age !== null && age < 18;

  const saveImage = () => {
    if (value === null || !band || !ideal) return;
    const c = drawResultImage({
      title: 'BMI の計算結果',
      bigLabel: 'BMI',
      big: fmt(value),
      tag: band.label,
      lines: [
        { label: '身長・体重', value: `${fmt(height!)} cm・${fmt(weight!)} kg` },
        { label: '標準体重（BMI 22）', value: `${fmt(ideal.standard)} kg` },
        { label: '普通体重の範囲', value: `${fmt(ideal.normalMin)}〜${fmt(ideal.normalMax)} kg 未満` },
        { label: 'WHO の分類', value: who!.label.replace(/（.*）/, '') },
      ],
      date: jpDate(todayYmd(), false),
      dark: isDark(),
    });
    downloadCanvas(c, `karada-bmi-${todayYmd()}.png`);
  };

  return (
    <div class="tool">
      <Card title="身長と体重を入れる">
        <ProfileFields profile={profile} setProfile={setProfile} need={['height', 'weight', 'age']} ageLabel="年齢（任意）" name="bmi" />
      </Card>
      {child && (
        <p class="inline-note">
          18 歳未満は成人の BMI の区分があてはまりません。
          <button type="button" class="link-btn" onClick={goKodomo}>
            子どもの体格（カウプ指数・ローレル指数）で計算する
          </button>
        </p>
      )}
      <Result testId="bmi-result">
        {value === null || !band || !ideal ? (
          <Empty>身長（100〜250 cm）と体重（20〜300 kg）を入れると、BMI と適正体重を計算します。</Empty>
        ) : (
          <>
            <div class="big-result">
              <p class="big-label">あなたの BMI</p>
              <p class="big-num" data-testid="bmi-value">
                {fmt(value)}
              </p>
              <p>
                <Badge level={band.level}>{band.label}</Badge>
                <span class="sub">（日本肥満学会の基準）</span>
              </p>
            </div>
            <Gauge value={value} />
            <dl class="kv">
              <div>
                <dt>WHO の分類</dt>
                <dd data-testid="bmi-who">{who!.label}</dd>
              </div>
              <div>
                <dt>標準体重（BMI 22）</dt>
                <dd data-testid="bmi-standard">{fmt(ideal.standard)} kg</dd>
              </div>
              <div>
                <dt>標準体重との差</dt>
                <dd>
                  {weight! - ideal.standard >= 0 ? '+' : '−'}
                  {fmt(Math.abs(weight! - ideal.standard))} kg（肥満度 {obesityDegree(weight!, ideal.standard) >= 0 ? '+' : '−'}
                  {fmt(Math.abs(obesityDegree(weight!, ideal.standard)))}%）
                </dd>
              </div>
              <div>
                <dt>普通体重の範囲（BMI 18.5〜25 未満）</dt>
                <dd>
                  {fmt(ideal.normalMin)}〜{fmt(ideal.normalMax)} kg 未満
                </dd>
              </div>
              {target && !child && (
                <div>
                  <dt>目標とする BMI（{target.label}）</dt>
                  <dd data-testid="bmi-target">
                    {fmt(target.min)}〜{fmt(target.max)}（{fmt(weightAtBmi(height!, target.min))}〜{fmt(weightAtBmi(height!, target.max))} kg）
                  </dd>
                </div>
              )}
              <div>
                <dt>いわゆる美容体重（BMI 20）</dt>
                <dd>
                  {fmt(ideal.beauty)} kg<span class="sub">（医学的な基準ではありません）</span>
                </dd>
              </div>
            </dl>
            {band.level === 'low' && <p class="inline-note">BMI 18.5 未満は「低体重」です。やせすぎは骨や筋肉が弱くなるなどのおそれがあります。気になる場合は医師に相談してください。</p>}
            {(band.level === 'high' || band.level === 'veryhigh') && (
              <p class="inline-note">BMI 25 以上は日本の基準で「肥満」です。肥満症かどうかは、BMI だけでなく健康障害の有無などで医師が判断します。腹囲は「体脂肪率・腹囲」タブで確かめられます。</p>
            )}
            <div class="actions">
              <button type="button" class="btn" onClick={saveImage}>
                画像を保存
              </button>
            </div>
            <Disclaimer />
          </>
        )}
      </Result>
      <details class="card table-card" open={mode === 'ideal'}>
        <summary>身長別の早見表（標準体重・普通体重の範囲）</summary>
        <div class="table-wrap" tabIndex={0} role="region" aria-label="身長別の早見表">
          <table class="table">
            <caption class="sr-only">身長別の標準体重と普通体重の範囲</caption>
            <thead>
              <tr>
                <th scope="col">身長</th>
                <th scope="col">標準体重（BMI 22）</th>
                <th scope="col">普通体重の範囲</th>
                <th scope="col">美容体重（BMI 20）</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 9 }, (_, i) => 145 + i * 5).map((h) => {
                const w = idealWeights(h);
                return (
                  <tr key={h}>
                    <th scope="row">{h} cm</th>
                    <td>{fmt(w.standard)} kg</td>
                    <td>
                      {fmt(w.normalMin)}〜{fmt(w.normalMax)} kg 未満
                    </td>
                    <td>{fmt(w.beauty)} kg</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
      <details class="card table-card">
        <summary>日本と WHO の BMI の区分を比べる</summary>
        <div class="table-wrap" tabIndex={0} role="region" aria-label="BMI の区分の比較">
          <table class="table">
            <caption class="sr-only">日本肥満学会と WHO の BMI 区分</caption>
            <thead>
              <tr>
                <th scope="col">BMI</th>
                <th scope="col">日本肥満学会</th>
                <th scope="col">WHO</th>
              </tr>
            </thead>
            <tbody>
              {JASSO_BANDS.map((b, i) => (
                <tr key={b.label} class={band === b ? 'is-current' : undefined}>
                  <th scope="row">{b.max === Infinity ? `${b.min} 以上` : b.min === 0 ? `${b.max} 未満` : `${b.min} 以上 ${b.max} 未満`}</th>
                  <td>{b.label}</td>
                  <td>{WHO_BANDS[i].label}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p class="small">日本では BMI 25 以上を肥満とします。アジア人は欧米人より低い BMI でも糖尿病などが起こりやすいためです。</p>
      </details>
      <Sources
        formulas={['BMI = 体重(kg) ÷ 身長(m)²', '標準体重 = 身長(m)² × 22', '肥満度(%) =（体重 − 標準体重）÷ 標準体重 × 100', '目標とする BMI: 18〜49 歳 18.5〜24.9、50〜64 歳 20.0〜24.9、65 歳以上 21.5〜24.9']}
        ids={['jasso', 'who', 'dri']}
        notes={['いわゆる美容体重（BMI 20）は医学的な基準ではありません。']}
      />
    </div>
  );
}
