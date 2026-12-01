/**
 * ローマ字入力の判定。よみ（ひらがな・カタカナ・記号・英数字）を「打つ単位」に分け、
 * 単位ごとに受け付ける打ち方（例: し = si / shi / ci）を並べる。
 * - 「ん」: nn・xn・n'。次の単位が母音・や行・な行・「ん」で始まらないときは n 1 つでもよい
 * - 「っ」: 次の単位の子音を重ねる（っか = kka）か、xtu・ltu・xtsu・ltsu
 * - 拗音（しゃ など）: sha・sya のほか、し + ゃ を分けた shixya・silya も受け付ける
 * DOM に触れない純粋な関数だけ。
 */

/** 単独のかな → 打ち方（先頭が短い打ち方。ガイドの並び順は prefer で入れ替える） */
const SINGLE: Record<string, string[]> = {
  あ: ['a'], い: ['i', 'yi'], う: ['u', 'wu', 'whu'], え: ['e'], お: ['o'],
  か: ['ka', 'ca'], き: ['ki'], く: ['ku', 'cu', 'qu'], け: ['ke'], こ: ['ko', 'co'],
  さ: ['sa'], し: ['si', 'shi', 'ci'], す: ['su'], せ: ['se', 'ce'], そ: ['so'],
  た: ['ta'], ち: ['ti', 'chi'], つ: ['tu', 'tsu'], て: ['te'], と: ['to'],
  な: ['na'], に: ['ni'], ぬ: ['nu'], ね: ['ne'], の: ['no'],
  は: ['ha'], ひ: ['hi'], ふ: ['hu', 'fu'], へ: ['he'], ほ: ['ho'],
  ま: ['ma'], み: ['mi'], む: ['mu'], め: ['me'], も: ['mo'],
  や: ['ya'], ゆ: ['yu'], よ: ['yo'],
  ら: ['ra'], り: ['ri'], る: ['ru'], れ: ['re'], ろ: ['ro'],
  わ: ['wa'], ゐ: ['wyi'], ゑ: ['wye'], を: ['wo'],
  が: ['ga'], ぎ: ['gi'], ぐ: ['gu'], げ: ['ge'], ご: ['go'],
  ざ: ['za'], じ: ['zi', 'ji'], ず: ['zu'], ぜ: ['ze'], ぞ: ['zo'],
  だ: ['da'], ぢ: ['di'], づ: ['du'], で: ['de'], ど: ['do'],
  ば: ['ba'], び: ['bi'], ぶ: ['bu'], べ: ['be'], ぼ: ['bo'],
  ぱ: ['pa'], ぴ: ['pi'], ぷ: ['pu'], ぺ: ['pe'], ぽ: ['po'],
  ゔ: ['vu'],
  ぁ: ['xa', 'la'], ぃ: ['xi', 'li', 'xyi', 'lyi'], ぅ: ['xu', 'lu'], ぇ: ['xe', 'le', 'xye', 'lye'], ぉ: ['xo', 'lo'],
  ゃ: ['xya', 'lya'], ゅ: ['xyu', 'lyu'], ょ: ['xyo', 'lyo'], ゎ: ['xwa', 'lwa'],
  っ: ['xtu', 'ltu', 'xtsu', 'ltsu'],
  ゕ: ['xka', 'lka'], ゖ: ['xke', 'lke'],
};


/** 2 文字のかな（拗音など） → 打ち方 */
const DOUBLE: Record<string, string[]> = {};
function addRow(base: string, cons: string[], extra: Partial<Record<'ゃ' | 'ぃ' | 'ゅ' | 'ぇ' | 'ょ', string[]>> = {}) {
  const vow: Record<string, string> = { ゃ: 'a', ぃ: 'i', ゅ: 'u', ぇ: 'e', ょ: 'o' };
  for (const [small, v] of Object.entries(vow)) {
    DOUBLE[base + small] = [...cons.map((c) => c + v), ...(extra[small as keyof typeof extra] ?? [])];
  }
}
addRow('き', ['ky']);
addRow('し', ['sy', 'sh']);
DOUBLE['しぃ'] = ['syi'];
addRow('ち', ['ty', 'ch', 'cy']);
DOUBLE['ちぃ'] = ['tyi', 'cyi'];
addRow('に', ['ny']);
addRow('ひ', ['hy']);
addRow('み', ['my']);
addRow('り', ['ry']);
addRow('ぎ', ['gy']);
addRow('じ', ['zy', 'j', 'jy']);
DOUBLE['じぃ'] = ['zyi', 'jyi'];
addRow('ぢ', ['dy']);
addRow('び', ['by']);
addRow('ぴ', ['py']);
Object.assign(DOUBLE, {
  ふぁ: ['fa', 'fwa'], ふぃ: ['fi', 'fwi', 'fyi'], ふぇ: ['fe', 'fwe', 'fye'], ふぉ: ['fo', 'fwo'],
  ふゃ: ['fya'], ふゅ: ['fyu'], ふょ: ['fyo'],
  てぃ: ['thi'], てゃ: ['tha'], てゅ: ['thu'], てぇ: ['the'], てょ: ['tho'],
  でぃ: ['dhi'], でゃ: ['dha'], でゅ: ['dhu'], でぇ: ['dhe'], でょ: ['dho'],
  とぁ: ['twa'], とぃ: ['twi'], とぅ: ['twu'], とぇ: ['twe'], とぉ: ['two'],
  どぁ: ['dwa'], どぃ: ['dwi'], どぅ: ['dwu'], どぇ: ['dwe'], どぉ: ['dwo'],
  うぁ: ['wha'], うぃ: ['wi', 'whi'], うぇ: ['we', 'whe'], うぉ: ['who'],
  ゔぁ: ['va'], ゔぃ: ['vi', 'vyi'], ゔぇ: ['ve', 'vye'], ゔぉ: ['vo'], ゔゃ: ['vya'], ゔゅ: ['vyu'], ゔょ: ['vyo'],
  つぁ: ['tsa'], つぃ: ['tsi'], つぇ: ['tse'], つぉ: ['tso'],
  くぁ: ['qa', 'kwa', 'qwa'], くぃ: ['qi', 'qwi', 'qyi'], くぅ: ['qwu'], くぇ: ['qe', 'qwe', 'qye'], くぉ: ['qo', 'qwo'],
  ぐぁ: ['gwa'], ぐぃ: ['gwi'], ぐぅ: ['gwu'], ぐぇ: ['gwe'], ぐぉ: ['gwo'],
  すぁ: ['swa'], すぃ: ['swi'], すぅ: ['swu'], すぇ: ['swe'], すぉ: ['swo'],
  いぇ: ['ye'],
  きぃ: ['kyi'],
});

/** 全角の記号・英数字 → 打つ文字 */
const SYMBOL: Record<string, string> = {
  '、': ',', '。': '.', '，': ',', '．': '.', 'ー': '-', '－': '-', '―': '-', '‐': '-',
  '「': '[', '」': ']', '『': '[', '』': ']', '［': '[', '］': ']', '・': '/', '〜': '~', '～': '~',
  '！': '!', '？': '?', '：': ':', '；': ';', '（': '(', '）': ')', '｛': '{', '｝': '}', '＜': '<', '＞': '>',
  '＝': '=', '＋': '+', '＊': '*', '／': '/', '＼': '\\', '￥': '\\', '¥': '\\', '＃': '#', '＄': '$', '％': '%',
  '＆': '&', '＠': '@', '＾': '^', '＿': '_', '｜': '|', '＂': '"', '”': '"', '“': '"', '’': "'", '‘': "'", '＇': "'",
  '　': ' ',
};

/** カタカナをひらがなに（ー などはそのまま） */
export function toHiragana(s: string): string {
  return s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/ヴ/g, 'ゔ');
}

/** 全角英数字を半角に */
export function toHalfWidth(s: string): string {
  return s.replace(/[！-～]/g, (c) => SYMBOL[c] ?? String.fromCharCode(c.charCodeAt(0) - 0xfee0));
}

export type Unit = {
  /** 画面に出すよみ（例: しゃ、っか、、） */
  kana: string;
  /** 受け付ける打ち方（すべて小文字。英語・記号の単位はその文字そのまま） */
  cands: string[];
  /** かなの単位か（false なら英数字・記号で、大文字小文字を区別する） */
  kanaUnit: boolean;
};

const SMALL = 'ぁぃぅぇぉゃゅょゎ';
const NO_SINGLE_N = /^[aiueoyn']/;
/** 子音として重ねられる文字（っ の重ね打ち）。n と母音は不可 */
const DOUBLABLE = /^[bcdfghjklmpqrstvwxyz]/;

function unique(xs: string[]): string[] {
  return [...new Set(xs)];
}

/** 1 文字の英数字・記号の単位（かなの文中の全角記号は半角に直す） */
function charUnit(ch: string): Unit {
  const c = SYMBOL[ch] ?? toHalfWidth(ch);
  return { kana: ch, cands: [c], kanaUnit: false };
}

/** よみを打つ単位に分ける。打てない文字（漢字など）が入っていれば unsupported に入れて飛ばす */
export function tokenize(reading: string): { units: Unit[]; unsupported: string[] } {
  const s = toHiragana(reading.normalize('NFC'));
  const raw: Unit[] = [];
  const unsupported: string[] = [];
  const chars = [...s];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const n = chars[i + 1];
    if (c === 'ん') {
      raw.push({ kana: 'ん', cands: ['nn', 'xn', "n'"], kanaUnit: true });
      continue;
    }
    if (n && SMALL.includes(n) && DOUBLE[c + n]) {
      const base = SINGLE[c] ?? [];
      const small = SINGLE[n] ?? [];
      const split = base.flatMap((b) => small.map((m) => b + m));
      raw.push({ kana: c + n, cands: unique([...DOUBLE[c + n], ...split]), kanaUnit: true });
      i++;
      continue;
    }
    if (SINGLE[c]) {
      raw.push({ kana: c, cands: [...SINGLE[c]], kanaUnit: true });
      continue;
    }
    if (c === '\n' || c === '\r' || c === '\t') {
      raw.push({ kana: ' ', cands: [' '], kanaUnit: false });
      continue;
    }
    const half = SYMBOL[c] ?? toHalfWidth(c);
    if (/^[\x20-\x7e]$/.test(half)) {
      raw.push(charUnit(c));
      continue;
    }
    unsupported.push(c);
  }
  // 「ん」の n 1 つ打ち、「っ」の重ね打ちは後ろの単位を見て決める（後ろから処理）
  const units: Unit[] = [];
  for (let i = raw.length - 1; i >= 0; i--) {
    const u = raw[i];
    const next = units[0];
    if (u.kana === 'ん' && next && next.kanaUnit && next.cands.some((c) => !NO_SINGLE_N.test(c))) {
      units.unshift({ ...u, cands: ['n', ...u.cands] });
      continue;
    }
    if (u.kana === 'ん' && next && !next.kanaUnit && /^[^a-zA-Z0-9']/.test(next.cands[0])) {
      // ん、 のように記号が続くときも n 1 つでよい
      units.unshift({ ...u, cands: ['n', ...u.cands] });
      continue;
    }
    if (u.kana === 'っ' && next && next.kanaUnit && next.kana !== 'っ' && next.kana !== 'ん') {
      const doubled = next.cands.filter((c) => DOUBLABLE.test(c)).map((c) => c[0] + c);
      const sep = u.cands.flatMap((x) => next.cands.map((c) => x + c));
      units[0] = { kana: 'っ' + next.kana, cands: unique([...doubled, ...sep]), kanaUnit: true };
      continue;
    }
    units.unshift(u);
  }
  return { units, unsupported };
}

/** ヘボン式寄り（ガイドで shi・chi・tsu・fu・ji を先に出す） */
const HEPBURN: Record<string, string> = {
  し: 'shi', ち: 'chi', つ: 'tsu', ふ: 'fu', じ: 'ji',
  しゃ: 'sha', しゅ: 'shu', しぇ: 'she', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちぇ: 'che', ちょ: 'cho',
  じゃ: 'ja', じゅ: 'ju', じぇ: 'je', じょ: 'jo',
};

export type RomajiStyle = 'kunrei' | 'hepburn';

/** ガイドに出す打ち方の候補順。好み（自分の打ち方を覚えたもの）→ 方式 → 表の順 */
export function preferred(u: Unit, style: RomajiStyle, learned: Record<string, string> = {}): string[] {
  const head = u.kana.startsWith('っ') && u.kana.length > 1 ? u.kana.slice(1) : u.kana;
  const want = learned[head] ?? (style === 'hepburn' ? HEPBURN[head] : undefined);
  if (!want) return u.cands;
  const pick = u.cands.filter((c) => c === want || (u.kana.startsWith('っ') && (c === want[0] + want)));
  return pick.length ? unique([...pick, ...u.cands]) : u.cands;
}

export type KeyResult = 'ok' | 'miss' | 'done';

/**
 * 1 つの文（よみ）の入力状態。input(key) で 1 打ずつ判定する。
 * ミスした打鍵は進めない（同じ場所から打ち直す）。
 */
export class Matcher {
  readonly units: Unit[];
  readonly unsupported: string[];
  /** いま打っている単位 */
  idx = 0;
  /** いまの単位で打ち終えた文字 */
  buf = '';
  /** 打ち終えた単位ごとの、実際の打ち方 */
  typed: string[] = [];
  style: RomajiStyle;
  learned: Record<string, string>;
  /** 大文字と小文字を区別するか（英語・記号の単位のみ。かなの単位は常に区別しない） */
  caseSensitive: boolean;

  constructor(reading: string, opt: { style?: RomajiStyle; learned?: Record<string, string>; caseSensitive?: boolean } = {}) {
    const t = tokenize(reading);
    this.units = t.units;
    this.unsupported = t.unsupported;
    this.style = opt.style ?? 'kunrei';
    this.learned = opt.learned ?? {};
    this.caseSensitive = opt.caseSensitive ?? true;
  }

  get done(): boolean {
    return this.idx >= this.units.length;
  }

  private norm(u: Unit, key: string): string {
    return u.kanaUnit || !this.caseSensitive ? key.toLowerCase() : key;
  }

  private candsOf(u: Unit): string[] {
    return u.kanaUnit || this.caseSensitive ? u.cands : u.cands.map((c) => c.toLowerCase());
  }

  private commit(as: string) {
    this.typed.push(as);
    this.idx++;
    this.buf = '';
  }

  /** この打鍵が正しいか（状態は変えない） */
  accepts(key: string): boolean {
    if (this.done || key.length !== 1) return false;
    const u = this.units[this.idx];
    const next = this.buf + this.norm(u, key);
    if (this.candsOf(u).some((c) => c.startsWith(next))) return true;
    if (this.candsOf(u).includes(this.buf)) {
      const nu = this.units[this.idx + 1];
      if (nu && this.candsOf(nu).some((c) => c.startsWith(this.norm(nu, key)))) return true;
    }
    return false;
  }

  input(key: string): KeyResult {
    if (this.done) return 'done';
    if (key.length !== 1) return 'miss';
    const u = this.units[this.idx];
    const k = this.norm(u, key);
    const next = this.buf + k;
    const cands = this.candsOf(u);
    const matches = cands.filter((c) => c.startsWith(next));
    if (matches.length) {
      this.buf = next;
      if (matches.includes(next) && !matches.some((c) => c.length > next.length)) this.commit(next);
      return this.done ? 'done' : 'ok';
    }
    // 「ん」の n のように、打ち終えたとも続きとも取れる状態で、次の単位の打鍵が来たとき
    if (cands.includes(this.buf)) {
      const nu = this.units[this.idx + 1];
      if (nu && this.candsOf(nu).some((c) => c.startsWith(this.norm(nu, key)))) {
        this.commit(this.buf);
        return this.input(key);
      }
    }
    return 'miss';
  }

  /** いまの単位で、ガイドとして出す打ち方（打ち終えた部分と合うもの） */
  private guideFor(i: number): string {
    const u = this.units[i];
    const order = preferred(u, this.style, this.learned);
    if (i !== this.idx) {
      // 「ん」の n 1 つ打ちは、次が母音などでないときだけ（候補にあるときは先頭）
      return order[0];
    }
    const hit = order.find((c) => this.norm(u, c).startsWith(this.buf));
    return hit ?? order[0];
  }

  /** 打ち終えたローマ字と、これから打つローマ字（ガイド） */
  guide(): { done: string; rest: string } {
    const done = this.typed.join('') + this.buf;
    if (this.done) return { done, rest: '' };
    const cur = this.guideFor(this.idx);
    let rest = cur.slice(this.buf.length);
    for (let i = this.idx + 1; i < this.units.length; i++) rest += this.guideFor(i);
    return { done, rest };
  }

  /** 次に押すキー（ガイドどおりに打つ場合） */
  nextKey(): string {
    if (this.done) return '';
    const g = this.guide();
    return g.rest[0] ?? '';
  }

  /** 打ち終えたよみの文字数（かな表示の色分けに使う） */
  kanaDone(): number {
    let n = 0;
    for (let i = 0; i < this.idx; i++) n += [...this.units[i].kana].length;
    return n;
  }

  /** よみの全体（単位をつないだもの） */
  kanaText(): string {
    return this.units.map((u) => u.kana).join('');
  }

  /** 実際に打った打ち方を覚える（ガイドを自分の打ち方に合わせる） */
  learnedFromTyped(): Record<string, string> {
    const out: Record<string, string> = {};
    this.typed.forEach((t, i) => {
      const u = this.units[i];
      if (!u || !u.kanaUnit || u.cands.length < 2) return;
      if (u.kana.startsWith('っ') && u.kana.length > 1) {
        const head = u.kana.slice(1);
        if (t.length > 1 && t[0] === t[1]) out[head] = t.slice(1);
        return;
      }
      if (u.kana === 'ん') return;
      out[u.kana] = t;
    });
    return out;
  }
}

/** よみ全体を、ガイドどおりに打ったときのローマ字（テスト・表示用） */
export function romanize(reading: string, style: RomajiStyle = 'kunrei'): string {
  return new Matcher(reading, { style }).guide().rest;
}
