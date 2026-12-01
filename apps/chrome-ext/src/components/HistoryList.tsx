import { formatYen } from '../core/calc';
import type { HistoryEntry, PlatformConfig } from '../core/types';

interface Props {
  history: HistoryEntry[];
  platforms: PlatformConfig[];
  onRestore: (e: HistoryEntry) => void;
  onRemove: (id: string) => void;
}

export function HistoryList({ history, platforms, onRestore, onRemove }: Props) {
  if (history.length === 0) {
    return <p class="muted small history-empty">まだ履歴はありません。「履歴に保存」で残せます。</p>;
  }
  const nameOf = (id: string) => platforms.find((p) => p.id === id)?.name ?? id;
  return (
    <ul class="history" data-testid="history-list">
      {history.map((e) => (
        <li key={e.id} class="history-row" data-testid="history-row">
          <button
            type="button"
            class="history-main"
            onClick={() => onRestore(e)}
            aria-label={`${e.memo || 'メモなし'}を入力欄に復元`}
          >
            <span class="history-memo">{e.memo || <span class="muted">（メモなし）</span>}</span>
            <span class="history-meta muted small">
              {nameOf(e.platform)}・{formatYen(e.price)}
            </span>
            <span class={`history-profit num ${e.profit < 0 ? 'profit-neg' : 'profit-pos'}`}>
              {e.profit < 0 ? '赤字 ' : ''}
              {formatYen(e.profit)}
            </span>
          </button>
          <button
            type="button"
            class="icon-btn"
            aria-label={`${e.memo || 'この履歴'}を削除`}
            data-testid="history-remove"
            onClick={() => onRemove(e.id)}
          >
            ×
          </button>
        </li>
      ))}
    </ul>
  );
}
