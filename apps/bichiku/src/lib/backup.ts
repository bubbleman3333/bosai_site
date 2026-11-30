import { CATEGORIES } from './categories';
import { isValidDate } from './expiry';
import { normalizeHousehold } from './recommend';
import type { BackupData, FamilyCard, FamilyMember, Household, Item } from './types';

export const emptyCard = (): FamilyCard => ({
  householdName: '',
  address: '',
  members: [{ name: '', relation: '', phone: '', medical: '' }],
  meetingPlace1: '',
  meetingPlace2: '',
  shelterName: '',
  shelterAddress: '',
  relayContact: '',
  doctor: '',
  memo: '',
});

export const defaultHousehold = (): Household => ({ adults: 2, children: 0, infants: 0, elderly: 0, pets: 0, days: 7 });

export function makeBackup(household: Household, items: Item[], card: FamilyCard, now = new Date()): BackupData {
  return { app: 'bichiku', version: 1, exportedAt: now.toISOString(), household, items, card };
}

const str = (v: unknown, max = 500): string => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
const categoryIds = new Set(CATEGORIES.map((c) => c.id));

function parseItem(raw: unknown, idx: number): Item {
  if (!raw || typeof raw !== 'object') throw new Error(`items[${idx}] が不正です`);
  const r = raw as Record<string, unknown>;
  const name = str(r.name, 100).trim();
  if (!name) throw new Error(`items[${idx}] の品名がありません`);
  const category = categoryIds.has(r.category as Item['category']) ? (r.category as Item['category']) : 'other';
  const expiry = typeof r.expiry === 'string' && r.expiry ? r.expiry : null;
  if (expiry && !isValidDate(expiry)) throw new Error(`items[${idx}] の期限 ${expiry} が不正です`);
  return {
    id: str(r.id, 100) || `imp-${idx}-${Date.now().toString(36)}`,
    name,
    category,
    count: num(r.count),
    perUnit: num(r.perUnit),
    expiry,
    note: str(r.note),
    updatedAt: str(r.updatedAt, 40) || new Date().toISOString(),
  };
}

function parseCard(raw: unknown): FamilyCard {
  const base = emptyCard();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const members: FamilyMember[] = Array.isArray(r.members)
    ? r.members.slice(0, 20).map((m) => {
        const o = (m ?? {}) as Record<string, unknown>;
        return { name: str(o.name, 50), relation: str(o.relation, 30), phone: str(o.phone, 30), medical: str(o.medical, 200) };
      })
    : base.members;
  return {
    householdName: str(r.householdName, 100),
    address: str(r.address, 200),
    members: members.length ? members : base.members,
    meetingPlace1: str(r.meetingPlace1, 200),
    meetingPlace2: str(r.meetingPlace2, 200),
    shelterName: str(r.shelterName, 200),
    shelterAddress: str(r.shelterAddress, 200),
    relayContact: str(r.relayContact, 200),
    doctor: str(r.doctor, 200),
    memo: str(r.memo, 1000),
  };
}

/** JSON 文字列を検証して BackupData に直す。不正なら日本語のメッセージで例外を投げる。 */
export function parseBackup(text: string): BackupData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('JSON として読み込めませんでした');
  }
  if (!raw || typeof raw !== 'object') throw new Error('バックアップの形式が不正です');
  const r = raw as Record<string, unknown>;
  if (r.app !== 'bichiku') throw new Error('このアプリのバックアップファイルではありません');
  if (r.version !== 1) throw new Error(`対応していないバージョンです: ${String(r.version)}`);
  if (!Array.isArray(r.items)) throw new Error('items がありません');
  const items = r.items.map(parseItem);
  const ids = new Set<string>();
  for (const i of items) {
    if (ids.has(i.id)) i.id = `${i.id}-${ids.size}`;
    ids.add(i.id);
  }
  return {
    app: 'bichiku',
    version: 1,
    exportedAt: str(r.exportedAt, 40),
    household: normalizeHousehold((r.household ?? {}) as Partial<Household>),
    items,
    card: parseCard(r.card),
  };
}
