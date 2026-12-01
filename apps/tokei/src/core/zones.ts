/**
 * 世界時計（都市・時差・日付の違い）と時報の計算。
 * 時差はブラウザが持っているタイムゾーンのデータ（Intl）で、その時点の夏時間も含めて求める。
 */

export type City = { id: string; name: string; country: string; tz: string };

export const CITIES: City[] = [
  { id: 'tokyo', name: '東京', country: '日本', tz: 'Asia/Tokyo' },
  { id: 'seoul', name: 'ソウル', country: '韓国', tz: 'Asia/Seoul' },
  { id: 'beijing', name: '北京', country: '中国', tz: 'Asia/Shanghai' },
  { id: 'taipei', name: '台北', country: '台湾', tz: 'Asia/Taipei' },
  { id: 'hongkong', name: '香港', country: '中国', tz: 'Asia/Hong_Kong' },
  { id: 'manila', name: 'マニラ', country: 'フィリピン', tz: 'Asia/Manila' },
  { id: 'singapore', name: 'シンガポール', country: 'シンガポール', tz: 'Asia/Singapore' },
  { id: 'kualalumpur', name: 'クアラルンプール', country: 'マレーシア', tz: 'Asia/Kuala_Lumpur' },
  { id: 'bangkok', name: 'バンコク', country: 'タイ', tz: 'Asia/Bangkok' },
  { id: 'hanoi', name: 'ハノイ', country: 'ベトナム', tz: 'Asia/Ho_Chi_Minh' },
  { id: 'jakarta', name: 'ジャカルタ', country: 'インドネシア', tz: 'Asia/Jakarta' },
  { id: 'yangon', name: 'ヤンゴン', country: 'ミャンマー', tz: 'Asia/Yangon' },
  { id: 'kathmandu', name: 'カトマンズ', country: 'ネパール', tz: 'Asia/Kathmandu' },
  { id: 'delhi', name: 'デリー', country: 'インド', tz: 'Asia/Kolkata' },
  { id: 'dubai', name: 'ドバイ', country: 'アラブ首長国連邦', tz: 'Asia/Dubai' },
  { id: 'istanbul', name: 'イスタンブール', country: 'トルコ', tz: 'Europe/Istanbul' },
  { id: 'moscow', name: 'モスクワ', country: 'ロシア', tz: 'Europe/Moscow' },
  { id: 'cairo', name: 'カイロ', country: 'エジプト', tz: 'Africa/Cairo' },
  { id: 'johannesburg', name: 'ヨハネスブルグ', country: '南アフリカ', tz: 'Africa/Johannesburg' },
  { id: 'nairobi', name: 'ナイロビ', country: 'ケニア', tz: 'Africa/Nairobi' },
  { id: 'athens', name: 'アテネ', country: 'ギリシャ', tz: 'Europe/Athens' },
  { id: 'helsinki', name: 'ヘルシンキ', country: 'フィンランド', tz: 'Europe/Helsinki' },
  { id: 'berlin', name: 'ベルリン', country: 'ドイツ', tz: 'Europe/Berlin' },
  { id: 'paris', name: 'パリ', country: 'フランス', tz: 'Europe/Paris' },
  { id: 'rome', name: 'ローマ', country: 'イタリア', tz: 'Europe/Rome' },
  { id: 'madrid', name: 'マドリード', country: 'スペイン', tz: 'Europe/Madrid' },
  { id: 'amsterdam', name: 'アムステルダム', country: 'オランダ', tz: 'Europe/Amsterdam' },
  { id: 'london', name: 'ロンドン', country: 'イギリス', tz: 'Europe/London' },
  { id: 'utc', name: '協定世界時（UTC）', country: '', tz: 'UTC' },
  { id: 'reykjavik', name: 'レイキャビク', country: 'アイスランド', tz: 'Atlantic/Reykjavik' },
  { id: 'saopaulo', name: 'サンパウロ', country: 'ブラジル', tz: 'America/Sao_Paulo' },
  { id: 'buenosaires', name: 'ブエノスアイレス', country: 'アルゼンチン', tz: 'America/Argentina/Buenos_Aires' },
  { id: 'newyork', name: 'ニューヨーク', country: 'アメリカ', tz: 'America/New_York' },
  { id: 'toronto', name: 'トロント', country: 'カナダ', tz: 'America/Toronto' },
  { id: 'chicago', name: 'シカゴ', country: 'アメリカ', tz: 'America/Chicago' },
  { id: 'mexicocity', name: 'メキシコシティ', country: 'メキシコ', tz: 'America/Mexico_City' },
  { id: 'denver', name: 'デンバー', country: 'アメリカ', tz: 'America/Denver' },
  { id: 'losangeles', name: 'ロサンゼルス', country: 'アメリカ', tz: 'America/Los_Angeles' },
  { id: 'vancouver', name: 'バンクーバー', country: 'カナダ', tz: 'America/Vancouver' },
  { id: 'anchorage', name: 'アンカレッジ', country: 'アメリカ', tz: 'America/Anchorage' },
  { id: 'honolulu', name: 'ホノルル', country: 'アメリカ（ハワイ）', tz: 'Pacific/Honolulu' },
  { id: 'guam', name: 'グアム', country: 'アメリカ', tz: 'Pacific/Guam' },
  { id: 'sydney', name: 'シドニー', country: 'オーストラリア', tz: 'Australia/Sydney' },
  { id: 'melbourne', name: 'メルボルン', country: 'オーストラリア', tz: 'Australia/Melbourne' },
  { id: 'adelaide', name: 'アデレード', country: 'オーストラリア', tz: 'Australia/Adelaide' },
  { id: 'perth', name: 'パース', country: 'オーストラリア', tz: 'Australia/Perth' },
  { id: 'auckland', name: 'オークランド', country: 'ニュージーランド', tz: 'Pacific/Auckland' },
];

export const DEFAULT_CITIES = ['newyork', 'london', 'paris', 'sydney'];

export const cityById = (id: string) => CITIES.find((c) => c.id === id);

export type ZonedParts = { y: number; mo: number; d: number; h: number; mi: number; s: number; wd: number };

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function formatter(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' });
    fmtCache.set(tz, f);
  }
  return f;
}
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** その瞬間の、そのタイムゾーンでの年月日・時刻 */
export function zonedParts(tz: string, epoch: number): ZonedParts {
  const parts = formatter(tz).formatToParts(new Date(epoch));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '0';
  return { y: +get('year'), mo: +get('month'), d: +get('day'), h: +get('hour') % 24, mi: +get('minute'), s: +get('second'), wd: WD.indexOf(get('weekday')) };
}

/** UTC からのずれ（分）。夏時間も含む */
export function offsetMinutes(tz: string, epoch: number): number {
  const p = zonedParts(tz, epoch);
  const asUtc = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s);
  return Math.round((asUtc - Math.floor(epoch / 1000) * 1000) / 60000);
}

/** 時差の表示（+13時間・−1時間30分・時差なし） */
export function diffLabel(minutes: number): string {
  if (minutes === 0) return '時差なし';
  const a = Math.abs(minutes);
  const h = Math.floor(a / 60);
  const m = a % 60;
  return `${minutes > 0 ? '+' : '−'}${h ? `${h}時間` : ''}${m ? `${m}分` : ''}`;
}

/** 基準の場所から見た日付の違い（-1: 前日、0: 同じ日、1: 翌日） */
export function dayRelation(a: ZonedParts, base: ZonedParts): number {
  const da = Date.UTC(a.y, a.mo - 1, a.d);
  const db = Date.UTC(base.y, base.mo - 1, base.d);
  return Math.round((da - db) / 86400000);
}
export const dayLabel = (rel: number) => (rel === 0 ? '同じ日' : rel === 1 ? '翌日' : rel === -1 ? '前日' : rel > 0 ? `${rel}日後` : `${-rel}日前`);

/** 端末のタイムゾーン */
export function localZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** そのタイムゾーンが夏時間中か（1 月と 7 月のずれの小さい方を標準時とみなす） */
export function isDst(tz: string, epoch: number): boolean {
  const y = zonedParts(tz, epoch).y;
  const jan = offsetMinutes(tz, Date.UTC(y, 0, 1));
  const jul = offsetMinutes(tz, Date.UTC(y, 6, 1));
  if (jan === jul) return false;
  return offsetMinutes(tz, epoch) === Math.max(jan, jul);
}

export const WEEK_JA = ['日', '月', '火', '水', '木', '金', '土'];
const p2 = (n: number) => String(n).padStart(2, '0');

export function hm(p: ZonedParts, h12 = false, sec = false): string {
  const tail = sec ? `:${p2(p.s)}` : '';
  if (!h12) return `${p2(p.h)}:${p2(p.mi)}${tail}`;
  const h = p.h % 12 || 12;
  return `${p.h < 12 ? '午前' : '午後'}${h}:${p2(p.mi)}${tail}`;
}
export const ymdJa = (p: ZonedParts) => `${p.y}年${p.mo}月${p.d}日（${WEEK_JA[p.wd]}）`;

// ---- 時報 ----

/** 時報の間隔（分）。60 = 毎正時 */
export const CHIME_EVERY = [60, 30, 15, 10, 5, 1] as const;

/** now より後で、端末の時計で「every 分」の区切りにあたるいちばん近い時刻（エポック ms） */
export function nextChime(now: number, everyMin: number, tz?: string): number {
  const step = Math.max(1, Math.floor(everyMin)) * 60000;
  // タイムゾーンのずれ（分単位）を足して区切る。ずれが 30・45 分の地域でも正時に合う
  const off = (tz ? offsetMinutes(tz, now) : -new Date(now).getTimezoneOffset()) * 60000;
  const local = now + off;
  const next = (Math.floor(local / step) + 1) * step;
  return next - off;
}

/** 時報の読み上げ文（「午後3時30分をお知らせします」） */
export function chimeText(p: ZonedParts): string {
  // 日本の時報と同じく 12 時間制で、正午は「午後0時」
  return `${p.h < 12 ? '午前' : '午後'}${p.h % 12}時${p.mi ? `${p.mi}分` : 'ちょうど'}をお知らせします`;
}
