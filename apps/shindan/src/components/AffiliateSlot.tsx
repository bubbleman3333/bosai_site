import type { TypeDef } from '../quizzes/types';
import { track } from '../lib/analytics';
import { affiliateLinks } from '../lib/affiliate';
import { SITE } from '../data/site';
import { useQuiz } from './QuizContext';

export function AffiliateSlot({ type }: { type: TypeDef }) {
  const { ui } = useQuiz();
  const cfg = { amazonTag: SITE.amazonTag, rakutenAffId: SITE.rakutenAffId };
  const enabled = !!(cfg.amazonTag || cfg.rakutenAffId);
  const label = (p: 'amazon' | 'rakuten') => (p === 'amazon' ? ui.affiliateAmazon : ui.affiliateRakuten);
  return (
    <aside class="slot" data-affiliate aria-label={ui.prLabel}>
      <span class="slot-label">{ui.prLabel}</span>
      <h2 class="section-title" style={{ fontSize: '17px', marginTop: '6px' }}>{ui.affiliateTitle}</h2>
      <ul class="reset aff-list">
        {type.affiliate.map((item) => {
          const links = affiliateLinks(item, cfg);
          return (
            <li key={item} style={{ listStyle: 'none' }}>
              {links.length === 0 ? (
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
              ) : (
                <div class="aff-item">
                  <span class="aff-name">{item}</span>
                  <span class="aff-links">
                    {links.map((l) => (
                      <a
                        key={l.provider}
                        href={l.href}
                        target="_blank"
                        rel="sponsored nofollow noopener"
                        onClick={() => track('affiliate_click', { type: type.id, item, provider: l.provider })}
                      >
                        {label(l.provider)}
                      </a>
                    ))}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {enabled && cfg.amazonTag && <p class="muted aff-note">{ui.amazonNote}</p>}
    </aside>
  );
}
