import { useState } from 'preact/hooks';
import { CURRENCIES, isIsoDate, MAX_CURRENCIES, normalizeFx, RATE_MAX, RATE_MIN, type CurrencyCode, type Fx } from '../lib/fx';

interface Row {
  code: CurrencyCode;
  rate: string; // 入力途中の文字列（有効なものだけ保存する）
}

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 価格の参考換算のレート入力（自動取得はしない）。閲覧ページだけに出し、印刷物には出さない */
export function FxEditor({ fx, onChange }: { fx: Fx | null; onChange: (fx: Fx | null) => void }) {
  const [rows, setRows] = useState<Row[]>(() => (fx ? fx.rates.map((r) => ({ code: r.code, rate: String(r.yenPerUnit) })) : []));
  const [asOf, setAsOf] = useState(fx?.asOf ?? today());

  const commit = (nextRows: Row[], nextAsOf: string) => {
    setRows(nextRows);
    setAsOf(nextAsOf);
    onChange(normalizeFx({ asOf: isIsoDate(nextAsOf) ? nextAsOf : today(), rates: nextRows.map((r) => ({ code: r.code, yenPerUnit: Number(r.rate) })) }));
  };
  const unused = CURRENCIES.filter((c) => !rows.some((r) => r.code === c));
  const invalid = (r: Row) => r.rate !== '' && !(Number(r.rate) >= RATE_MIN && Number(r.rate) <= RATE_MAX);

  return (
    <details class="panel fx-editor" open={rows.length > 0}>
      <summary>
        <h2>外貨の参考額</h2>
        <span class="small">（任意）閲覧ページで円の価格の横に「≈ $6.45」のような参考額を出します</span>
      </summary>
      <p class="small">
        レートは自動では取得しません。店舗で決めたレートを入力してください（最大 {MAX_CURRENCIES} 通貨）。閲覧ページには基準日と「お支払いは日本円」の注記が必ず出ます。印刷物には出しません。
      </p>
      {rows.map((r, i) => (
        <div key={r.code} class="fx-row" data-fx={r.code}>
          <span>1</span>
          <select
            aria-label={`通貨 ${i + 1}`}
            value={r.code}
            onChange={(e) => commit(rows.map((x, j) => (j === i ? { ...x, code: e.currentTarget.value as CurrencyCode } : x)), asOf)}
          >
            {[r.code, ...unused].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <span>=</span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            min={RATE_MIN}
            max={RATE_MAX}
            aria-label={`1 ${r.code} あたりの円`}
            aria-invalid={invalid(r)}
            name={`fx-${r.code}`}
            value={r.rate}
            onInput={(e) => commit(rows.map((x, j) => (j === i ? { ...x, rate: e.currentTarget.value } : x)), asOf)}
          />
          <span>円</span>
          <button type="button" class="btn btn-small btn-danger" onClick={() => commit(rows.filter((_, j) => j !== i), asOf)} aria-label={`${r.code} を削除`}>
            削除
          </button>
          {invalid(r) && <small class="field-msg">0.0001〜100000 の数で入力してください</small>}
        </div>
      ))}
      <div class="row">
        <button
          type="button"
          class="btn btn-small"
          disabled={rows.length >= MAX_CURRENCIES || unused.length === 0}
          onClick={() => commit([...rows, { code: unused[0], rate: '' }], rows.length === 0 ? today() : asOf)}
          data-testid="add-currency"
        >
          ＋ 通貨を追加
        </button>
        {rows.length > 0 && (
          <label class="fx-date">
            <span>レートの基準日</span>
            <input type="date" name="fx-asof" value={asOf} onInput={(e) => commit(rows, e.currentTarget.value)} />
          </label>
        )}
      </div>
    </details>
  );
}
