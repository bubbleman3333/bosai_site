import { useQuiz } from './QuizContext';

export function ElementBars({ percents }: { percents: Record<string, number> }) {
  const { def, ui } = useQuiz();
  return (
    <div class="bars" role="list" aria-label={ui.barsAria}>
      {def.elements.map((el) => (
        <div class="bar-row" role="listitem" key={el.key}>
          <span>{el.name}</span>
          <span class="bar-track" aria-hidden="true">
            <span class="bar-fill" style={{ width: `${percents[el.key] ?? 0}%`, background: el.color, display: 'block' }} />
          </span>
          <span class="pct">{percents[el.key] ?? 0}%</span>
        </div>
      ))}
    </div>
  );
}
