import { ELEMENT_KEYS, ELEMENTS, type ElementKey } from '../data/elements';

export function ElementBars({ percents }: { percents: Record<ElementKey, number> }) {
  return (
    <div class="bars" role="list" aria-label="推し活の成分">
      {ELEMENT_KEYS.map((k) => (
        <div class="bar-row" role="listitem" key={k}>
          <span>{ELEMENTS[k].name}</span>
          <span class="bar-track" aria-hidden="true">
            <span class="bar-fill" style={{ width: `${percents[k]}%`, background: ELEMENTS[k].color, display: 'block' }} />
          </span>
          <span class="pct">{percents[k]}%</span>
        </div>
      ))}
    </div>
  );
}
