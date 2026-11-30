import type { ShindanType } from '../data/types';
import { track } from '../lib/analytics';

export function AffiliateSlot({ type }: { type: ShindanType }) {
  return (
    <aside class="slot" data-affiliate aria-label="PR">
      <span class="slot-label">PR</span>
      <h2 class="section-title" style={{ fontSize: '17px', marginTop: '6px' }}>このタイプにおすすめ</h2>
      <ul class="reset aff-list">
        {type.affiliate.map((item) => (
          <li key={item} style={{ listStyle: 'none' }}>
            <a
              href="#"
              rel="sponsored nofollow noopener"
              onClick={(e) => {
                e.preventDefault();
                track('affiliate_click', { type: type.id, item });
              }}
            >
              <span>{item}</span>
              <span aria-hidden="true">›</span>
            </a>
          </li>
        ))}
      </ul>
    </aside>
  );
}
