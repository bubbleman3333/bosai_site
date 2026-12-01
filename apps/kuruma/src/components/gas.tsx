import { useEffect } from 'preact/hooks';
import { annualFuel, commute, gasCost, perKm, warikan, type Unit } from '../core/calc.ts';
import { DEFAULTS } from '../core/config.ts';
import { summarize } from '../core/fuel.ts';
import { useApp, useForm } from './ctx.ts';
import { Big, Card, Check, Lines, Note, Num, Seg, fmt, fmtFixed, yen } from './ui.tsx';

type Mode = 'fuel' | 'ev';

const GAS0 = {
  mode: 'fuel' as Mode,
  km: 0,
  nenpi: DEFAULTS.nenpi as number,
  price: DEFAULTS.price as number,
  denpi: DEFAULTS.denpi as number,
  elec: DEFAULTS.elecPrice as number,
  trip: 'round' as 'one' | 'round',
  toll: 0,
  parking: 0,
  people: 3,
  unit: '10' as '1' | '10' | '100',
  driverFree: false,
  oneWay: 0,
  days: 20,
  annualKm: DEFAULTS.annualKm as number,
  hvNenpi: DEFAULTS.hybridNenpi as number,
};

export function Gas() {
  const { car, preset, toast, appsRoot } = useApp();
  const [f, set] = useForm('gas', GAS0);

  // ランディング（EV の電気代）から来たら EV に
  useEffect(() => {
    if (preset === 'ev' && f.mode !== 'ev') set({ mode: 'ev' });
  }, [preset]);

  const ev = f.mode === 'ev';
  const nenpi = ev ? f.denpi : f.nenpi;
  const price = ev ? f.elec : f.price;
  const r = gasCost({ km: f.km, nenpi, price, roundTrip: f.trip === 'round', toll: f.toll, parking: f.parking });
  const w = r ? warikan(r.total, f.people, Number(f.unit) as Unit, !f.driverFree) : null;
  const tanka = perKm(price, nenpi);
  const c = commute(f.oneWay, f.days, price, nenpi);
  const my = summarize(car.fills);
  const fuelUnit = ev ? 'kWh' : 'L';

  const copyText = () => {
    if (!r || !w) return;
    const lines = [
      `ガソリン代の割り勘（${f.trip === 'round' ? '往復' : '片道'} ${fmt(r.distance)} km）`,
      `燃料代 ${yen(r.fuelCost)}${f.toll ? ` ＋ 高速代 ${yen(f.toll)}` : ''}${f.parking ? ` ＋ 駐車場 ${yen(f.parking)}` : ''} = ${yen(r.total)}`,
      `1 人 ${yen(w.each)}（${w.payers} 人で割り勘${w.remainder ? `・端数 ${yen(w.remainder)} は${f.driverFree ? '集める人' : '運転した人'}が負担` : ''}）`,
    ];
    navigator.clipboard?.writeText(lines.join('\n')).then(
      () => toast('割り勘の内容をコピーしました'),
      () => toast('コピーできませんでした'),
    );
  };

  return (
    <div class="stack">
      <Card title={ev ? '電気代（EV）の計算' : 'ガソリン代の計算'} id="gas-calc" lead="走る距離と燃費・単価を入れると、燃料代と 1 km あたりの単価がすぐ出ます。高速代・駐車場は入力した額を足します（料金をどこかから取ってくることはしません）。">
        <Seg
          label="車の種類"
          testid="gas-mode"
          value={f.mode}
          options={[
            { value: 'fuel', label: 'ガソリン・ハイブリッド' },
            { value: 'ev', label: '電気自動車（EV）' },
          ]}
          onChange={(v) => set({ mode: v })}
        />
        <div class="grid">
          <Num label="片道の距離" unit="km" digits={1} value={f.km} onChange={(v) => set({ km: v })} testid="g-km" max={100000} big />
          {ev ? (
            <>
              <Num label="電費" unit="km/kWh" digits={2} value={f.denpi} onChange={(v) => set({ denpi: v })} testid="g-denpi" max={50} hint="1 kWh で走れる距離。車の表示や記録で確かめてください" />
              <Num label="電気代の単価" unit="円/kWh" digits={1} value={f.elec} onChange={(v) => set({ elec: v })} testid="g-elec" max={500} hint="自宅の電気料金や、急速充電の料金" />
            </>
          ) : (
            <>
              <Num
                label="燃費"
                unit="km/L"
                digits={2}
                value={f.nenpi}
                onChange={(v) => set({ nenpi: v })}
                testid="g-nenpi"
                max={100}
                hint={my.avg ? <>記録の平均 {fmtFixed(my.avg, 1)} km/L <button type="button" class="link-btn" data-testid="use-avg" onClick={() => set({ nenpi: my.avg! })}>この値を使う</button></> : '実際の燃費はカタログ燃費より低くなりがちです'}
              />
              <Num label="ガソリン単価" unit="円/L" digits={1} value={f.price} onChange={(v) => set({ price: v })} testid="g-price" max={1000} hint="給油のレシートの単価（初期値は例です）" />
            </>
          )}
        </div>
        <Seg
          label="道のり"
          testid="g-trip"
          value={f.trip}
          options={[
            { value: 'round', label: '往復' },
            { value: 'one', label: '片道だけ' },
          ]}
          onChange={(v) => set({ trip: v })}
        />
        <div class="grid">
          <Num label="高速代（合計）" unit="円" value={f.toll} onChange={(v) => set({ toll: v })} testid="g-toll" hint="往復なら往復の合計を入れます" />
          <Num label="駐車場代" unit="円" value={f.parking} onChange={(v) => set({ parking: v })} testid="g-parking" />
        </div>
        <div class="result" aria-live="polite">
          {r ? (
            <>
              <Big label={`${f.trip === 'round' ? '往復' : '片道'}の合計`} value={yen(r.total)} testid="gas-total" sub={`${ev ? '電気代' : 'ガソリン代'} ${yen(r.fuelCost)}（${fmt(r.distance)} km・約 ${fmtFixed(r.fuel, 1)} ${fuelUnit}）`} />
              <Lines
                caption="内訳"
                testid="gas-lines"
                rows={[
                  { id: 'fuel', label: ev ? '電気代' : 'ガソリン代', value: yen(r.fuelCost), sub: `${fmt(r.distance)} km ÷ ${fmt(nenpi, 2)} × ${fmt(price, 1)} 円` },
                  ...(f.toll ? [{ id: 'toll', label: '高速代', value: yen(f.toll) }] : []),
                  ...(f.parking ? [{ id: 'parking', label: '駐車場', value: yen(f.parking) }] : []),
                  { id: 'perkm', label: '1 km あたり', value: `${fmtFixed(r.perKm, 2)}円`, sub: '燃料代だけ' },
                ]}
              />
            </>
          ) : (
            <p class="empty">距離を入れると、{ev ? '電気代' : 'ガソリン代'}が出ます。</p>
          )}
        </div>
      </Card>

      <Card title="ガソリン代の割り勘" id="warikan" lead="上の合計（燃料代＋高速代＋駐車場）を人数で割ります。端数は運転した人（幹事）が持つ形にして、集めすぎ・足りないが出ないようにします。">
        <div class="stepper-row">
          <span class="stepper-label" id="people-l">
            乗る人数（運転する人を含む）
          </span>
          <div class="stepper" role="group" aria-labelledby="people-l">
            <button type="button" class="btn icon" aria-label="1 人減らす" data-testid="people-minus" onClick={() => set({ people: Math.max(1, f.people - 1) })}>
              −
            </button>
            <output class="stepper-val" data-testid="people" aria-live="polite">
              {f.people} 人
            </output>
            <button type="button" class="btn icon" aria-label="1 人増やす" data-testid="people-plus" onClick={() => set({ people: Math.min(20, f.people + 1) })}>
              ＋
            </button>
          </div>
        </div>
        <Seg
          label="端数の単位"
          testid="w-unit"
          value={f.unit}
          options={[
            { value: '1', label: '1 円' },
            { value: '10', label: '10 円' },
            { value: '100', label: '100 円' },
          ]}
          onChange={(v) => set({ unit: v })}
        />
        <Check label="運転した人は払わない（同乗者だけで割る）" checked={f.driverFree} onChange={(v) => set({ driverFree: v })} testid="w-driverfree" />
        <div class="result" aria-live="polite">
          {w && r ? (
            <>
              <Big label={`1 人あたり（${w.payers} 人で割る）`} value={yen(w.each)} testid="w-each" tone="good" sub={w.remainder ? `端数 ${yen(w.remainder)} は${f.driverFree ? '集める人' : '運転した人'}が持ちます` : '端数は出ません'} />
              <Lines
                caption="割り勘の内訳"
                testid="w-lines"
                rows={[
                  { label: '合計', value: yen(r.total) },
                  { label: `同乗者（${f.driverFree ? w.payers : w.payers - 1} 人）`, value: `各 ${yen(w.each)}` },
                  f.driverFree ? { label: '運転した人', value: '0円' } : { id: 'driver', label: '運転した人', value: yen(w.driver) },
                ]}
              />
              <div class="actions">
                <button type="button" class="btn" onClick={copyText} data-testid="w-copy">
                  内容をコピー
                </button>
                <a class="btn ghost" href={`${appsRoot}tatekae/`}>
                  旅行全体の立替を精算する（Tatekae）
                </a>
              </div>
            </>
          ) : (
            <p class="empty">{f.driverFree && f.people < 2 ? '運転した人が払わないときは、2 人以上にしてください。' : '上でガソリン代を計算すると、1 人あたりが出ます。'}</p>
          )}
        </div>
      </Card>

      <Card title="1 km あたりの単価・通勤の燃料代" id="tanka" lead="交通費の精算や通勤手当の目安に。1 km あたりの燃料代 = 単価 ÷ 燃費 です（上の燃費・単価を使います）。">
        <Big label="1 km あたりの燃料代" value={tanka ? `${fmtFixed(tanka, 2)}円` : '—'} testid="perkm" tone="plain" sub={tanka ? `${fmt(price, 1)} 円 ÷ ${fmt(nenpi, 2)} ${ev ? 'km/kWh' : 'km/L'}・10 km で ${yen(tanka * 10)}・100 km で ${yen(tanka * 100)}` : '燃費と単価を入れてください'} />
        <div class="grid" id="tsuukin">
          <Num label="通勤の片道の距離" unit="km" digits={1} value={f.oneWay} onChange={(v) => set({ oneWay: v })} testid="t-oneway" max={500} />
          <Num label="1 か月の出勤日数" unit="日" value={f.days} onChange={(v) => set({ days: v })} testid="t-days" max={31} />
        </div>
        {c ? (
          <Lines
            caption="通勤の燃料代"
            testid="t-lines"
            rows={[
              { label: '1 か月の走行距離', value: `${fmt(c.monthKm)} km` },
              { id: 'month', label: '1 か月の燃料代', value: yen(c.month), strong: true },
              { label: '1 年（12 か月）', value: yen(c.year) },
            ]}
          />
        ) : (
          <p class="empty">片道の距離を入れると、1 か月の燃料代が出ます。</p>
        )}
        <Note>
          通勤手当（マイカー通勤）の金額は会社の規程で決まります。所得税がかからない上限（非課税限度額）は片道の通勤距離で決まっていて、改正されることがあります。最新は国税庁のタックスアンサー「No.2585 マイカー・自転車通勤者の通勤手当」で確かめてください。
        </Note>
      </Card>

      <Card title="ガソリン車・ハイブリッド・EV の燃料代の比較" id="ev" lead="同じ距離を走ったときの 1 年の燃料代を比べます。車の価格の差を何年で取り返せるかは「比較・ローン」で計算できます。">
        <div class="grid">
          <Num label="1 年に走る距離" unit="km" value={f.annualKm} onChange={(v) => set({ annualKm: v })} testid="e-annual" max={200000} />
          <Num label="ガソリン車の燃費" unit="km/L" digits={2} value={f.nenpi} onChange={(v) => set({ nenpi: v })} testid="e-nenpi" max={100} />
          <Num label="ハイブリッド車の燃費" unit="km/L" digits={2} value={f.hvNenpi} onChange={(v) => set({ hvNenpi: v })} testid="e-hv" max={100} />
          <Num label="EV の電費" unit="km/kWh" digits={2} value={f.denpi} onChange={(v) => set({ denpi: v })} testid="e-denpi" max={50} />
          <Num label="ガソリン単価" unit="円/L" digits={1} value={f.price} onChange={(v) => set({ price: v })} testid="e-price" max={1000} />
          <Num label="電気代の単価" unit="円/kWh" digits={1} value={f.elec} onChange={(v) => set({ elec: v })} testid="e-elec" max={500} />
        </div>
        <EvCompare rows={[
          { id: 'gas', label: 'ガソリン車', year: annualFuel(f.annualKm, f.nenpi, f.price), per: perKm(f.price, f.nenpi) },
          { id: 'hv', label: 'ハイブリッド車', year: annualFuel(f.annualKm, f.hvNenpi, f.price), per: perKm(f.price, f.hvNenpi) },
          { id: 'ev', label: 'EV', year: annualFuel(f.annualKm, f.denpi, f.elec), per: perKm(f.elec, f.denpi) },
        ]} />
      </Card>
    </div>
  );
}

function EvCompare({ rows }: { rows: { id: string; label: string; year: number; per: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.year));
  const min = Math.min(...rows.filter((r) => r.year > 0).map((r) => r.year));
  return (
    <div class="table-wrap" tabIndex={0} role="region" aria-label="1 年の燃料代の比較（横にスクロールできます）">
      <table class="compare" data-testid="ev-table">
        <caption class="sr-only">1 年の燃料代の比較</caption>
        <thead>
          <tr>
            <th scope="col">車</th>
            <th scope="col">1 年の燃料代</th>
            <th scope="col">1 km あたり</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} data-row={r.id}>
              <th scope="row">
                {r.label}
                {r.year > 0 && r.year === min && <span class="badge good">いちばん安い</span>}
              </th>
              <td>
                <span class="num">{r.year ? yen(r.year) : '—'}</span>
                <span class="hbar" aria-hidden="true">
                  <span style={{ width: `${(r.year / max) * 100}%` }} />
                </span>
              </td>
              <td class="num">{r.per ? `${fmtFixed(r.per, 2)}円` : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
