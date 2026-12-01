/**
 * 時間の長さ（ミリ秒）の解析と表示。DOM に触れない純粋な関数だけ。
 * URL の短い形（3m・1h30m・90s）、入力欄（1:30・3分・1時間30分）の両方を読む。
 */

export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
/** 設定できる最大の長さ（99 時間 59 分 59 秒） */
export const MAX_DURATION = 99 * HOUR + 59 * MIN + 59 * SEC;

/** 全角の数字・記号を半角にそろえる */
export function normalizeInput(s: string): string {
  return s
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[：]/g, ':')
    .replace(/[．。]/g, '.')
    .replace(/\s+/g, '')
    .toLowerCase();
}

const UNIT_MS: Record<string, number> = {
  h: HOUR,
  hr: HOUR,
  hour: HOUR,
  hours: HOUR,
  時間: HOUR,
  m: MIN,
  min: MIN,
  mins: MIN,
  minute: MIN,
  minutes: MIN,
  分: MIN,
  s: SEC,
  sec: SEC,
  secs: SEC,
  second: SEC,
  seconds: SEC,
  秒: SEC,
};

/**
 * 時間の長さを読む。読めない・0 以下・最大を超えるときは null。
 * - 3m・3min・90s・1h30m・1.5h・3分・1時間30分・30秒
 * - 1:30（分:秒）・1:02:03（時:分:秒）
 * - 数字だけは分（「3」は 3 分）
 */
export function parseDuration(input: string | null | undefined): number | null {
  if (input == null) return null;
  const s = normalizeInput(String(input));
  if (!s) return null;
  let ms: number | null = null;
  if (/^\d+(\.\d+)?$/.test(s)) {
    ms = Number(s) * MIN;
  } else if (/^\d{1,3}(:\d{1,2}){1,2}$/.test(s)) {
    const parts = s.split(':').map(Number);
    if (parts.slice(1).some((x) => x >= 60)) return null;
    ms = parts.length === 2 ? parts[0] * MIN + parts[1] * SEC : parts[0] * HOUR + parts[1] * MIN + parts[2] * SEC;
  } else {
    const re = /(\d+(?:\.\d+)?)(時間|hours?|hr|h|分|minutes?|mins?|m|秒|seconds?|secs?|s)/gy;
    let total = 0;
    let pos = 0;
    let seen = 0;
    let m: RegExpExecArray | null;
    re.lastIndex = 0;
    while ((m = re.exec(s))) {
      total += Number(m[1]) * UNIT_MS[m[2]];
      pos = re.lastIndex;
      seen++;
    }
    if (!seen || pos !== s.length) return null;
    ms = total;
  }
  ms = Math.round(ms);
  if (!Number.isFinite(ms) || ms <= 0 || ms > MAX_DURATION) return null;
  return ms;
}

/** URL 用の短い形（180000 → 3m、5400000 → 1h30m、90000 → 1m30s） */
export function formatShort(ms: number): string {
  const total = Math.max(0, Math.round(ms / SEC));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const out = `${h ? `${h}h` : ''}${m ? `${m}m` : ''}${s ? `${s}s` : ''}`;
  return out || '0s';
}

/** 日本語の長さ（3分・1時間30分・1分30秒・45秒） */
export function formatJa(ms: number): string {
  const total = Math.max(0, Math.round(ms / SEC));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const out = `${h ? `${h}時間` : ''}${m ? `${m}分` : ''}${s ? `${s}秒` : ''}`;
  return out || '0秒';
}

const p2 = (n: number) => String(n).padStart(2, '0');

/**
 * 時計の形（03:00・1:02:03・00:12.34）。
 * - mode 'ceil'（残り時間）: 2.1 秒残りは 00:03。0 になった瞬間に 00:00
 * - mode 'floor'（経過時間・ストップウォッチ）
 * - hundredths: 1/100 秒まで（floor のときだけ）
 */
export function formatClock(ms: number, opt: { mode?: 'ceil' | 'floor'; hundredths?: boolean; forceHours?: boolean } = {}): string {
  const neg = ms < 0;
  const a = Math.abs(ms);
  const mode = opt.mode ?? 'floor';
  const hund = opt.hundredths && mode === 'floor';
  const totalSec = mode === 'ceil' ? Math.ceil(a / SEC - 1e-9) : Math.floor(a / SEC);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  let out = h || opt.forceHours ? `${h}:${p2(m)}:${p2(s)}` : `${p2(m)}:${p2(s)}`;
  if (hund) out += `.${p2(Math.floor((a % SEC) / 10))}`;
  return neg ? `-${out}` : out;
}

/** 時・分・秒に分ける（入力欄用） */
export function splitHms(ms: number): { h: number; m: number; s: number } {
  const total = Math.max(0, Math.round(ms / SEC));
  return { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

/** 時・分・秒から（範囲外は丸める）。0 なら null */
export function fromHms(h: number, m: number, s: number): number | null {
  const v = (x: number) => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);
  const ms = v(h) * HOUR + v(m) * MIN + v(s) * SEC;
  if (ms <= 0) return null;
  return Math.min(ms, MAX_DURATION);
}

/** 「15:00」のような時刻を、now 以降でいちばん近いその時刻（エポック ms）にする。過ぎていれば翌日 */
export function nextTimeOfDay(input: string, now: number): number | null {
  const s = normalizeInput(input).replace(/時/, ':').replace(/分$/, '');
  const m = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/.exec(s) ?? /^(\d{1,2}):?$/.exec(s);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2] ?? 0);
  const ss = Number(m[3] ?? 0);
  if (hh > 23 || mm > 59 || ss > 59) return null;
  const d = new Date(now);
  d.setHours(hh, mm, ss, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}
