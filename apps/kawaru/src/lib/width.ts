/**
 * 全角⇔半角。英数字・記号・カタカナ・スペースを別々に選べる。
 * サロゲートペア（𠮷 など）や絵文字はそのまま通す。半角カナの濁点（ｶﾞ）は 1 文字（ガ）にまとめる。
 */

export type WidthOpts = { alnum: boolean; symbol: boolean; kana: boolean; space: boolean };
export const WIDTH_ALL: WidthOpts = { alnum: true, symbol: true, kana: true, space: true };

const isAlnum = (c: number) => (c >= 0x30 && c <= 0x39) || (c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a);

// 半角カナ（U+FF61〜U+FF9F）と全角の対応。句読点・かぎかっこ・中黒・長音もここに入る
const HALF_KANA = '｡｢｣､･ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝﾞﾟ';
const FULL_KANA = '。「」、・ヲァィゥェォャュョッーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン゛゜';
const H2F = new Map<string, string>();
const F2H = new Map<string, string>();
for (let i = 0; i < HALF_KANA.length; i++) {
  H2F.set(HALF_KANA[i], FULL_KANA[i]);
  F2H.set(FULL_KANA[i], HALF_KANA[i]);
}
// 濁点・半濁点のつく文字
const DAKU = new Map<string, string>();
const HANDAKU = new Map<string, string>();
for (const base of 'カキクケコサシスセソタチツテトハヒフヘホ') DAKU.set(base, String.fromCharCode(base.charCodeAt(0) + 1));
for (const base of 'ハヒフヘホ') HANDAKU.set(base, String.fromCharCode(base.charCodeAt(0) + 2));
DAKU.set('ウ', 'ヴ');
DAKU.set('ワ', 'ヷ');
DAKU.set('ヲ', 'ヺ');
const UNDAKU = new Map<string, [string, string]>();
for (const [b, d] of DAKU) UNDAKU.set(d, [b, 'ﾞ']);
for (const [b, d] of HANDAKU) UNDAKU.set(d, [b, 'ﾟ']);

/** 半角カナの範囲か（句読点なども含む） */
const isHalfKana = (ch: string) => H2F.has(ch);

/** 半角 → 全角 */
export function toZenkaku(text: string, o: WidthOpts = WIDTH_ALL): string {
  let out = '';
  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const c = ch.codePointAt(0)!;
    if (c === 0x20) {
      out += o.space ? '\u3000' : ch;
    } else if (c > 0x20 && c < 0x7f) {
      const want = isAlnum(c) ? o.alnum : o.symbol;
      out += want ? String.fromCharCode(c + 0xfee0) : ch;
    } else if (o.kana && isHalfKana(ch)) {
      const full = H2F.get(ch)!;
      const next = chars[i + 1];
      // ｶﾞ → ガ、ﾊﾟ → パ（後ろの濁点も半角のとき）。結合用の濁点（U+3099）が続く場合もまとめる
      if ((next === 'ﾞ' || next === '\u3099') && DAKU.has(full)) {
        out += DAKU.get(full);
        i++;
      } else if ((next === 'ﾟ' || next === '\u309a') && HANDAKU.has(full)) {
        out += HANDAKU.get(full);
        i++;
      } else out += full;
    } else out += ch;
  }
  return out;
}

/** 全角 → 半角 */
export function toHankaku(text: string, o: WidthOpts = WIDTH_ALL): string {
  let out = '';
  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const c = ch.codePointAt(0)!;
    if (c === 0x3000) {
      out += o.space ? ' ' : ch;
    } else if (c >= 0xff01 && c <= 0xff5e) {
      const half = c - 0xfee0;
      const want = isAlnum(half) ? o.alnum : o.symbol;
      out += want ? String.fromCharCode(half) : ch;
    } else if (o.kana && (F2H.has(ch) || UNDAKU.has(ch))) {
      const next = chars[i + 1];
      // カ + 結合用の濁点（U+3099）→ ｶﾞ
      if (next === '\u3099' || next === '\u309a') {
        out += (F2H.get(ch) ?? ch) + (next === '\u3099' ? 'ﾞ' : 'ﾟ');
        i++;
        continue;
      }
      const u = UNDAKU.get(ch);
      if (u) out += (F2H.get(u[0]) ?? u[0]) + u[1];
      else out += F2H.get(ch)!;
    } else out += ch;
  }
  return out;
}

/** 文字の種類ごとの数（全角・半角のどちらが混ざっているかの目安） */
export function widthStats(text: string): { fullAlnum: number; halfAlnum: number; halfKana: number; fullSpace: number } {
  let fullAlnum = 0;
  let halfAlnum = 0;
  let halfKana = 0;
  let fullSpace = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c >= 0xff01 && c <= 0xff5e) fullAlnum++;
    else if (c > 0x20 && c < 0x7f) halfAlnum++;
    else if (isHalfKana(ch)) halfKana++;
    else if (c === 0x3000) fullSpace++;
  }
  return { fullAlnum, halfAlnum, halfKana, fullSpace };
}
