import Dexie, { liveQuery, type EntityTable } from 'dexie';
import { useEffect, useState } from 'preact/hooks';
import { defaultHousehold, emptyCard } from './lib/backup';
import type { BackupData, FamilyCard, Household, Item } from './lib/types';

interface KV {
  key: string;
  value: unknown;
}

export interface LocalEvent {
  id?: number;
  type: 'preregister';
  plan: string;
  at: string;
}

/** 端末内（IndexedDB）にだけ保存する。サーバーには何も送らない。 */
export const db = new Dexie('bichiku') as Dexie & {
  items: EntityTable<Item, 'id'>;
  kv: EntityTable<KV, 'key'>;
  events: EntityTable<LocalEvent, 'id'>;
};

db.version(1).stores({
  items: 'id, category, expiry',
  kv: 'key',
  events: '++id, type, at',
});

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

async function getKV<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key);
  return row ? (row.value as T) : fallback;
}

export const getHousehold = () => getKV<Household>('household', defaultHousehold());
export const saveHousehold = (h: Household) => db.kv.put({ key: 'household', value: h });
export const getCard = () => getKV<FamilyCard>('card', emptyCard());
export const saveCard = (c: FamilyCard) => db.kv.put({ key: 'card', value: c });
export const getSetting = <T,>(key: string, fallback: T) => getKV<T>(`setting:${key}`, fallback);
export const saveSetting = (key: string, value: unknown) => db.kv.put({ key: `setting:${key}`, value });

export async function saveItem(item: Item) {
  await db.items.put({ ...item, updatedAt: new Date().toISOString() });
}
export const deleteItem = (id: string) => db.items.delete(id);

export async function recordPreregister(plan: string) {
  await db.events.add({ type: 'preregister', plan, at: new Date().toISOString() });
}

/** インポートは「置き換え」。既存の品目・設定は消える。 */
export async function replaceAll(data: BackupData) {
  await db.transaction('rw', db.items, db.kv, async () => {
    await db.items.clear();
    await db.items.bulkPut(data.items);
    await db.kv.put({ key: 'household', value: data.household });
    await db.kv.put({ key: 'card', value: data.card });
  });
}

export async function clearAll() {
  await db.transaction('rw', db.items, db.kv, db.events, async () => {
    await db.items.clear();
    await db.kv.clear();
    await db.events.clear();
  });
}

/** Dexie の liveQuery を Preact のフックにしたもの */
export function useLive<T>(query: () => Promise<T>, deps: unknown[], initial: T): T {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setValue, error: (e) => console.error(e) });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}
