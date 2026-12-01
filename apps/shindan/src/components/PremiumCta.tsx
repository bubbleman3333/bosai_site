import { useState } from 'preact/hooks';
import type { TypeDef } from '../quizzes/types';
import { track } from '../lib/analytics';
import { isPremiumRegistered, setPremiumRegistered } from '../lib/storage';
import { useQuiz } from './QuizContext';

export function PremiumCta({ type }: { type: TypeDef }) {
  const { ui } = useQuiz();
  const [done, setDone] = useState(isPremiumRegistered);
  return (
    <section class="premium" aria-labelledby="premium-title">
      <span class="badge">{ui.premiumBadge}</span>
      <h2 id="premium-title" style={{ marginTop: '6px' }}>{ui.premiumTitle}</h2>
      <p style={{ margin: '6px 0 14px' }}>{ui.premiumDesc}</p>
      <button
        type="button"
        class="btn btn-deep btn-block"
        disabled={done}
        onClick={() => {
          track('premium_interest', { type: type.id });
          setPremiumRegistered();
          setDone(true);
        }}
      >
        {done ? ui.premiumDone : ui.premiumButton}
      </button>
      <p class="muted" style={{ fontSize: '13px', margin: '8px 0 0' }}>
        {ui.premiumNote}
      </p>
    </section>
  );
}
