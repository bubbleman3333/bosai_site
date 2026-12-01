import { useEffect } from 'preact/hooks';
import { POWER_LABEL, type PowerType } from '../core/calc.ts';
import { DEFAULTS, JIDOUSHA_ZEI, JURYO_AGES, KEI_ZEI, KENSA_TESURYO, TAX_TABLE_YEAR, type JuryoAge } from '../core/config.ts';
import { summarize } from '../core/fuel.ts';
import { KIND_LABEL, fiscalYear, ijiTotal, jibaiseki24, juryoZei, tsukiwari, yearlyTax, type CarKind } from '../core/tax.ts';
import { useApp, useForm } from './ctx.ts';
import { Big, Card, Lines, Note, Num, Select, fmt, fmtFixed, yen } from './ui.tsx';

const IJI0 = {
  kind: 'futsu' as CarKind,
  power: 'gasoline' as PowerType,
  cc: 1500,
  regY: 2020,
  regM: 4,
  buyM: 0,
  weight: 1.2,
  age: 'n' as JuryoAge,
  seibi: DEFAULTS.seibi as number,
  tesuryo: KENSA_TESURYO as number,
  hoken: DEFAULTS.hokenYear as number,
  parking: DEFAULTS.parkingMonth as number,
  maint: DEFAULTS.maintYear as number,
  other: 0,
  loan: 0,
  annualKm: DEFAULTS.annualKm as number,
  nenpi: DEFAULTS.nenpi as number,
  price: DEFAULTS.price as number,
  applied: '',
};

export function Iji() {
  const { preset, today, car, toast } = useApp();
  const [f, set] = useForm('iji', IJI0);
  const ty = Number(today.slice(0, 4));

  // ランディング（軽自動車）から来たら軽に。初期値も軽向けに
  useEffect(() => {
    if (preset === 'kei' && f.applied !== 'kei') set({ kind: 'kei', applied: 'kei', maint: 20000, seibi: 40000, nenpi: 18 });
  }, [preset]);

  const ev = f.power === 'ev';
  const firstReg = `${f.regY}-${String(f.regM).padStart(2, '0')}`;
  const fy = fiscalYear(today);
  const zei = yearlyTax({ kind: f.kind, cc: f.cc, power: f.power, firstReg, fy });
  const tw = zei && f.buyM ? tsukiwari(zei.amount, f.buyM, f.kind) : null;
  const juryo = juryoZei(f.kind, f.weight, f.age) ?? 0;
  const jibai = jibaiseki24(f.kind);
  const unitPrice = ev ? DEFAULTS.elecPrice : f.price;
  const r = ijiTotal({ kind: f.kind, tax: zei?.amount ?? 0, juryo, jibaiseki: jibai, tesuryo: f.tesuryo, seibi: f.seibi, hoken: f.hoken, maint: f.maint, parking: f.parking, other: f.other, loan: f.loan, annualKm: f.annualKm, nenpi: f.nenpi, unitPrice });
  const max = Math.max(1, ...r.lines.map((l) => l.year));
  const my = summarize(car.fills);

  const useMyCar = () => {
    const [y, m] = car.firstReg ? car.firstReg.split('-').map(Number) : [f.regY, f.regM];
    set({ kind: car.kind, power: car.power, cc: car.cc, weight: car.weight, regY: y, regM: m, ...(my.avg ? { nenpi: my.avg } : {}) });
    toast(`「${car.name}」の情報を入れました`);
  };

  const years = Array.from({ length: ty - 1989 }, (_, i) => ty - i).map((y) => ({ value: y, label: `${y}年` }));
  const months = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `${i + 1}月` }));

  return (
    <div class="stack">
      <Card title="自動車税・軽自動車税（種別割）" id="zei" badge={TAX_TABLE_YEAR} lead="毎年 4 月 1 日の持ち主にかかる税です。排気量と初回登録の時期で額が決まります（自家用の乗用車）。">
        <div class="actions tight">
          <button type="button" class="btn small ghost" onClick={useMyCar} data-testid="use-mycar">
            「{car.name}」の情報を使う
          </button>
        </div>
        <div class="grid">
          <Select label="車の区分" testid="z-kind" value={f.kind} options={(Object.keys(KIND_LABEL) as CarKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))} onChange={(v) => set({ kind: v })} />
          <Select label="動力" testid="z-power" value={f.power} options={(Object.keys(POWER_LABEL) as PowerType[]).map((k) => ({ value: k, label: POWER_LABEL[k] }))} onChange={(v) => set({ power: v })} />
          {f.kind === 'futsu' && !ev && <Num label="総排気量" unit="cc" value={f.cc} onChange={(v) => set({ cc: v })} testid="z-cc" max={20000} hint="車検証の「総排気量」（例: 1.49 L なら 1490）" />}
          <div class="field pair">
            <span class="pair-label" id="reg-l">
              {f.kind === 'futsu' ? '初回新規登録' : '最初の新規検査'}の年月
            </span>
            <div class="pair-row" role="group" aria-labelledby="reg-l">
              <Select label="年" testid="z-regy" value={f.regY} options={years} onChange={(v) => set({ regY: v })} />
              <Select label="月" testid="z-regm" value={f.regM} options={months} onChange={(v) => set({ regM: v })} />
            </div>
            <p class="hint">車検証の「初度登録年月」（軽は「初度検査年月」）</p>
          </div>
        </div>
        <div class="result" aria-live="polite">
          {zei ? (
            <>
              <Big label={`${fy} 年度の${f.kind === 'futsu' ? '自動車税' : '軽自動車税'}（1 年分）`} value={yen(zei.amount)} testid="zei-amount" sub={`${zei.classLabel}・${zei.why}`} />
              {zei.column === 'juka' && <Note tone="warn">古い車は税が重くなります（重課）。ハイブリッド・電気自動車は重課の対象外です。</Note>}
            </>
          ) : (
            <p class="empty">排気量を入れると税額が出ます。</p>
          )}
        </div>
        {f.kind === 'futsu' ? (
          <div class="sub-block" id="tsukiwari">
            <Select label="新車・中古車を買って登録した月（その年度の月割を見る）" testid="z-buym" value={f.buyM} options={[{ value: 0, label: '計算しない' }, ...months]} onChange={(v) => set({ buyM: v })} />
            {tw && (
              <p class="calc-line" data-testid="tsukiwari">
                登録した年度の分: {yen(zei!.amount)} × {tw.months} か月 ÷ 12 = <b>{yen(tw.amount)}</b>（100 円未満切り捨て。翌月から 3 月までの月割）
              </p>
            )}
          </div>
        ) : (
          <p class="hint">軽自動車税には月割がありません。4 月 2 日以降に買った場合、その年度の税はかからず、翌年度から 1 年分がかかります。</p>
        )}
        <details class="more" id="zei-table">
          <summary>税額の表（{TAX_TABLE_YEAR}・自家用乗用）</summary>
          <div class="table-wrap" tabIndex={0} role="region" aria-label="自動車税の税額表">
            <table class="data">
              <caption>自動車税（種別割）の年税額（自家用乗用車）</caption>
              <thead>
                <tr>
                  <th scope="col">総排気量</th>
                  <th scope="col">2019 年 10 月以降に初回登録</th>
                  <th scope="col">2019 年 9 月以前</th>
                  <th scope="col">重課（13 年超）</th>
                </tr>
              </thead>
              <tbody>
                {JIDOUSHA_ZEI.map((c) => (
                  <tr key={c.id}>
                    <th scope="row">{c.label}</th>
                    {c.yen.map((y, i) => (
                      <td key={i}>{yen(y)}</td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row">{KEI_ZEI.jouyou.label}</th>
                  <td>{yen(KEI_ZEI.jouyou.yen[0])}（2015 年 4 月以降）</td>
                  <td>{yen(KEI_ZEI.jouyou.yen[1])}（2015 年 3 月以前）</td>
                  <td>{yen(KEI_ZEI.jouyou.yen[2])}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="hint">出典: 総務省「自動車税・軽自動車税の税率」。電気自動車は 1 リットル以下の区分です。グリーン化特例（新車の翌年度の軽減）・障害者の方などの減免は含めていません。税額は年度で変わることがあるので、最新は総務省・都道府県・市区町村の案内で確かめてください。</p>
        </details>
      </Card>

      <Card title="車検の費用の目安" id="shaken" lead="車検のときにかかるのは、法定費用（自動車重量税・自賠責保険・検査手数料）と、点検・整備の費用です。法定費用はどこで受けても同じで、整備費用は車の状態と依頼先で変わります。">
        <div class="grid">
          {f.kind === 'futsu' && <Num label="車両重量" unit="トン" digits={2} value={f.weight} onChange={(v) => set({ weight: v })} testid="s-weight" max={10} hint="車検証の「車両重量」（例: 1,240 kg なら 1.24）" />}
          <Select label="重量税の区分" testid="s-age" value={f.age} options={JURYO_AGES.map((a) => ({ value: a.id, label: a.label }))} onChange={(v) => set({ age: v })} hint="初度登録からの年数。エコカーは本則税率" />
          <Num label="検査手数料（印紙代など）" unit="円" value={f.tesuryo} onChange={(v) => set({ tesuryo: v })} testid="s-tesuryo" />
          <Num label="点検・整備の費用" unit="円" value={f.seibi} onChange={(v) => set({ seibi: v })} testid="s-seibi" hint="見積もりの額に直してください（初期値は一般的な目安）" />
        </div>
        <Big label="車検 1 回の合計（2 年ごと）" value={yen(r.shaken)} testid="shaken-total" sub={`法定費用 ${yen(juryo + jibai + Math.round(f.tesuryo))}＋整備 ${yen(f.seibi)}`} />
        <Lines
          caption="車検の内訳"
          testid="shaken-lines"
          rows={[
            { id: 'juryo', label: '自動車重量税（2 年）', value: yen(juryo), sub: f.kind === 'futsu' ? `${fmt(f.weight, 2)} トン → 0.5 トンごと` : '軽自動車は定額' },
            { id: 'jibai', label: '自賠責保険（24 か月）', value: yen(jibai) },
            { id: 'tesuryo', label: '検査手数料', value: yen(f.tesuryo) },
            { id: 'seibi', label: '点検・整備', value: yen(f.seibi) },
          ]}
        />
        <Note>重量税・自賠責は目安です。新車の最初の車検（3 年分）・エコカー減税の免税や軽減は含めていません。正確な重量税は国土交通省の「次回自動車重量税額照会サービス」、自賠責は保険会社で確かめてください。保険料・税額は改定されることがあります。</Note>
      </Card>

      <Card title="車の維持費（年間・月々・1 km あたり）" id="iji-total" lead="税金・車検・保険・燃料代・駐車場・メンテナンスを合わせた、車を持つのにかかるお金の目安です。">
        <div class="grid">
          <Num label="任意保険（年）" unit="円" value={f.hoken} onChange={(v) => set({ hoken: v })} testid="i-hoken" />
          <Num label="駐車場（月）" unit="円" value={f.parking} onChange={(v) => set({ parking: v })} testid="i-parking" />
          <Num label="メンテナンス（年）" unit="円" value={f.maint} onChange={(v) => set({ maint: v })} testid="i-maint" hint="オイル・タイヤ・バッテリーなど" />
          <Num label="高速代・洗車・その他（月）" unit="円" value={f.other} onChange={(v) => set({ other: v })} testid="i-other" />
          <Num label="ローンの返済（月）" unit="円" value={f.loan} onChange={(v) => set({ loan: v })} testid="i-loan" hint="「比較・ローン」で計算できます" />
          <Num label="1 年に走る距離" unit="km" value={f.annualKm} onChange={(v) => set({ annualKm: v })} testid="i-km" max={200000} />
          <Num label={ev ? '電費' : '燃費'} unit={ev ? 'km/kWh' : 'km/L'} digits={2} value={f.nenpi} onChange={(v) => set({ nenpi: v })} testid="i-nenpi" max={100} />
          {!ev && <Num label="ガソリン単価" unit="円/L" digits={1} value={f.price} onChange={(v) => set({ price: v })} testid="i-price" max={1000} />}
        </div>
        <div class="kpis">
          <Big label="1 年の維持費" value={yen(r.year)} testid="iji-year" />
          <Big label="月々" value={yen(r.month)} tone="plain" testid="iji-month" />
          <Big label="1 km あたり" value={r.perKm ? `${fmtFixed(r.perKm, 1)}円` : '—'} tone="plain" testid="iji-perkm" />
        </div>
        <div class="table-wrap" tabIndex={0} role="region" aria-label="1 年の維持費の内訳">
          <table class="lines breakdown" data-testid="iji-lines">
            <caption class="sr-only">1 年の維持費の内訳</caption>
            <tbody>
              {r.lines.map((l) => (
                <tr key={l.id} data-line={l.id}>
                  <th scope="row">
                    {l.label}
                    {l.note && <span class="line-sub">{l.note}</span>}
                    <span class="hbar" aria-hidden="true">
                      <span style={{ width: `${(l.year / max) * 100}%` }} />
                    </span>
                  </th>
                  <td>{yen(l.year)}</td>
                </tr>
              ))}
              <tr class="strong">
                <th scope="row">合計（1 年）</th>
                <td>{yen(r.year)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <Note>税額・保険料・整備費は目安で、年度や車・地域・契約で変わります。車を買う前は販売店の見積もりと、最新の公式の案内で確かめてください。</Note>
      </Card>
    </div>
  );
}
