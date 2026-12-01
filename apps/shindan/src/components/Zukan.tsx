import { useEffect, useState } from 'preact/hooks';
import { track } from '../lib/analytics';
import { t } from '../lib/i18n';
import { Animal } from './Animal';
import { Link } from './Link';
import { AdSlot } from './AdSlot';
import { DiagnoseCta } from './TypeDetail';
import { useQuiz } from './QuizContext';
import { StatsBlock } from './StatsBlock';

/** いきもの図鑑（メイン成分で絞りこみ） */
export function Zukan() {
  const { def, ui, elements, path } = useQuiz();
  const [filter, setFilter] = useState<string>('all');
  useEffect(() => track('view_zukan'), []);
  const list = def.types.filter((tp) => filter === 'all' || tp.main === filter);
  const chips = [{ key: 'all', name: ui.filterAll, color: '' }, ...def.elements];
  return (
    <div class="wrap">
      <section class="result-hero">
        <p class="you">{def.title}</p>
        <h1>{ui.zukanTitle}</h1>
        <p class="muted" style={{ margin: '8px 0 0' }}>{ui.zukanLead}</p>
      </section>
      <div class="chips" role="group" aria-label={ui.filterAria} style={{ marginTop: '16px', justifyContent: 'center' }}>
        {chips.map((c) => (
          <button
            type="button"
            key={c.key}
            class="chip"
            aria-pressed={filter === c.key}
            onClick={() => setFilter(c.key)}
          >
            {c.color && <span class="dot" style={{ background: c.color }} aria-hidden="true" />}
            {c.name}
          </button>
        ))}
      </div>
      <ul class="reset zukan-list" aria-live="polite">
        {list.map((tp) => (
          <li key={tp.id}>
            <Link href={path.type(tp.id)}>
              <Animal type={tp} decorative />
              <span>
                <span class="name">{tp.name}</span>
                <span class="catch-line">{tp.catch}</span>
                <span class="meta-line">
                  <span class="mini-dots" aria-hidden="true">
                    <span class="dot" style={{ background: elements[tp.main].color }} />
                    <span class="dot" style={{ background: elements[tp.sub].color }} />
                  </span>
                  {t(ui.mainSub, { main: elements[tp.main].name, sub: elements[tp.sub].name })}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <StatsBlock />
      <AdSlot slot="result" />
      <DiagnoseCta text={ui.ctaBottom} />
    </div>
  );
}
