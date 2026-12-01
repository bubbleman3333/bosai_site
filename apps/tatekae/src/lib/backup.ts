/** 全グループのバックアップ（JSON）と復元。復元は共有と同じ検査（unpack）を通す */
import { pack, unpack } from './share.ts';
import type { Group } from './types.ts';

export const BACKUP_APP = 'tatekae-backup';

export function backupJson(groups: Group[], now = new Date()): string {
  return JSON.stringify({ app: BACKUP_APP, v: 1, exportedAt: now.toISOString(), groups: groups.map(pack) }, null, 0);
}

export function parseBackup(text: string, now = Date.now()): Group[] {
  let data: { app?: unknown; v?: unknown; groups?: unknown };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('バックアップファイルを読みこめませんでした（JSON ではありません）');
  }
  if (!data || data.app !== BACKUP_APP || data.v !== 1 || !Array.isArray(data.groups)) {
    throw new Error('Tatekae のバックアップファイルではありません');
  }
  if (data.groups.length > 200) throw new Error('グループが多すぎます');
  return data.groups.map((p) => unpack(p, now));
}

/** 復元: 同じ ID は置きかえ、新しいものは上限まで追加。追加できなかった数も返す */
export function mergeBackup(current: Group[], incoming: Group[], limit: number): { groups: Group[]; replaced: number; added: number; skipped: number } {
  let groups = current.slice();
  let replaced = 0;
  let added = 0;
  let skipped = 0;
  for (const g of incoming) {
    const i = groups.findIndex((x) => x.id === g.id);
    if (i >= 0) {
      groups[i] = { ...g, createdAt: groups[i].createdAt };
      replaced++;
    } else if (groups.length < limit) {
      groups = [...groups, g];
      added++;
    } else skipped++;
  }
  return { groups, replaced, added, skipped };
}
