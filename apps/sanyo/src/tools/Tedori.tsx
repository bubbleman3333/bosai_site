import { AGE_LABEL, payroll, splitAnnual, type AgeBand } from '../lib/payroll.ts';
import { fmtRat, mul, rat, yen, yenJa } from '../lib/num.ts';
import { HEALTH_RATE, PAYROLL_BASIS, RATES_YEAR_LABEL } from '../config/rates.ts';
import { BasisTable, Lines, Note, NumField, ResultCard, Segmented, Select, Toggle } from '../components/ui.tsx';
import { intOf, ratOf, yenOf, type ToolDef } from './types.ts';

const AGES = Object.keys(AGE_LABEL) as AgeBand[];
const ageOf = (v: string | undefined): AgeBand => (AGES.includes(v as AgeBand) ? (v as AgeBand) : 'u40');

export const tedori: ToolDef = {
  id: 'tedori',
  defaults: () => ({ in: 'annual', m: '300000', bon: '0', bt: '0', an: '5000000', bm: '0', age: 'u40', sp: '0', dg: '0', ds: '0', de: '0', hr: '' }),
  View: ({ p, set, base }) => {
    const annualMode = p.in !== 'monthly';
    const times = intOf(p.bt, 0, 0, 4);
    let monthly: number;
    let bonusEach: number;
    let annual: number | undefined;
    if (annualMode) {
      annual = Math.max(0, yenOf(p.an));
      const s = splitAnnual(Math.max(0, yenOf(p.an)), times > 0 ? ratOf(p.bm) : rat(0n), times);
      monthly = s.monthly;
      bonusEach = s.bonusEach;
    } else {
      monthly = Math.max(0, yenOf(p.m));
      bonusEach = Math.max(0, yenOf(p.bon));
    }
    const age = ageOf(p.age);
    const r = payroll({
      monthly,
      bonusEach,
      bonusTimes: times,
      age,
      spouse: p.sp === '1',
      depGeneral: intOf(p.dg, 0, 0, 9),
      depSpecific: intOf(p.ds, 0, 0, 9),
      depElderly: intOf(p.de, 0, 0, 9),
      healthRate: p.hr || undefined,
      annual,
    });
    const ratio = `${fmtRat(mul(r.ratio, rat(100n)), 1)}%`;
    const summary = [
      `年収（額面）${yen(r.annual)} → 手取り 約${yen(r.year.takeHome)}（${ratio}）`,
      `毎月の手取り 約${yen(r.monthly.takeHome)}（月給 ${yen(monthly)}）`,
      `社会保険料 ${yen(r.year.social)}／所得税 ${yen(r.year.incomeTax)}／住民税 ${yen(r.year.resident)}`,
      `条件: ${AGE_LABEL[age]}・配偶者控除${p.sp === '1' ? 'あり' : 'なし'}・扶養 ${intOf(p.dg, 0) + intOf(p.ds, 0) + intOf(p.de, 0)} 人（${RATES_YEAR_LABEL}の前提による概算）`,
    ].join('\n');
    return (
      <>
        <div class="tool-grid">
          <div class="inputs">
            <Segmented
              label="何から計算しますか"
              value={annualMode ? 'annual' : 'monthly'}
              onChange={(v) => set({ in: v })}
              options={[
                { value: 'annual', label: '年収（額面）' },
                { value: 'monthly', label: '月給と賞与' },
              ]}
            />
            {annualMode ? (
              <>
                <NumField id="an" label="年収（額面・税込み）" value={p.an} onChange={(v) => set({ an: v })} unit="円" step={100_000} chips={['3000000', '4000000', '5000000', '6000000', '8000000', '10000000'].map((v) => ({ label: `${Number(v) / 10_000}万`, value: v }))} />
                <div class="row2">
                  <NumField id="bt" label="賞与の回数" kind="int" value={p.bt} onChange={(v) => set({ bt: v })} unit="回/年" min={0} max={4} width="narrow" />
                  <NumField id="bm" label="賞与の合計（月給の何か月分）" kind="dec" value={p.bm} onChange={(v) => set({ bm: v })} unit="か月分" width="narrow" step={0.5} />
                </div>
                <p class="hint">
                  月給 約{yen(monthly)}
                  {times > 0 && bonusEach > 0 ? `・賞与 1 回 約${yen(bonusEach)} × ${times} 回` : '（賞与なし）'}として計算
                </p>
              </>
            ) : (
              <>
                <NumField id="m" label="月給（額面・交通費などの手当を含む）" value={p.m} onChange={(v) => set({ m: v })} unit="円" step={10_000} />
                <div class="row2">
                  <NumField id="bon" label="賞与 1 回の額面" value={p.bon} onChange={(v) => set({ bon: v })} unit="円" step={10_000} width="narrow" />
                  <NumField id="bt" label="賞与の回数" kind="int" value={p.bt} onChange={(v) => set({ bt: v })} unit="回/年" min={0} max={4} width="narrow" />
                </div>
              </>
            )}
            <Select label="年齢" id="age" value={age} onChange={(v) => set({ age: v })} options={AGES.map((a) => ({ value: a, label: AGE_LABEL[a] + (a === '40to64' ? '（介護保険料あり）' : a === 'o70' ? '（厚生年金なし）' : '') }))} />
            <Toggle label="配偶者控除の対象の配偶者がいる" hint="配偶者の年収が 136 万円以下（給与のみの場合）" checked={p.sp === '1'} onChange={(v) => set({ sp: v ? '1' : '0' })} />
            <fieldset class="deps">
              <legend class="field-label">扶養している家族（16 歳以上・年収 136 万円以下）</legend>
              <div class="row3">
                <NumField id="dg" label="一般" kind="int" value={p.dg} onChange={(v) => set({ dg: v })} unit="人" min={0} max={9} width="narrow" />
                <NumField id="ds" label="19〜22 歳" kind="int" value={p.ds} onChange={(v) => set({ ds: v })} unit="人" min={0} max={9} width="narrow" />
                <NumField id="de" label="70 歳以上" kind="int" value={p.de} onChange={(v) => set({ de: v })} unit="人" min={0} max={9} width="narrow" />
              </div>
              <p class="hint">一般は 16〜18 歳・23〜69 歳。19〜22 歳は特定扶養（控除が大きい）。16 歳未満の子は所得税の扶養控除の対象外です</p>
            </fieldset>
            <details class="more">
              <summary>詳しい設定（健康保険料率）</summary>
              <NumField id="hr" label="健康保険料率（会社と本人の合計）" kind="dec" unit="%" value={p.hr} onChange={(v) => set({ hr: v })} placeholder={HEALTH_RATE} hint={`空欄なら ${HEALTH_RATE}%（協会けんぽ東京・令和 8 年度）。健康保険組合の方は給与明細や組合の案内で確認してください`} />
            </details>
          </div>
          <ResultCard label="年間の手取り（概算）" big={yenJa(r.year.takeHome)} sub={`額面 ${yenJa(r.annual)} の ${ratio}・毎月 約${yen(r.monthly.takeHome)}`} peek={`手取り 約${yenJa(r.year.takeHome)}`} summary={summary}>
            <Lines
              label="1 年間の内訳"
              items={[
                ['額面（年収）', yen(r.annual)],
                ['健康保険料', `−${yen(r.year.health)}`, { minus: true }],
                r.year.care > 0 && ['介護保険料', `−${yen(r.year.care)}`, { minus: true }],
                ['子ども・子育て支援金', `−${yen(r.year.kodomo)}`, { minus: true }],
                ['厚生年金保険料', `−${yen(r.year.pension)}`, { minus: true }],
                ['雇用保険料', `−${yen(r.year.employment)}`, { minus: true }],
                ['所得税（復興特別所得税を含む）', `−${yen(r.year.incomeTax)}`, { minus: true }],
                ['住民税', `−${yen(r.year.resident)}`, { minus: true, note: '翌年 6 月から 12 回で納める額の目安' }],
                ['手取り（年間）', yen(r.year.takeHome), { strong: true, sep: true, copy: String(r.year.takeHome) }],
              ]}
            />
            <details class="more">
              <summary>毎月・賞与の内訳と、税金の計算</summary>
              <Lines
                label="毎月の内訳"
                items={[
                  ['月給（額面）', yen(monthly)],
                  ['標準報酬月額', `${yen(r.std.health)}${r.std.pension !== r.std.health ? `（厚生年金 ${yen(r.std.pension)}）` : ''}`],
                  ['社会保険料', `−${yen(r.monthly.social)}`, { minus: true, note: `健保 ${yen(r.monthly.health)}${r.monthly.care ? `・介護 ${yen(r.monthly.care)}` : ''}・支援金 ${yen(r.monthly.kodomo)}・年金 ${yen(r.monthly.pension)}・雇用 ${yen(r.monthly.employment)}` }],
                  ['所得税（目安）', `−${yen(r.monthly.incomeTax)}`, { minus: true }],
                  ['住民税（目安）', `−${yen(r.monthly.resident)}`, { minus: true }],
                  ['毎月の手取り', yen(r.monthly.takeHome), { strong: true, sep: true }],
                  times > 0 && ['賞与 1 回の手取り', yen(r.bonus.takeHomeEach), { note: `社会保険料 約${yen(Math.floor(r.bonus.social / times))}` }],
                ]}
              />
              <Lines
                label="税金の計算"
                items={[
                  ['給与所得（給与所得控除後）', yen(r.employmentIncome)],
                  ['社会保険料控除', yen(r.deductions.social)],
                  ['基礎控除（所得税）', yen(r.deductions.basic)],
                  r.deductions.spouse > 0 && ['配偶者控除', yen(r.deductions.spouse)],
                  r.deductions.dependents > 0 && ['扶養控除', yen(r.deductions.dependents)],
                  ['課税所得（所得税）', yen(r.taxable)],
                  ['課税所得（住民税）', yen(r.residentTaxable)],
                  ['住民税の内訳', `所得割 ${yen(r.year.residentIncome)}・均等割 ${yen(r.year.residentCapita)}`],
                ]}
              />
            </details>
          </ResultCard>
        </div>
        <Note tone="warn">
          概算です。会社員（協会けんぽ・年末調整あり）を想定し、{RATES_YEAR_LABEL}の税制と保険料率で計算しています。住民税は前年の所得にかかるため、今年実際に引かれる額とは違います。生命保険料控除・iDeCo・医療費控除などは入れていません。正確な金額は給与明細や勤務先、税務署・市区町村にご確認ください。
        </Note>
        <nav class="cross-links" aria-label="この年収で年末の税金を計算">
          <p class="hint">手取りを計算したら、同じ年収・家族の条件で年末の税金も:</p>
          <ul>
            {(
              [
                ['furusato-nozei/', 'furusato', 'ふるさと納税の上限'],
                ['nenmatsu-chousei/', 'nenmatsu', '年末調整の還付'],
                ['iryouhi-koujo/', 'iryouhi', '医療費控除'],
                ['jutaku-loan-koujo/', 'jutaku', '住宅ローン控除'],
              ] as const
            ).map(([path, mode, label]) => {
              const q = new URLSearchParams({ t: 'zeikin', mode, an: String(r.annual), age, sp: p.sp === '1' ? '1' : '0', dg: String(intOf(p.dg, 0, 0, 9)), ds: String(intOf(p.ds, 0, 0, 9)), de: String(intOf(p.de, 0, 0, 9)), so: String(r.year.social) });
              return (
                <li key={mode}>
                  <a href={`${base}${path}?${q.toString()}`}>{label}</a>
                </li>
              );
            })}
          </ul>
        </nav>
        <BasisTable caption={`計算の前提（${RATES_YEAR_LABEL}）と出典`} rows={PAYROLL_BASIS} />
      </>
    );
  },
};
