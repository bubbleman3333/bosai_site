import { BASIS, CHECKED_ON } from '../core/config.ts';

const STATUS = { confirmed: '公表資料の値', general: '一般的な目安', check: '改定あり・要確認' } as const;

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
      <p>税額・保険料は年度で変わることがあります。このツールの金額は目安で、最新・正確な額は総務省・都道府県・市区町村・国土交通省などの公式の案内や、納税通知書・見積もりで確かめてください。入力した内容は外部に送信しません。</p>
    </details>
  );
}
