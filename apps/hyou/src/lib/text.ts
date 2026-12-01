/** セルの文字の整形（全角半角・空白・かな・大文字小文字）。表の「整形」で使う */

const HALF_KANA = 'ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ';
const FULL_KANA = 'ヲァィゥェォャュョッーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン';
const HALF_PUNCT: Record<string, string> = { '｡': '。', '｢': '「', '｣': '」', '､': '、', '･': '・' };
const DAKU = 'カキクケコサシスセソタチツテトハヒフヘホウ';
const DAKU_TO = 'ガギグゲゴザジズゼゾダヂヅデドバビブベボヴ';
const HANDAKU = 'ハヒフヘホ';
const HANDAKU_TO = 'パピプペポ';

/** 半角カナ → 全角カナ（濁点・半濁点は 1 文字にまとめる） */
export function kanaToFull(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const k = HALF_KANA.indexOf(c);
    if (k < 0) {
      out += HALF_PUNCT[c] ?? (c === 'ﾞ' ? '゛' : c === 'ﾟ' ? '゜' : c);
      continue;
    }
    let f = FULL_KANA[k];
    const next = s[i + 1];
    if (next === 'ﾞ' && DAKU.includes(f)) {
      f = DAKU_TO[DAKU.indexOf(f)];
      i++;
    } else if (next === 'ﾟ' && HANDAKU.includes(f)) {
      f = HANDAKU_TO[HANDAKU.indexOf(f)];
      i++;
    }
    out += f;
  }
  return out;
}

/** 全角カナ → 半角カナ */
export function kanaToHalf(s: string): string {
  let out = '';
  for (const c of s) {
    let k = FULL_KANA.indexOf(c);
    if (k >= 0) {
      out += HALF_KANA[k];
      continue;
    }
    k = DAKU_TO.indexOf(c);
    if (k >= 0) {
      out += HALF_KANA[FULL_KANA.indexOf(DAKU[k])] + 'ﾞ';
      continue;
    }
    k = HANDAKU_TO.indexOf(c);
    if (k >= 0) {
      out += HALF_KANA[FULL_KANA.indexOf(HANDAKU[k])] + 'ﾟ';
      continue;
    }
    const p = Object.entries(HALF_PUNCT).find(([, v]) => v === c);
    out += p ? p[0] : c;
  }
  return out;
}

/** 全角の英数字・記号 → 半角（円記号・波ダッシュはそのまま） */
export const alnumToHalf = (s: string) => s.replace(/[！-～]/g, (c) => (c === '￥' ? c : String.fromCharCode(c.charCodeAt(0) - 0xfee0)));
/** 半角の英数字・記号 → 全角 */
export const alnumToFull = (s: string) => s.replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0));
/** 英数字だけ半角に（記号はそのまま） */
export const digitsAlphaToHalf = (s: string) => s.replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

export const hiraToKata = (s: string) => s.replace(/[ぁ-ゖゝゞ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
export const kataToHira = (s: string) => s.replace(/[ァ-ヶヽヾ]/g, (c) => (c === 'ヵ' || c === 'ヶ' ? c : String.fromCharCode(c.charCodeAt(0) - 0x60)));

/** ハイフンのような文字（‐ − ― ー の数字のあいだ など）を半角の - に */
export const unifyHyphen = (s: string) => s.replace(/(?<=[0-9０-９])[‐‑‒–—―−－ー](?=[0-9０-９])/g, '-');

export type NormalizeAction =
  | 'trim'
  | 'collapse'
  | 'removeSpaces'
  | 'alnumHalf'
  | 'alnumFull'
  | 'kanaFull'
  | 'kanaHalf'
  | 'spaceHalf'
  | 'spaceFull'
  | 'hiraToKata'
  | 'kataToHira'
  | 'upper'
  | 'lower'
  | 'removeNewlines'
  | 'hyphen';

export const NORMALIZE_LABEL: Record<NormalizeAction, string> = {
  trim: '前後の空白を削除',
  collapse: '続いた空白を 1 つに',
  removeSpaces: '空白をすべて削除',
  alnumHalf: '英数字・記号を半角に',
  alnumFull: '英数字・記号を全角に',
  kanaFull: '半角カナを全角に',
  kanaHalf: '全角カナを半角に',
  spaceHalf: '全角スペースを半角に',
  spaceFull: '半角スペースを全角に',
  hiraToKata: 'ひらがなをカタカナに',
  kataToHira: 'カタカナをひらがなに',
  upper: '英字を大文字に',
  lower: '英字を小文字に',
  removeNewlines: 'セル内の改行を削除',
  hyphen: '数字のあいだの「ー」「－」を - に',
};

export function normalizeCell(s: string, actions: NormalizeAction[]): string {
  let v = s;
  for (const a of actions) {
    switch (a) {
      case 'trim':
        v = v.replace(/^[\s　]+|[\s　]+$/g, '');
        break;
      case 'collapse':
        v = v.replace(/[ 　\t]{2,}/g, (m) => (m.includes('　') && !m.includes(' ') ? '　' : ' '));
        break;
      case 'removeSpaces':
        v = v.replace(/[ 　\t]/g, '');
        break;
      case 'alnumHalf':
        v = alnumToHalf(v);
        break;
      case 'alnumFull':
        v = alnumToFull(v);
        break;
      case 'kanaFull':
        v = kanaToFull(v);
        break;
      case 'kanaHalf':
        v = kanaToHalf(v);
        break;
      case 'spaceHalf':
        v = v.replace(/　/g, ' ');
        break;
      case 'spaceFull':
        v = v.replace(/ /g, '　');
        break;
      case 'hiraToKata':
        v = hiraToKata(v);
        break;
      case 'kataToHira':
        v = kataToHira(v);
        break;
      case 'upper':
        v = v.replace(/[a-zａ-ｚ]+/g, (m) => m.toUpperCase());
        break;
      case 'lower':
        v = v.replace(/[A-ZＡ-Ｚ]+/g, (m) => m.toLowerCase());
        break;
      case 'removeNewlines':
        v = v.replace(/\r\n|\r|\n/g, '');
        break;
      case 'hyphen':
        v = unifyHyphen(v);
        break;
    }
  }
  return v;
}
