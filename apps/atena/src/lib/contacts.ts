/** 郵便番号・敬称・連名・氏名の行など、住所録まわりの純粋な関数 */
import { FIELDS, emptyContact, type Contact, type Honorific } from './types.ts';
import { toCsv } from './csv.ts';

/** 全角の数字・ハイフンを半角に（住所や郵便番号の入力ゆれ） */
export const toHalfDigits = (s: string) =>
  s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[‐－―ー−‑–—]/g, '-');

/** 郵便番号をそろえる（〒・空白を外し、7 桁なら 123-4567 の形に。それ以外はそのまま返す） */
export function normalizeZip(raw: string): string {
  const s = toHalfDigits(raw).replace(/[〒\s]/g, '');
  const d = s.replace(/-/g, '');
  if (/^\d{7}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return s;
}

export type ZipCheck = 'ok' | 'empty' | 'short' | 'invalid';
/** 郵便番号の書式チェック（実在するかは調べない。外部に通信しないため） */
export function checkZip(raw: string): ZipCheck {
  const s = toHalfDigits(raw).replace(/[〒\s]/g, '');
  if (!s) return 'empty';
  if (/^\d{3}-?\d{4}$/.test(s)) return 'ok';
  if (/^\d{3}(-?\d{0,3})?$/.test(s)) return 'short';
  return 'invalid';
}
export const ZIP_MESSAGE: Record<ZipCheck, string> = { ok: '', empty: '', short: '郵便番号は 7 桁です（例: 100-0001）', invalid: '郵便番号は数字 7 桁で入れてください（例: 100-0001）' };

/** 7 桁の数字（郵便番号枠に入れる） */
export const zipDigits = (zip: string) => {
  const d = toHalfDigits(zip).replace(/\D/g, '');
  return d.length === 7 ? d.split('') : [];
};

export type NameLine = { sur: string; given: string; honorific: string };

/** 氏名を姓と名に分ける（空白で区切る。無ければ全体を名として扱う） */
export function splitName(name: string): { sur: string; given: string } {
  const t = name.trim();
  const m = t.match(/^(\S+)[\s　]+(.+)$/);
  return m ? { sur: m[1], given: m[2].replace(/[\s　]+/g, ' ') } : { sur: '', given: t };
}

/**
 * 宛名の行（本人＋連名）。連名が名だけなら姓の欄を空けて、名の頭をそろえる。
 * 例: 山田 太郎・花子 → [{山田, 太郎, 様}, {'', 花子, 様}]
 */
export function nameLines(c: Pick<Contact, 'name' | 'honorific' | 'joint'>): NameLine[] {
  const main = splitName(c.name);
  const out: NameLine[] = [];
  if (c.name.trim()) out.push({ ...main, honorific: c.honorific });
  for (const j of c.joint) {
    if (!j.name.trim()) continue;
    const s = splitName(j.name);
    // 本人と同じ姓なら姓を省く
    out.push({ sur: s.sur && s.sur !== main.sur ? s.sur : '', given: s.given, honorific: j.honorific || c.honorific });
  }
  return out;
}

/** 宛名に使う行（会社・部署・役職＋氏名）。個人宛てなら氏名だけ */
export type AddresseeBlock = { org: string[]; titleLine: string; names: NameLine[]; orgHonorific: string };

export function addressee(c: Contact): AddresseeBlock {
  const org = [c.company, c.dept].map((s) => s.trim()).filter(Boolean);
  const names = nameLines(c);
  // 会社・部署だけ（担当者名なし）は会社・部署に「御中」
  const orgHonorific = !names.length && org.length ? (c.honorific === '様' || !c.honorific ? '御中' : c.honorific) : '';
  return { org, titleLine: names.length ? c.title.trim() : '', names, orgHonorific };
}

/** 敬称のつけ方の注意（印刷前に知らせる） */
export function honorificWarnings(c: Contact): string[] {
  const w: string[] = [];
  const hasPerson = !!c.name.trim();
  if (c.honorific === '御中' && hasPerson) w.push('担当者の名前があるときは「御中」ではなく「様」にします（会社名＋御中、または会社名＋氏名＋様）。');
  if (!hasPerson && !c.company.trim() && !c.dept.trim()) w.push('氏名か会社名を入れてください。');
  if (/(様|御中|殿)$/.test(c.name.trim())) w.push('氏名の欄に敬称が入っています。敬称は「敬称」で選ぶと二重になりません。');
  if (/(社長|部長|課長|係長|先生)$/.test(c.title.trim()) && c.honorific === '殿') w.push('役職のあとに「殿」をつけるのは目下の相手への書き方です。社外の方へは「様」が無難です。');
  if (c.title.trim() && c.honorific === '先生' && /先生$/.test(c.title.trim())) w.push('役職と敬称の両方に「先生」があります。');
  return w;
}

export type AddressIssue = { id: string; label: string; messages: string[] };
/** 印刷する宛先の住所録チェック（郵便番号の書式・住所の空欄・敬称） */
export function checkContacts(list: Contact[]): AddressIssue[] {
  const out: AddressIssue[] = [];
  for (const c of list) {
    const m: string[] = [];
    const z = checkZip(c.zip);
    if (z === 'empty') m.push('郵便番号が空です');
    else if (z !== 'ok') m.push(ZIP_MESSAGE[z]);
    if (!c.addr1.trim()) m.push('住所が空です');
    m.push(...honorificWarnings(c));
    if (m.length) out.push({ id: c.id, label: c.name || c.company || '（名前なし）', messages: m });
  }
  return out;
}

export function matches(c: Contact, q: string): boolean {
  if (!q.trim()) return true;
  const hay = [c.name, c.kana, c.company, c.dept, c.zip, c.addr1, c.addr2, c.group, c.note, ...c.joint.map((j) => j.name)].join(' ').toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

export const groupsOf = (list: Contact[]) => [...new Set(list.map((c) => c.group.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ja'));

const kanaKey = (c: Contact) => (c.kana || c.name || c.company).replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
export const sortByKana = (list: Contact[]) => [...list].sort((a, b) => kanaKey(a).localeCompare(kanaKey(b), 'ja'));

// ---- 書き出し ----

const EXPORT_COLS: { key: keyof Contact | 'jointText' | 'selectedText'; label: string }[] = [
  { key: 'name', label: '氏名' },
  { key: 'kana', label: 'ふりがな' },
  { key: 'honorific', label: '敬称' },
  { key: 'jointText', label: '連名' },
  { key: 'company', label: '会社名' },
  { key: 'dept', label: '部署' },
  { key: 'title', label: '役職' },
  { key: 'zip', label: '郵便番号' },
  { key: 'addr1', label: '住所1' },
  { key: 'addr2', label: '住所2' },
  { key: 'group', label: 'グループ' },
  { key: 'note', label: 'メモ' },
  { key: 'selectedText', label: '印刷' },
];

export function contactsToCsv(list: Contact[]): string {
  const rows = list.map((c) =>
    EXPORT_COLS.map(({ key }) =>
      key === 'jointText' ? c.joint.map((j) => (j.honorific && j.honorific !== c.honorific ? `${j.name} ${j.honorific}` : j.name)).join('・') : key === 'selectedText' ? (c.selected ? '1' : '0') : String(c[key] ?? ''),
    ),
  );
  return toCsv([EXPORT_COLS.map((c) => c.label), ...rows]);
}

/** JSON のバックアップを読み込む（形が違う項目は既定値で埋める） */
export function contactsFromJson(raw: unknown): Contact[] {
  const arr = Array.isArray(raw) ? raw : raw && typeof raw === 'object' && Array.isArray((raw as { contacts?: unknown }).contacts) ? (raw as { contacts: unknown[] }).contacts : null;
  if (!arr) throw new Error('住所録の JSON ではありません');
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  return arr
    .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
    .map((x) =>
      emptyContact({
        name: str(x.name),
        kana: str(x.kana),
        honorific: (typeof x.honorific === 'string' ? x.honorific : '様') as Honorific,
        joint: Array.isArray(x.joint) ? x.joint.filter((j) => j && typeof j === 'object').map((j: Record<string, unknown>) => ({ name: str(j.name), honorific: (str(j.honorific) || '様') as Honorific })) : [],
        company: str(x.company),
        dept: str(x.dept),
        title: str(x.title),
        zip: str(x.zip),
        addr1: str(x.addr1),
        addr2: str(x.addr2),
        group: str(x.group),
        note: str(x.note),
        selected: x.selected !== false,
      }),
    );
}

export const FIELD_LABELS = Object.fromEntries(FIELDS.map((f) => [f.key, f.label]));
