import { formatYen } from '../core/calc';
import type { PlatformConfig } from '../core/types';

interface Props {
  rows: { platform: PlatformConfig; price: number | null }[] | null;
}

export function ReversePanel({ rows }: Props) {
  return (
    <section class="panel" aria-label="必要な販売価格">
      <table class="compare" data-testid="reverse-table">
        <thead>
          <tr>
            <th scope="col">出品先</th>
            <th scope="col">必要な販売価格</th>
          </tr>
        </thead>
        <tbody>
          {(rows ?? []).map((r) => (
            <tr key={r.platform.id} data-testid="reverse-row">
              <th scope="row">{r.platform.name}</th>
              <td class="num strong">{r.price === null ? '上限を超えます' : `${formatYen(r.price)} 以上`}</td>
            </tr>
          ))}
          {!rows && (
            <tr>
              <td colSpan={2} class="muted small">目標利益を入れると、各サービスで必要な最低価格を出します。</td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}
