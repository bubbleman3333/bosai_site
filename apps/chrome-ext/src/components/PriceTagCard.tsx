import { formatPermille, formatYen } from '../core/calc';
import type { CalcResult, PlatformConfig } from '../core/types';
import { ReceiptRow } from './ReceiptRow';

interface Props {
  platform: PlatformConfig;
  price: number | null;
  cost: number;
  otherCost: number;
  result: CalcResult | null;
}

const DASH = '—';

export function PriceTagCard({ platform, price, cost, otherCost, result }: Props) {
  const r = result;
  const profitClass = r ? (r.isLoss ? 'profit-neg' : 'profit-pos') : '';
  return (
    <div class="tag-wrap">
      <div class="price-tag-edge">
      <section class="price-tag" aria-label="計算結果" aria-live="polite">
        <div class="tag-head">
          <span class="tag-label">手取り</span>
          <span class="muted small">{platform.name}・手数料 {formatPermille(platform.feePermille)}</span>
        </div>
        <span key={r?.payout ?? 'none'} class="tag-payout bump" data-testid="payout">
          {r ? formatYen(r.payout) : DASH}
        </span>
        <div class="receipt">
          <ReceiptRow label="販売価格" value={r && price !== null ? formatYen(price) : DASH} />
          <ReceiptRow label="販売手数料" value={r ? `-${formatYen(r.fee)}` : DASH} testId="fee" />
          <ReceiptRow label="送料" value={r ? `-${formatYen(r.shipping)}` : DASH} testId="shipping-used" />
          <ReceiptRow label="仕入れ値" value={r ? `-${formatYen(cost)}` : DASH} />
          {otherCost > 0 && <ReceiptRow label="その他経費" value={r ? `-${formatYen(otherCost)}` : DASH} />}
          <ReceiptRow
            strong
            label="利益"
            value={r ? formatYen(r.profit) : DASH}
            testId="profit"
            valueClass={profitClass}
          />
          <ReceiptRow
            label="利益率"
            value={r ? formatPermille(r.marginPermille) : DASH}
            testId="margin"
            valueClass={profitClass}
          />
        </div>
        {r?.isLoss && (
          <div class="loss-note" role="status" data-testid="loss">
            <span aria-hidden="true">▼</span> 赤字です
          </div>
        )}
      </section>
      </div>
      {/* パンチ穴から出るオレンジの紐 */}
      <svg class="tag-string" width="60" height="40" aria-hidden="true">
        <path d="M22 32 C 12 18, 6 6, 26 3 S 52 6, 58 1" fill="none" stroke="#FF8A3D" stroke-width="2.5" stroke-linecap="round" />
      </svg>
    </div>
  );
}
