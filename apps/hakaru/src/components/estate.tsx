import { useState } from 'preact/hooks';
import { formatQ, readInput, type FormatOpts } from '../core/format.ts';
import { type Q, div, toNumber } from '../core/rational.ts';
import { LANDMARKS, ROOM_HINTS, jouToM2, m2ToJou, m2ToTsubo, m2ToTsuboPrice, tsuboToM2, tsuboToM2Price } from '../core/realestate.ts';
import { TATAMI } from '../core/units.ts';
import type { Ctx } from './ctx.ts';
import { ExactMark, NumField, Seg } from './ui.tsx';

const yen: FormatOpts = { digits: 'p0', group: true };

export function EstateView({ ctx }: { ctx: Ctx }) {
  return (
    <div class="estate">
      <PriceBox ctx={ctx} />
      <JouBox ctx={ctx} />
      <LandBox ctx={ctx} />
    </div>
  );
}

function PriceBox({ ctx }: { ctx: Ctx }) {
  const e = ctx.state.estate;
  const src = e.pside === 'tsubo' ? e.tp : e.mp;
  const r = readInput(src);
  const out = r.ok ? (e.pside === 'tsubo' ? tsuboToM2Price(r.value) : m2ToTsuboPrice(r.value)) : null;
  const outF = out ? formatQ(out, yen) : null;
  return (
    <section class="box" aria-labelledby="price-h">
      <h2 id="price-h">坪単価 ⇔ 平米単価</h2>
      <div class="pair small">
        <NumField id="tp" label="坪単価（円/坪）" value={e.pside === 'tsubo' ? e.tp : (outF?.text ?? '')} computed={e.pside !== 'tsubo'} suffix="円/坪" fmt={yen} onInput={(v) => ctx.patch('estate', { pside: 'tsubo', tp: v })} />
        <NumField id="mp" label="平米単価（円/m²）" value={e.pside === 'm2' ? e.mp : (outF?.text ?? '')} computed={e.pside !== 'm2'} suffix="円/m²" fmt={yen} onInput={(v) => ctx.patch('estate', { pside: 'm2', mp: v })} />
      </div>
      {out && (
        <p class="estate-out" aria-live="polite" data-testid="price-out">
          {e.pside === 'tsubo' ? '平米単価' : '坪単価'} <strong>{outF!.text} 円</strong> <ExactMark exact={outF!.exact} />
          <span class="muted small">（1 円未満を四捨五入。1 坪 = 400/121 m²）</span>
        </p>
      )}
    </section>
  );
}

function JouBox({ ctx }: { ctx: Ctx }) {
  const e = ctx.state.estate;
  const [m2, setM2] = useState<string | null>(null);
  const t = TATAMI.find((x) => x.id === e.jt) ?? TATAMI[0];
  const rj = m2 === null ? readInput(e.jo) : null;
  const rm = m2 !== null ? readInput(m2) : null;
  const area: Q | null = rj?.ok ? jouToM2(rj.value, t.id) : rm?.ok ? rm.value : null;
  const jo: Q | null = rj?.ok ? rj.value : rm?.ok ? m2ToJou(rm.value, t.id) : null;
  const joNum = jo ? toNumber(jo) : NaN;
  const hint = Number.isFinite(joNum) ? [...ROOM_HINTS].reverse().find((h) => joNum >= h.jou) : undefined;
  return (
    <section class="box" aria-labelledby="jou-h">
      <h2 id="jou-h">畳数 ⇔ 平米（間取り）</h2>
      <p class="field">
        <label for="jt">畳の種類</label>
        <select id="jt" value={t.id} onChange={(ev) => ctx.patch('estate', { jt: (ev.currentTarget as HTMLSelectElement).value })}>
          {TATAMI.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}（{x.size}）
            </option>
          ))}
        </select>
      </p>
      <p class="muted small">{t.note}。1 畳 = {formatQ(t.area).text} m²。</p>
      <div class="pair small">
        <NumField id="jo" label="畳数" value={m2 === null ? e.jo : jo ? formatQ(jo, ctx.fmt).text : ''} computed={m2 !== null} suffix="畳" fmt={ctx.fmt} onInput={(v) => { setM2(null); ctx.patch('estate', { jo: v }); }} />
        <NumField id="jo-m2" label="平米（m²）" value={m2 ?? (area ? formatQ(area, ctx.fmt).text : '')} computed={m2 === null} suffix="m²" fmt={ctx.fmt} onInput={(v) => setM2(v)} />
      </div>
      {area && (
        <div aria-live="polite" data-testid="jou-out">
          <p class="estate-out">
            = <strong>{formatQ(m2ToTsubo(area), ctx.fmt).text} 坪</strong>
            {hint && <span class="muted small">（{hint.text}）</span>}
          </p>
          <div class="table-wrap" role="region" aria-label="畳の種類ごとの広さ" tabindex={0}>
            <table class="data-table">
              <caption>{m2 === null ? `${e.jo} 畳` : `${m2} m²`} を畳の種類ごとに</caption>
              <thead>
                <tr>
                  <th scope="col">畳の種類</th>
                  <th scope="col">{m2 === null ? '平米（m²）' : '畳数'}</th>
                </tr>
              </thead>
              <tbody>
                {TATAMI.map((x) => (
                  <tr key={x.id} class={x.id === t.id ? 'cur' : undefined}>
                    <th scope="row">{x.name}</th>
                    <td class="num">{formatQ(m2 === null && rj?.ok ? jouToM2(rj.value, x.id) : m2ToJou(area, x.id), ctx.fmt).text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function LandBox({ ctx }: { ctx: Ctx }) {
  const e = ctx.state.estate;
  const r = readInput(e.la);
  const m2 = r.ok ? (e.lu === 'm2' ? r.value : tsuboToM2(r.value)) : null;
  const pos = m2 && m2.n > 0n;
  return (
    <section class="box" aria-labelledby="land-h">
      <h2 id="land-h">土地の広さを例えで</h2>
      <div class="land-in">
        <NumField id="la" label="広さ" value={e.la} suffix={e.lu === 'm2' ? 'm²' : '坪'} fmt={ctx.fmt} onInput={(v) => ctx.patch('estate', { la: v })} />
        <Seg name="lu" legend="単位" value={e.lu} options={[{ id: 'm2', name: '平米（m²）' }, { id: 'tsubo', name: '坪' }] as const} onChange={(v) => ctx.patch('estate', { lu: v })} />
      </div>
      {pos && (
        <div aria-live="polite" data-testid="land-out">
          <p class="estate-out">
            {e.lu === 'm2' ? (
              <>
                = <strong>{formatQ(m2ToTsubo(m2), ctx.fmt).text} 坪</strong>
              </>
            ) : (
              <>
                = <strong>{formatQ(m2, ctx.fmt).text} m²</strong>
              </>
            )}
            <span class="muted small">（江戸間で約 {formatQ(m2ToJou(m2, 'edo'), { digits: 'p1', group: true }).text} 畳・{formatQ(div(m2, { n: 100n, d: 1n }), ctx.fmt).text} アール）</span>
          </p>
          <ul class="landmarks">
            {LANDMARKS.map((l) => {
              const n = div(m2, l.area);
              const v = toNumber(n);
              return (
                <li key={l.id}>
                  <span class="lm-name">{l.name}</span>
                  <span class="lm-val">{formatQ(n, { digits: v >= 10 ? 'p1' : 'p2', group: true }).text} 個分</span>
                  <span class="lm-bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, v * 100)}%` }} />
                  </span>
                  <span class="lm-basis muted small">{l.basis}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
