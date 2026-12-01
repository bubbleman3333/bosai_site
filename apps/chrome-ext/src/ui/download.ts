import { csvFileName, historyToCsv } from '../core/csv';
import type { HistoryEntry, PlatformConfig } from '../core/types';

/** downloads 権限を使わず Blob + <a download> で保存する */
export function downloadHistoryCsv(history: HistoryEntry[], platforms: PlatformConfig[]): void {
  const blob = new Blob([historyToCsv(history, platforms)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = csvFileName(new Date());
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
