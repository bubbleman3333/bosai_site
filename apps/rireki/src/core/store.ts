/**
 * 保存データの初期値・修復・移行・バックアップ（JSON）。localStorage に触れる関数は最後にまとめる。
 * 個人情報なので、保存先はこの端末のブラウザだけ。外部には送らない。
 */
import { DEFAULT_ADJUST, normalizeAdjust } from './gakureki.ts';
import type { Cv, CvJob, Resume, Row, Settings, Store } from './types.ts';

export const STORE_KEY = 'rireki:v1';
/** 以前の形（1 件だけの下書き）を置いていたキー。読み込んだら v1 に移して消す */
export const LEGACY_KEY = 'rireki:draft';
export const MAX_DRAFTS = 20;
export const MAX_ROWS = 40;
const MAX_TEXT = 4000;
const MAX_LINE = 300;

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const todayYmd = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

export function emptyCv(): Cv {
  return { style: 'reverse', summary: '', jobs: [], skills: '', licenses: '', pr: '' };
}

export function emptyJob(): CvJob {
  return { id: newId(), company: '', from: '', to: '', business: '', employees: '', capital: '', form: '正社員', dept: '', field: '', duties: '', achievements: '' };
}

export function emptyResume(title = '履歴書', now = new Date()): Resume {
  return {
    id: newId(),
    title,
    updatedAt: now.getTime(),
    format: 'mhlw',
    paper: 'A4',
    era: 'wareki',
    font: 'mincho',
    date: todayYmd(now),
    name: '',
    kana: '',
    birth: '',
    gender: '',
    photo: '',
    zip: '',
    address: '',
    addressKana: '',
    phone: '',
    email: '',
    cZip: '',
    cAddress: '',
    cAddressKana: '',
    cPhone: '',
    cEmail: '',
    edu: [],
    work: [],
    licenses: [],
    motivation: '',
    wish: '',
    commute: '',
    dependents: '',
    spouse: '',
    spouseSupport: '',
    adjust: { ...DEFAULT_ADJUST },
    cv: emptyCv(),
  };
}

const str = (v: unknown, max = MAX_LINE) => (typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v).slice(0, max) : '');
const int = (v: unknown, lo: number, hi: number) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? +v : 0;
  return Number.isFinite(n) && n >= lo && n <= hi ? Math.floor(n) : 0;
};
const oneOf = <T extends string>(v: unknown, list: readonly T[], def: T): T => (list.includes(v as T) ? (v as T) : def);
const ymdOr = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const ymOr = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}$/.test(v) ? v : '');

export function normalizeRow(v: unknown): Row | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  return { y: int(o.y, 1868, 2200), m: int(o.m, 1, 12), text: str(o.text) };
}

const rows = (v: unknown) => (Array.isArray(v) ? v.map(normalizeRow).filter((x): x is Row => !!x).slice(0, MAX_ROWS) : []);

function normalizeJob(v: unknown): CvJob | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  return {
    id: str(o.id, 40) || newId(),
    company: str(o.company),
    from: ymOr(o.from),
    to: ymOr(o.to),
    business: str(o.business),
    employees: str(o.employees, 60),
    capital: str(o.capital, 60),
    form: str(o.form, 60),
    dept: str(o.dept),
    field: str(o.field, 60),
    duties: str(o.duties, MAX_TEXT),
    achievements: str(o.achievements, MAX_TEXT),
  };
}

function normalizeCv(v: unknown): Cv {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  return {
    style: oneOf(o.style, ['reverse', 'chrono', 'career'] as const, 'reverse'),
    summary: str(o.summary, MAX_TEXT),
    jobs: Array.isArray(o.jobs) ? o.jobs.map(normalizeJob).filter((x): x is CvJob => !!x).slice(0, 20) : [],
    skills: str(o.skills, MAX_TEXT),
    licenses: str(o.licenses, MAX_TEXT),
    pr: str(o.pr, MAX_TEXT),
  };
}

/** 写真は data:image の JPEG/PNG/WebP だけ（大きすぎるものは捨てる） */
const photoOr = (v: unknown) => (typeof v === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length < 1_500_000 ? v : '');

/** 1 件の下書きを修復する（足りない欄は初期値、型の違う値・長すぎる値は捨てる） */
export function normalizeResume(v: unknown): Resume | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const d = emptyResume();
  return {
    id: str(o.id, 40) || d.id,
    title: str(o.title, 60) || '履歴書',
    updatedAt: typeof o.updatedAt === 'number' && Number.isFinite(o.updatedAt) ? o.updatedAt : d.updatedAt,
    format: oneOf(o.format, ['jis', 'mhlw'] as const, 'mhlw'),
    paper: oneOf(o.paper, ['A4', 'B5'] as const, 'A4'),
    era: oneOf(o.era, ['wareki', 'seireki'] as const, 'wareki'),
    font: oneOf(o.font, ['mincho', 'gothic'] as const, 'mincho'),
    date: ymdOr(o.date) || d.date,
    name: str(o.name, 60),
    kana: str(o.kana, 80),
    birth: ymdOr(o.birth),
    gender: str(o.gender, 20),
    photo: photoOr(o.photo),
    zip: str(o.zip, 10),
    address: str(o.address, 200),
    addressKana: str(o.addressKana, 200),
    phone: str(o.phone, 30),
    email: str(o.email, 120),
    cZip: str(o.cZip, 10),
    cAddress: str(o.cAddress, 200),
    cAddressKana: str(o.cAddressKana, 200),
    cPhone: str(o.cPhone, 30),
    cEmail: str(o.cEmail, 120),
    edu: rows(o.edu),
    work: rows(o.work),
    licenses: rows(o.licenses),
    motivation: str(o.motivation, MAX_TEXT),
    wish: str(o.wish, MAX_TEXT),
    commute: str(o.commute, 40),
    dependents: str(o.dependents, 20),
    spouse: oneOf(o.spouse, ['', '有', '無'] as const, ''),
    spouseSupport: oneOf(o.spouseSupport, ['', '有', '無'] as const, ''),
    adjust: normalizeAdjust(o.adjust && typeof o.adjust === 'object' ? (o.adjust as object) : {}),
    cv: normalizeCv(o.cv),
  };
}

const normalizeSettings = (v: unknown): Settings => {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  return { theme: oneOf(o.theme, ['auto', 'light', 'dark'] as const, 'auto') };
};

export function freshStore(): Store {
  const r = emptyResume();
  return { version: 1, current: r.id, drafts: [r], settings: { theme: 'auto' } };
}

/**
 * 保存データを今の形（version 1）にそろえる。
 * - 以前の形（下書き 1 件だけのオブジェクト、version なし）は、下書き 1 件の Store に包む
 * - 壊れた下書きは捨て、id の重複は付け直す。下書きが 0 件なら新しい 1 件
 */
export function migrate(raw: unknown): Store {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return freshStore();
  const o = raw as Record<string, unknown>;
  let list: unknown[];
  let current = '';
  let settings: Settings;
  if (o.version === undefined && !Array.isArray(o.drafts) && ('name' in o || 'edu' in o || 'work' in o)) {
    list = [o];
    settings = { theme: 'auto' };
  } else {
    list = Array.isArray(o.drafts) ? o.drafts : [];
    current = typeof o.current === 'string' ? o.current : '';
    settings = normalizeSettings(o.settings);
  }
  const seen = new Set<string>();
  const drafts: Resume[] = [];
  for (const x of list) {
    const r = normalizeResume(x);
    if (!r) continue;
    if (seen.has(r.id)) r.id = newId();
    seen.add(r.id);
    drafts.push(r);
    if (drafts.length >= MAX_DRAFTS) break;
  }
  if (!drafts.length) {
    const f = freshStore();
    return { ...f, settings };
  }
  if (!drafts.some((d) => d.id === current)) current = drafts[0].id;
  return { version: 1, current, drafts, settings };
}

// ---- バックアップ（JSON ファイル） ----

export type Backup = { app: 'rireki'; version: 1; exportedAt: string; drafts: Resume[] };

export function toBackup(drafts: Resume[], now = new Date()): Backup {
  return { app: 'rireki', version: 1, exportedAt: now.toISOString(), drafts };
}

/** バックアップを読む。形が違えばエラーの文を返す */
export function parseBackup(text: string): { drafts: Resume[] } | { error: string } {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return { error: 'JSON として読めませんでした。Rireki で書き出したファイルを選んでください。' };
  }
  if (!v || typeof v !== 'object') return { error: 'ファイルの形が違います。' };
  const o = v as Record<string, unknown>;
  // 1 件だけの下書き（古い書き出し）も受け付ける
  const list = o.app === 'rireki' && Array.isArray(o.drafts) ? o.drafts : 'name' in o || 'edu' in o ? [o] : null;
  if (!list) return { error: 'Rireki のバックアップではないようです。' };
  const drafts = list.map(normalizeResume).filter((x): x is Resume => !!x);
  if (!drafts.length) return { error: '読み込める下書きがありませんでした。' };
  return { drafts };
}

/** 取り込んだ下書きを今の一覧に足す（同じ id は新しい id にして、上書きしない） */
export function mergeDrafts(cur: Resume[], incoming: Resume[]): { drafts: Resume[]; added: number; skipped: number } {
  const ids = new Set(cur.map((d) => d.id));
  const out = [...cur];
  let added = 0;
  let skipped = 0;
  for (const d of incoming) {
    if (out.length >= MAX_DRAFTS) {
      skipped += 1;
      continue;
    }
    const copy = { ...d, id: ids.has(d.id) ? newId() : d.id };
    ids.add(copy.id);
    out.push(copy);
    added += 1;
  }
  return { drafts: out, added, skipped };
}

/** 下書きの複製（写真も含めて） */
export function duplicate(r: Resume, now = Date.now()): Resume {
  return { ...structuredClone(r), id: newId(), title: `${r.title}のコピー`.slice(0, 60), updatedAt: now };
}

// ---- localStorage ----

export function loadStore(storage: Storage = localStorage): Store {
  try {
    const raw = storage.getItem(STORE_KEY);
    if (raw) return migrate(JSON.parse(raw));
    const legacy = storage.getItem(LEGACY_KEY);
    if (legacy) {
      const s = migrate(JSON.parse(legacy));
      storage.setItem(STORE_KEY, JSON.stringify(s));
      storage.removeItem(LEGACY_KEY);
      return s;
    }
  } catch {
    /* 壊れていれば作り直す */
  }
  return freshStore();
}

/** 保存。容量オーバーなどは false（画面で知らせる） */
export function saveStore(s: Store, storage: Storage = localStorage): boolean {
  try {
    storage.setItem(STORE_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

/**
 * この端末に残る Rireki のデータを消す（共用パソコン向け）。
 * 下書き・設定（rireki: で始まるキー）と、このツールの訪問の記録（dougu:v1:visit:rireki など）を消す。
 */
export function wipeAll(storage: Storage = localStorage, session: Storage | null = typeof sessionStorage === 'undefined' ? null : sessionStorage): number {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && (k.startsWith('rireki:') || k === 'dougu:v1:visit:rireki' || k === 'dougu:v1:prefs:rireki')) keys.push(k);
  }
  for (const k of keys) storage.removeItem(k);
  if (session) {
    const sk: string[] = [];
    for (let i = 0; i < session.length; i++) {
      const k = session.key(i);
      if (k?.startsWith('rireki:')) sk.push(k);
    }
    for (const k of sk) session.removeItem(k);
  }
  return keys.length;
}
