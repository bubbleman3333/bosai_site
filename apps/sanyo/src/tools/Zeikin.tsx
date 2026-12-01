import { AGE_LABEL, type AgeBand } from '../lib/payroll.ts';
import { donationEffect, estimateSocial, furusatoLimit, housingCreditOf, housingEffect, housingRule, housingYears, iryouhi, nenmatsu, taxOf, type Build, type Insurance, type TaxInput } from '../lib/koujo.ts';
import { comma, yen, yenJa } from '../lib/num.ts';
import { FURUSATO, HOUSING_KIND_LABEL, HOUSING_YEARS, MEDICAL, NENMATSU_BASIS, NENMATSU_YEAR_LABEL, type HousingKind } from '../config/rates.ts';
import { BasisTable, Lines, Note, NumField, ResultCard, Segmented, Select, Toggle } from '../components/ui.tsx';
import { intOf, isEmpty, yenOf, type Params, type ToolDef, type ToolProps } from './types.ts';

export type ZeikinMode = 'furusato' | 'nenmatsu' | 'iryouhi' | 'jutaku';
const MODES: Array<{ value: ZeikinMode; label: string }> = [
  { value: 'furusato', label: 'ふるさと納税' },
  { value: 'nenmatsu', label: '年末調整' },
  { value: 'iryouhi', label: '医療費控除' },
  { value: 'jutaku', label: '住宅ローン控除' },
];
const modeOf = (v: string | undefined): ZeikinMode => (MODES.some((m) => m.value === v) ? (v as ZeikinMode) : 'furusato');
const AGES = Object.keys(AGE_LABEL) as AgeBand[];
const ageOf = (v: string | undefined): AgeBand => (AGES.includes(v as AgeBand) ? (v as AgeBand) : 'u40');
const KINDS = Object.keys(HOUSING_KIND_LABEL) as HousingKind[];
const kindOf = (v: string | undefined): HousingKind => (KINDS.includes(v as HousingKind) ? (v as HousingKind) : 'zeh');
const man = (v: string) => ({ label: `${Number(v) / 10_000}万`, value: v });

/** 年収・家族・社会保険料（4 つの計算で共通。切り替えても入力は残る） */
function profileOf(p: Params): { inp: TaxInput; socialEstimated: boolean; age: AgeBand } {
  const salary = Math.max(0, yenOf(p.an));
  const age = ageOf(p.age);
  const socialEstimated = isEmpty(p.so);
  const social = socialEstimated ? estimateSocial(salary, age) : Math.max(0, yenOf(p.so));
  return {
    inp: { salary, social, spouse: p.sp === '1', dg: intOf(p.dg, 0, 0, 9), ds: intOf(p.ds, 0, 0, 9), de: intOf(p.de, 0, 0, 9) },
    socialEstimated,
    age,
  };
}

function Profile({ p, set, title }: ToolProps & { title?: string }) {
  const { inp, socialEstimated } = profileOf(p);
  return (
    <>
      <NumField id="an" label={title ?? '今年の年収（給与の額面・賞与込み）'} value={p.an} onChange={(v) => set({ an: v })} unit="円" step={100_000} chips={['3000000', '4000000', '5000000', '6000000', '8000000', '10000000'].map(man)} hint="源泉徴収票の「支払金額」。12 月の給与・賞与の見込みも入れてください" />
      <Toggle label="配偶者控除の対象の配偶者がいる" hint="配偶者の年収が 136 万円以下（給与のみの場合）" checked={p.sp === '1'} onChange={(v) => set({ sp: v ? '1' : '0' })} />
      <fieldset class="deps">
        <legend class="field-label">扶養している家族（16 歳以上・年収 136 万円以下）</legend>
        <div class="row3">
          <NumField id="dg" label="16〜18 歳・23〜69 歳" kind="int" value={p.dg} onChange={(v) => set({ dg: v })} unit="人" min={0} max={9} width="narrow" />
          <NumField id="ds" label="19〜22 歳" kind="int" value={p.ds} onChange={(v) => set({ ds: v })} unit="人" min={0} max={9} width="narrow" />
          <NumField id="de" label="70 歳以上" kind="int" value={p.de} onChange={(v) => set({ de: v })} unit="人" min={0} max={9} width="narrow" />
        </div>
        <p class="hint">16 歳未満の子は所得税・住民税の扶養控除の対象外なので、人数に入れません（共働きで子を夫婦どちらかの扶養にしている場合は、扶養にしている方の計算に入れます）</p>
      </fieldset>
      <details class="more" open={!socialEstimated}>
        <summary>社会保険料・年齢</summary>
        <NumField id="so" label="社会保険料（1 年分）" value={p.so} onChange={(v) => set({ so: v })} unit="円" placeholder={comma(inp.social)} hint={socialEstimated ? `空欄なら手取り計算と同じ前提の概算（${yen(inp.social)}）。源泉徴収票の「社会保険料等の金額」があればその額を入れてください` : '源泉徴収票の「社会保険料等の金額」'} />
        <Select label="年齢（社会保険料の概算に使う）" id="age" value={ageOf(p.age)} onChange={(v) => set({ age: v })} options={AGES.map((a) => ({ value: a, label: AGE_LABEL[a] + (a === '40to64' ? '（介護保険料あり）' : '') }))} />
      </details>
    </>
  );
}

function insuranceOf(p: Params): Insurance {
  return { general: yenOf(p.lg), care: yenOf(p.lc), pension: yenOf(p.lp), quake: yenOf(p.eq), under23: p.u23 === '1' };
}

function InsuranceFields({ p, set }: ToolProps) {
  return (
    <>
      <NumField id="lg" label="一般の生命保険料（新契約・1 年分）" value={p.lg} onChange={(v) => set({ lg: v })} unit="円" placeholder="0" step={10_000} />
      <Toggle label="23 歳未満の扶養親族がいる" hint="令和 8 年分の特例: 一般の生命保険料の控除の上限が 4 万円 → 6 万円（16 歳未満の子も含む）" checked={p.u23 === '1'} onChange={(v) => set({ u23: v ? '1' : '0' })} />
      <div class="row2">
        <NumField id="lc" label="介護医療保険料" value={p.lc} onChange={(v) => set({ lc: v })} unit="円" placeholder="0" step={10_000} width="narrow" />
        <NumField id="lp" label="個人年金保険料" value={p.lp} onChange={(v) => set({ lp: v })} unit="円" placeholder="0" step={10_000} width="narrow" />
      </div>
      <NumField id="eq" label="地震保険料" value={p.eq} onChange={(v) => set({ eq: v })} unit="円" placeholder="0" step={10_000} />
      <NumField id="ide" label="iDeCo・小規模企業共済の掛金（1 年分）" value={p.ide} onChange={(v) => set({ ide: v })} unit="円" placeholder="0" step={12_000} chips={['144000', '276000'].map((v) => ({ label: `${comma(Number(v))}円`, value: v }))} hint="会社員の iDeCo は月 2.3 万円（年 27.6 万円）までなど、加入の区分で上限が違います" />
      <p class="hint">保険料は 1 年間に払った額（保険会社の控除証明書の「申告額」）。旧契約（2011 年以前）は計算に入れていません</p>
    </>
  );
}

const pctLabel = (pct: number) => `${pct}%`;

// ───────── ふるさと納税 ─────────
function Furusato(props: ToolProps & { links: ReturnType<typeof crossLinks> }) {
  const { p, set } = props;
  const { inp } = profileOf(p);
  const ins = nenmatsu({ ...inp, withheld: 0, ins: insuranceOf(p), ideco: yenOf(p.ide) }).ins;
  const ideco = Math.max(0, yenOf(p.ide));
  const medical = Math.max(0, yenOf(p.mdd));
  const housing = Math.max(0, yenOf(p.hl));
  const full: TaxInput = { ...inp, extraIncome: ins.lifeIncome + ins.quakeIncome + ideco + medical, extraResident: ins.lifeResident + ins.quakeResident + ideco + medical, housingCredit: housing };
  const tax = taxOf(full);
  const f = furusatoLimit(tax);
  const method = p.fm === 'shinkoku' ? 'shinkoku' : 'onestop';
  const meyasu = Math.floor(f.limit / 1000) * 1000;
  const don = Math.max(0, yenOf(p.don));
  const eff = don > 0 ? donationEffect(full, don, method) : null;
  const atLimit = donationEffect(full, f.limit, method);
  const needShinkoku = medical > 0 || p.h1 === '1';
  const summary = [
    `ふるさと納税の控除上限の目安 約${yen(meyasu)}（年収 ${yenJa(inp.salary)}・${NENMATSU_YEAR_LABEL}）`,
    `住民税所得割 ${yen(tax.residentIncome)}・所得税率 ${pctLabel(f.ratePct)}・特例分 ${f.specialPct}%`,
    eff ? `寄附 ${yen(don)} → 自己負担 約${yen(eff.burden)}（${method === 'onestop' ? 'ワンストップ特例' : '確定申告'}）` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <div class="tool-grid">
      <div class="inputs">
        <Profile {...props} />
        <Segmented
          label="控除の受け方"
          value={method}
          onChange={(v) => set({ fm: v })}
          options={[
            { value: 'onestop', label: 'ワンストップ特例' },
            { value: 'shinkoku', label: '確定申告' },
          ]}
        />
        <NumField id="don" label="寄附する予定の合計（任意）" value={p.don} onChange={(v) => set({ don: v })} unit="円" placeholder="上限の目安で計算" step={10_000} hint="入れると、その額を寄附したときの実質の自己負担を計算します" />
        <details class="more" open={!isEmpty(p.lg) || !isEmpty(p.ide) || !isEmpty(p.mdd) || !isEmpty(p.hl)}>
          <summary>ほかの控除（生命保険料・iDeCo・医療費・住宅ローン控除）</summary>
          <p class="hint">控除が増えると住民税が減るので、ふるさと納税の上限も下がります</p>
          <InsuranceFields {...props} />
          <NumField id="mdd" label="医療費控除の額" value={p.mdd} onChange={(v) => set({ mdd: v })} unit="円" placeholder="0" hint="医療費控除を受けると確定申告が必要（ワンストップ特例は使えません）" />
          <NumField id="hl" label="住宅ローン控除の額（1 年分）" value={p.hl} onChange={(v) => set({ hl: v })} unit="円" placeholder="0" step={10_000} hint="年末残高 × 0.7%（限度額まで）。「住宅ローン控除」で計算できます" />
          <Toggle label="今年が住宅ローン控除の 1 年目" hint="1 年目は確定申告が必要なので、ワンストップ特例は使えません" checked={p.h1 === '1'} onChange={(v) => set({ h1: v ? '1' : '0' })} />
        </details>
      </div>
      <ResultCard
        label="自己負担 2,000 円で済む寄附の上限（目安）"
        big={tax.residentIncome > 0 ? `約${yen(meyasu)}` : '—'}
        tone={tax.residentIncome > 0 ? undefined : 'muted'}
        sub={tax.residentIncome > 0 ? `計算上は ${yen(f.limit)}。余裕をみて、これより少し少なめがおすすめ` : '住民税の所得割がかからないため、ふるさと納税で税金は減りません'}
        peek={`上限 約${yen(meyasu)}`}
        summary={summary}
      >
        <Lines
          label="上限の計算"
          items={[
            ['住民税所得割額（調整控除後）', yen(tax.residentIncome), { note: `課税所得 ${yen(tax.residentTaxable)} × 10% − 調整控除` }],
            ['特例分の上限（所得割の 20%）', yen(f.specialCap)],
            ['所得税率（判定）', pctLabel(f.ratePct), { note: `住民税の課税所得 − 人的控除差 ${yen(tax.personalDiff)} で判定` }],
            ['特例分の割合', `${f.specialPct}%`, { note: '90% − 所得税率 × 1.021' }],
            ['上限 ＝ 所得割 × 20% ÷ 特例分の割合 ＋ 2,000円', yen(f.limit), { strong: true, sep: true, copy: String(f.limit) }],
          ]}
        />
        {eff ? (
          <Lines
            label="寄附したときの税金"
            items={[
              ['寄附の合計', yen(don)],
              eff.incomeCut > 0 && ['所得税が減る額', `−${yen(eff.incomeCut)}`, { minus: true }],
              ['住民税が減る額（翌年度）', `−${yen(eff.residentCut)}`, { minus: true, note: method === 'onestop' ? `基本分 ${yen(eff.basic)}・特例分 ${yen(eff.special)}・申告特例 ${yen(eff.oneStop)}` : `基本分 ${yen(eff.basic)}・特例分 ${yen(eff.special)}` }],
              ['実質の自己負担', yen(eff.burden), { strong: true, sep: true, note: eff.burden > FURUSATO.selfPay + 100 ? '2,000 円を超えています' : undefined }],
            ]}
          />
        ) : (
          <p class="result-note">上限ちょうど寄附したときの自己負担: 約{yen(atLimit.burden)}（{method === 'onestop' ? 'ワンストップ特例' : '確定申告'}）</p>
        )}
      </ResultCard>
      <div class="wide">
        {eff && eff.burden > FURUSATO.selfPay + 100 && (
          <Note tone="warn">
            自己負担が 2,000 円を超えます。{don > f.limit ? `上限の目安（約${yen(meyasu)}）を超えた分は、ほぼ自己負担になります。` : eff.incomeCut === 0 && housing > 0
                ? '住宅ローン控除で所得税がすでに 0 円のため、確定申告では寄附金控除による所得税の減額がありません。2 年目以降ならワンストップ特例を使うと、その分も住民税から引かれます。'
                : '確定申告では、所得税の実際の税率が住民税で判定した税率と違うと、上限の内側でも 2,000 円を少し超えることがあります。'}
          </Note>
        )}
        {method === 'onestop' && needShinkoku && <Note tone="warn">医療費控除や住宅ローン控除の 1 年目で確定申告をする場合、ワンストップ特例は無効になります。確定申告で寄附金控除も申告してください。</Note>}
        <Note tone="warn">
          <strong>2026 年分のふるさと納税は 12 月 31 日まで</strong>（決済・入金が完了した日が寄附日）。ワンストップ特例は寄附先が 5 自治体以内で確定申告をしない人が使え、申請書（マイナンバーの写しなど）は 2027 年 1 月 10 日必着です。概算なので、正確な上限は源泉徴収票の数字で計算し直すか、自治体・税理士にご確認ください。
        </Note>
        {props.links}
      </div>
    </div>
  );
}

// ───────── 年末調整 ─────────
function Nenmatsu(props: ToolProps & { links: ReturnType<typeof crossLinks> }) {
  const { p, set } = props;
  const { inp } = profileOf(p);
  const withheld = Math.max(0, yenOf(p.wh));
  const r = nenmatsu({ ...inp, withheld, ins: insuranceOf(p), ideco: yenOf(p.ide), housingCredit: Math.max(0, yenOf(p.hl)) });
  const t = r.tax;
  const refund = r.diff >= 0;
  const head = refund ? `約${yen(r.diff)} 戻る` : `約${yen(-r.diff)} 追加で納める`;
  const summary = [
    `年末調整の目安: ${head}（${NENMATSU_YEAR_LABEL}）`,
    `年税額 ${yen(r.annualTax)} ／ 源泉徴収済み ${yen(withheld)}`,
    `年収 ${yenJa(inp.salary)}・課税所得 ${yen(t.taxable)}`,
  ].join('\n');
  return (
    <div class="tool-grid">
      <div class="inputs">
        <Profile {...props} title="今年の給与の総額（額面・賞与込み）" />
        <NumField id="wh" label="源泉徴収された所得税（1〜12 月の合計）" value={p.wh} onChange={(v) => set({ wh: v })} unit="円" step={1000} hint="毎月の給与明細・賞与明細の「所得税」を足した額（12 月分は見込み）" />
        <details class="more" open>
          <summary>保険料・iDeCo・住宅ローン控除（保険料控除申告書などに書く分）</summary>
          <InsuranceFields {...props} />
          <NumField id="hl" label="住宅ローン控除の額（2 年目以降）" value={p.hl} onChange={(v) => set({ hl: v })} unit="円" placeholder="0" step={10_000} hint="住宅借入金等特別控除申告書の控除額（年末残高 × 0.7%、限度額まで）" />
        </details>
      </div>
      <ResultCard label="年末調整の差額（目安）" big={head} tone={refund ? 'ok' : 'warn'} sub={`年税額 ${yen(r.annualTax)} − 源泉徴収済み ${yen(withheld)}`} peek={head} summary={summary}>
        <Lines
          label="年税額の計算"
          items={[
            ['給与の総額', yen(inp.salary)],
            ['給与所得（給与所得控除後）', yen(t.ei)],
            ['社会保険料控除', `−${yen(t.deductions.social)}`, { minus: true }],
            r.ins.lifeIncome > 0 && ['生命保険料控除', `−${yen(r.ins.lifeIncome)}`, { minus: true, note: `一般 ${yen(r.ins.income.general)}・介護医療 ${yen(r.ins.income.care)}・個人年金 ${yen(r.ins.income.pension)}` }],
            r.ins.quakeIncome > 0 && ['地震保険料控除', `−${yen(r.ins.quakeIncome)}`, { minus: true }],
            r.ideco > 0 && ['小規模企業共済等掛金控除（iDeCo など）', `−${yen(r.ideco)}`, { minus: true }],
            ['基礎控除', `−${yen(t.deductions.basic)}`, { minus: true }],
            t.deductions.spouse > 0 && ['配偶者控除', `−${yen(t.deductions.spouse)}`, { minus: true }],
            t.deductions.dependents > 0 && ['扶養控除', `−${yen(t.deductions.dependents)}`, { minus: true }],
            ['課税所得（1,000 円未満切り捨て）', yen(t.taxable)],
            ['算出税額', yen(t.calcTax), { note: `税率 ${t.marginalPct}%` }],
            t.housingUsed > 0 && ['住宅ローン控除', `−${yen(t.housingUsed)}`, { minus: true, note: t.housingLeft > 0 ? `引ききれない ${yen(t.housingLeft)} は翌年度の住民税から（上限あり）` : undefined }],
            ['年税額（復興特別所得税込み）', yen(r.annualTax), { strong: true, sep: true, copy: String(r.annualTax) }],
            ['源泉徴収済みの税額', yen(withheld)],
            [refund ? '還付（戻る額）' : '不足（追加で引かれる額）', yen(Math.abs(r.diff)), { strong: true, copy: String(Math.abs(r.diff)) }],
          ]}
        />
        {(r.savedIncome > 0 || r.savedResident > 0) && (
          <p class="result-note">
            保険料・iDeCo・住宅ローン控除で、所得税が {yen(r.savedIncome)}、翌年度の住民税が 約{yen(r.savedResident)} 減っています。
          </p>
        )}
      </ResultCard>
      <div class="wide">
        {r.overLimit && <Note tone="warn">給与の総額が 2,000 万円を超える人は年末調整の対象外で、確定申告が必要です。</Note>}
        <Note tone="warn">
          概算です。2026 年（令和 8 年分）は基礎控除・給与所得控除の引き上げが 12 月の年末調整でまとめて反映されるため、例年より戻る額が大きくなりやすい年です（12 月 1 日以降に給与の支払いがない人は改正前で計算）。配偶者特別控除・特定親族特別控除・障害者控除・ひとり親控除・旧契約の生命保険料などは入れていません。正確な額は勤務先の年末調整の結果（源泉徴収票）でご確認ください。医療費控除やふるさと納税（6 自治体以上）は年末調整ではなく確定申告で受けます。
        </Note>
        {props.links}
      </div>
    </div>
  );
}

// ───────── 医療費控除 ─────────
function Iryouhi(props: ToolProps & { links: ReturnType<typeof crossLinks> }) {
  const { p, set } = props;
  const { inp } = profileOf(p);
  const r = iryouhi({ ...inp, paid: Math.max(0, yenOf(p.mp)), covered: Math.max(0, yenOf(p.mc)), otc: Math.max(0, yenOf(p.otc)) });
  const best = r.best === 'self' ? r.selfMed : r.normal;
  const bestLabel = r.best === 'self' ? 'セルフメディケーション税制' : '医療費控除';
  const summary = [
    `${bestLabel}: 控除額 ${yen(best.deduction)} → 所得税の還付 約${yen(best.incomeCut)}・住民税 約${yen(best.residentCut)} 減`,
    `医療費 ${yen(r.med.net)}（補てん後）・足切り ${yen(r.med.floor)}（${NENMATSU_YEAR_LABEL}）`,
  ].join('\n');
  return (
    <div class="tool-grid">
      <div class="inputs">
        <NumField id="mp" label="1 年間に払った医療費（家族の分も合計）" value={p.mp} onChange={(v) => set({ mp: v })} unit="円" step={10_000} chips={['100000', '150000', '200000', '300000'].map(man)} hint="診察・治療・薬・入院・通院の交通費など。生計を一にする家族の分も合算できます" />
        <NumField id="mc" label="保険金などで補てんされる額" value={p.mc} onChange={(v) => set({ mc: v })} unit="円" placeholder="0" step={10_000} hint="生命保険の入院給付金、高額療養費、出産育児一時金など" />
        <NumField id="otc" label="（比較）対象の市販薬の購入額" value={p.otc} onChange={(v) => set({ otc: v })} unit="円" placeholder="0" step={1000} hint="セルフメディケーション税制の対象（レシートに★などの印がある OTC 医薬品）" />
        <Profile {...props} />
      </div>
      <ResultCard
        label={`戻ってくる所得税の目安（${bestLabel}）`}
        big={r.best === 'none' ? '0円' : `約${yen(best.incomeCut)}`}
        tone={r.best === 'none' ? 'muted' : 'ok'}
        sub={r.best === 'none' ? `医療費があと ${yen(r.toStart)} 多いと控除が始まります` : `翌年度の住民税も 約${yen(best.residentCut)} 減ります（合計 約${yen(best.incomeCut + best.residentCut)}）`}
        peek={`還付 約${yen(best.incomeCut)}`}
        summary={summary}
      >
        <Lines
          label="医療費控除"
          items={[
            ['医療費（補てん後）', yen(r.med.net)],
            ['足切り額', `−${yen(r.med.floor)}`, { minus: true, note: r.med.floor < MEDICAL.floor ? `所得 ${yen(r.before.ei)} の 5%` : '10 万円' }],
            ['医療費控除額', yen(r.normal.deduction), { strong: true, sep: true, copy: String(r.normal.deduction) }],
            ['所得税の還付', yen(r.normal.incomeCut), { note: `所得税率 ${r.marginalPct}% × 1.021 が目安` }],
            ['住民税が減る額（翌年度）', yen(r.normal.residentCut)],
          ]}
        />
        {(r.self > 0 || yenOf(p.otc) > 0) && (
          <Lines
            label="セルフメディケーション税制"
            items={[
              ['控除額（購入額 − 1.2 万円、上限 8.8 万円）', yen(r.selfMed.deduction)],
              ['所得税の還付', yen(r.selfMed.incomeCut)],
              ['住民税が減る額（翌年度）', yen(r.selfMed.residentCut)],
            ]}
          />
        )}
        {r.best !== 'none' && (r.self > 0 || yenOf(p.otc) > 0) && <p class="result-note" data-testid="medical-best">有利なのは「{bestLabel}」です（どちらか一方しか使えません）。</p>}
      </ResultCard>
      <div class="wide">
        <Note tone="warn">
          医療費控除は年末調整では受けられず、確定申告（2027 年 2 月 16 日〜3 月 15 日、還付だけなら 1 月から・5 年前まで）が必要です。医療費の明細書の提出が必要で、領収書は 5 年間保存します。確定申告をするとふるさと納税のワンストップ特例は使えないので、寄附金控除も一緒に申告してください。所得税は源泉徴収で納めた額より多くは戻りません。概算なので、正確な額は税務署・税理士にご確認ください。
        </Note>
        {props.links}
      </div>
    </div>
  );
}

// ───────── 住宅ローン控除 ─────────
function Jutaku(props: ToolProps & { links: ReturnType<typeof crossLinks> }) {
  const { p, set } = props;
  const { inp } = profileOf(p);
  const year = HOUSING_YEARS.includes(intOf(p.jy, 2026)) ? intOf(p.jy, 2026) : 2026;
  const build: Build = p.jb === 'used' ? 'used' : 'new';
  const kind = kindOf(p.jk);
  const kos = p.kos === '1';
  const rule = housingRule(year, build, kind, kos)!;
  const loanMode = p.jin === 'loan';
  const yrs = loanMode ? housingYears(inp, { principal: yenOf(p.lpr), ratePct: p.lr || '0', years: intOf(p.ly, 35, 1, 50), moveMonth: intOf(p.lm, 3, 1, 12), limit: rule.limit, term: rule.years, startYear: year }) : null;
  const balance = loanMode ? (yrs!.rows[0]?.balance ?? 0) : Math.max(0, yenOf(p.bal));
  const credit = housingCreditOf(balance, rule.limit);
  const e = housingEffect(inp, credit);
  const kosodateAvailable = build === 'new' ? !!rule.rule.newKosodate : !!rule.rule.usedKosodate;
  const summary = [
    `住宅ローン控除（${year} 年入居・${build === 'new' ? '新築' : '中古'}・${HOUSING_KIND_LABEL[kind]}）: 1 年目 約${yen(e.total)} 減税`,
    `年末残高 ${yenJa(balance)}・限度額 ${yenJa(rule.limit)}・控除額 ${yen(credit)}（所得税 ${yen(e.incomeCut)}・住民税 ${yen(e.residentCut)}）`,
    yrs ? `${rule.years} 年間の合計 約${yenJa(yrs.totalCut)}（控除額の合計 ${yenJa(yrs.totalCredit)}）` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <div class="tool-grid">
      <div class="inputs">
        <div class="row2">
          <Select label="入居した年" id="jy" value={String(year)} onChange={(v) => set({ jy: v })} options={HOUSING_YEARS.map((y) => ({ value: String(y), label: `${y} 年（令和 ${y - 2018} 年）` }))} />
          <Segmented label="住宅" value={build} onChange={(v) => set({ jb: v })} options={[{ value: 'new', label: '新築' }, { value: 'used', label: '中古' }]} />
        </div>
        <Select label="住宅の省エネ性能" id="jk" value={kind} onChange={(v) => set({ jk: v })} options={KINDS.map((k) => ({ value: k, label: HOUSING_KIND_LABEL[k] }))} />
        {kosodateAvailable && <Toggle label="子育て世帯・若者夫婦世帯" hint="19 歳未満の子がいる、または夫婦のどちらかが 40 歳未満（借入限度額の上乗せ）" checked={kos} onChange={(v) => set({ kos: v ? '1' : '0' })} />}
        <Segmented label="ローンの残高" value={loanMode ? 'loan' : 'bal'} onChange={(v) => set({ jin: v })} options={[{ value: 'bal', label: '年末残高を入力' }, { value: 'loan', label: '借入条件から計算' }]} />
        {loanMode ? (
          <>
            <NumField id="lpr" label="借入額" value={p.lpr} onChange={(v) => set({ lpr: v })} unit="円" step={1_000_000} chips={['30000000', '40000000', '50000000'].map(man)} />
            <div class="row3">
              <NumField id="lr" label="金利（年）" kind="dec" value={p.lr} onChange={(v) => set({ lr: v })} unit="%" step={0.1} width="narrow" />
              <NumField id="ly" label="返済期間" kind="int" value={p.ly} onChange={(v) => set({ ly: v })} unit="年" min={1} max={50} width="narrow" />
              <NumField id="lm" label="入居した月" kind="int" value={p.lm} onChange={(v) => set({ lm: v })} unit="月" min={1} max={12} width="narrow" />
            </div>
            <p class="hint">元利均等・入居の翌月から返済として、各年末の残高を出します</p>
          </>
        ) : (
          <NumField id="bal" label="年末のローン残高" value={p.bal} onChange={(v) => set({ bal: v })} unit="円" step={1_000_000} chips={['20000000', '30000000', '40000000'].map(man)} hint="金融機関から届く「住宅取得資金に係る借入金の年末残高等証明書」の額" />
        )}
        <Profile {...props} />
      </div>
      <ResultCard
        label={`1 年間に減る税金（${loanMode ? `${year} 年分` : 'この年末残高のとき'}）`}
        big={rule.limit === 0 ? '対象外' : `約${yen(e.total)}`}
        tone={rule.limit === 0 ? 'warn' : 'ok'}
        sub={rule.limit === 0 ? 'この入居年・住宅は原則として住宅ローン控除の対象外です' : `控除額 ${yen(credit)} のうち 所得税 ${yen(e.incomeCut)}・住民税 ${yen(e.residentCut)}`}
        peek={`減税 約${yen(e.total)}`}
        summary={summary}
      >
        <Lines
          label="控除額の計算"
          items={[
            ['年末残高', yen(balance)],
            ['借入限度額', yen(rule.limit), { note: rule.kosodateApplied ? '子育て世帯・若者夫婦世帯の上乗せ' : undefined }],
            ['控除額（残高と限度額の少ない方 × 0.7%）', yen(credit), { strong: true, sep: true, copy: String(credit) }],
            ['控除期間', `${rule.years} 年`],
            ['所得税から', `−${yen(e.incomeCut)}`, { minus: true, note: `控除前の所得税 ${yen(e.before.incomeTax)}（復興特別所得税込み）` }],
            ['住民税から（翌年度）', `−${yen(e.residentCut)}`, { minus: true, note: '所得税の課税所得の 5%（上限 9.75 万円）まで' }],
            e.unused > 0 && ['引ききれない額', yen(e.unused), { note: '税金が少ないと控除額の全部は使えません' }],
          ]}
        />
        {yrs && rule.limit > 0 && (
          <p class="result-note" data-testid="housing-total">
            {rule.years} 年間の合計: 控除額 {yenJa(yrs.totalCredit)}・実際に減る税金 約{yenJa(yrs.totalCut)}（毎月の返済 {yen(yrs.payment)}、収入が毎年同じとした目安）
          </p>
        )}
      </ResultCard>
      <div class="wide">
        {yrs && rule.limit > 0 && (
          <details class="table-block">
            <summary>年ごとの表を見る</summary>
            <div class="table-wrap scroll" tabIndex={0} role="region" aria-label="住宅ローン控除の年ごとの表">
              <table class="num-table" data-testid="housing-table">
                <thead>
                  <tr>
                    <th scope="col">年</th>
                    <th scope="col">年末残高</th>
                    <th scope="col">控除額</th>
                    <th scope="col">減る税金</th>
                  </tr>
                </thead>
                <tbody>
                  {yrs.rows.map((x) => (
                    <tr key={x.year}>
                      <th scope="row">{x.year}</th>
                      <td>{comma(x.balance)}</td>
                      <td>{comma(x.credit)}</td>
                      <td>{comma(x.cut)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
        <Note tone="warn">
          対応している入居年は {HOUSING_YEARS[0]}〜{HOUSING_YEARS[HOUSING_YEARS.length - 1]} 年です（{rule.rule.note}）。{rule.rule.status === 'check' ? '2026 年入居の限度額は令和 8 年度税制改正の内容で、中古住宅の区分は要確認です。' : ''}合計所得 2,000 万円以下・床面積 50㎡以上（条件により 40㎡以上）・入居から 6 か月以内に住むことなどが条件です。1 年目は確定申告、2 年目からは年末調整で受けられます。概算なので、正確な額は税務署・金融機関・税理士にご確認ください。
        </Note>
        {props.links}
      </div>
    </div>
  );
}

/** ほかの計算へのリンク（年収などの条件を引き継ぐ） */
function crossLinks(p: Params, base: string, mode: ZeikinMode) {
  const keep = ['an', 'sp', 'dg', 'ds', 'de', 'so', 'age'].filter((k) => !isEmpty(p[k])).map((k) => `${k}=${encodeURIComponent(p[k])}`);
  const href = (path: string, m: ZeikinMode) => `${base}${path}?${['t=zeikin', `mode=${m}`, ...keep].join('&')}`;
  const items: Array<[string, string]> = [
    mode !== 'furusato' ? [href('furusato-nozei/', 'furusato'), 'ふるさと納税の上限'] : null,
    mode !== 'nenmatsu' ? [href('nenmatsu-chousei/', 'nenmatsu'), '年末調整の還付'] : null,
    mode !== 'iryouhi' ? [href('iryouhi-koujo/', 'iryouhi'), '医療費控除'] : null,
    mode !== 'jutaku' ? [href('jutaku-loan-koujo/', 'jutaku'), '住宅ローン控除'] : null,
    [`${base}tedori/?t=tedori&in=annual&an=${encodeURIComponent(p.an ?? '')}`, '給与の手取り'],
  ].filter(Boolean) as Array<[string, string]>;
  return (
    <nav class="cross-links" aria-label="同じ年収でほかの計算">
      <p class="hint">同じ年収・家族の条件で計算する:</p>
      <ul>
        {items.map(([h, l]) => (
          <li key={l}>
            <a href={h}>{l}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export const zeikin: ToolDef = {
  id: 'zeikin',
  defaults: () => ({
    mode: 'furusato',
    an: '5000000',
    age: 'u40',
    sp: '0',
    dg: '0',
    ds: '0',
    de: '0',
    so: '',
    fm: 'onestop',
    don: '',
    mdd: '',
    hl: '',
    h1: '0',
    lg: '',
    lc: '',
    lp: '',
    eq: '',
    u23: '0',
    ide: '',
    wh: '120000',
    mp: '150000',
    mc: '',
    otc: '',
    jy: '2026',
    jb: 'new',
    jk: 'zeh',
    kos: '0',
    jin: 'bal',
    bal: '30000000',
    lpr: '35000000',
    lr: '0.8',
    ly: '35',
    lm: '3',
  }),
  View: (props) => {
    const mode = modeOf(props.p.mode);
    const links = crossLinks(props.p, props.base, mode);
    return (
      <>
        <Segmented label="計算の種類（年末の税金）" hideLabel value={mode} onChange={(v) => props.set({ mode: v })} options={MODES} />
        {mode === 'furusato' && <Furusato {...props} links={links} />}
        {mode === 'nenmatsu' && <Nenmatsu {...props} links={links} />}
        {mode === 'iryouhi' && <Iryouhi {...props} links={links} />}
        {mode === 'jutaku' && <Jutaku {...props} links={links} />}
        <BasisTable caption={`計算の前提（${NENMATSU_YEAR_LABEL}）と出典`} rows={NENMATSU_BASIS} />
      </>
    );
  },
};
