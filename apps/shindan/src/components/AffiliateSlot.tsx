import type { TypeDef } from '../quizzes/types';
import { track } from '../lib/analytics';
import { useQuiz } from './QuizContext';

export function AffiliateSlot({ type }: { type: TypeDef }) {
  const { ui } = useQuiz();
  return (
    <aside class="slot" data-affiliate aria-label={ui.prLabel}>
      <span class="slot-label">{ui.prLabel}</span>
      <h2 class="section-title" style={{ fontSize: '17px', marginTop: '6px' }}>{ui.affiliateTitle}</h2>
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
