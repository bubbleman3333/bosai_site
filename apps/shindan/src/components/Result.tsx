import { useEffect } from 'preact/hooks';
import type { TypeDef } from '../quizzes/types';
import type { SavedResult } from '../lib/storage';
import { track } from '../lib/analytics';
import { ElementBars } from './ElementBars';
import { TypeBody, TypeHero, Matches, OtherTypes } from './TypeDetail';
import { History } from './History';
import { PairInvite, WithCard, loadWith } from './PairInvite';
import { ResultCard } from './ResultCard';
import { ShareButtons } from './ShareButtons';
import { PremiumCta } from './PremiumCta';
import { AffiliateSlot } from './AffiliateSlot';
import { AdSlot } from './AdSlot';
import { useNav } from './Link';
import { useQuiz } from './QuizContext';

/** 本人向けの結果画面 */
export function Result({ type, saved }: { type: TypeDef; saved: SavedResult }) {
  const { startQuiz } = useNav();
  const { ui, storageKey, getType } = useQuiz();
  const withId = loadWith(storageKey('with'), (id) => !!getType(id));
  useEffect(() => track('view_type', { type: type.id, me: true }), [type.id]);
  return (
    <div class="wrap">
      {withId && <WithCard me={type} withId={withId} />}
      <TypeHero type={type} me />
      <section class="panel">
        <h2 class="section-title">{ui.barsTitle}</h2>
        <ElementBars percents={saved.percents} />
      </section>
      <TypeBody type={type} />
      <Matches type={type} />
      <PairInvite type={type} />
      <section class="panel">
        <h2 class="section-title">{ui.cardTitle}</h2>
        <ResultCard type={type} percents={saved.percents} />
      </section>
      <section class="panel">
        <h2 class="section-title">{ui.shareTitle}</h2>
        <ShareButtons type={type} percents={saved.percents} />
      </section>
      <PremiumCta type={type} />
      <AffiliateSlot type={type} />
      <AdSlot slot="result" />
      <History />
      <OtherTypes type={type} />
      <div style={{ marginTop: '24px' }}>
        <button
          type="button"
          class="btn btn-ghost btn-block"
          onClick={() => {
            track('retry');
            startQuiz();
          }}
        >
          {ui.retry}
        </button>
      </div>
    </div>
  );
}
