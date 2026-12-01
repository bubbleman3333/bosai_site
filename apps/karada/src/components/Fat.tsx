import { useState } from 'preact/hooks';
import { bmi, inRange, isNum } from '../lib/body.ts';
import { FAT_HIGH, WAIST_LIMIT, deurenbergBodyFat, fatLevel, fatMass, navyBodyFat, waistOver, waistToHeight } from '../lib/fat.ts';
import { ProfileFields, type ProfileProps } from './Profile.tsx';
import { Badge, Card, Disclaimer, Empty, NumField, Result, Sources, fmt } from './ui.tsx';

export function FatTool({ profile, setProfile }: ProfileProps) {
  const [waist, setWaist] = useState<number | null>(null);
  const [neck, setNeck] = useState<number | null>(null);
  const [hip, setHip] = useState<number | null>(null);
  const { sex, age, height, weight } = profile;
  const okH = inRange(height, { min: 100, max: 250 });
  const okW = inRange(weight, { min: 20, max: 300 });
  const b = okH && okW ? bmi(height, weight) : null;
  const deu = b !== null && isNum(age) ? deurenbergBodyFat(sex, b, age) : null;
  const navy = okH && isNum(waist) && isNum(neck) ? navyBodyFat(sex, height, waist, neck, hip ?? undefined) : null;

  const row = (label: string, v: number | null, testId: string, why: string) => (
    <li class="fat-row">
      <div class="compare-head">
        <span>{label}</span>
        {v !== null ? (
          <strong data-testid={testId}>
            {fmt(v)}% <Badge level={fatLevel(sex, v) === 'high' ? 'high' : 'normal'}>{fatLevel(sex, v) === 'high' ? '多め' : '目安の範囲'}</Badge>
          </strong>
        ) : (
          <span class="muted">{why}</span>
        )}
      </div>
      {v !== null && okW && (
        <p class="small">
          体脂肪量 約 {fmt(fatMass(weight, v).fat)} kg ／ 除脂肪量 約 {fmt(fatMass(weight, v).lean)} kg
        </p>
      )}
    </li>
  );

  return (
    <div class="tool">
      <Card title="基本情報">
        <ProfileFields profile={profile} setProfile={setProfile} need={['sex', 'age', 'height', 'weight']} name="fat" />
      </Card>
      <Card title="メジャーで測る（cm）">
        <div class="profile-grid">
          <NumField label="腹囲（へその高さ）" unit="cm" value={waist} onChange={setWaist} min={40} max={200} step={0.5} testId="fat-waist" />
          <NumField label="首まわり" unit="cm" value={neck} onChange={setNeck} min={20} max={70} step={0.5} testId="fat-neck" />
          {sex === 'f' && <NumField label="腰まわり（ヒップ）" unit="cm" value={hip} onChange={setHip} min={50} max={200} step={0.5} testId="fat-hip" />}
        </div>
        <p class="small">腹囲は立って軽く息を吐いたときに、へその高さで水平に。首はのどぼとけのすぐ下、腰はお尻のいちばん出ているところ。</p>
      </Card>
      <Result testId="fat-result">
        {deu === null && navy === null && !isNum(waist) ? (
          <Empty>性別・年齢・身長・体重を入れると BMI から、腹囲・首まわり{sex === 'f' ? '・腰まわり' : ''}も入れると周囲の長さから体脂肪率を推定します。</Empty>
        ) : (
          <>
            <ul class="compare">
              {row('BMI と年齢から（Deurenberg の式）', deu, 'fat-deu', isNum(age) && age < 18 ? '18 歳以上が対象です' : '年齢・身長・体重を入れてください')}
              {row('周囲の長さから（海軍式）', navy, 'fat-navy', `腹囲・首${sex === 'f' ? '・腰' : ''}を入れてください`)}
            </ul>
            <p class="small">
              体脂肪率には医学的に統一された基準はありません。ここでは一般に使われる目安として、{sex === 'm' ? '男性' : '女性'} {FAT_HIGH[sex]}% 以上を「多め」と表示しています（要確認）。
            </p>
            {isNum(waist) && (
              <dl class="kv">
                <div>
                  <dt>腹囲（メタボの基準: {sex === 'm' ? '男性' : '女性'} {WAIST_LIMIT[sex]} cm 以上）</dt>
                  <dd data-testid="fat-waist-check">
                    {fmt(waist)} cm{' '}
                    {waistOver(sex, waist) ? <Badge level="high">基準以上</Badge> : <Badge level="normal">基準未満</Badge>}
                  </dd>
                </div>
                {okH && (
                  <div>
                    <dt>ウエスト身長比（腹囲 ÷ 身長）</dt>
                    <dd>
                      {waistToHeight(waist, height).toFixed(2)}
                      <span class="sub">（0.5 以上で注意とする研究が多い目安）</span>
                    </dd>
                  </div>
                )}
              </dl>
            )}
            {isNum(waist) && waistOver(sex, waist) && <p class="inline-note">腹囲が基準以上でも、それだけでメタボリックシンドロームと診断されるわけではありません。血圧・血糖・脂質の値とあわせて医師が判断します。健診の結果を確かめてください。</p>}
            <Disclaimer>推定式なので、体組成計や医療機関の測定値とは一致しません。同じ方法で続けて変化を見るのに使ってください。</Disclaimer>
          </>
        )}
      </Result>
      <Sources
        formulas={[
          'Deurenberg: 体脂肪率 ≒ 1.2 × BMI + 0.23 × 年齢 − 10.8 × 性別（男性 1・女性 0）− 5.4',
          '海軍式（男性）: 495 ÷ (1.0324 − 0.19077 log₁₀(腹囲 − 首) + 0.15456 log₁₀(身長)) − 450',
          '海軍式（女性）: 495 ÷ (1.29579 − 0.35004 log₁₀(腹囲 + 腰 − 首) + 0.22100 log₁₀(身長)) − 450',
          '体脂肪量 = 体重 × 体脂肪率 ÷ 100',
        ]}
        ids={['deurenberg', 'navy', 'metabo']}
        notes={['体脂肪率の「多め」の目安（男性 25%・女性 30%）は医学的な統一基準ではありません。']}
      />
    </div>
  );
}
