import { useEffect, useRef, useState } from 'preact/hooks';
import type { TypeDef } from '../quizzes/types';
import { quizPrefix } from '../quizzes/paths';
import { pairOf } from '../lib/pair';
import { t } from '../lib/i18n';
import { track } from '../lib/analytics';
import { siteRoot } from '../lib/share';
import { BASE, SITE_URL } from '../lib/config';
import { CARD_SIZE, cardText, drawPairCard, ensureFonts, loadImage } from '../lib/card';
import { animalUrl } from '../data/animals';
import { Animal } from './Animal';
import { Link } from './Link';
import { ShareRow } from './ShareButtons';
import { AdSlot } from './AdSlot';
import { DiagnoseCta } from './TypeDetail';
import { useQuiz } from './QuizContext';

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

/** 相性ページ /pair/<a>_<b>/（a・b は正規形） */
export function Pair({ a, b }: { a: TypeDef; b: TypeDef }) {
  const { def, ui, path, elements } = useQuiz();
  const r = pairOf(a.id, b.id, def);
  const url = `${siteRoot(SITE_URL, BASE)}${quizPrefix(def)}pair/${a.id}_${b.id}/`;
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => track('view_pair', { a: a.id, b: b.id, label: r.label }), [a.id, b.id]);

  useEffect(() => {
    let alive = true;
    setReady(false);
    (async () => {
      const ctx = ref.current?.getContext('2d');
      if (!ctx) return;
      const [imageA, imageB] = await Promise.all([loadImage(animalUrl(a.twemoji)), loadImage(animalUrl(b.twemoji))]);
      await ensureFonts(cardText(a, def) + cardText(b, def) + r.label + r.activity + url);
      if (!alive) return;
      drawPairCard(ctx, a, b, r, { imageA, imageB, quiz: def, urlLabel: url.replace(/^https?:\/\//, '') });
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [a.id, b.id]);

  const download = async () => {
    const canvas = ref.current;
    if (!canvas) return;
    track('pair_card_download', { a: a.id, b: b.id });
    const blob = await toBlob(canvas);
    if (!blob) return;
    const href = URL.createObjectURL(blob);
    const el = document.createElement('a');
    el.href = href;
    el.download = `${def.filePrefix}-pair-${a.id}_${b.id}.png`;
    document.body.appendChild(el);
    el.click();
    el.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  };

  return (
    <div class="wrap">
      <section class="result-hero pair-hero">
        <div class="pair-animals">
          <Animal type={a} class="animal" />
          <span class="times" aria-hidden="true">×</span>
          <Animal type={b} class="animal" />
        </div>
        <h1>{t(ui.pairHeading, { a: a.name, b: b.name })}</h1>
        <p class="pair-percent" aria-label={`${ui.pairPercentLabel} ${r.percent}%`}>
          <span class="muted">{ui.pairPercentLabel}</span> <b data-testid="pair-percent">{r.percent}%</b>
        </p>
        <span class="catch" data-testid="pair-label">{r.label}</span>
      </section>
      <section class="panel">
        <p style={{ margin: 0 }}>{r.text}</p>
      </section>
      <section class="panel">
        <h2 class="section-title">{ui.pairActivityTitle}</h2>
        <p style={{ margin: 0 }}>{r.activity}</p>
      </section>
      <section class="panel">
        <h2 class="section-title">{ui.pairTypesTitle}</h2>
        <div class="match">
          {[a, b].map((tp, i) => (
            <Link key={`${tp.id}-${i}`} href={path.type(tp.id)}>
              <Animal type={tp} decorative />
              <span>
                <span class="label">{t(ui.mainSub, { main: elements[tp.main].name, sub: elements[tp.sub].name })}</span>
                <br />
                <span class="name">{tp.name}</span>
                <br />
                <span class="why">{tp.catch}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
      <section class="panel">
        <h2 class="section-title">{ui.shareTitle}</h2>
        <ShareRow
          text={t(ui.pairShareText, { a: a.name, b: b.name, pct: r.percent, label: r.label })}
          url={url}
          hashtag={def.hashtag}
          event="pair_share_click"
          props={{}}
          ui={ui}
        />
      </section>
      <section class="panel">
        <h2 class="section-title">{ui.pairCardTitle}</h2>
        <div class="stack">
          <canvas
            ref={ref}
            class="card-preview"
            width={CARD_SIZE.download.width}
            height={CARD_SIZE.download.height}
            role="img"
            aria-label={t(ui.pairHeading, { a: a.name, b: b.name })}
          />
          <button type="button" class="btn btn-primary btn-block" onClick={download} disabled={!ready}>
            {ui.download}
          </button>
        </div>
      </section>
      <DiagnoseCta text={ui.ctaBottom} />
      <AdSlot slot="result" />
      <p class="muted" style={{ textAlign: 'center', fontSize: '13px', margin: '20px 0 0' }}>{ui.pairNote}</p>
    </div>
  );
}
