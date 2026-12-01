import type { ComponentChildren } from 'preact';
import { formatPermille, formatYen } from '../core/calc.ts';
import { DEFAULTS_AS_OF_LABEL } from '../core/config.ts';
import { amount } from '../core/form.ts';
import { groupByService, methodsFor } from '../core/shipping.ts';
import type { CalcResult, PlatformConfig, PlatformId, ShippingMethod } from '../core/types.ts';

/** 金額の入力欄。全角・カンマ・円記号も読む。不正なら aria-invalid とメッセージ */
export function MoneyField(props: {
  id: string;
  label: ComponentChildren;
  value: string;
  onInput: (v: string) => void;
  hint?: string;
  placeholder?: string;
  allowNegative?: boolean;
  suffix?: string;
  big?: boolean;
  steppers?: number[];
}) {
  const n = amount(props.value, 0);
  const bad = props.value.trim() !== '' && (!Number.isFinite(n) || (!props.allowNegative && n < 0) || Math.abs(n) > 9_999_999);
  const errId = `${props.id}-err`;
  const hintId = `${props.id}-hint`;
  const describedBy = [props.hint ? hintId : '', bad ? errId : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div class={`field${props.big ? ' field-big' : ''}`}>
      <label for={props.id}>{props.label}</label>
      <div class="money">
        <span class="money-yen" aria-hidden="true">
          {props.suffix ? '' : '¥'}
        </span>
        <input
          id={props.id}
          type="text"
          inputMode={props.allowNegative ? 'text' : 'numeric'}
          autoComplete="off"
          enterKeyHint="done"
          value={props.value}
          placeholder={props.placeholder ?? '0'}
          aria-invalid={bad ? 'true' : undefined}
          aria-describedby={describedBy}
          onInput={(e) => props.onInput((e.currentTarget as HTMLInputElement).value)}
        />
        {props.suffix && <span class="money-suffix">{props.suffix}</span>}
      </div>
      {props.steppers && (
        <div class="steppers" role="group" aria-label="金額を増やす・減らす">
          {props.steppers.map((d) => (
            <button
              type="button"
              class="chip"
              key={d}
              onClick={() => props.onInput(String(Math.max(0, (Number.isFinite(n) ? n : 0) + d)))}
            >
              {d > 0 ? '+' : '−'}
              {Math.abs(d).toLocaleString('ja-JP')}
            </button>
          ))}
        </div>
      )}
      {props.hint && (
        <p class="hint" id={hintId}>
          {props.hint}
        </p>
      )}
      {bad && (
        <p class="error" id={errId}>
          半角・全角の数字で入れてください{props.allowNegative ? '' : '（0 以上）'}
        </p>
      )}
    </div>
  );
}

/** 出品先の選択（ラジオボタンを横並びのボタン風に） */
export function PlatformPicker(props: { name: string; value: PlatformId; platforms: PlatformConfig[]; onChange: (id: PlatformId) => void; legend?: string; showRate?: boolean }) {
  return (
    <fieldset class="seg seg-pf">
      <legend>{props.legend ?? '出品先'}</legend>
      <div class="seg-row">
        {props.platforms.map((p) => (
          <label key={p.id} class={`seg-item pf-${p.id}`}>
            <input type="radio" name={props.name} value={p.id} checked={props.value === p.id} onChange={() => props.onChange(p.id)} />
            <span>
              {p.name}
              {props.showRate !== false && <small> {formatPermille(p.feePermille)}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Unverified() {
  return (
    <span class="badge badge-warn" title={`${DEFAULTS_AS_OF_LABEL}時点の初期値。公式で確認してください`}>
      要確認
    </span>
  );
}

/** 配送方法の選択。選んだ方法の大きさと「要確認」の印も出す */
export function ShipPicker(props: {
  id: string;
  pf: PlatformId;
  shipping: ShippingMethod[];
  shipId: string;
  ship: string;
  onChange: (shipId: string, ship?: string) => void;
  onOpenSettings?: () => void;
}) {
  const list = methodsFor(props.shipping, props.pf);
  const groups = groupByService(list);
  const cur = list.find((s) => s.id === props.shipId);
  return (
    <div class="field">
      <label for={props.id}>配送方法（送料）</label>
      <select id={props.id} value={cur || props.shipId === 'manual' || props.shipId === 'none' ? props.shipId : 'none'} onChange={(e) => props.onChange((e.currentTarget as HTMLSelectElement).value)}>
        <option value="none">送料なし（購入者負担・手渡しなど）</option>
        {groups.map((g) => (
          <optgroup label={g.service} key={g.service}>
            {g.items.map((s) => (
              <option value={s.id} key={s.id}>
                {s.name} {formatYen(s.amount)}
                {s.unverified ? '（要確認）' : ''}
              </option>
            ))}
          </optgroup>
        ))}
        <option value="manual">金額を手入力</option>
      </select>
      {cur && (
        <p class="hint ship-info">
          {cur.size}・{formatYen(cur.amount)} {cur.unverified && <Unverified />}
          {cur.unverified && props.onOpenSettings && (
            <button type="button" class="linkish" onClick={props.onOpenSettings}>
              送料を直す
            </button>
          )}
        </p>
      )}
      {props.shipId === 'manual' && <MoneyField id={`${props.id}-manual`} label="送料（手入力）" value={props.ship} onInput={(v) => props.onChange('manual', v)} />}
    </div>
  );
}

export function ReceiptRow({ label, value, testId, strong, cls }: { label: ComponentChildren; value: ComponentChildren; testId?: string; strong?: boolean; cls?: string }) {
  return (
    <div class={`receipt-row${strong ? ' strong' : ''}`}>
      <span class="k">{label}</span>
      <span class="leader" aria-hidden="true" />
      <span class={`v${cls ? ` ${cls}` : ''}`} data-testid={testId}>
        {value}
      </span>
    </div>
  );
}

const DASH = '—';

/** 値札の形をした結果カード（Chrome 拡張の見た目を引き継いだもの） */
export function PriceTag(props: { platform: PlatformConfig; price: number | null; cost: number; otherCost: number; shipName: string; result: CalcResult | null; children?: ComponentChildren }) {
  const r = props.result;
  const cls = r ? (r.isLoss ? 'neg' : 'pos') : '';
  return (
    <div class="tag-wrap">
      <div class="price-tag-edge">
        <section class="price-tag" aria-labelledby="tag-label">
          <div class="tag-head">
            <h2 class="tag-label" id="tag-label">
              手取り
            </h2>
            <span class="muted small">
              {props.platform.name}・手数料 {formatPermille(props.platform.feePermille)}
            </span>
          </div>
          <output class="tag-payout" data-testid="payout" aria-live="polite" key={r?.payout ?? 'none'}>
            {r ? formatYen(r.payout) : DASH}
          </output>
          <div class="receipt">
            <ReceiptRow label="販売価格" value={r && props.price !== null ? formatYen(props.price) : DASH} />
            <ReceiptRow label="販売手数料" value={r ? `−${formatYen(r.fee)}` : DASH} testId="fee" />
            <ReceiptRow label={`送料${r && r.shipping > 0 ? `（${props.shipName}）` : ''}`} value={r ? `−${formatYen(r.shipping)}` : DASH} testId="shipping-used" />
            <ReceiptRow label="仕入れ値" value={r ? `−${formatYen(props.cost)}` : DASH} />
            {props.otherCost > 0 && <ReceiptRow label="その他経費" value={r ? `−${formatYen(props.otherCost)}` : DASH} />}
            <ReceiptRow strong label="利益" value={r ? formatYen(r.profit) : DASH} testId="profit" cls={cls} />
            <ReceiptRow label="利益率" value={r ? formatPermille(r.marginPermille) : DASH} testId="margin" cls={cls} />
          </div>
          {r?.isLoss && (
            <p class="loss-note" data-testid="loss">
              <span aria-hidden="true">▼ </span>赤字です（{formatYen(-r.profit)} の持ち出し）
            </p>
          )}
          {props.price !== null && props.price < props.platform.minPrice && (
            <p class="warn-note">
              {props.platform.name}の最低価格（{formatYen(props.platform.minPrice)}）より安い価格です
            </p>
          )}
          {props.children}
        </section>
      </div>
      <svg class="tag-string" width="60" height="40" aria-hidden="true">
        <path d="M22 32 C 12 18, 6 6, 26 3 S 52 6, 58 1" fill="none" stroke="#FF8A3D" stroke-width="2.5" stroke-linecap="round" />
      </svg>
    </div>
  );
}

/** ファイルを保存させる（通信なし） */
export function download(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}
