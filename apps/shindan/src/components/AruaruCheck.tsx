import type { TypeDef } from '../quizzes/types';
import { t } from '../lib/i18n';
import { useQuiz } from './QuizContext';

export const allAruaru = (type: TypeDef) => [...type.aruaru, ...type.aruaruMore];

/** 「◯◯度」: チェック数 × 20% */
export const degreePercent = (count: number, total = 5) => Math.round((count / total) * 100);

/** 本人結果のあるあるチェック（チェック状態は保存しない） */
export function AruaruCheck({ type, checked, onChange }: { type: TypeDef; checked: boolean[]; onChange: (c: boolean[]) => void }) {
  const { ui } = useQuiz();
  const items = allAruaru(type);
  const count = checked.filter(Boolean).length;
  return (
    <section class="panel" aria-labelledby="aruaru-title">
      <h2 class="section-title" id="aruaru-title">{ui.aruaruTitle}</h2>
      <p class="muted" style={{ margin: '0 0 8px', fontSize: '14px' }}>{ui.aruaruCheckLead}</p>
      <ul class="reset aruaru-check">
        {items.map((a, i) => (
          <li key={a}>
            <label>
              <input
                type="checkbox"
                checked={!!checked[i]}
                onChange={(e) => {
                  const next = items.map((_, j) => (j === i ? (e.currentTarget as HTMLInputElement).checked : !!checked[j]));
                  onChange(next);
                }}
              />
              <span>{a}</span>
            </label>
          </li>
        ))}
      </ul>
      <p class="degree" aria-live="polite" data-testid="degree">
        {count === 0 ? ui.degreeZero : t(ui.degree, { name: type.name, pct: degreePercent(count, items.length) })}
      </p>
    </section>
  );
}

/** 訪問者向け: チェックなしで 5 個 */
export function AruaruList({ type }: { type: TypeDef }) {
  const { ui } = useQuiz();
  return (
    <section class="panel">
      <h2 class="section-title">{ui.aruaruTitle}</h2>
      <ul class="reset aruaru">
        {allAruaru(type).map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
    </section>
  );
}
