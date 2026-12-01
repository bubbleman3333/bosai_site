import type { Row } from '../core/types.ts';
import { MonthSelect, YearInput } from './ui.tsx';

/**
 * 学歴・職歴・免許の行の編集。年（和暦でも入力可）・月・内容、上下の移動、削除。
 * キーボード: 内容の欄で Enter → 下に行を足す、Alt+↑↓ → 行を移動。
 */
export function RowsEditor(p: {
  rows: Row[];
  onChange: (rows: Row[]) => void;
  field: 'edu' | 'work' | 'licenses';
  label: string;
  placeholder: string;
  quick?: { label: string; text: string }[];
  max?: number;
}) {
  const set = (i: number, patch: Partial<Row>) => p.onChange(p.rows.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const focusRow = (i: number) => requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-field="${p.field}.${i}"]`)?.focus());
  const add = (at = p.rows.length, text = '') => {
    if (p.rows.length >= (p.max ?? 40)) return;
    const prev = p.rows[at - 1];
    const next = [...p.rows];
    // 年は前の行と同じことが多いので引き継ぐ（「現在に至る」は年月を書かない）
    next.splice(at, 0, { y: text === '現在に至る' ? 0 : (prev?.y ?? 0), m: 0, text });
    p.onChange(next);
    focusRow(at);
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= p.rows.length) return;
    const next = [...p.rows];
    [next[i], next[j]] = [next[j], next[i]];
    p.onChange(next);
    focusRow(j);
  };
  const del = (i: number) => {
    p.onChange(p.rows.filter((_, j) => j !== i));
    if (p.rows.length > 1) focusRow(Math.max(0, i - 1));
  };
  return (
    <div class="rows" data-testid={`rows-${p.field}`} data-field={p.field} tabIndex={-1}>
      {p.rows.length === 0 && <p class="rows-empty">まだ行がありません。</p>}
      <ol class="rows-list">
        {p.rows.map((x, i) => (
          <li class="row-ed" key={i}>
            <span class="row-no" aria-hidden="true">
              {i + 1}
            </span>
            <YearInput value={x.y} month={x.m} onChange={(y) => set(i, { y })} label={`${p.label} ${i + 1} 行目の年`} field={`${p.field}.${i}.y`} />
            <MonthSelect value={x.m} onChange={(m) => set(i, { m })} label={`${p.label} ${i + 1} 行目の月`} field={`${p.field}.${i}.m`} />
            <input
              type="text"
              class="row-text"
              value={x.text}
              placeholder={p.placeholder}
              aria-label={`${p.label} ${i + 1} 行目の内容`}
              data-field={`${p.field}.${i}`}
              maxLength={300}
              onInput={(e) => set(i, { text: e.currentTarget.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.isComposing) {
                  e.preventDefault();
                  add(i + 1);
                } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                  e.preventDefault();
                  move(i, e.key === 'ArrowUp' ? -1 : 1);
                }
              }}
            />
            <span class="row-btns">
              <button type="button" class="mini" aria-label={`${i + 1} 行目を上へ`} disabled={i === 0} onClick={() => move(i, -1)}>
                ↑
              </button>
              <button type="button" class="mini" aria-label={`${i + 1} 行目を下へ`} disabled={i === p.rows.length - 1} onClick={() => move(i, 1)}>
                ↓
              </button>
              <button type="button" class="mini del" aria-label={`${i + 1} 行目を削除`} onClick={() => del(i)}>
                ×
              </button>
            </span>
          </li>
        ))}
      </ol>
      <div class="rows-add">
        <button type="button" class="btn" data-testid={`add-${p.field}`} onClick={() => add()} disabled={p.rows.length >= (p.max ?? 40)}>
          ＋ 行を追加
        </button>
        {p.quick?.map((q) => (
          <button type="button" class="btn ghost" key={q.label} onClick={() => add(p.rows.length, q.text)}>
            ＋ {q.label}
          </button>
        ))}
      </div>
    </div>
  );
}
