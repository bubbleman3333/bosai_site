import { useEffect, useRef, useState } from 'preact/hooks';
import { AruaruCheck, degreePercent } from './AruaruCheck';
import { t } from '../lib/i18n';
import type { TypeDef } from '../quizzes/types';
import type { SavedResult } from '../lib/storage';
import { track } from '../lib/analytics';
import { ElementBars } from './ElementBars';
import { TypeBody, TypeHero, Matches, OtherTypes } from './TypeDetail';
import { History } from './History';
import { StatsBlock } from './StatsBlock';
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
  const [checked, setChecked] = useState<boolean[]>([]);
  const count = checked.filter(Boolean).length;
  const suffix = count > 0 ? t(ui.shareDegree, { name: type.name, pct: degreePercent(count) }) : '';
  // あるあるチェックの計測は、変更のたびではなくシェア・ダウンロード時に 1 回
  const aruaruTracked = useRef(false);
  const trackAruaru = () => {
    if (aruaruTracked.current) return;
    aruaruTracked.current = true;
    track('aruaru_check', { type: type.id, count });
  };
  return (
    <div class="wrap">
      {withId && <WithCard me={type} withId={withId} />}
      <TypeHero type={type} me />
      <section class="panel">
        <h2 class="section-title">{ui.barsTitle}</h2>
        <ElementBars percents={saved.percents} />
      </section>
      <TypeBody type={type} aruaru={<AruaruCheck type={type} checked={checked} onChange={setChecked} />} />
      <Matches type={type} />
      <StatsBlock me={type.id} />
      <PairInvite type={type} />
      <section class="panel">
        <h2 class="section-title">{ui.cardTitle}</h2>
        <ResultCard type={type} percents={saved.percents} onBeforeShare={trackAruaru} />
      </section>
      <section class="panel">
        <h2 class="section-title">{ui.shareTitle}</h2>
        <ShareButtons type={type} percents={saved.percents} suffix={suffix} onShare={trackAruaru} />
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
