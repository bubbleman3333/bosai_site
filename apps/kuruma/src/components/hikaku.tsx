import { POWER_LABEL, breakEvenYears, carTotal, cumulative, type CarSpec, type PowerType } from '../core/calc.ts';
import { DEFAULTS } from '../core/config.ts';
import { carLoan } from '../core/loan.ts';
import { CumChart } from './chart.tsx';
import { useForm } from './ctx.ts';
import { Big, Card, Lines, Note, Num, Select, TextIn, fmt, fmtFixed, yen } from './ui.tsx';

const LOAN0 = { price: 2_500_000, down: 300_000, rate: 3.9, years: 5, bonus: 0, balloon: 0 };
const CMP0 = {
  years: 7,
  annualKm: DEFAULTS.annualKm as number,
  gas: DEFAULTS.price as number,
  elec: DEFAULTS.elecPrice as number,
  aName: 'A: ハイブリッド',
  aPrice: 3_000_000,
  aRes: 900_000,
  aPower: 'hybrid' as PowerType,
  aNenpi: 25,
  aFixed: 150_000,
  bName: 'B: ガソリン',
  bPrice: 2_500_000,
  bRes: 700_000,
  bPower: 'gasoline' as PowerType,
  bNenpi: 15,
  bFixed: 150_000,
};

export function Hikaku() {
  const [l, setL] = useForm('loan', LOAN0);
  const [c, setC] = useForm('cmp', CMP0);
  const loan = carLoan({ price: l.price, down: l.down, ratePct: l.rate, months: Math.round(l.years * 12), bonus: l.bonus, balloon: l.balloon });

  const spec = (p: 'a' | 'b'): CarSpec => {
    const g = <K extends string>(k: K) => (c as Record<string, unknown>)[`${p}${k}`];
    const power = g('Power') as PowerType;
    return { name: g('Name') as string, price: g('Price') as number, residual: g('Res') as number, power, nenpi: g('Nenpi') as number, unitPrice: power === 'ev' ? c.elec : c.gas, fixedYear: g('Fixed') as number };
  };
  const a = spec('a');
  const b = spec('b');
  const ta = carTotal(a, c.years, c.annualKm);
  const tb = carTotal(b, c.years, c.annualKm);
  const be = breakEvenYears(a, b, c.annualKm);
  const beRev = breakEvenYears(b, a, c.annualKm);
  const cheaper = ta.total === tb.total ? null : ta.total < tb.total ? a : b;
  const diff = Math.abs(ta.total - tb.total);

  const carFields = (p: 'a' | 'b') => {
    const s = p === 'a' ? a : b;
    const k = (x: string) => `${p}${x}` as keyof typeof CMP0;
    const ev = s.power === 'ev';
    return (
      <fieldset class="car-col" data-testid={`car-${p}`}>
        <legend>{p === 'a' ? '車 A' : '車 B'}</legend>
        <TextIn label="名前" value={s.name} onChange={(v) => setC({ [k('Name')]: v.slice(0, 20) })} max={20} testid={`${p}-name`} />
        <Num label="購入価格（諸費用込み）" unit="円" value={s.price} onChange={(v) => setC({ [k('Price')]: v })} testid={`${p}-price`} />
        <Num label={`${c.years} 年後の売却額（残価）`} unit="円" value={s.residual} onChange={(v) => setC({ [k('Res')]: v })} testid={`${p}-res`} hint="下取り・買取の予想。わからなければ 0" />
        <Select label="動力" value={s.power} options={(Object.keys(POWER_LABEL) as PowerType[]).map((x) => ({ value: x, label: POWER_LABEL[x] }))} onChange={(v) => setC({ [k('Power')]: v })} testid={`${p}-power`} />
        <Num label={ev ? '電費' : '燃費'} unit={ev ? 'km/kWh' : 'km/L'} digits={2} value={s.nenpi} onChange={(v) => setC({ [k('Nenpi')]: v })} testid={`${p}-nenpi`} max={100} />
        <Num label="税・保険・車検・メンテ（年）" unit="円" value={s.fixedYear} onChange={(v) => setC({ [k('Fixed')]: v })} testid={`${p}-fixed`} hint="「維持費」で燃料代以外を計算して入れられます" />
      </fieldset>
    );
  };

  return (
    <div class="stack">
      <Card title="カーローンの返済額" id="loan" lead="車の価格・頭金・金利・回数から、月々の返済額と総支払額を計算します（元利均等返済）。ボーナス月の加算と、最終回に残す額（残価・据え置き）も入れられます。">
        <div class="grid">
          <Num label="車両価格（諸費用込み）" unit="円" value={l.price} onChange={(v) => setL({ price: v })} testid="l-price" max={100_000_000} big />
          <Num label="頭金" unit="円" value={l.down} onChange={(v) => setL({ down: v })} testid="l-down" max={100_000_000} />
          <Num label="金利（年）" unit="%" digits={2} value={l.rate} onChange={(v) => setL({ rate: v })} testid="l-rate" max={30} hint="ディーラーローン・銀行のマイカーローンで違います" />
          <Select label="返済期間" testid="l-years" value={l.years} options={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((y) => ({ value: y, label: `${y} 年（${y * 12} 回）` }))} onChange={(v) => setL({ years: v })} />
          <Num label="ボーナス月の加算（1 回）" unit="円" value={l.bonus} onChange={(v) => setL({ bonus: v })} testid="l-bonus" hint="年 2 回。なければ 0" />
          <Num label="最終回に残す額（残価・据え置き）" unit="円" value={l.balloon} onChange={(v) => setL({ balloon: v })} testid="l-balloon" hint="残価設定ローンの残価など。なければ 0" />
        </div>
        <div class="result" aria-live="polite">
          {loan ? (
            <>
              <div class="kpis">
                <Big label="月々の返済額" value={yen(loan.monthly)} testid="loan-monthly" sub={loan.bonus ? `ボーナス月は ＋${yen(loan.bonus)}（${loan.bonusCount} 回）` : `${Math.round(l.years * 12)} 回払い`} />
                <Big label="総支払額" value={yen(loan.total)} tone="plain" testid="loan-total" sub={`利息 ${yen(loan.interest)}`} />
              </div>
              <Lines
                caption="ローンの内訳"
                testid="loan-lines"
                rows={[
                  { label: '借入額', value: yen(loan.principal), sub: `${yen(l.price)} − 頭金 ${yen(l.down)}` },
                  { id: 'interest', label: '利息の合計', value: yen(loan.interest) },
                  { label: '最終回', value: yen(loan.last), sub: l.balloon ? '残価（据え置き）を含む' : '端数を調整' },
                  ...(loan.bonus ? [{ label: 'ボーナス払いに回した元金', value: yen(loan.bonusPrincipal) }] : []),
                  { label: '頭金を含めた支払いの合計', value: yen(loan.total + l.down), strong: true },
                ]}
              />
              {l.balloon > 0 && <Note>残価（据え置き）は、最終回にまとめて払うか、車を返却・乗り換えて精算します。返却時は走行距離や傷の状態で追加の支払いが出ることがあります。</Note>}
            </>
          ) : (
            <p class="empty">借入額（価格 − 頭金）が 0 より大きく、ボーナス・残価の合計が借入額より小さくなるように入れてください。</p>
          )}
        </div>
        <p class="hint">金融機関によって端数の扱いが違うため、実際の返済額と数円ずれることがあります。住宅ローンや積立の計算は「お金の計算まとめ（Sanyo）」をどうぞ。</p>
      </Card>

      <Card title="車種の比較（乗る年数ぶんの総額）" id="kuruma-hikaku" lead="購入価格・残価・燃費・税や保険から、乗る年数ぶんの総額で 2 台を比べます。ハイブリッドや EV の高い価格を何年で取り返せるかもわかります。">
        <div class="grid">
          <Select label="乗る年数" testid="c-years" value={c.years} options={Array.from({ length: 15 }, (_, i) => ({ value: i + 1, label: `${i + 1} 年` }))} onChange={(v) => setC({ years: v })} />
          <Num label="1 年に走る距離" unit="km" value={c.annualKm} onChange={(v) => setC({ annualKm: v })} testid="c-km" max={200000} />
          <Num label="ガソリン単価" unit="円/L" digits={1} value={c.gas} onChange={(v) => setC({ gas: v })} testid="c-gas" max={1000} />
          <Num label="電気代の単価" unit="円/kWh" digits={1} value={c.elec} onChange={(v) => setC({ elec: v })} testid="c-elec" max={500} />
        </div>
        <div class="car-cols">
          {carFields('a')}
          {carFields('b')}
        </div>
        <div class="table-wrap" tabIndex={0} role="region" aria-label="2 台の比較の表">
          <table class="compare" data-testid="cmp-table">
            <caption class="sr-only">{c.years} 年乗ったときの比較</caption>
            <thead>
              <tr>
                <th scope="col">項目</th>
                <th scope="col">{a.name || '車 A'}</th>
                <th scope="col">{b.name || '車 B'}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">燃料代（年）</th>
                <td>{yen(ta.fuelYear)}</td>
                <td>{yen(tb.fuelYear)}</td>
              </tr>
              <tr>
                <th scope="row">維持費（年・燃料代込み）</th>
                <td>{yen(ta.runYear)}</td>
                <td>{yen(tb.runYear)}</td>
              </tr>
              <tr class="strong">
                <th scope="row">{c.years} 年の総額</th>
                <td data-testid="a-total">{yen(ta.total)}</td>
                <td data-testid="b-total">{yen(tb.total)}</td>
              </tr>
              <tr>
                <th scope="row">1 か月あたり</th>
                <td>{yen(ta.perMonth)}</td>
                <td>{yen(tb.perMonth)}</td>
              </tr>
              <tr>
                <th scope="row">1 km あたり</th>
                <td>{fmtFixed(ta.perKm, 1)}円</td>
                <td>{fmtFixed(tb.perKm, 1)}円</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="result" aria-live="polite" id="hybrid">
          <Big
            label={cheaper ? `${c.years} 年なら ${cheaper.name || (cheaper === a ? '車 A' : '車 B')} のほうが安い` : `${c.years} 年なら同じ総額`}
            value={cheaper ? `差 ${yen(diff)}` : '±0円'}
            tone="good"
            testid="cmp-diff"
            sub="総額 = 購入価格 − 残価 ＋ 年数 ×（燃料代＋税・保険などの維持費）"
          />
          <p class="calc-line" data-testid="break-even">
            {be !== null && be > 0
              ? `${a.name || '車 A'} は ${yen(a.price - b.price)} 高い分を、維持費の安さで約 ${fmt(be, 1)} 年（${fmt(be * c.annualKm, 0)} km）で取り返せます（残価の差は含めない）。`
              : beRev !== null && beRev > 0
                ? `${b.name || '車 B'} は ${yen(b.price - a.price)} 高い分を、維持費の安さで約 ${fmt(beRev, 1)} 年で取り返せます（残価の差は含めない）。`
                : be === 0 && beRev === 0
                  ? '購入価格が同じなので、維持費の安いほうが得です。'
                  : '高いほうの車は維持費も安くないため、購入価格の差を取り返せません。'}
          </p>
        </div>
        <CumChart a={cumulative(a, c.years, c.annualKm)} b={cumulative(b, c.years, c.annualKm)} names={[a.name || '車 A', b.name || '車 B']} />
        <Note>燃費・残価・税・保険は目安を入れて比べるものです。実際の燃費は乗り方で、売却額は状態や相場で大きく変わります。</Note>
      </Card>
    </div>
  );
}
