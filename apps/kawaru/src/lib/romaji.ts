/**
 * ローマ字⇔かな。
 * かな → ローマ字: ヘボン式・パスポート式（外務省）・訓令式・ワープロ式（キーボード入力と同じ）。
 * ローマ字 → かな: どの方式で書かれていても読めるように、主な書き方をすべて受けつける。
 */
import { hiraToKata, kataToHira } from './kana.ts';

export type RomajiStyle = 'hepburn' | 'passport' | 'kunrei' | 'wapuro';
export type LongVowel = 'keep' | 'macron' | 'omit';
export type RomajiCase = 'lower' | 'upper' | 'capital';
export type RomajiOpts = { style: RomajiStyle; long: LongVowel; case: RomajiCase };

// ---- かな → ローマ字の表 ----

const ROWS: [string, string, string[]][] = [
  // [かな 5 文字, 子音, 各段の上書き（空なら子音+母音）]
  ['あいうえお', '', []],
  ['かきくけこ', 'k', []],
  ['さしすせそ', 's', ['', 'shi']],
  ['たちつてと', 't', ['', 'chi', 'tsu']],
  ['なにぬねの', 'n', []],
  ['はひふへほ', 'h', ['', '', 'fu']],
  ['まみむめも', 'm', []],
  ['らりるれろ', 'r', []],
  ['がぎぐげご', 'g', []],
  ['ざじずぜぞ', 'z', ['', 'ji']],
  ['だぢづでど', 'd', ['', 'ji', 'zu']],
  ['ばびぶべぼ', 'b', []],
  ['ぱぴぷぺぽ', 'p', []],
];
const VOWELS = ['a', 'i', 'u', 'e', 'o'];

const HEPBURN = new Map<string, string>();
for (const [kana, c, over] of ROWS) for (let i = 0; i < 5; i++) HEPBURN.set(kana[i], over[i] || c + VOWELS[i]);
for (const [k, r] of Object.entries({
  や: 'ya', ゆ: 'yu', よ: 'yo', わ: 'wa', ゐ: 'i', ゑ: 'e', を: 'o', ん: 'n', ゔ: 'vu',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ゎ: 'wa', ゕ: 'ka', ゖ: 'ke',
})) HEPBURN.set(k, r);
// 拗音（きゃ など）
const YOON: [string, string, string][] = [
  ['き', 'ky', 'ky'], ['し', 'sh', 'sy'], ['ち', 'ch', 'ty'], ['に', 'ny', 'ny'], ['ひ', 'hy', 'hy'], ['み', 'my', 'my'], ['り', 'ry', 'ry'],
  ['ぎ', 'gy', 'gy'], ['じ', 'j', 'zy'], ['ぢ', 'j', 'zy'], ['び', 'by', 'by'], ['ぴ', 'py', 'py'],
];
const KUNREI_OVER: Record<string, string> = { し: 'si', ち: 'ti', つ: 'tu', ふ: 'hu', じ: 'zi', ぢ: 'zi', づ: 'zu', を: 'o' };
const WAPURO_OVER: Record<string, string> = {
  ぢ: 'di', づ: 'du', を: 'wo', ゐ: 'wi', ゑ: 'we', ぁ: 'xa', ぃ: 'xi', ぅ: 'xu', ぇ: 'xe', ぉ: 'xo', ゃ: 'xya', ゅ: 'xyu', ょ: 'xyo', ゎ: 'xwa', ゕ: 'xka', ゖ: 'xke',
  ぢゃ: 'dya', ぢゅ: 'dyu', ぢょ: 'dyo',
};
// 外来語の音（しぇ・てぃ・ふぁ など）
const EXTRA: Record<string, string> = {
  しぇ: 'she', ちぇ: 'che', じぇ: 'je', てぃ: 'ti', でぃ: 'di', とぅ: 'tu', どぅ: 'du', てゅ: 'tyu', でゅ: 'dyu',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo', ふゅ: 'fyu', ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo', ゔゅ: 'vyu',
  うぃ: 'wi', うぇ: 'we', うぉ: 'wo', つぁ: 'tsa', つぃ: 'tsi', つぇ: 'tse', つぉ: 'tso', いぇ: 'ye', くぁ: 'kwa', ぐぁ: 'gwa',
};
const WAPURO_EXTRA: Record<string, string> = { てぃ: 'thi', でぃ: 'dhi', とぅ: 'twu', どぅ: 'dwu', てゅ: 'thu', でゅ: 'dhu', うぃ: 'whi', うぇ: 'whe', うぉ: 'who', いぇ: 'ye' };

function table(style: RomajiStyle): Map<string, string> {
  const t = new Map(HEPBURN);
  const kunrei = style === 'kunrei';
  for (const [k, hep, kun] of YOON) {
    const head = kunrei ? kun : hep;
    t.set(k + 'ゃ', head + 'a');
    t.set(k + 'ゅ', head + 'u');
    t.set(k + 'ょ', head + 'o');
  }
  for (const [k, r] of Object.entries(EXTRA)) t.set(k, r);
  if (kunrei) for (const [k, r] of Object.entries(KUNREI_OVER)) t.set(k, r);
  if (style === 'wapuro') {
    for (const [k, r] of Object.entries(WAPURO_OVER)) t.set(k, r);
    for (const [k, r] of Object.entries(WAPURO_EXTRA)) t.set(k, r);
  }
  return t;
}
const TABLES = new Map<RomajiStyle, Map<string, string>>();
const tableFor = (s: RomajiStyle) => {
  let t = TABLES.get(s);
  if (!t) TABLES.set(s, (t = table(s)));
  return t;
};

const MACRON: Record<string, string> = { a: 'ā', i: 'ī', u: 'ū', e: 'ē', o: 'ō' };
const isVowel = (c: string | undefined) => !!c && 'aiueo'.includes(c);

/** かな（ひらがな・カタカナ）→ ローマ字 */
export function kanaToRomaji(text: string, o: RomajiOpts): string {
  const src = kataToHira(text);
  const t = tableFor(o.style);
  const long: LongVowel = o.style === 'passport' ? 'omit' : o.style === 'wapuro' ? 'keep' : o.long;
  // 1. 音節に分ける
  type Tok = { kana: string; roma: string | null };
  const toks: Tok[] = [];
  for (let i = 0; i < src.length; ) {
    const two = src.slice(i, i + 2);
    if (two.length === 2 && t.has(two)) {
      toks.push({ kana: two, roma: t.get(two)! });
      i += 2;
      continue;
    }
    const cp = src.codePointAt(i)!;
    const ch = String.fromCodePoint(cp);
    if (ch === 'っ' || ch === 'ー') toks.push({ kana: ch, roma: null });
    else toks.push({ kana: ch, roma: t.get(ch) ?? null });
    i += ch.length;
  }
  // 2. 前後を見て、っ・ん・ー・長音を決める
  const out: string[] = [];
  const lastVowel = () => {
    for (let j = out.length - 1; j >= 0; j--) {
      const s = out[j];
      if (!s) continue;
      const c = s[s.length - 1];
      const plain = Object.entries(MACRON).find(([, m]) => m === c)?.[0];
      return isVowel(c) ? c : plain;
    }
    return undefined;
  };
  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    const next = toks[i + 1]?.roma ?? null;
    if (tk.kana === 'っ') {
      if (next && /^[bcdfghjklmpqrstvwxyz]/.test(next)) out.push(o.style === 'wapuro' ? next[0] : next.startsWith('ch') && o.style !== 'kunrei' ? 't' : next[0]);
      else out.push(o.style === 'wapuro' ? 'xtu' : '');
      continue;
    }
    if (tk.kana === 'ん') {
      if (o.style === 'wapuro') out.push('nn');
      else if (o.style === 'passport' && next && /^[bmp]/.test(next)) out.push('m');
      else if (o.style !== 'passport' && next && (isVowel(next[0]) || next[0] === 'y')) out.push("n'");
      else out.push('n');
      continue;
    }
    if (tk.kana === 'ー') {
      const v = lastVowel();
      if (o.style === 'wapuro') out.push('-');
      else if (!v || long === 'omit') out.push('');
      else if (long === 'macron') replaceLastVowel(out, MACRON[v]);
      else out.push(v);
      continue;
    }
    if (tk.roma === null) {
      out.push(tk.kana);
      continue;
    }
    // 長音（おう・おお・うう・ああ・ええ）
    const prev = toks[i - 1];
    const pv = prev && prev.roma && prev.kana !== 'ん' ? lastVowel() : undefined;
    if (long !== 'keep' && pv && (tk.roma === 'u' || tk.roma === 'o') && tk.kana.length === 1 && 'うお'.includes(tk.kana)) {
      const isLong = (pv === 'o' && (tk.roma === 'u' || tk.roma === 'o')) || (pv === 'u' && tk.roma === 'u');
      if (isLong) {
        if (long === 'macron') replaceLastVowel(out, MACRON[pv]);
        out.push('');
        continue;
      }
    }
    if (long === 'macron' && pv && tk.kana.length === 1 && ((pv === 'a' && tk.kana === 'あ') || (pv === 'e' && tk.kana === 'え'))) {
      replaceLastVowel(out, MACRON[pv]);
      out.push('');
      continue;
    }
    out.push(tk.roma);
  }
  const s = out.join('');
  if (o.case === 'upper') return s.toUpperCase();
  if (o.case === 'capital') return s.replace(/(^|[^A-Za-zāīūēō'])([a-zāīūēō])/g, (_m, p: string, c: string) => p + c.toUpperCase());
  return s;
}

function replaceLastVowel(out: string[], rep: string) {
  for (let j = out.length - 1; j >= 0; j--) {
    if (!out[j]) continue;
    out[j] = out[j].slice(0, -1) + rep;
    return;
  }
}

// ---- ローマ字 → かな ----

const R2K = new Map<string, string>();
(() => {
  for (const style of ['kunrei', 'wapuro', 'hepburn'] as const) {
    for (const [k, r] of tableFor(style)) if (!r.includes("'") && !R2K.has(r)) R2K.set(r, k);
  }
  const more: Record<string, string> = {
    a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お', wo: 'を', wi: 'うぃ', we: 'うぇ', ye: 'いぇ', ji: 'じ', zi: 'じ', di: 'ぢ', du: 'づ', dzu: 'づ',
    ja: 'じゃ', ju: 'じゅ', jo: 'じょ', je: 'じぇ', jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ', zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ',
    cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ', tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ', ti: 'ち', tu: 'つ', si: 'し', hu: 'ふ', fu: 'ふ',
    sya: 'しゃ', syu: 'しゅ', syo: 'しょ', thi: 'てぃ', dhi: 'でぃ', thu: 'てゅ', dhu: 'でゅ', twu: 'とぅ', dwu: 'どぅ',
    ca: 'か', ci: 'し', cu: 'く', ce: 'せ', co: 'こ', qa: 'くぁ', qi: 'くぃ', qe: 'くぇ', qo: 'くぉ', la: 'ぁ', li: 'ぃ', lu: 'ぅ', le: 'ぇ', lo: 'ぉ',
    xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ', xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ', lya: 'ゃ', lyu: 'ゅ', lyo: 'ょ', xtu: 'っ', ltu: 'っ', xtsu: 'っ', ltsu: 'っ', xwa: 'ゎ', lwa: 'ゎ',
    xka: 'ゕ', xke: 'ゖ', va: 'ゔぁ', vi: 'ゔぃ', vu: 'ゔ', ve: 'ゔぇ', vo: 'ゔぉ', whi: 'うぃ', whe: 'うぇ', who: 'うぉ', wu: 'う', yi: 'い',
    tsa: 'つぁ', tsi: 'つぃ', tse: 'つぇ', tso: 'つぉ', kwa: 'くぁ', gwa: 'ぐぁ', she: 'しぇ', che: 'ちぇ', fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ', fyu: 'ふゅ',
  };
  for (const [r, k] of Object.entries(more)) R2K.set(r, k);
})();

const DEMACRON: Record<string, string> = { ā: 'aa', ī: 'ii', ū: 'uu', ē: 'ee', ō: 'ou', â: 'aa', î: 'ii', û: 'uu', ê: 'ee', ô: 'ou' };

/** ローマ字 → かな（ひらがな・カタカナ）。読めない英字はそのまま残す */
export function romajiToKana(text: string, to: 'hira' | 'kata' = 'hira'): string {
  let out = '';
  // ā → aa、ō → ou のように先に開く
  const src = text.normalize('NFC').replace(/[āīūēōâîûêôĀĪŪĒŌÂÎÛÊÔ]/g, (m) => DEMACRON[m.toLowerCase()]);
  let i = 0;
  const lower = (k: number) => (src[k] ?? '').toLowerCase();
  const isLetter = (c: string) => /^[a-z]$/.test(c);
  while (i < src.length) {
    const c = lower(i);
    if (!isLetter(c)) {
      // ra-men → らーめん（英字のあいだのハイフン）
      if ((c === '-' || c === '^') && i > 0 && isLetter(lower(i - 1)) && /[a-zāīūēō]/i.test(src[i + 1] ?? '')) out += 'ー';
      else if (c === "'" && i > 0 && lower(i - 1) === 'n') {
        /* n' の ' は読み飛ばす */
      } else out += src[i];
      i++;
      continue;
    }
    const n1 = lower(i + 1);
    const n2 = lower(i + 2);
    // ん
    if (c === 'n') {
      if (n1 === "'") {
        out += 'ん';
        i += 2;
        continue;
      }
      if (n1 === 'n') {
        out += 'ん';
        i += isVowel(n2) || n2 === 'y' ? 1 : 2;
        continue;
      }
      if (!isVowel(n1) && n1 !== 'y') {
        out += 'ん';
        i++;
        continue;
      }
    }
    // shimbun → しんぶん
    if (c === 'm' && /^[bpm]$/.test(n1)) {
      out += 'ん';
      i++;
      continue;
    }
    // 促音（kk・tch）
    if ((c === n1 && c !== 'n' && !isVowel(c) && isLetter(n1)) || (c === 't' && n1 === 'c' && n2 === 'h')) {
      out += 'っ';
      i++;
      continue;
    }
    let matched = false;
    for (let len = 4; len >= 1; len--) {
      let chunk = '';
      for (let k = 0; k < len; k++) chunk += lower(i + k);
      if (chunk.length !== len) continue;
      const k = R2K.get(chunk);
      if (k) {
        out += k;
        i += len;
        matched = true;
        break;
      }
    }
    if (!matched) {
      out += src[i];
      i++;
    }
  }
  return to === 'kata' ? hiraToKata(out) : out;
}
