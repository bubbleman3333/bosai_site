import { useEffect } from 'preact/hooks';
import type { ShindanType } from '../data/types';
import type { SavedResult } from '../lib/storage';
import { track } from '../lib/analytics';
import { ElementBars } from './ElementBars';
import { TypeBody, TypeHero, Matches } from './TypeDetail';
import { ResultCard } from './ResultCard';
import { ShareButtons } from './ShareButtons';
import { PremiumCta } from './PremiumCta';
import { AffiliateSlot } from './AffiliateSlot';
import { AdSlot } from './AdSlot';
import { useNav } from './Link';

/** 本人向けの結果画面 */
export function Result({ type, saved }: { type: ShindanType; saved: SavedResult }) {
  const { startQuiz } = useNav();
  useEffect(() => track('view_type', { type: type.id, me: true }), [type.id]);
  return (
    <div class="wrap">
      <TypeHero type={type} me />
      <section class="panel">
        <h2 class="section-title">あなたの推し活成分</h2>
        <ElementBars percents={saved.percents} />
      </section>
      <TypeBody type={type} />
      <Matches type={type} />
      <section class="panel">
        <h2 class="section-title">結果カード</h2>
        <ResultCard type={type} percents={saved.percents} />
      </section>
      <section class="panel">
        <h2 class="section-title">シェアする</h2>
        <ShareButtons type={type} percents={saved.percents} />
      </section>
      <PremiumCta type={type} />
      <AffiliateSlot type={type} />
      <AdSlot slot="result" />
      <div style={{ marginTop: '24px' }}>
        <button
          type="button"
          class="btn btn-ghost btn-block"
          onClick={() => {
            track('retry');
            startQuiz();
          }}
        >
          もう一度診断する
        </button>
      </div>
    </div>
  );
}
