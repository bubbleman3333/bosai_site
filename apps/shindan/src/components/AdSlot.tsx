import { useQuiz } from './QuizContext';

export function AdSlot({ slot }: { slot: 'top' | 'result' }) {
  const { ui } = useQuiz();
  return (
    <aside class="slot" data-ad-slot={slot} aria-label={ui.adLabel}>
      <span class="slot-label">{ui.adLabel}</span>
      <div class="ad-box">{ui.adPlaceholder}</div>
    </aside>
  );
}
