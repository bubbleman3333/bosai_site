import { useState } from 'preact/hooks';
import { JASSO_BANDS, KAUP_BANDS, ROHRER_BANDS, bandOf, bmi, childMode, inRange, kaup, obesityDegree, rohrer, schoolObesityLabel, schoolStandardWeight, type Sex } from '../lib/body.ts';
import { Badge, Card, Disclaimer, Empty, NumField, Result, Seg, Sources, fmt } from './ui.tsx';

/** 子どもの体格。親の基本情報とは別に入力する（保存しない） */
export function KodomoTool({ goAdult }: { goAdult: () => void }) {
  const [sex, setSex] = useState<Sex>('m');
  const [years, setYears] = useState<number | null>(null);
  const [months, setMonths] = useState<number | null>(0);
  const [height, setHeight] = useState<number | null>(null);
  const [weight, setWeight] = useState<number | null>(null);

  const age = years !== null ? years + (months ?? 0) / 12 : null;
  const mode = age !== null ? childMode(age) : null;
  const ok = inRange(height, { min: 40, max: 200 }) && inRange(weight, { min: 2, max: 150 });

  let body = <Empty>年齢・身長・体重を入れると、年齢に合った指数で計算します。</Empty>;
  if (mode === 'too-young') body = <Empty>生後 3 か月未満は、このツールの対象外です。母子健康手帳の発育曲線で確認してください。</Empty>;
  else if (mode === 'adult')
    body = (
      <p class="inline-note">
        18 歳以上は成人の BMI で判定します。
        <button type="button" class="link-btn" onClick={goAdult}>
          BMI・適正体重で計算する
        </button>
      </p>
    );
  else if (mode && ok) {
    if (mode === 'kaup') {
      const k = kaup(height!, weight!);
      const b = bandOf(KAUP_BANDS, k);
      body = (
        <>
          <div class="big-result">
            <p class="big-label">カウプ指数（乳幼児）</p>
            <p class="big-num" data-testid="kodomo-value">
              {fmt(k)}
            </p>
            <p>
              <Badge level={b.level}>{b.label}</Badge>
              <span class="sub">（一般的な判定の目安）</span>
            </p>
          </div>
          <p class="small">判定: 13 未満 やせすぎ／13〜15 未満 やせぎみ／15〜18 未満 ふつう／18〜20 未満 太りぎみ／20 以上 太りすぎ（年齢で基準が違うとする文献もあります）</p>
          <Disclaimer>乳幼児は、母子健康手帳の身長・体重の発育曲線にそって伸びているかもあわせて見てください。</Disclaimer>
        </>
      );
    } else {
      const r = rohrer(height!, weight!);
      const b = bandOf(ROHRER_BANDS, r);
      const std = schoolStandardWeight(sex, age!, height!);
      const deg = std ? obesityDegree(weight!, std) : null;
      const sl = deg !== null ? schoolObesityLabel(deg) : null;
      body = (
        <>
          <div class="big-result">
            <p class="big-label">ローレル指数（学童）</p>
            <p class="big-num" data-testid="kodomo-value">
              {fmt(r, 0)}
            </p>
            <p>
              <Badge level={b.level}>{b.label}</Badge>
              <span class="sub">（一般的な判定の目安）</span>
            </p>
          </div>
          <dl class="kv">
            {std && deg !== null && sl && (
              <>
                <div>
                  <dt>学校保健の標準体重（{Math.floor(age!)} 歳・{sex === 'm' ? '男子' : '女子'}・{fmt(height!)} cm）</dt>
                  <dd data-testid="kodomo-std">{fmt(std)} kg</dd>
                </div>
                <div>
                  <dt>肥満度</dt>
                  <dd data-testid="kodomo-degree">
                    {deg >= 0 ? '+' : '−'}
                    {fmt(Math.abs(deg))}% <Badge level={sl.level}>{sl.label}</Badge>
                  </dd>
                </div>
              </>
            )}
            <div>
              <dt>参考: BMI</dt>
              <dd>
                {fmt(bmi(height!, weight!))}（子どもには成人の区分「{bandOf(JASSO_BANDS, bmi(height!, weight!)).label}」はあてはまりません）
              </dd>
            </div>
          </dl>
          <p class="small">ローレル指数の判定: 100 未満 やせすぎ／100〜115 未満 やせぎみ／115〜145 未満 ふつう／145〜160 未満 太りぎみ／160 以上 太りすぎ。身長が高いと低めに出る傾向があります。学校の健康診断では肥満度で判定します（+20% 以上で肥満傾向、−20% 以下でやせ傾向）。</p>
          <Disclaimer>気になることがあれば、かかりつけの小児科や学校医に相談してください。</Disclaimer>
        </>
      );
    }
  }

  return (
    <div class="tool">
      <Card title="お子さんの年齢・身長・体重">
        <div class="profile-grid">
          <Seg
            label="性別"
            name="kodomo-sex"
            value={sex}
            options={[
              { v: 'm' as Sex, label: '男の子' },
              { v: 'f' as Sex, label: '女の子' },
            ]}
            onChange={setSex}
          />
          <NumField label="年齢（歳）" unit="歳" value={years} onChange={setYears} min={0} max={25} step={1} digits={0} testId="kodomo-years" />
          <NumField label="月（0〜11）" unit="か月" value={months} onChange={setMonths} min={0} max={11} step={1} digits={0} testId="kodomo-months" />
          <NumField label="身長" unit="cm" value={height} onChange={setHeight} min={40} max={200} step={0.5} testId="kodomo-height" />
          <NumField label="体重" unit="kg" value={weight} onChange={setWeight} min={2} max={150} step={0.1} testId="kodomo-weight" />
        </div>
        {mode && mode !== 'too-young' && mode !== 'adult' && (
          <p class="mode-note" data-testid="kodomo-mode">
            {mode === 'kaup' ? '6 歳未満なので「カウプ指数」で計算します' : '6〜17 歳なので「ローレル指数」と学校保健の「肥満度」で計算します'}
          </p>
        )}
        <p class="small">お子さんの値は端末にも保存しません（画面を閉じると消えます）。</p>
      </Card>
      <Result testId="kodomo-result">{body}</Result>
      <Sources
        formulas={['カウプ指数 = 体重(g) ÷ 身長(cm)² × 10', 'ローレル指数 = 体重(kg) ÷ 身長(cm)³ × 10⁷', '学校保健の標準体重 = a × 身長(cm) − b（性別・年齢ごとの係数、5〜17 歳）', '肥満度(%) =（体重 − 標準体重）÷ 標準体重 × 100']}
        ids={['child', 'school']}
        notes={['カウプ指数・ローレル指数の判定の区切りは文献で異なります。', '学校保健の標準体重の係数 a・b は、原典（日本学校保健会のマニュアル）で確認してください。']}
      />
    </div>
  );
}
