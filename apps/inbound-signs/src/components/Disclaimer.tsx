import { ALLERGEN_CHECKED_ON, ALLERGEN_SOURCES } from '../config';

/** 8.4 のアレルゲン免責（日本語の基準文）。作成画面と印刷メニューで使う。 */
export const ALLERGEN_DISCLAIMER_JA =
  'アレルゲン表示は店舗が入力した情報です。内容の最終確認は店舗の責任で行ってください。調理場では他の食材と同じ器具を使うため、微量の混入（コンタミネーション）を完全には防げません。';

export const ALLERGEN_DISCLAIMER_EN =
  'Allergen information is entered by the restaurant, which is responsible for its final verification. Because kitchen equipment is shared, cross-contact with other ingredients cannot be completely prevented.';

export const MACHINE_NOTE_JA = '翻訳はあらかじめ用意した定型文で、ネイティブスピーカーによる確認は済んでいません。';

export const LEGAL_NOTE_JA =
  '外食のメニューにアレルゲン表示の義務はありません。このツールは店舗の自主的な情報提供を補助するもので、表示内容の正しさを保証しません。';

export function AllergenDisclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div class={`disclaimer ${compact ? 'disclaimer--compact' : ''}`} role="note">
      <strong>⚠ アレルゲン表示についての免責</strong>
      <p>{ALLERGEN_DISCLAIMER_JA}</p>
      {!compact && <p>{LEGAL_NOTE_JA}</p>}
    </div>
  );
}

export function SourceNote() {
  return (
    <div class="source-note">
      <p>
        アレルゲンの品目は消費者庁の食物アレルギー表示（特定原材料 9 品目、特定原材料に準ずるもの 20 品目）に基づきます。確認日{' '}
        {ALLERGEN_CHECKED_ON}
      </p>
      <ul>
        {ALLERGEN_SOURCES.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
