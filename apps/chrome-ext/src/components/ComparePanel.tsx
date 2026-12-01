import { formatYen, type CompareRow } from '../core/calc';

interface Props {
  rows: CompareRow[] | null;
}

export function ComparePanel({ rows }: Props) {
  return (
    <section class="panel" aria-label="出品先の比較">
      <table class="compare" data-testid="compare-table">
        <thead>
          <tr>
            <th scope="col">出品先</th>
            <th scope="col">手数料</th>
            <th scope="col">手取り</th>
            <th scope="col">利益</th>
          </tr>
        </thead>
        <tbody>
          {(rows ?? []).map((r) => (
            <tr key={r.platform.id} data-testid="compare-row" class={r.best ? 'is-best' : ''}>
              <th scope="row">
                {r.platform.name}
                {r.best && (
                  <>
                    {' '}
                    <span class="stamp" data-testid="best-badge">いちばんお得</span>
                  </>
                )}
              </th>
              <td class="num">{formatYen(r.result.fee)}</td>
              <td class="num strong">{formatYen(r.result.payout)}</td>
              <td class={`num ${r.result.isLoss ? 'profit-neg' : 'profit-pos'}`}>
                {r.result.isLoss ? '赤字 ' : ''}
                {formatYen(r.result.profit)}
              </td>
            </tr>
          ))}
          {!rows && (
            <tr>
              <td colSpan={4} class="muted small">販売価格を入れると 3 サービスを並べて比べます。</td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}
