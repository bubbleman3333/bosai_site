import { useEffect } from 'preact/hooks';
import type { TypeDef } from '../quizzes/types';
import { track } from '../lib/analytics';
import { t } from '../lib/i18n';
import { Animal } from './Animal';
import { Link, useNav } from './Link';
import { ShareButtons } from './ShareButtons';
import { AffiliateSlot } from './AffiliateSlot';
import { AdSlot } from './AdSlot';
import { useQuiz } from './QuizContext';
import { AruaruList } from './AruaruCheck';
import { StatsBlock } from './StatsBlock';

export function TypeHero({ type, me }: { type: TypeDef; me: boolean }) {
  const { ui, elements } = useQuiz();
  const main = elements[type.main];
  const sub = elements[type.sub];
  return (
    <section class="result-hero">
      <Animal type={type} class="animal" />
      <p class="you">{me ? ui.youAre : ui.zukanLabel}</p>
      <h1>{type.name}</h1>
      <span class="catch">{type.catch}</span>
      <div class="type-band" aria-hidden="true" style={{ background: `linear-gradient(90deg, ${main.color}, ${sub.color})` }} />
      <p class="muted" style={{ margin: '6px 0 0', fontSize: '14px' }}>
        {t(ui.mainSub, { main: main.name, sub: sub.name })}
      </p>
    </section>
  );
}

/** 説明・あるある・強み/注意・アドバイス。aruaru を差し替えられる（本人結果ではチェック付き） */
export function TypeBody({ type, aruaru }: { type: TypeDef; aruaru?: preact.ComponentChildren }) {
  const { ui } = useQuiz();
  return (
    <>
      <section class="panel">
        <h2 class="section-title">{ui.whoTitle}</h2>
        <p style={{ margin: 0 }}>{type.description}</p>
      </section>
      {aruaru ?? (
        <section class="panel">
          <h2 class="section-title">{ui.aruaruTitle}</h2>
          <ul class="reset aruaru">
            {type.aruaru.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </section>
      )}
      <section class="panel">
        <dl class="kv" style={{ margin: 0 }}>
          <div>
            <dt>{ui.strength}</dt>
            <dd>{type.strength}</dd>
          </div>
          <div>
            <dt>{ui.caution}</dt>
            <dd>{type.caution}</dd>
          </div>
        </dl>
        <div class="advice" style={{ marginTop: '12px' }}>
          <b>{ui.advice}</b>
          <br />
          {type.advice}
        </div>
      </section>
    </>
  );
}

export function Matches({ type }: { type: TypeDef }) {
  const { ui, def, typeMap, path } = useQuiz();
  const best = typeMap[type.best];
  const spark = typeMap[type.spark];
  return (
    <section class="panel">
      <h2 class="section-title">{ui.matchesTitle}</h2>
      <div class="match">
        <Link href={path.type(best.id)}>
          <Animal type={best} decorative />
          <span>
            <span class="label">{ui.bestLabel}</span>
            <br />
            <span class="name">{best.name}</span>
            <br />
            <span class="why">{def.bestReason}</span>
          </span>
        </Link>
        <Link href={path.type(spark.id)}>
          <Animal type={spark} decorative />
          <span>
            <span class="label">{ui.sparkLabel}</span>
            <br />
            <span class="name">{spark.name}</span>
            <br />
            <span class="why">{type.sparkReason}</span>
          </span>
        </Link>
      </div>
    </section>
  );
}

/** ほかのいきものを見る（相棒・刺激の 2 タイプ＋図鑑） */
export function OtherTypes({ type }: { type: TypeDef }) {
  const { ui, typeMap, path } = useQuiz();
  return (
    <nav class="panel" aria-labelledby="other-title">
      <h2 class="section-title" id="other-title">{ui.otherTypesTitle}</h2>
      <div class="chips">
        {[typeMap[type.best], typeMap[type.spark]].map((tp) => (
          <Link key={tp.id} href={path.type(tp.id)} class="chip chip-link">
            <Animal type={tp} decorative />
            {tp.name}
          </Link>
        ))}
      </div>
      <p style={{ margin: '12px 0 0' }}>
        <Link href={path.types()} class="text-link">{ui.zukanLink} →</Link>
      </p>
    </nav>
  );
}

export function DiagnoseCta({ text }: { text: string }) {
  const { startQuiz } = useNav();
  const { ui } = useQuiz();
  return (
    <div class="cta">
      <p>{text}</p>
      <button type="button" class="btn btn-primary" onClick={startQuiz}>
        {ui.ctaButton}
      </button>
    </div>
  );
}

/** 訪問者向けのタイプ紹介ページ */
export function TypeDetail({ type }: { type: TypeDef }) {
  const { ui } = useQuiz();
  useEffect(() => track('view_type', { type: type.id, me: false }), [type.id]);
  return (
    <div class="wrap">
      <DiagnoseCta text={ui.ctaTop} />
      <TypeHero type={type} me={false} />
      <TypeBody type={type} aruaru={<AruaruList type={type} />} />
      <Matches type={type} />
      <StatsBlock me={type.id} />
      <section class="panel">
        <h2 class="section-title">{ui.shareTitle}</h2>
        <ShareButtons type={type} percents={null} />
      </section>
      <AffiliateSlot type={type} />
      <AdSlot slot="result" />
      <OtherTypes type={type} />
      <DiagnoseCta text={ui.ctaBottom} />
    </div>
  );
}
