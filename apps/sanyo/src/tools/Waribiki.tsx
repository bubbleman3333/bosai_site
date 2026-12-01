import { discount, originalPrice, type Step } from '../lib/discount.ts';
import { ROUNDING_LABEL, fmtRat, mul, rat, yen, type Rat } from '../lib/num.ts';
import { Lines, NumField, ResultCard, Segmented } from '../components/ui.tsx';
import { ROUNDING_OPTIONS, isEmpty, ratOf, roundingOf, yenOf, type ToolDef, type ToolProps } from './types.ts';

type Kind = Step['kind'];
const KIND_OPTIONS: Array<{ value: Kind; label: string }> = [
  { value: 'pct', label: '％オフ' },
  { value: 'wari', label: '割引' },
  { value: 'yen', label: '円引き' },
];
const kindOf = (v: string | undefined): Kind => (v === 'wari' || v === 'yen' ? v : 'pct');
const pctText = (r: Rat) => `${fmtRat(mul(r, rat(100n)), 2)}%`;
const stepText = (s: Step) => (s.kind === 'pct' ? `${fmtRat(s.value, 4)}% オフ` : s.kind === 'wari' ? `${fmtRat(s.value, 4)} 割引` : `${fmtRat(s.value, 0)}円引き`);

function StepInput({ n, p, set }: { n: 1 | 2 } & ToolProps) {
  const k = kindOf(p[`s${n}k`]);
  return (
    <div class="step-box">
      <Segmented small label={`${n} 段目の割引`} value={k} onChange={(v) => set({ [`s${n}k`]: v })} options={KIND_OPTIONS} />
      <NumField
        hideLabel
        label={`${n} 段目の割引（${KIND_OPTIONS.find((o) => o.value === k)!.label}）`}
        id={`s${n}`}
        kind={k === 'yen' ? 'yen' : 'dec'}
        unit={k === 'pct' ? '%' : k === 'wari' ? '割' : '円'}
        value={p[`s${n}`]}
        onChange={(v) => set({ [`s${n}`]: v })}
        placeholder={n === 2 ? 'なし' : ''}
        chips={k === 'pct' ? ['10', '20', '30', '50'].map((v) => ({ label: `${v}%`, value: v })) : k === 'wari' ? ['1', '2', '3', '5'].map((v) => ({ label: `${v}割`, value: v })) : undefined}
      />
    </div>
  );
}

function Calc({ p, set, base }: ToolProps) {
  const price = yenOf(p.price);
  const rnd = roundingOf(p.rnd);
  const steps: Step[] = ([1, 2] as const)
    .filter((n) => !isEmpty(p[`s${n}`]))
    .map((n) => ({ kind: kindOf(p[`s${n}k`]), value: ratOf(p[`s${n}`]) }));
  const pt = isEmpty(p.pt) ? null : ratOf(p.pt);
  const r = discount(price, steps, rnd, pt);
  const summary = [
    `元値 ${yen(price)} → ${steps.map(stepText).join(' → ') || '割引なし'} → ${yen(r.final)}（${pctText(r.offRate)}オフ）`,
    pt && r.points ? `ポイント ${fmtRat(pt, 2)}%（${yen(r.points)}）込みの実質 ${yen(r.real)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  const two = steps.length === 2 && steps.every((s) => s.kind !== 'yen');
  return (
    <div class="tool-grid">
      <div class="inputs">
        <NumField id="price" label="元の価格" value={p.price} onChange={(v) => set({ price: v })} unit="円" />
        <StepInput n={1} p={p} set={set} base={base} />
        <StepInput n={2} p={p} set={set} base={base} />
        <NumField id="pt" label="ポイント還元（任意）" kind="dec" unit="%" value={p.pt} onChange={(v) => set({ pt: v })} placeholder="なし" hint="割引後の価格 × 還元率（1 円未満切り捨て）で計算します" chips={['1', '5', '10'].map((v) => ({ label: `${v}%`, value: v }))} />
        <Segmented label="値引き額の 1 円未満" value={rnd} onChange={(v) => set({ rnd: v })} options={ROUNDING_OPTIONS} />
      </div>
      <ResultCard label="割引後の価格" big={yen(r.final)} sub={`${pctText(r.offRate)}オフ（${yen(r.off)} 安い）`} peek={`割引後 ${yen(r.final)}`} summary={summary}>
        <Lines
          label="内訳"
          items={[
            ['元の価格', yen(price)],
            ...r.stages.map((s, i): Parameters<typeof Lines>[0]['items'][number] => [`${i + 1} 段目: ${stepText(s.step)}`, `−${yen(s.off)}`, { minus: true }]),
            ['割引後の価格', yen(r.final), { strong: true, sep: true, copy: String(r.final) }],
            pt ? [`ポイント（${fmtRat(pt, 2)}%）`, `−${yen(r.points)}`, { minus: true }] : null,
            pt ? ['実質価格', yen(r.real), { strong: true, copy: String(r.real), note: `実質 ${pctText(r.realRate)}オフ` }] : null,
          ]}
        />
        {two && (
          <p class="aside" data-testid="naive">
            {pctText(r.naiveRate)}オフ（単純な足し算）ではなく、実際は {pctText(r.offRate)}オフ。2 段目は 1 段目のあとの価格にかかります。
          </p>
        )}
      </ResultCard>
    </div>
  );
}

function Reverse({ p, set }: ToolProps) {
  const sale = yenOf(p.sale);
  const rr = ratOf(p.rr);
  const rnd = roundingOf(p.rnd);
  const rate = mul(rr, rat(1n, 100n));
  const ok = rr.n > 0n && rr.n < rr.d * 100n;
  const r = ok ? originalPrice(sale, rate, rnd) : null;
  const best = r?.candidates.at(-1);
  const summary = r ? `${fmtRat(rr, 2)}% オフで ${yen(sale)} → 元値 ${r.candidates.map(yen).join('または') || `約 ${fmtRat(r.exact, 2)}円`}` : '';
  return (
    <div class="tool-grid">
      <div class="inputs">
        <NumField id="sale" label="割引後の価格" value={p.sale} onChange={(v) => set({ sale: v })} unit="円" />
        <NumField id="rr" label="割引率" kind="dec" unit="%" value={p.rr} onChange={(v) => set({ rr: v })} chips={['10', '20', '30', '50'].map((v) => ({ label: `${v}%`, value: v }))} hint="「3割引」なら 30% と入力します" />
        <Segmented label="値引き額の 1 円未満" value={rnd} onChange={(v) => set({ rnd: v })} options={ROUNDING_OPTIONS} />
      </div>
      <ResultCard
        label="元の価格（定価）"
        big={!r ? '—' : best !== undefined ? yen(best) : `約 ${fmtRat(r.exact, 0)}円`}
        tone={!r ? 'error' : undefined}
        peek={best !== undefined ? `元値 ${yen(best)}` : undefined}
        summary={summary}
      >
        {!r ? (
          <p class="aside">割引率は 0% より大きく 100% より小さい値にしてください。</p>
        ) : (
          <>
            <Lines items={[['計算上の元値', `${fmtRat(r.exact, 2)}円`, { note: `割引後 ÷ (1 − ${fmtRat(rr, 2)}%)` }], ['当てはまる元値', r.candidates.length ? r.candidates.map(yen).join('・') : 'なし', { strong: true }]]} />
            <p class="aside">
              値引き額を{ROUNDING_LABEL[rnd]}した場合に、{fmtRat(rr, 2)}% オフでちょうど {yen(sale)} になる元値です。{r.candidates.length > 1 ? '端数処理のため、複数の元値が当てはまります。' : ''}
              {r.candidates.length === 0 ? 'ちょうど一致する元値がありません（表示価格が別の方法で計算されている可能性があります）。' : ''}
            </p>
          </>
        )}
      </ResultCard>
    </div>
  );
}

export const waribiki: ToolDef = {
  id: 'waribiki',
  defaults: () => ({ mode: 'calc', price: '10000', s1k: 'pct', s1: '30', s2k: 'pct', s2: '', pt: '', rnd: 'floor', sale: '7000', rr: '30' }),
  View: (props) => (
    <>
      <Segmented
        label="計算のしかた"
        hideLabel
        value={props.p.mode === 'reverse' ? 'reverse' : 'calc'}
        onChange={(v) => props.set({ mode: v })}
        options={[
          { value: 'calc', label: '割引後の価格' },
          { value: 'reverse', label: '元値を逆算' },
        ]}
      />
      {props.p.mode === 'reverse' ? <Reverse {...props} /> : <Calc {...props} />}
    </>
  ),
};
