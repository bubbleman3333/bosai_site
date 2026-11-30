import { useEffect } from 'preact/hooks';
import { BEST_REASON, TYPE_MAP, type ShindanType } from '../data/types';
import { ELEMENTS } from '../data/elements';
import { track } from '../lib/analytics';
import { typePath } from '../lib/route';
import { BASE } from '../lib/config';
import { Animal } from './Animal';
import { Link } from './Link';
import { useNav } from './Link';
import { ShareButtons } from './ShareButtons';
import { AffiliateSlot } from './AffiliateSlot';
import { AdSlot } from './AdSlot';

export function TypeHero({ type, me }: { type: ShindanType; me: boolean }) {
  return (
    <section class="result-hero">
      <Animal type={type} class="animal" />
      <p class="you">{me ? 'あなたの推し活タイプは…' : '推し活いきもの図鑑'}</p>
      <h1>{me ? `${type.name}` : type.name}</h1>
      <span class="catch">{type.catch}</span>
      <div
        class="type-band"
        aria-hidden="true"
        style={{ background: `linear-gradient(90deg, ${ELEMENTS[type.main].color}, ${ELEMENTS[type.sub].color})` }}
      />
      <p class="muted" style={{ margin: '6px 0 0', fontSize: '14px' }}>
        メイン「{ELEMENTS[type.main].name}」× サブ「{ELEMENTS[type.sub].name}」
      </p>
    </section>
  );
}

/** 説明・あるある・強み/注意・アドバイス */
export function TypeBody({ type }: { type: ShindanType }) {
  return (
    <>
      <section class="panel">
        <h2 class="section-title">どんな人？</h2>
        <p style={{ margin: 0 }}>{type.description}</p>
      </section>
      <section class="panel">
        <h2 class="section-title">あるある</h2>
        <ul class="reset aruaru">
          {type.aruaru.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      </section>
      <section class="panel">
        <dl class="kv" style={{ margin: 0 }}>
          <div>
            <dt>強み</dt>
            <dd>{type.strength}</dd>
          </div>
          <div>
            <dt>気をつけたいこと</dt>
            <dd>{type.caution}</dd>
          </div>
        </dl>
        <div class="advice" style={{ marginTop: '12px' }}>
          <b>アドバイス</b>
          <br />
          {type.advice}
        </div>
      </section>
    </>
  );
}

export function Matches({ type }: { type: ShindanType }) {
  const best = TYPE_MAP[type.best];
  const spark = TYPE_MAP[type.spark];
  return (
    <section class="panel">
      <h2 class="section-title">相性のいいタイプ</h2>
      <div class="match">
        <Link href={typePath(best.id, BASE)}>
          <Animal type={best} decorative />
          <span>
            <span class="label">最高の相棒</span>
            <br />
            <span class="name">{best.name}</span>
            <br />
            <span class="why">{BEST_REASON}</span>
          </span>
        </Link>
        <Link href={typePath(spark.id, BASE)}>
          <Animal type={spark} decorative />
          <span>
            <span class="label">刺激をくれる</span>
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

function DiagnoseCta({ text }: { text: string }) {
  const { startQuiz } = useNav();
  return (
    <div class="cta">
      <p>{text}</p>
      <button type="button" class="btn btn-primary" onClick={startQuiz}>
        あなたも診断する
      </button>
    </div>
  );
}

/** 訪問者向けのタイプ紹介ページ */
export function TypeDetail({ type }: { type: ShindanType }) {
  useEffect(() => track('view_type', { type: type.id, me: false }), [type.id]);
  return (
    <div class="wrap">
      <DiagnoseCta text="あなたの推し方は、どのいきもの？ 12 問・約 1 分" />
      <TypeHero type={type} me={false} />
      <TypeBody type={type} />
      <Matches type={type} />
      <section class="panel">
        <h2 class="section-title">シェアする</h2>
        <ShareButtons type={type} percents={null} />
      </section>
      <AffiliateSlot type={type} />
      <AdSlot slot="result" />
      <DiagnoseCta text="あなたはどのいきもの？" />
    </div>
  );
}
