import { useState } from 'preact/hooks';
import { calcResult, formatPermille, formatYen, reversePrice } from '../core/calc.ts';
import { DEFAULTS_AS_OF_LABEL, RAKUMA_RATE_CHOICES } from '../core/config.ts';
import { amount, type Form, type View } from '../core/form.ts';
import { baseInput, resolveShip } from '../core/resolve.ts';
import { platformOf } from '../core/settings.ts';
import { sortByAmount } from '../core/shipping.ts';
import { breakEvenPrice, nesageLadder, reversePriceByMargin, roundUpTo } from '../core/tools.ts';
import type { PlatformConfig, PlatformId, ShippingMethod } from '../core/types.ts';
import { MoneyField, PlatformPicker, PriceTag, ShipPicker, Unverified } from './ui.tsx';

export type Ctx = {
  form: Form;
  set: (patch: Partial<Form>) => void;
  setPf: (pf: PlatformId) => void;
  platforms: PlatformConfig[];
  shipping: ShippingMethod[];
  go: (v: View) => void;
  setRakumaRate: (permille: number) => void;
};

function RakumaRate({ ctx }: { ctx: Ctx }) {
  const p = platformOf(ctx.platforms, 'rakuma');
  return (
    <div class="field">
      <label for="rakuma-rate">ラクマの料率（販売実績で変わります）</label>
      <select id="rakuma-rate" value={String(p.feePermille)} onChange={(e) => ctx.setRakumaRate(Number((e.currentTarget as HTMLSelectElement).value))}>
        {RAKUMA_RATE_CHOICES.includes(p.feePermille) ? null : <option value={String(p.feePermille)}>{formatPermille(p.feePermille)}（設定の値）</option>}
        {RAKUMA_RATE_CHOICES.map((c) => (
          <option key={c} value={String(c)}>
            {formatPermille(c)}
          </option>
        ))}
      </select>
    </div>
  );
}

/** 送料・仕入れ・経費・負担の欄（計算・逆算・値下げで共通） */
function CostFields({ ctx, idp }: { ctx: Ctx; idp: string }) {
  const { form, set } = ctx;
  return (
    <>
      <MoneyField id={`${idp}-cost`} label="仕入れ値・材料費" value={form.cost} onInput={(v) => set({ cost: v })} />
      <ShipPicker
        id={`${idp}-ship`}
        pf={form.pf}
        shipping={ctx.shipping}
        shipId={form.shipId}
        ship={form.ship}
        onChange={(shipId, ship) => set(ship === undefined ? { shipId } : { shipId, ship })}
        onOpenSettings={() => ctx.go('settings')}
      />
      <fieldset class="seg seg-sm">
        <legend>送料の負担</legend>
        <div class="seg-row">
          <label class="seg-item">
            <input type="radio" name={`${idp}-payer`} checked={form.sellerPays} onChange={() => set({ sellerPays: true })} />
            <span>送料込み（出品者）</span>
          </label>
          <label class="seg-item">
            <input type="radio" name={`${idp}-payer`} checked={!form.sellerPays} onChange={() => set({ sellerPays: false })} />
            <span>着払い（購入者）</span>
          </label>
        </div>
      </fieldset>
      <MoneyField id={`${idp}-other`} label="その他経費（梱包材・振込手数料など）" value={form.other} onInput={(v) => set({ other: v })} />
    </>
  );
}

export function AsOfNote({ ctx }: { ctx: Ctx }) {
  return (
    <p class="asof" role="note">
      料率・送料は <strong>{DEFAULTS_AS_OF_LABEL}時点</strong>の初期値です。送料の <Unverified /> は公式で再確認できていない金額です。出品前に各サービスの公式ページで確認し、違っていたら
      <button type="button" class="linkish" onClick={() => ctx.go('settings')}>
        設定
      </button>
      で直してください。
    </p>
  );
}

/* ───────── 計算（手数料・手取り・利益）＋ 3 サービス比較 ───────── */

export function CalcView({ ctx, actions }: { ctx: Ctx; actions: preact.ComponentChildren }) {
  const { form, set, platforms, shipping } = ctx;
  const p = platformOf(platforms, form.pf);
  const price = amount(form.price, Number.NaN);
  const base = baseInput(form, form.pf, shipping);
  const ship = resolveShip(form, form.pf, shipping);
  const result = base && Number.isFinite(price) ? calcResult({ ...base, price }, p) : null;
  const priceOk = Number.isInteger(price) && price >= 1;

  // 比較: 各社の同じ大きさの配送方法で計算
  const rows = priceOk
    ? platforms.map((pl) => {
        const b = baseInput(form, pl.id, shipping);
        const s = resolveShip(form, pl.id, shipping);
        return { pl, s, r: b ? calcResult({ ...b, price }, pl) : null };
      })
    : [];
  const bestPayout = Math.max(...rows.map((x) => (x.r ? x.r.payout : -Infinity)));
  const cmpOk = rows.length > 0 && rows.every((x) => x.r);

  return (
    <div class="calc-grid">
      <form class="card form-card" onSubmit={(e) => e.preventDefault()} aria-labelledby="calc-h">
        <h2 id="calc-h" class="card-h">
          条件を入れる
        </h2>
        <PlatformPicker name="calc-pf" value={form.pf} platforms={platforms} onChange={ctx.setPf} />
        {form.pf === 'rakuma' && <RakumaRate ctx={ctx} />}
        <MoneyField id="price" big label="販売価格" value={form.price} onInput={(v) => set({ price: v })} placeholder="例: 3000" steppers={[-100, 100, 500, 1000]} hint="/ キーでここに移動できます" />
        <CostFields ctx={ctx} idp="calc" />
        <div class="form-actions">
          <button type="button" class="btn ghost" onClick={() => set({ price: '3000', cost: '1000', shipId: `${form.pf}-nekopos`, other: '', sellerPays: true })}>
            例を入れる
          </button>
          <button type="button" class="btn ghost" onClick={() => set({ price: '', cost: '', other: '', shipId: 'none', ship: '' })}>
            クリア
          </button>
        </div>
      </form>

      <div class="result-col">
        <PriceTag platform={p} price={priceOk ? price : null} cost={base?.cost ?? 0} otherCost={base?.otherCost ?? 0} shipName={ship.name} result={result}>
          {actions}
        </PriceTag>

        <section class="card" aria-labelledby="cmp-h">
          <h2 id="cmp-h" class="card-h">
            3 サービスで比べる
          </h2>
          {cmpOk ? (
            <div class="table-wrap">
              <table class="tbl cmp" data-testid="compare">
                <caption class="sr-only">同じ条件で売ったときの比較</caption>
                <thead>
                  <tr>
                    <th scope="col">出品先</th>
                    <th scope="col">手数料</th>
                    <th scope="col">送料</th>
                    <th scope="col">手取り</th>
                    <th scope="col">利益</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ pl, s, r }) => (
                    <tr key={pl.id} class={r!.payout === bestPayout ? 'best' : ''} data-pf={pl.id}>
                      <th scope="row">
                        {pl.name}
                        <small class="muted"> {formatPermille(pl.feePermille)}</small>
                        {r!.payout === bestPayout && <span class="badge badge-best">いちばん残る</span>}
                      </th>
                      <td>{formatYen(r!.fee)}</td>
                      <td>
                        {formatYen(r!.shipping)}
                        {s.substituted && <span class="muted small">*</span>}
                      </td>
                      <td class="num-strong">
                        {formatYen(r!.payout)}
                        {r!.payout < bestPayout && <small class="muted diff"> −{formatYen(bestPayout - r!.payout)}</small>}
                      </td>
                      <td class={r!.isLoss ? 'neg' : 'pos'}>{formatYen(r!.profit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p class="hint">
                送料は各サービスの同じ大きさの配送方法の料金で計算しています。
                {rows.some((x) => x.s.substituted) && ' * は同じ配送方法がないため、選んだ送料と同じ金額で計算しています。'}
              </p>
            </div>
          ) : (
            <p class="muted">販売価格を入れると、メルカリ・ラクマ・Yahoo!フリマの手取りを並べて比べます。</p>
          )}
        </section>
        <AsOfNote ctx={ctx} />
      </div>
    </div>
  );
}

/* ───────── 逆算（目標利益・利益率 → 販売価格） ───────── */

export function ReverseView({ ctx }: { ctx: Ctx }) {
  const { form, set, platforms, shipping } = ctx;
  const pct = form.targetMode === 'pct';
  const t = amount(form.target, Number.NaN);
  const valid = Number.isFinite(t) && form.target.trim() !== '';
  const targetPermille = pct ? Math.round(t * 10) : 0;
  const results = platforms.map((pl) => {
    const b = baseInput(form, pl.id, shipping);
    if (!b || !valid) return { pl, price: null as number | null };
    const price = pct ? reversePriceByMargin({ ...b, targetPermille }, pl) : reversePrice({ ...b, targetProfit: t }, pl);
    return { pl, price, b };
  });
  return (
    <div class="calc-grid">
      <form class="card form-card" onSubmit={(e) => e.preventDefault()} aria-labelledby="rev-h">
        <h2 id="rev-h" class="card-h">
          ほしい利益から販売価格を出す
        </h2>
        <fieldset class="seg seg-sm">
          <legend>目標の決め方</legend>
          <div class="seg-row">
            <label class="seg-item">
              <input type="radio" name="tm" checked={!pct} onChange={() => set({ targetMode: 'yen' })} />
              <span>利益（円）</span>
            </label>
            <label class="seg-item">
              <input type="radio" name="tm" checked={pct} onChange={() => set({ targetMode: 'pct' })} />
              <span>利益率（%）</span>
            </label>
          </div>
        </fieldset>
        <MoneyField id="target" big label={pct ? '目標の利益率（%）' : '目標の利益（円）'} suffix={pct ? '%' : undefined} value={form.target} onInput={(v) => set({ target: v })} placeholder={pct ? '例: 30' : '例: 1000'} allowNegative />
        {pct && Number.isFinite(t) && !Number.isInteger(t * 10) && <p class="hint">小数第 1 位まで使います</p>}
        <PlatformPicker name="rev-pf" legend="配送方法を選ぶ出品先" value={form.pf} platforms={platforms} onChange={ctx.setPf} />
        <CostFields ctx={ctx} idp="rev" />
      </form>
      <section class="card result-col" aria-labelledby="rev-r-h">
        <h2 id="rev-r-h" class="card-h">
          必要な販売価格
        </h2>
        {valid ? (
          <div class="rev-list" data-testid="reverse">
            {results.map(({ pl, price, b }) => {
              const r = price !== null && b ? calcResult({ ...b, price }, pl) : null;
              const r10 = price !== null && b ? roundUpTo(price, 10) : null;
              const r100 = price !== null && b ? roundUpTo(price, 100) : null;
              return (
                <article class="rev-item" key={pl.id} data-pf={pl.id}>
                  <h3>
                    {pl.name} <small class="muted">手数料 {formatPermille(pl.feePermille)}</small>
                  </h3>
                  {price === null || !r ? (
                    <p class="neg">上限（¥9,999,999）までの価格では届きません</p>
                  ) : (
                    <>
                      <p class="rev-price">
                        <span class="muted small">最低</span> <strong data-testid={`rev-${pl.id}`}>{formatYen(price)}</strong>
                      </p>
                      <p class="small">
                        手数料 {formatYen(r.fee)}・送料 {formatYen(r.shipping)}・利益 <span class={r.isLoss ? 'neg' : 'pos'}>{formatYen(r.profit)}</span>（{formatPermille(r.marginPermille)}）
                      </p>
                      {price < pl.minPrice && <p class="warn-note small">最低価格 {formatYen(pl.minPrice)} より安いので、{formatYen(pl.minPrice)} 以上で出品してください</p>}
                      <p class="round-prices small">
                        キリのいい価格:{' '}
                        {[...new Set([r10!, r100!])].map((rp) => {
                          const rr = calcResult({ ...b!, price: rp }, pl)!;
                          return (
                            <button type="button" class="chip" key={rp} onClick={() => (set({ price: String(rp) }), ctx.setPf(pl.id), ctx.go('calc'))}>
                              {formatYen(rp)}（利益 {formatYen(rr.profit)}）
                            </button>
                          );
                        })}
                      </p>
                      <button type="button" class="btn small-btn" onClick={() => (set({ price: String(price) }), ctx.setPf(pl.id), ctx.go('calc'))}>
                        この価格で計算
                      </button>
                    </>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <p class="muted">目標の利益（円）か利益率（%）を入れると、3 サービスそれぞれの最低の販売価格を出します。手数料の 1 円未満の端数まで考えて計算します。</p>
        )}
        <AsOfNote ctx={ctx} />
      </section>
    </div>
  );
}

/* ───────── 送料の比較表 ───────── */

export function ShippingView({ ctx }: { ctx: Ctx }) {
  const { form, set, platforms, shipping } = ctx;
  const [filter, setFilter] = useState<'all' | PlatformId>(form.pf);
  const price = amount(form.price, Number.NaN);
  const priceOk = Number.isInteger(price) && price >= 1;
  const list = sortByAmount(filter === 'all' ? shipping : shipping.filter((s) => s.platform === filter));
  const cost = amount(form.cost, 0);
  const other = amount(form.other, 0);
  const rows = list.map((s) => {
    const pl = platformOf(platforms, s.platform);
    const r = priceOk && Number.isInteger(cost) && Number.isInteger(other) ? calcResult({ price, cost, otherCost: other, shipping: s.amount, sellerPaysShipping: true }, pl) : null;
    return { s, pl, r };
  });
  const best = Math.max(...rows.map((x) => (x.r ? x.r.profit : -Infinity)));
  return (
    <div class="stack">
      <section class="card" aria-labelledby="ship-h">
        <h2 id="ship-h" class="card-h">
          配送方法ごとの送料と利益
        </h2>
        <div class="inline-fields">
          <MoneyField id="ship-price" label="販売価格" value={form.price} onInput={(v) => set({ price: v })} placeholder="例: 3000" />
          <MoneyField id="ship-cost" label="仕入れ値" value={form.cost} onInput={(v) => set({ cost: v })} />
          <MoneyField id="ship-other" label="その他経費" value={form.other} onInput={(v) => set({ other: v })} />
        </div>
        <fieldset class="seg seg-sm">
          <legend>表示するサービス</legend>
          <div class="seg-row">
            {([['all', 'すべて'], ...platforms.map((p) => [p.id, p.name])] as [string, string][]).map(([id, name]) => (
              <label class="seg-item" key={id}>
                <input type="radio" name="ship-filter" checked={filter === id} onChange={() => setFilter(id as 'all' | PlatformId)} />
                <span>{name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div class="table-wrap">
          <table class="tbl ship-tbl" data-testid="ship-table">
            <caption class="sr-only">送料の安い順</caption>
            <thead>
              <tr>
                <th scope="col">配送方法</th>
                <th scope="col">大きさの目安</th>
                <th scope="col">送料</th>
                {priceOk && <th scope="col">手取り</th>}
                {priceOk && <th scope="col">利益</th>}
                <th scope="col">
                  <span class="sr-only">操作</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ s, pl, r }) => (
                <tr key={s.id} class={r && r.profit === best ? 'best' : ''}>
                  <th scope="row">
                    {s.name}
                    <small class="muted block">
                      {filter === 'all' ? `${pl.name}・` : ''}
                      {s.service}
                    </small>
                  </th>
                  <td class="small">{s.size}</td>
                  <td>
                    {formatYen(s.amount)} {s.unverified && <Unverified />}
                  </td>
                  {priceOk && <td>{r ? formatYen(r.payout) : '—'}</td>}
                  {priceOk && <td class={r?.isLoss ? 'neg' : 'pos'}>{r ? formatYen(r.profit) : '—'}</td>}
                  <td>
                    <button type="button" class="chip" aria-label={`この送料で計算（${pl.name}の${s.name}）`} onClick={() => (ctx.setPf(s.platform), set({ shipId: s.id, sellerPays: true }), ctx.go('calc'))}>
                      この送料で計算
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p class="hint">送料は送料込み（出品者負担）で出品したときに売上から引かれる金額です。箱代が別にかかる方法は「箱代込」の金額にしています。</p>
      </section>
      <AsOfNote ctx={ctx} />
    </div>
  );
}

/* ───────── 値下げシミュレーション ───────── */

export function NesageView({ ctx }: { ctx: Ctx }) {
  const { form, set, platforms, shipping } = ctx;
  const p = platformOf(platforms, form.pf);
  const price = amount(form.price, Number.NaN);
  const priceOk = Number.isInteger(price) && price >= 1;
  const minProfit = amount(form.minProfit, 0);
  const base = baseInput(form, form.pf, shipping);
  const [offer, setOffer] = useState('');
  const offerN = amount(offer, Number.NaN);
  const offerR = base && Number.isInteger(offerN) && offerN >= 1 ? calcResult({ ...base, price: offerN }, p) : null;
  const ladder = priceOk && base ? nesageLadder(price, base, p) : [];
  const floors = platforms.map((pl) => {
    const b = baseInput(form, pl.id, shipping);
    const be = b && Number.isInteger(minProfit) ? breakEvenPrice(b, pl, minProfit) : null;
    return { pl, be: be === null ? null : Math.max(be, pl.minPrice) };
  });
  const myFloor = floors.find((f) => f.pl.id === form.pf)?.be ?? null;
  return (
    <div class="calc-grid">
      <form class="card form-card" onSubmit={(e) => e.preventDefault()} aria-labelledby="ns-h">
        <h2 id="ns-h" class="card-h">
          値下げしても黒字？
        </h2>
        <PlatformPicker name="ns-pf" value={form.pf} platforms={platforms} onChange={ctx.setPf} />
        <MoneyField id="ns-price" big label="いまの販売価格" value={form.price} onInput={(v) => set({ price: v })} placeholder="例: 3000" />
        <CostFields ctx={ctx} idp="ns" />
        <MoneyField id="ns-min" label="最低でも残したい利益（任意）" value={form.minProfit} onInput={(v) => set({ minProfit: v })} hint="空なら 0 円（赤字にならない下限）" />
      </form>
      <div class="result-col">
        <section class="card" aria-labelledby="floor-h">
          <h2 id="floor-h" class="card-h">
            ここまで下げられます
          </h2>
          {base ? (
            <ul class="floors" data-testid="floors">
              {floors.map(({ pl, be }) => (
                <li key={pl.id} class={pl.id === form.pf ? 'cur' : ''} data-pf={pl.id}>
                  <span>{pl.name}</span>
                  <strong data-testid={`floor-${pl.id}`}>{be === null ? '—' : formatYen(be)}</strong>
                  {priceOk && be !== null && pl.id === form.pf && (
                    <small class={be > price ? 'neg' : 'muted'}>{be > price ? 'いまの価格でも届きません' : `いまから −${formatYen(price - be)}（${Math.floor(((price - be) * 100) / price)}%）まで`}</small>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p class="error">入力を確認してください</p>
          )}
          <p class="hint">利益が {formatYen(Number.isInteger(minProfit) ? minProfit : 0)} 以上残る最低の価格（各サービスの最低価格も考えています）。</p>
          <MoneyField id="offer" label="値下げを頼まれた価格（この価格なら？）" value={offer} onInput={setOffer} placeholder="例: 2500" />
          {offerR && (
            <p class={`offer-result ${offerR.profit < minProfit || offerR.isLoss ? 'neg' : 'pos'}`} data-testid="offer-result" role="status">
              {formatYen(offerN)} なら手取り {formatYen(offerR.payout)}・利益 {formatYen(offerR.profit)}（{formatPermille(offerR.marginPermille)}）
              {offerR.isLoss ? ' — 赤字です' : offerR.profit < minProfit ? ' — 残したい利益に届きません' : ' — OK'}
            </p>
          )}
        </section>
        <section class="card" aria-labelledby="ladder-h">
          <h2 id="ladder-h" class="card-h">
            値下げ幅ごとの利益（{p.name}）
          </h2>
          {ladder.length ? (
            <div class="table-wrap">
              <table class="tbl" data-testid="ladder">
                <thead>
                  <tr>
                    <th scope="col">値下げ</th>
                    <th scope="col">価格</th>
                    <th scope="col">手取り</th>
                    <th scope="col">利益</th>
                    <th scope="col">利益率</th>
                  </tr>
                </thead>
                <tbody>
                  {ladder.map((row) => (
                    <tr key={row.price} class={row.result.isLoss || row.result.profit < minProfit ? 'loss-row' : ''}>
                      <th scope="row">{row.label}</th>
                      <td>
                        {formatYen(row.price)}
                        {row.belowMin && <span class="badge badge-warn">最低価格未満</span>}
                      </td>
                      <td>{formatYen(row.result.payout)}</td>
                      <td class={row.result.isLoss ? 'neg' : 'pos'}>{formatYen(row.result.profit)}</td>
                      <td>{formatPermille(row.result.marginPermille)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {myFloor !== null && priceOk && <p class="hint">赤い行は利益が {formatYen(Number.isInteger(minProfit) ? minProfit : 0)} を下回る価格です。</p>}
            </div>
          ) : (
            <p class="muted">いまの販売価格を入れると、100 円・500 円・10% などで値下げしたときの利益を一覧にします。</p>
          )}
        </section>
      </div>
    </div>
  );
}
