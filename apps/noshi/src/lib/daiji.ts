/**
 * 金額を大字（壱・弐・参・萬・圓）と普通の漢数字に変換する。DOM に触れない純粋な関数だけ。
 *
 * 決まり（ご祝儀袋・香典袋の書き方でよく使われる形に合わせる）
 * - 1〜999,999,999 円。0・負の数・小数・範囲外は null（呼び出し側で「1 円以上の整数を」と知らせる）
 * - 4 桁ごとに 億・萬（万）で区切る。0 の位は書かない（100,001 → 拾萬壱圓）
 * - 十の位と百の位の 1 は「壱」を書かない（拾萬・百萬）。千の位の 1 と、萬・億の前の 1 は「壱」を書く（壱阡・壱萬・壱億）
 * - 字体: 旧字体は 萬・圓・阡、新字体は 万・円・千。数字の 壱・弐・参・伍・拾 はどちらでも大字
 * - full（すべて大字）にすると 四→肆・六→陸・七→漆・八→捌・九→玖・百→佰 も大字にする
 */

export type Jitai = 'kyuu' | 'shin';
export type DaijiOptions = {
  /** 旧字体（萬・圓・阡）か新字体（万・円・千） */
  jitai?: Jitai;
  /** 末尾に「也」をつける */
  nari?: boolean;
  /** 先頭に「金」をつける */
  kin?: boolean;
  /** 四・六・七・八・九・百も大字にする */
  full?: boolean;
};

export const MIN_AMOUNT = 1;
export const MAX_AMOUNT = 999_999_999;

const DIGITS_BASIC = ['', '壱', '弐', '参', '四', '伍', '六', '七', '八', '九'];
const DIGITS_FULL = ['', '壱', '弐', '参', '肆', '伍', '陸', '漆', '捌', '玖'];
const KANJI = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

export function isValidAmount(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= MIN_AMOUNT && n <= MAX_AMOUNT;
}

/** 4 桁（0〜9999）を大字に。千の位の 1 は壱を書き、百・十の位の 1 は書かない */
function group4(n: number, o: Required<Pick<DaijiOptions, 'jitai' | 'full'>>): string {
  const d = o.full ? DIGITS_FULL : DIGITS_BASIC;
  const sen = o.jitai === 'kyuu' ? '阡' : '千';
  const hyaku = o.full ? '佰' : '百';
  const th = Math.floor(n / 1000);
  const hu = Math.floor(n / 100) % 10;
  const te = Math.floor(n / 10) % 10;
  const on = n % 10;
  let s = '';
  if (th) s += d[th] + sen;
  if (hu) s += (hu === 1 ? '' : d[hu]) + hyaku;
  if (te) s += (te === 1 ? '' : d[te]) + '拾';
  if (on) s += d[on];
  return s;
}

/** 数字の部分だけ（例: 30000 → 参萬）。範囲外は null */
export function toDaijiNumber(n: number, opt: DaijiOptions = {}): string | null {
  if (!isValidAmount(n)) return null;
  const o = { jitai: opt.jitai ?? 'kyuu', full: opt.full ?? false };
  const man = o.jitai === 'kyuu' ? '萬' : '万';
  const oku = Math.floor(n / 1e8);
  const mann = Math.floor(n / 1e4) % 1e4;
  const ichi = n % 1e4;
  let s = '';
  if (oku) s += group4(oku, o) + '億';
  if (mann) s += group4(mann, o) + man;
  if (ichi) s += group4(ichi, o);
  return s;
}

/** 金額の表記（例: 30000 → 金 参萬圓也） */
export function toDaiji(n: number, opt: DaijiOptions = {}): string | null {
  const num = toDaijiNumber(n, opt);
  if (num === null) return null;
  const en = (opt.jitai ?? 'kyuu') === 'kyuu' ? '圓' : '円';
  return `${opt.kin === false ? '' : '金'}${num}${en}${opt.nari === false ? '' : '也'}`;
}

/** 普通の漢数字（例: 15000 → 一万五千円）。十・百・千の 1 は書かない */
export function toKansuuji(n: number, withYen = true): string | null {
  if (!isValidAmount(n)) return null;
  const g = (x: number) => {
    const th = Math.floor(x / 1000);
    const hu = Math.floor(x / 100) % 10;
    const te = Math.floor(x / 10) % 10;
    const on = x % 10;
    let s = '';
    if (th) s += (th === 1 ? '' : KANJI[th]) + '千';
    if (hu) s += (hu === 1 ? '' : KANJI[hu]) + '百';
    if (te) s += (te === 1 ? '' : KANJI[te]) + '十';
    if (on) s += KANJI[on];
    return s;
  };
  const oku = Math.floor(n / 1e8);
  const mann = Math.floor(n / 1e4) % 1e4;
  const ichi = n % 1e4;
  // 「千万」は一千万と書くことが多いので、億・万の前の千は 1 でも書く
  const big = (x: number) => (x >= 1000 && Math.floor(x / 1000) === 1 ? '一' + g(x) : g(x));
  let s = '';
  if (oku) s += big(oku) + '億';
  if (mann) s += big(mann) + '万';
  if (ichi) s += g(ichi);
  return withYen ? s + '円' : s;
}

const DAIJI_VALUE: Record<string, number> = {
  壱: 1, 一: 1, 弐: 2, 二: 2, 参: 3, 三: 3, 四: 4, 肆: 4, 伍: 5, 五: 5, 六: 6, 陸: 6, 七: 7, 漆: 7, 八: 8, 捌: 8, 九: 9, 玖: 9,
};
const SMALL_UNIT: Record<string, number> = { 拾: 10, 十: 10, 百: 100, 佰: 100, 千: 1000, 阡: 1000, 仟: 1000 };
const BIG_UNIT: Record<string, number> = { 萬: 1e4, 万: 1e4, 億: 1e8 };

/** 大字・漢数字を数に戻す（確かめ用。金・圓・円・也・空白は読み飛ばす）。読めない字があれば null */
export function parseDaiji(s: string): number | null {
  const body = s.replace(/[金圓円也\s　]/g, '');
  if (!body) return null;
  let total = 0;
  let section = 0;
  let digit = 0;
  for (const ch of body) {
    if (ch in DAIJI_VALUE) {
      digit = DAIJI_VALUE[ch];
    } else if (ch in SMALL_UNIT) {
      section += (digit || 1) * SMALL_UNIT[ch];
      digit = 0;
    } else if (ch in BIG_UNIT) {
      total += (section + digit) * BIG_UNIT[ch];
      section = 0;
      digit = 0;
    } else {
      return null;
    }
  }
  return total + section + digit;
}

/** 入力された文字（全角数字・カンマ・「円」「万」つき）を数に。読めなければ null */
export function parseAmountInput(raw: string): number | null {
  const s = raw
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，、\s　円]/g, '')
    .trim();
  if (!s) return null;
  const m = s.match(/^(\d+(?:\.\d+)?)(万|千)?$/);
  if (!m) return null;
  const v = Number(m[1]) * (m[2] === '万' ? 1e4 : m[2] === '千' ? 1e3 : 1);
  if (!Number.isFinite(v)) return null;
  const r = Math.round(v);
  return Math.abs(r - v) < 1e-9 ? r : null;
}

/** 3 桁区切り（30,000） */
export const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;

/** 縦書き用に、住所などの算用数字を漢数字に（1-2-3 → 一‐二‐三、10 → 一〇） */
export function toTateNumber(s: string): string {
  const k = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  return s
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/(\d)[-－ー−‐](?=\d)/g, '$1‐')
    .replace(/\d/g, (c) => k[Number(c)]);
}
