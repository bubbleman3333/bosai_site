import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { shuffle } from '../lib/shuffle';
import { track } from '../lib/analytics';
import { t } from '../lib/i18n';
import { useQuiz } from './QuizContext';

export interface QuizProps {
  onComplete: (answers: string[]) => void;
  onExit?: () => void;
  /** 選択肢シャッフル用の乱数（テストで固定できる） */
  rand?: () => number;
}

export function Quiz({ onComplete, onExit, rand = Math.random }: QuizProps) {
  const { def, ui } = useQuiz();
  const questions = def.questions;
  // 並びは質問画面を開いたときに 1 回だけ決める
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const orders = useMemo(() => questions.map((q) => shuffle(q.choices, rand)), []);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const container = useRef<HTMLDivElement>(null);
  const total = questions.length;
  const q = questions[index];

  useEffect(() => {
    // 次の質問の最初の選択肢へフォーカス（キーボードだけで回答できるように）
    container.current?.querySelector<HTMLButtonElement>('.choice')?.focus({ preventScroll: true });
  }, [index]);

  const choose = (el: string) => {
    const next = [...answers.slice(0, index), el];
    track('quiz_answer', { q: q.no, el });
    if (next.length === total) {
      onComplete(next);
      return;
    }
    setAnswers(next);
    setIndex(index + 1);
  };

  const back = () => {
    if (index === 0) {
      onExit?.();
      return;
    }
    setIndex(index - 1);
  };

  return (
    <div class="wrap quiz" ref={container}>
      <div class="progress">
        <span class="progress-track" aria-hidden="true">
          <span class="progress-fill" style={{ width: `${((index + 1) / total) * 100}%`, display: 'block' }} />
        </span>
        <span aria-label={t(ui.progressAria, { total, n: index + 1 })} data-testid="progress">
          {index + 1}/{total}
        </span>
      </div>
      <section class="q-card q-anim" key={index} aria-labelledby="q-text">
        <span class="q-no">Q{q.no}</span>
        <h1 class="q-text" id="q-text">{q.text}</h1>
        <div class="choices" role="group" aria-labelledby="q-text">
          {orders[index].map((c) => (
            <button
              type="button"
              class="choice"
              key={c.el}
              aria-pressed={answers[index] === c.el}
              onClick={() => choose(c.el)}
            >
              {c.text}
            </button>
          ))}
        </div>
      </section>
      <button type="button" class="quiz-back" onClick={back}>
        {index === 0 ? ui.backToTop : ui.back}
      </button>
    </div>
  );
}
