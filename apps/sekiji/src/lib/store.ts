/**
 * 保存（localStorage）・複数のイベント・JSON バックアップ。
 * 保存先は端末のブラウザだけ。外部には送信しない。
 */
import { fitSeats, normalizeVenue } from './venue.ts';
import { suggestRank } from './rank.ts';
import { TEMPLATES } from './templates.ts';
import type { EventKind, Guest, PrintOptions, SekijiEvent, Venue } from './types.ts';

export const KEYS = {
  events: 'sekiji:v1:events',
  current: 'sekiji:v1:current',
  settings: 'sekiji:v1:settings',
  theme: 'sekiji:theme',
};

export type Settings = { theme: 'auto' | 'light' | 'dark' };

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const v = JSON.parse(raw) as unknown;
    return (v ?? fallback) as T;
  } catch {
    return fallback;
  }
}

export function write(key: string, v: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}

let seq = 0;
export function newId(prefix = 'g'): string {
  seq = (seq + 1) % 1e6;
  return `${prefix}${Date.now().toString(36)}${seq.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export const DEFAULT_PRINT: PrintOptions = {
  format: 'A3fold',
  vertical: false,
  cover: true,
  greeting: true,
  profile: true,
  showTitle: true,
  showHonor: true,
  mapPaper: 'A4L',
  card: 'tent4',
  cardMessage: '本日はご出席いただき ありがとうございます',
  escortKind: 'flat10',
  meiboSort: 'kana',
  offsetX: 0,
  offsetY: 0,
};

export const VENUE_PRESETS: Record<EventKind, Venue> = {
  wedding: { shape: 'round', tables: 8, perTable: 7, cols: 0, takasago: true, naming: 'alpha', customNames: [] },
  party: { shape: 'long', tables: 4, perTable: 8, cols: 0, takasago: false, naming: 'number', customNames: [] },
  meeting: { shape: 'meeting', tables: 1, perTable: 12, cols: 0, takasago: false, naming: 'number', customNames: [] },
};

export const GREETING_WEDDING =
  '本日はお忙しいなか 私たちの結婚披露宴にお越しいただき 誠にありがとうございます\nささやかではございますが 心ばかりの席をご用意いたしました\nどうぞごゆっくりお過ごしください\n至らない点もあるかと存じますが 末永くよろしくお願いいたします';
export const GREETING_PARTY = '本日はご参加いただき ありがとうございます\nお席はこちらのとおりです\nどうぞごゆっくりお楽しみください';
export const GREETING_MEETING = '本日はお集まりいただき ありがとうございます\n席は以下のとおりです';

export function newEvent(kind: EventKind = 'wedding', label = ''): SekijiEvent {
  const venue = VENUE_PRESETS[kind];
  return {
    id: newId('e'),
    label: label || (kind === 'wedding' ? '披露宴' : kind === 'party' ? '宴会' : '会議'),
    kind,
    heading: kind === 'wedding' ? '御席表' : kind === 'party' ? '座席表' : '会議 席順',
    groom: '',
    bride: '',
    date: '',
    place: '',
    greeting: kind === 'wedding' ? GREETING_WEDDING : kind === 'party' ? GREETING_PARTY : GREETING_MEETING,
    profileGroom: '',
    profileBride: '',
    guests: [],
    venue,
    seats: fitSeats([], venue).seats,
    seed: 1,
    design: { template: kind === 'wedding' ? 'wa-shu' : 'simple', accent: '', scale: 1 },
    print: { ...DEFAULT_PRINT, format: kind === 'wedding' ? 'A3fold' : 'A4', card: kind === 'wedding' ? 'tent4' : 'flat10' },
    updatedAt: Date.now(),
  };
}

type G = [name: string, yomi: string, side: Guest['side'], group: string, title: string, extra?: Partial<Guest>];

/** 見本（すべて架空の名前・会社名） */
const SAMPLE: G[] = [
  ['青葉 一郎', 'あおば いちろう', 'groom', '職場', '株式会社さくら商事 営業部長', { rank: 1 }],
  ['朝霧 浩二', 'あさぎり こうじ', 'groom', '職場', '新郎勤務先上司'],
  ['川辺 誠', 'かわべ まこと', 'groom', '職場', '新郎会社先輩'],
  ['木島 拓也', 'きじま たくや', 'groom', '職場', '新郎会社同僚'],
  ['桐生 亜美', 'きりゅう あみ', 'groom', '職場', '新郎会社同僚'],
  ['小松 大輔', 'こまつ だいすけ', 'groom', '職場', '新郎会社後輩'],
  ['柴田 隆', 'しばた たかし', 'groom', '恩師', '新郎大学恩師'],
  ['杉浦 健', 'すぎうら けん', 'groom', '友人', '新郎大学友人'],
  ['高瀬 亮', 'たかせ りょう', 'groom', '友人', '新郎大学友人', { allergy: 'そば' }],
  ['千早 悠斗', 'ちはや ゆうと', 'groom', '友人', '新郎大学友人'],
  ['角田 聡', 'つのだ さとし', 'groom', '友人', '新郎高校友人'],
  ['東條 翼', 'とうじょう つばさ', 'groom', '友人', '新郎高校友人'],
  ['中洲 蓮', 'なかす れん', 'groom', '友人', '新郎高校友人'],
  ['青葉 正雄', 'あおば まさお', 'groom', '親族', '新郎伯父'],
  ['青葉 和子', 'あおば かずこ', 'groom', '親族', '新郎伯母'],
  ['野沢 修', 'のざわ おさむ', 'groom', '親族', '新郎叔父'],
  ['野沢 恵', 'のざわ めぐみ', 'groom', '親族', '新郎叔母'],
  ['野沢 陽太', 'のざわ ようた', 'groom', '親族', '新郎従弟', { honor: 'くん', age: 'child' }],
  ['青葉 茂', 'あおば しげる', 'groom', '家族', '新郎父'],
  ['青葉 洋子', 'あおば ようこ', 'groom', '家族', '新郎母'],
  ['青葉 健太', 'あおば けんた', 'groom', '家族', '新郎兄'],
  ['波多野 勝', 'はたの まさる', 'bride', '職場', '株式会社みなと設計 代表取締役', { rank: 1 }],
  ['日向 典子', 'ひなた のりこ', 'bride', '職場', '新婦勤務先上司'],
  ['藤森 彩', 'ふじもり あや', 'bride', '職場', '新婦会社先輩'],
  ['星野 加奈', 'ほしの かな', 'bride', '職場', '新婦会社同僚', { allergy: 'えび・かに' }],
  ['前原 沙織', 'まえはら さおり', 'bride', '職場', '新婦会社同僚'],
  ['三上 千尋', 'みかみ ちひろ', 'bride', '恩師', '新婦高校時代恩師'],
  ['宮園 結衣', 'みやぞの ゆい', 'bride', '友人', '新婦大学友人'],
  ['村井 葵', 'むらい あおい', 'bride', '友人', '新婦大学友人'],
  ['森本 真央', 'もりもと まお', 'bride', '友人', '新婦大学友人'],
  ['八坂 里奈', 'やさか りな', 'bride', '友人', '新婦高校友人'],
  ['結城 美月', 'ゆうき みづき', 'bride', '友人', '新婦高校友人'],
  ['吉川 楓', 'よしかわ かえで', 'bride', '友人', '新婦幼なじみ'],
  ['白石 博', 'しらいし ひろし', 'bride', '親族', '新婦伯父'],
  ['白石 久美', 'しらいし くみ', 'bride', '親族', '新婦伯母'],
  ['若林 昭', 'わかばやし あきら', 'bride', '親族', '新婦祖父'],
  ['若林 静江', 'わかばやし しずえ', 'bride', '親族', '新婦祖母'],
  ['白石 ひより', 'しらいし ひより', 'bride', '親族', '新婦姪', { honor: 'ちゃん', age: 'infant' }],
  ['白石 康弘', 'しらいし やすひろ', 'bride', '家族', '新婦父'],
  ['白石 直美', 'しらいし なおみ', 'bride', '家族', '新婦母'],
  ['白石 遥', 'しらいし はるか', 'bride', '家族', '新婦妹'],
  ['岡野 美樹', 'おかの みき', 'bride', '友人', '新婦大学友人', { rsvp: 'pending' }],
  ['今井 翔', 'いまい しょう', 'groom', '友人', '新郎大学友人', { rsvp: 'no' }],
];

export function sampleGuests(): Guest[] {
  const list: Guest[] = SAMPLE.map(([name, yomi, side, group, title, extra]) => ({
    id: newId(),
    name,
    yomi,
    side,
    group,
    title,
    honor: '様',
    rsvp: 'yes',
    rank: suggestRank(title, group),
    age: 'adult',
    allergy: '',
    gift: '',
    note: '',
    avoid: [],
    ...extra,
  }));
  for (const g of list) g.gift = g.age !== 'adult' ? 'C' : g.group === '家族' ? '' : g.group === '主賓' || g.rank <= 4 ? 'A' : 'B';
  // 一緒にしない組み合わせの例
  const a = list.find((g) => g.name === '木島 拓也')!;
  const b = list.find((g) => g.name === '桐生 亜美')!;
  a.avoid = [b.id];
  return list;
}

export function sampleEvent(): SekijiEvent {
  const e = newEvent('wedding', '見本の披露宴');
  e.groom = '青葉 翔太';
  e.bride = '白石 美咲';
  e.date = '2027-05-15';
  e.place = 'ホテル みどりの丘 鳳凰の間';
  e.profileGroom = '生まれ: 1995 年 4 月 3 日\n趣味: 山歩き・コーヒー\n仕事: 設計の仕事をしています\nひとこと: 笑顔の絶えない家庭にします';
  e.profileBride = '生まれ: 1996 年 9 月 21 日\n趣味: 料理・旅行\n仕事: 広告の仕事をしています\nひとこと: これからもよろしくお願いします';
  e.guests = sampleGuests();
  return e;
}

// ---- 読み込みの検証 ----
const str = (v: unknown, max: number, d = '') => (typeof v === 'string' ? v.slice(0, max) : d);
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);

export function sanitizeGuest(x: unknown): Guest | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const name = str(o.name, 40).trim();
  if (!name) return null;
  return {
    id: str(o.id, 40) || newId(),
    name,
    yomi: str(o.yomi, 60),
    side: oneOf(o.side, ['groom', 'bride', 'none'] as const, 'none'),
    group: str(o.group, 20),
    title: str(o.title, 60),
    honor: str(o.honor, 4, '様'),
    rsvp: oneOf(o.rsvp, ['yes', 'no', 'pending'] as const, 'yes'),
    rank: Math.min(9, Math.max(1, Math.round(num(o.rank, 6)))),
    age: oneOf(o.age, ['adult', 'child', 'infant'] as const, 'adult'),
    allergy: str(o.allergy, 60),
    gift: str(o.gift, 10),
    note: str(o.note, 200),
    avoid: Array.isArray(o.avoid) ? o.avoid.filter((s): s is string => typeof s === 'string').slice(0, 50) : [],
    pinned: bool(o.pinned, false),
  };
}

export function sanitizeEvent(x: unknown): SekijiEvent | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const kind = oneOf(o.kind, ['wedding', 'party', 'meeting'] as const, 'wedding');
  const base = newEvent(kind);
  const guests = (Array.isArray(o.guests) ? o.guests : []).map(sanitizeGuest).filter((g): g is Guest => !!g).slice(0, 1000);
  const ids = new Set(guests.map((g) => g.id));
  for (const g of guests) g.avoid = g.avoid.filter((id) => ids.has(id) && id !== g.id);
  const v = (o.venue ?? {}) as Record<string, unknown>;
  const venue = normalizeVenue({
    shape: oneOf(v.shape, ['round', 'long', 'kushi', 'ko', 'classroom', 'meeting'] as const, base.venue.shape),
    tables: num(v.tables, base.venue.tables),
    perTable: num(v.perTable, base.venue.perTable),
    cols: num(v.cols, 0),
    takasago: bool(v.takasago, base.venue.takasago),
    naming: oneOf(v.naming, ['alpha', 'number', 'flower', 'custom'] as const, base.venue.naming),
    customNames: Array.isArray(v.customNames) ? v.customNames.map((s) => str(s, 12)).slice(0, 40) : [],
  });
  const rawSeats = Array.isArray(o.seats) ? (o.seats as unknown[]).map((r) => (Array.isArray(r) ? r.map((s) => (typeof s === 'string' && ids.has(s) ? s : '')) : [])) : [];
  // 同じ人が 2 か所に座っていたら、あとの席を空ける
  const seen = new Set<string>();
  const seats = fitSeats(rawSeats, venue).seats.map((r) =>
    r.map((s) => {
      if (!s || seen.has(s)) return '';
      seen.add(s);
      return s;
    }),
  );
  const d = (o.design ?? {}) as Record<string, unknown>;
  const p = (o.print ?? {}) as Record<string, unknown>;
  const bp = base.print;
  return {
    ...base,
    id: str(o.id, 40) || base.id,
    label: str(o.label, 40) || base.label,
    heading: str(o.heading, 40, base.heading),
    groom: str(o.groom, 30),
    bride: str(o.bride, 30),
    date: str(o.date, 10),
    place: str(o.place, 60),
    greeting: str(o.greeting, 600, base.greeting),
    profileGroom: str(o.profileGroom, 400),
    profileBride: str(o.profileBride, 400),
    guests,
    venue,
    seats,
    seed: Math.max(1, Math.round(num(o.seed, 1))) >>> 0,
    design: {
      template: TEMPLATES.some((t) => t.id === d.template) ? (d.template as string) : base.design.template,
      accent: /^#[0-9a-f]{6}$/i.test(str(d.accent, 7)) ? str(d.accent, 7) : '',
      scale: Math.min(1.3, Math.max(0.8, num(d.scale, 1))),
    },
    print: {
      format: oneOf(p.format, ['A3fold', 'A4fold', 'A3', 'A4'] as const, bp.format),
      vertical: bool(p.vertical, bp.vertical),
      cover: bool(p.cover, bp.cover),
      greeting: bool(p.greeting, bp.greeting),
      profile: bool(p.profile, bp.profile),
      showTitle: bool(p.showTitle, bp.showTitle),
      showHonor: bool(p.showHonor, bp.showHonor),
      mapPaper: oneOf(p.mapPaper, ['A4L', 'A4P', 'A3L'] as const, bp.mapPaper),
      card: oneOf(p.card, ['flat10', 'tent4', 'tent6'] as const, bp.card),
      cardMessage: str(p.cardMessage, 60, bp.cardMessage),
      escortKind: oneOf(p.escortKind, ['flat10', 'tent4', 'tent6'] as const, bp.escortKind),
      meiboSort: oneOf(p.meiboSort, ['kana', 'table'] as const, bp.meiboSort),
      offsetX: Math.min(10, Math.max(-10, num(p.offsetX, 0))),
      offsetY: Math.min(10, Math.max(-10, num(p.offsetY, 0))),
    },
    updatedAt: num(o.updatedAt, Date.now()),
  };
}

export function loadEvents(): SekijiEvent[] {
  const raw = read<unknown[]>(KEYS.events, []);
  return (Array.isArray(raw) ? raw : []).map(sanitizeEvent).filter((e): e is SekijiEvent => !!e);
}

export const saveEvents = (list: SekijiEvent[]) => write(KEYS.events, list);

export const BACKUP_FORMAT = 'sekiji-backup';

export function backupJson(events: SekijiEvent[]): string {
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), events }, null, 1);
}

/** バックアップ（または 1 件のイベント）の JSON を読む。読めないときは null */
export function parseBackup(text: string): SekijiEvent[] | null {
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return null;
  }
  const o = v as Record<string, unknown>;
  const list = o && o.format === BACKUP_FORMAT && Array.isArray(o.events) ? o.events : o && Array.isArray(o.guests) ? [o] : null;
  if (!list) return null;
  return list.map(sanitizeEvent).filter((e): e is SekijiEvent => !!e);
}

export function loadSettings(): Settings {
  const s = read<Partial<Settings>>(KEYS.settings, {});
  return { theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'auto' };
}

export function saveSettings(s: Settings) {
  write(KEYS.settings, s);
  try {
    if (s.theme === 'auto') localStorage.removeItem(KEYS.theme);
    else localStorage.setItem(KEYS.theme, s.theme);
  } catch {
    /* 保存できなくても動かす */
  }
}

export function clearAll() {
  try {
    for (const k of Object.values(KEYS)) localStorage.removeItem(k);
  } catch {
    /* noop */
  }
}
