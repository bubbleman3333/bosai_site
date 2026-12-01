import { useEffect, useState } from 'preact/hooks';
import { inRange } from '../lib/body.ts';
import { MHLW_DRINK_ML, ML_PER_KG, SWEAT_ML_PER_HOUR, water } from '../lib/daily.ts';
import { todayYmd } from '../lib/dates.ts';
import { loadWater, saveWater } from '../lib/storage.ts';
import { ProfileFields, type ProfileProps } from './Profile.tsx';
import { Card, Disclaimer, Empty, NumField, Result, Sources, fmt0 } from './ui.tsx';

const TIMES = ['起きたとき', '朝食', '午前中', '昼食', '午後', '夕食', '入浴の前後', '寝る前'];

export function WaterTool({ profile, setProfile }: ProfileProps) {
  const [sweat, setSweat] = useState<number | null>(0);
  const [cup, setCup] = useState<number | null>(200);
  const today = todayYmd();
  const [drank, setDrank] = useState(() => loadWater(today));
  useEffect(() => saveWater(drank), [drank]);

  const { weight } = profile;
  const r = inRange(weight, { min: 20, max: 300 }) ? water(weight, sweat ?? 0, cup ?? 200) : null;
  const add = (ml: number) => setDrank((d) => ({ date: today, ml: Math.max(0, d.ml + ml) }));
  const pct = r ? Math.min(100, (drank.ml / r.drinkMl) * 100) : 0;

  return (
    <div class="tool">
      <Card title="体重と汗をかく時間">
        <ProfileFields profile={profile} setProfile={setProfile} need={['weight']} name="water" />
        <NumField label="汗をかく運動・暑い場所での作業" unit="時間" value={sweat} onChange={setSweat} min={0} max={12} step={0.5} testId="water-sweat" />
        <NumField label="コップ 1 杯の量" unit="mL" value={cup} onChange={setCup} min={50} max={1000} step={50} digits={0} testId="water-cup" />
      </Card>
      <Result testId="water-result">
        {!r ? (
          <Empty>体重を入れると、1 日の水分の目安を計算します。</Empty>
        ) : (
          <>
            <div class="big-result">
              <p class="big-label">飲み物でとる水分の目安</p>
              <p class="big-num" data-testid="water-drink">
                約 {(r.drinkMl / 1000).toFixed(1)}
                <span class="big-unit">L/日</span>
              </p>
              <p class="sub">
                コップ（{fmt0(cup ?? 200)} mL）約 {r.cups} 杯分 ／ 食事の水分も含めた全体の目安 約 {(r.totalMl / 1000).toFixed(1)} L
                {r.extraMl > 0 && `（汗の分 +${fmt0(r.extraMl)} mL を含む）`}
              </p>
            </div>
            <ol class="water-times">
              {TIMES.map((t, i) => (
                <li key={t}>
                  <span>{t}</span>
                  <span>{fmt0(Math.round(r.drinkMl / TIMES.length / 10) * 10)} mL</span>
                  <span class="sr-only">（{i + 1} 回目）</span>
                </li>
              ))}
            </ol>
            <p class="small">厚生労働省は、飲み水でとる量の目安を 1 日約 {(MHLW_DRINK_ML / 1000).toFixed(1)} L としています。のどが渇く前に、こまめに分けて飲みましょう。</p>
            <Disclaimer>腎臓や心臓の病気などで水分を制限されている方は、必ず医師の指示に従ってください。</Disclaimer>
          </>
        )}
      </Result>
      <Card title="今日飲んだ量" class="water-log">
        <div class="water-meter" role="img" aria-label={`今日飲んだ量 ${fmt0(drank.ml)} mL${r ? `、目安の ${Math.round(pct)}%` : ''}`}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <p class="water-now" data-testid="water-today" aria-live="polite">
          {fmt0(drank.ml)} mL{r && ` ／ 目安 ${fmt0(r.drinkMl)} mL`}
        </p>
        <div class="actions">
          <button type="button" class="btn" onClick={() => add(cup ?? 200)}>
            ＋ コップ 1 杯（{fmt0(cup ?? 200)} mL）
          </button>
          <button type="button" class="btn ghost" onClick={() => add(500)}>
            ＋ 500 mL
          </button>
          <button type="button" class="btn ghost" onClick={() => add(-(cup ?? 200))} disabled={drank.ml <= 0}>
            1 杯取り消す
          </button>
        </div>
        <p class="small">今日の分だけ端末に保存し、日付が変わると 0 に戻ります。</p>
      </Card>
      <Sources
        formulas={[`1 日の水分の目安 ≒ 体重(kg) × ${ML_PER_KG} mL（食事の水分を含む）`, '飲み物でとる量 ≒ 上の値 × 1.2 ÷ 2.5（厚労省の例の割合）', `汗をかく時間 1 時間につき + ${SWEAT_ML_PER_HOUR} mL`]}
        ids={['water']}
        notes={[`体重あたり ${ML_PER_KG} mL と、汗の分の ${SWEAT_ML_PER_HOUR} mL/時は一般的な目安で、体格・気温・活動で大きく変わります。`]}
      />
    </div>
  );
}
