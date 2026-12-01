import { formatQ } from '../core/format.ts';
import { toCsv } from '../core/state.ts';
import { TABLE_MAX_ROWS, buildTable } from '../core/table.ts';
import { CATEGORIES, categoryById, unitById } from '../core/units.ts';
import type { Ctx } from './ctx.ts';
import { NumField, download } from './ui.tsx';

export function TableView({ ctx }: { ctx: Ctx }) {
  const t = ctx.state.table;
  const cat = categoryById(t.c) ?? CATEGORIES[0];
  const fu = unitById(cat, t.f) ?? cat.units[0];
  const tu = unitById(cat, t.t) ?? cat.units[1];
  const res = buildTable(fu, tu, t.start, t.end, t.step);
  const plain = { ...ctx.fmt, group: false };

  const csv = () => {
    if (!res.ok) return;
    const rows = [[`${fu.name}（${fu.sym}）`, `${tu.name}（${tu.sym}）`], ...res.rows.map((r) => [formatQ(r.x, plain).plain, r.y ? formatQ(r.y, plain).plain : ''])];
    download(`hakaru-${fu.id}-${tu.id}.csv`, toCsv(rows));
    ctx.toast('CSV を保存しました');
  };

  return (
    <div class="tablev">
      <div class="table-in">
        <p class="field">
          <label for="tc">分類</label>
          <select id="tc" value={cat.id} onChange={(e) => {
            const c = categoryById((e.currentTarget as HTMLSelectElement).value)!;
            ctx.patch('table', { c: c.id, f: c.from, t: c.to });
          }}>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </p>
        <p class="field">
          <label for="tf">もとの単位</label>
          <select id="tf" value={fu.id} onChange={(e) => ctx.patch('table', { f: (e.currentTarget as HTMLSelectElement).value })}>
            {cat.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}（{u.sym}）
              </option>
            ))}
          </select>
        </p>
        <p class="field">
          <label for="tt">換算先の単位</label>
          <select id="tt" value={tu.id} onChange={(e) => ctx.patch('table', { t: (e.currentTarget as HTMLSelectElement).value })}>
            {cat.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}（{u.sym}）
              </option>
            ))}
          </select>
        </p>
        <NumField id="t-start" label="はじめ" value={t.start} onInput={(v) => ctx.patch('table', { start: v })} fmt={ctx.fmt} suffix={fu.sym} />
        <NumField id="t-end" label="おわり" value={t.end} onInput={(v) => ctx.patch('table', { end: v })} fmt={ctx.fmt} suffix={fu.sym} />
        <NumField id="t-step" label="刻み" value={t.step} onInput={(v) => ctx.patch('table', { step: v })} fmt={ctx.fmt} suffix={fu.sym} />
      </div>
      <div class="card-actions no-print">
        <button type="button" class="btn" onClick={() => window.print()} disabled={!res.ok}>
          印刷
        </button>
        <button type="button" class="btn ghost" onClick={csv} disabled={!res.ok}>
          CSV を保存
        </button>
        <button type="button" class="btn ghost" onClick={() => ctx.patch('table', { f: tu.id, t: fu.id })}>
          向きを入れかえる
        </button>
        <button type="button" class="btn ghost" onClick={ctx.copyUrl}>
          URL をコピー
        </button>
      </div>
      {!res.ok && (
        <p class="notice warn" role="alert" data-testid="table-err">
          {res.reason === 'too-many'
            ? `行が多すぎます（${res.count} 行）。${TABLE_MAX_ROWS} 行以内になるよう、刻みを大きくするか範囲をせまくしてください。`
            : res.reason === 'step'
              ? '刻みは 0 より大きい数にしてください。'
              : `「${res.field === 'start' ? 'はじめ' : res.field === 'end' ? 'おわり' : '刻み'}」が数として読めません。`}
        </p>
      )}
      {res.ok && (
        <div class="table-wrap print-area" role="region" aria-labelledby="conv-table-cap" tabindex={0}>
          <table class="data-table conv-table" data-testid="conv-table">
            <caption id="conv-table-cap">
              {cat.name}の換算表（{fu.name} → {tu.name}・{res.rows.length} 行）
            </caption>
            <thead>
              <tr>
                <th scope="col">
                  {fu.name}（{fu.sym}）
                </th>
                <th scope="col">
                  {tu.name}（{tu.sym}）
                </th>
              </tr>
            </thead>
            <tbody>
              {res.rows.map((r, i) => {
                const y = r.y ? formatQ(r.y, ctx.fmt) : null;
                return (
                  <tr key={i}>
                    <th scope="row">{formatQ(r.x, ctx.fmt).text}</th>
                    <td class="num">{y ? `${y.exact ? '' : '≈ '}${y.text}` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
