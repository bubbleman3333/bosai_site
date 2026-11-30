import { useEffect } from 'preact/hooks';
import { track } from '../lib/analytics';
import { Animal } from './Animal';
import { AdSlot } from './AdSlot';
import { Link } from './Link';
import { useQuiz } from './QuizContext';

export function Top({ onStart }: { onStart: () => void }) {
  const { def, ui, path } = useQuiz();
  useEffect(() => track('view_top'), []);
  return (
    <>
      <section class="hero">
        <span class="kicker">{def.meta}</span>
        <h1>{def.title}</h1>
        <p class="lead">{def.tagline}</p>
        <div class="hero-animals" aria-hidden="true">
          {def.types.slice(0, 6).map((t) => (
            <Animal key={t.id} type={t} decorative />
          ))}
        </div>
        <button type="button" class="btn btn-primary" style={{ minWidth: '240px', fontSize: '20px' }} onClick={onStart}>
          {ui.startButton}
        </button>
        <p class="meta">#{def.hashtag}</p>
      </section>
      <div class="wrap">
        <section class="panel">
          <h2 class="section-title">{ui.elementsTitle}</h2>
          <p style={{ marginTop: 0 }}>
            {ui.elementsLeadBefore}<b>{ui.elementsLeadBold}</b>{ui.elementsLeadAfter}
          </p>
          <ul class="reset elements-legend">
            {def.elements.map((el) => (
              <li key={el.key}>
                <b>
                  <span class="dot" style={{ background: el.color }} />
                  {el.name}
                </b>
                <span class="muted">{el.meaning}</span>
              </li>
            ))}
          </ul>
        </section>

        <section class="panel">
          <h2 class="section-title">{ui.allTypesTitle}</h2>
          <ul class="reset type-grid">
            {def.types.map((t) => (
              <li key={t.id} style={{ listStyle: 'none' }}>
                <Link href={path.type(t.id)}>
                  <Animal type={t} decorative />
                  <span>{t.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div style={{ marginTop: '24px' }}>
          <button type="button" class="btn btn-primary btn-block" onClick={onStart}>
            {ui.startButton}
          </button>
        </div>

        <AdSlot slot="top" />
      </div>
    </>
  );
}
