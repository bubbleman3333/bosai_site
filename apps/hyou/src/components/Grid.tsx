import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { colLetter, type Table } from '../lib/table.ts';

/** 1 行の高さ（px）。CSS の .grid td の高さと同じ */
export const ROW_H = 32;
const OVERSCAN = 12;

type Props = {
  table: Table;
  selCol: string | null;
  onSelectCol: (name: string) => void;
  onEdit: (row: number, col: string, value: string) => void;
  /** 強調する行（差分の結果などで色を付ける列の名前） */
  statusCol?: string;
};

/** 表示幅のめやす（全角は 2）。先頭の行から列の幅を決めて固定する（スクロールで幅が揺れないように） */
function textWidth(s: string): number {
  let w = 0;
  for (const ch of s.slice(0, 60)) w += /[\u0000-\u00ff\uff61-\uff9f]/.test(ch) ? 1.25 : 2;
  return w;
}
export function colWidths(t: Table): number[] {
  return t.headers.map((h, c) => {
    let w = textWidth(h) + 3;
    const n = Math.min(t.rows.length, 300);
    for (let r = 0; r < n; r++) w = Math.max(w, textWidth(t.rows[r][c] ?? ''));
    return Math.max(64, Math.min(320, Math.round(w * 7.6 + 24)));
  });
}

const show = (v: string) => (v.length > 300 ? v.slice(0, 300) + '…' : v).replace(/\r\n|\r|\n/g, ' ⏎ ');

/** 表のプレビュー。見えている行だけを描く（数十万行でも軽い）。セルはダブルクリックで編集 */
export function Grid({ table, selCol, onSelectCol, onEdit, statusCol }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [height, setHeight] = useState(560);
  const [edit, setEdit] = useState<{ row: number; col: number; value: string } | null>(null);
  const total = table.rows.length;

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => setHeight(el.clientHeight)) : null;
    ro?.observe(el);
    setHeight(el.clientHeight);
    return () => ro?.disconnect();
  }, []);

  // 行の数が大きく減ったら先頭へ
  useEffect(() => {
    if (wrap.current && top > total * ROW_H) {
      wrap.current.scrollTop = 0;
      setTop(0);
    }
  }, [total]);

  const start = Math.max(0, Math.floor(top / ROW_H) - OVERSCAN);
  const end = Math.min(total, Math.ceil((top + height) / ROW_H) + OVERSCAN);
  const widths = useMemo(() => colWidths(table), [table]);
  const stIdx = statusCol ? table.headers.indexOf(statusCol) : -1;

  const commit = () => {
    if (!edit) return;
    const name = table.headers[edit.col];
    if ((table.rows[edit.row]?.[edit.col] ?? '') !== edit.value) onEdit(edit.row, name, edit.value);
    setEdit(null);
  };

  const rows = [];
  for (let r = start; r < end; r++) {
    const row = table.rows[r];
    const st = stIdx >= 0 ? row[stIdx] : '';
    rows.push(
      <tr key={r} data-st={st || undefined} aria-rowindex={r + 2}>
        <th scope="row" class="rn">
          {r + 1}
        </th>
        {table.headers.map((h, c) => {
          const v = row[c] ?? '';
          if (edit && edit.row === r && edit.col === c)
            return (
              <td key={c} class="editing">
                <input
                  class="cell-input"
                  aria-label={`${r + 1} 行目「${h}」を編集`}
                  value={edit.value}
                  autoFocus
                  onInput={(e) => setEdit({ ...edit, value: (e.target as HTMLInputElement).value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commit();
                    if (e.key === 'Escape') setEdit(null);
                  }}
                  onBlur={commit}
                />
              </td>
            );
          return (
            <td key={c} class={selCol === h ? 'sel' : undefined} title={v.length > 20 ? v.slice(0, 1000) : undefined} onDblClick={() => setEdit({ row: r, col: c, value: v })}>
              {show(v)}
            </td>
          );
        })}
      </tr>,
    );
  }

  return (
    <div
      class="grid-wrap"
      ref={wrap}
      role="region"
      aria-label={`表のプレビュー（${total} 行 × ${table.headers.length} 列）`}
      tabIndex={0}
      data-testid="grid"
      onScroll={(e) => setTop((e.target as HTMLDivElement).scrollTop)}
    >
      <table class="grid" aria-rowcount={total + 1} aria-colcount={table.headers.length + 1} style={{ width: `${widths.reduce((a, b) => a + b, 56)}px` }}>
        <colgroup>
          <col style={{ width: '56px' }} />
          {widths.map((w, i) => (
            <col key={i} style={{ width: `${w}px` }} />
          ))}
        </colgroup>
        <thead>
          <tr aria-rowindex={1}>
            <th scope="col" class="rn corner">
              <span class="sr-only">行番号</span>
            </th>
            {table.headers.map((h, c) => (
              <th key={h} scope="col" class={selCol === h ? 'sel' : undefined}>
                <button type="button" class="col-btn" aria-pressed={selCol === h} onClick={() => onSelectCol(h)} title={`「${h}」を選ぶ`}>
                  <span class="col-letter" aria-hidden="true">
                    {colLetter(c)}
                  </span>
                  <span class="col-name">{h}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {start > 0 && (
            <tr aria-hidden="true" class="spacer">
              <td colSpan={table.headers.length + 1} style={{ height: `${start * ROW_H}px` }} />
            </tr>
          )}
          {rows}
          {end < total && (
            <tr aria-hidden="true" class="spacer">
              <td colSpan={table.headers.length + 1} style={{ height: `${(total - end) * ROW_H}px` }} />
            </tr>
          )}
        </tbody>
      </table>
      {total === 0 && <p class="grid-empty">行がありません（見出しだけの表です）</p>}
    </div>
  );
}
