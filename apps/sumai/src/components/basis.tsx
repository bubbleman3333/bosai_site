import { BASIS, CHECKED_ON } from '../core/config.ts';

const STATUS = { confirmed: '確認済み', general: '一般的な目安', check: '要確認' } as const;

/** 計算の前提と出典（config.ts の内容をそのまま表示） */
export function Basis() {
  return (
    <details class="basis" id="basis">
      <summary>計算の前提と出典（{CHECKED_ON} 時点）</summary>
      <ul>
        {BASIS.map((b) => (
          <li key={b.label}>
            <p>
              <b>{b.label}</b> <span class={`st st-${b.status}`}>{STATUS[b.status]}</span>
            </p>
            <p>{b.value}</p>
            <p class="src">出典: {b.source}</p>
            {b.note && <p class="src">{b.note}</p>}
          </li>
        ))}
      </ul>
      <p>金額は円単位の整数で計算し、円未満は切り捨てています。入力した内容は外部に送信しません。</p>
    </details>
  );
}
