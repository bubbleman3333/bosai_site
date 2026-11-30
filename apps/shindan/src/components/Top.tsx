import { useEffect } from 'preact/hooks';
import { track } from '../lib/analytics';
import { t } from '../lib/i18n';
import { Animal } from './Animal';
import { AdSlot } from './AdSlot';
import { Link } from './Link';
import { useQuiz } from './QuizContext';
import { loadHistory, type HistoryEntry } from '../lib/history';

export function Top({ onStart, onViewLast, withId }: { onStart: () => void; onViewLast?: (h: HistoryEntry) => void; withId?: string | null }) {
  const { def, ui, path, storageKey, typeMap } = useQuiz();
  const last = loadHistory(storageKey('history')).at(-1);
  const lastType = last ? typeMap[last.typeId] : undefined;
  useEffect(() => track('view_top'), []);
  return (
    <>
      {withId && typeMap[withId] && (
        <div class="invite-banner" role="status" data-testid="invite-banner">
          <Animal type={typeMap[withId]} decorative />
          <span>{t(ui.inviteBanner, { name: typeMap[withId].name })}</span>
        </div>
      )}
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
        {last && lastType && (
          <p class="last-result" data-testid="last-result">
            {ui.lastResult}: <b>{lastType.name}</b>
            {onViewLast && (
              <a
                class="text-link"
                href={path.type(lastType.id) + '?me=1'}
                onClick={(e) => {
                  e.preventDefault();
                  onViewLast(last);
                }}
              >
                {ui.viewResult} →
              </a>
            )}
          </p>
        )}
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
          <p style={{ margin: '14px 0 0', textAlign: 'center' }}>
            <Link href={path.types()} class="text-link">{ui.zukanLink} →</Link>
          </p>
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
