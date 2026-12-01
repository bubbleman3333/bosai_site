// データのバックアップ（JSON ファイル）の書き出し・読み込み
import { normalizeState, type AppState } from './state';

export const APP_ID = 'inbound-signs';
export const MAX_BACKUP_BYTES = 1_000_000;

export type ImportResult = { ok: true; state: AppState } | { ok: false; reason: 'too-large' | 'not-json' | 'wrong-app' | 'unknown-schema' };

export const IMPORT_ERROR: Record<Exclude<ImportResult, { ok: true }>['reason'], string> = {
  'too-large': 'ファイルが大きすぎます（1MB まで）。',
  'not-json': 'ファイルを読み取れませんでした（JSON 形式ではありません）。',
  'wrong-app': 'このアプリのバックアップファイルではありません。',
  'unknown-schema': '対応していない形式のバックアップです（新しい版のアプリで作られた可能性があります）。',
};

export function exportState(state: AppState, now: Date): string {
  return JSON.stringify({ app: APP_ID, schema: 2, exportedAt: now.toISOString(), state }, null, 2);
}

export function backupFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `inbound-signs-backup-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}.json`;
}

export function importState(text: string): ImportResult {
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) return { ok: false, reason: 'too-large' };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-json' };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { ok: false, reason: 'wrong-app' };
  const o = data as Record<string, unknown>;
  if (o.app !== APP_ID) return { ok: false, reason: 'wrong-app' };
  if (o.schema !== 2) return { ok: false, reason: 'unknown-schema' };
  // normalizeState は既知のフィールドだけを新しいオブジェクトに写すので、__proto__ などは持ち込まれない
  return { ok: true, state: normalizeState(o.state) };
}
