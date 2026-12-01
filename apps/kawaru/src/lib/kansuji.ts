/**
 * 漢数字⇔算用数字。
 * 漢数字 → 数字: 「二千二十六」（位取りの漢字つき）も「二〇二六」（1 けたずつ）も読める。「3万5千」のような混在も。
 * 数字 → 漢数字: 「二千二十六」（位取り）か「二〇二六」（1 けたずつ）を選べる。大きな数は BigInt で正確に。
 */

const DIGIT: Record<string, number> = { 〇: 0, 零: 0, 一: 1, 壱: 1, 壹: 1, 二: 2, 弐: 2, 貳: 2, 三: 3, 参: 3, 參: 3, 四: 4, 五: 5, 伍: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const SMALL: Record<string, bigint> = { 十: 10n, 拾: 10n, 百: 100n, 千: 1000n, 阡: 1000n };
const BIG: Record<string, bigint> = { 万: 10n ** 4n, 萬: 10n ** 4n, 億: 10n ** 8n, 兆: 10n ** 12n, 京: 10n ** 16n };
const KANJI_DIGITS = '〇一二三四五六七八九';

const DIGIT_CLASS = '〇零一壱壹二弐貳三参參四五伍六七八九';
const UNIT_CLASS = '十拾百千阡万萬億兆京';
const RUN = new RegExp(`[${DIGIT_CLASS}${UNIT_CLASS}0-9０-９,，]+`, 'g');

const halfDigits = (s: string) => s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

/** 漢数字の並び 1 つを数にする。読めないときは null */
export function parseKansuji(src: string): bigint | null {
  const s = halfDigits(src).replace(/[,，]/g, '');
  if (!s) return null;
  const hasUnit = [...s].some((c) => c in SMALL || c in BIG);
  if (!hasUnit) {
    // 二〇二六 → 2026（1 けたずつ）
    let out = '';
    for (const c of s) {
      if (c in DIGIT) out += DIGIT[c];
      else if (/[0-9]/.test(c)) out += c;
      else return null;
    }
    return BigInt(out);
  }
  let total = 0n;
  let section = 0n; // 万・億 などの前までのまとまり
  let num: bigint | null = null; // 位の前の数（「三」百 の 3）
  let digits = '';
  const flushDigits = () => {
    if (digits) {
      num = BigInt(digits);
      digits = '';
    }
  };
  for (const c of s) {
    if (c in DIGIT || /[0-9]/.test(c)) {
      if (num !== null && !digits) return null; // 「三四百」のような並びは読まない
      digits += c in DIGIT ? String(DIGIT[c]) : c;
    } else if (c in SMALL) {
      flushDigits();
      section += (num ?? 1n) * SMALL[c];
      num = null;
    } else if (c in BIG) {
      flushDigits();
      const v = section + (num ?? 0n);
      total += (v === 0n ? 1n : v) * BIG[c];
      section = 0n;
      num = null;
    } else return null;
  }
  flushDigits();
  return total + section + (num ?? 0n);
}

/** 文中の漢数字を算用数字にする（漢字を 1 つ以上含む並びだけ。「3」「12」のような数字だけの並びはそのまま） */
export function kansujiToArabic(text: string, opts: { comma?: boolean } = {}): string {
  return text.replace(RUN, (m) => {
    if (![...m].some((c) => c in DIGIT || c in SMALL || c in BIG)) return m;
    // 先頭・末尾の区切りは数に含めない
    const lead = m.match(/^[,，]*/)![0];
    const trail = m.match(/[,，]*$/)![0];
    const core = m.slice(lead.length, m.length - trail.length);
    const v = parseKansuji(core);
    if (v === null) return m;
    return lead + (opts.comma ? withComma(v.toString()) : v.toString()) + trail;
  });
}

export const withComma = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** 数を漢数字（位取り）にする: 2026 → 二千二十六、10000 → 一万 */
export function toKansujiUnit(v: bigint): string {
  if (v === 0n) return '〇';
  const bigs: [bigint, string][] = [[10n ** 16n, '京'], [10n ** 12n, '兆'], [10n ** 8n, '億'], [10n ** 4n, '万'], [1n, '']];
  let out = '';
  let rest = v;
  for (const [b, name] of bigs) {
    const sec = rest / b;
    rest %= b;
    if (sec === 0n) continue;
    out += under10000(Number(sec)) + name;
  }
  return out;
}

function under10000(n: number): string {
  let out = '';
  const units: [number, string][] = [[1000, '千'], [100, '百'], [10, '十']];
  for (const [u, name] of units) {
    const d = Math.floor(n / u);
    n %= u;
    if (d === 0) continue;
    out += (d === 1 ? '' : KANJI_DIGITS[d]) + name;
  }
  if (n > 0) out += KANJI_DIGITS[n];
  return out;
}

export type KansujiStyle = 'unit' | 'digit';

/** 文中の算用数字（全角も）を漢数字にする。小数点以下は 1 けたずつ（3.14 → 三・一四） */
export function arabicToKansuji(text: string, style: KansujiStyle = 'unit'): string {
  return text.replace(/[0-9０-９]+(?:[,，][0-9０-９]{3})*(?:[.．][0-9０-９]+)?/g, (m) => {
    const s = halfDigits(m).replace(/[,，]/g, '').replace('．', '.');
    const [int, frac] = s.split('.');
    const digitWise = (x: string) => Array.from(x, (c) => KANJI_DIGITS[Number(c)]).join('');
    const head = style === 'digit' ? digitWise(int) : toKansujiUnit(BigInt(int));
    return frac !== undefined ? `${head}・${digitWise(frac)}` : head;
  });
}
