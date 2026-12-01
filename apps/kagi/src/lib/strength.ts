/**
 * パスワードの強度チェック（すべて端末内で計算。入力は保存も送信もしない）。
 *
 * 1. 文字の種類から見た「見かけのエントロピー」= 長さ × log2(使っている文字種の合計数)
 * 2. よくあるパターン（よく使われるパスワード・キーボード配列・連続・繰り返し・日付）を見つけ、
 *    パターン部分は「攻撃者が試す候補の数」で数え直した「実質のエントロピー」を出す
 *    （位置ごとの最小値を動的計画法で求める。zxcvbn などの考え方を簡単にしたもの）
 */

export const COMMON_PASSWORDS = [
  'password', 'passw0rd', 'p@ssw0rd', 'pass', 'qwerty', 'qwertyuiop', 'asdfgh', 'asdfghjkl', 'zxcvbn', 'abc123', 'abcdef', 'iloveyou', 'admin', 'administrator',
  'welcome', 'letmein', 'monkey', 'dragon', 'master', 'sunshine', 'princess', 'football', 'baseball', 'soccer', 'superman', 'batman', 'starwars', 'shadow',
  'michael', 'jennifer', 'trustno1', 'whatever', 'freedom', 'secret', 'login', 'guest', 'test', 'hello', 'hellokitty', 'pokemon', 'naruto', 'doraemon',
  'sakura', 'tokyo', 'nihon', 'japan', 'pikachu', 'anpanman', 'hiroshi', 'takashi', 'yamada', 'tanaka', 'suzuki', 'sato', 'love', 'lovely', 'angel',
  'cherry', 'flower', 'summer', 'winter', 'spring', 'autumn', 'computer', 'internet', 'google', 'apple', 'samsung', 'iphone', 'android', 'windows',
  'changeme', 'default', 'root', 'toor', 'user', 'qazwsx', 'zaq12wsx', '1q2w3e4r', '1qaz2wsx', 'aaaaaa', 'abcd1234', 'pass1234', 'password1', 'qwerty123',
  'myname', 'mypass', 'temp', 'access', 'mustang', 'killer', 'ninja', 'cookie', 'chocolate', 'banana', 'orange', 'purple', 'kitty', 'puppy',
];

const KEYBOARD_ROWS = ['1234567890-^', 'qwertyuiop@[', 'asdfghjkl;:]', 'zxcvbnm,./', '!"#$%&\'()', '1qaz', '2wsx', '3edc', '4rfv', '5tgb', '6yhn', '7ujm', '8ik,', '9ol.', '0p;/'];
const LEET: Record<string, string> = { '@': 'a', '4': 'a', '3': 'e', '1': 'i', '!': 'i', '0': 'o', '$': 's', '5': 's', '7': 't', '+': 't', '9': 'g', '8': 'b' };

export type PatternKind = 'common' | 'keyboard' | 'sequence' | 'repeat' | 'date' | 'year';
export type Match = { kind: PatternKind; i: number; j: number; token: string; bits: number };

const log2 = Math.log2;

export type CharClasses = { lower: boolean; upper: boolean; digits: boolean; symbols: boolean; other: boolean };

export function classes(pw: string): CharClasses {
  return {
    lower: /[a-z]/.test(pw),
    upper: /[A-Z]/.test(pw),
    digits: /[0-9]/.test(pw),
    symbols: /[\x20-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e]/.test(pw),
    other: /[^\x20-\x7e]/u.test(pw),
  };
}

/** 文字の種類の合計数（全角・日本語などは 100 種類とみなす控えめな数え方） */
export function poolSize(pw: string): number {
  const c = classes(pw);
  return (c.lower ? 26 : 0) + (c.upper ? 26 : 0) + (c.digits ? 10 : 0) + (c.symbols ? 33 : 0) + (c.other ? 100 : 0);
}

/** 見かけのエントロピー（文字数はコードポイント単位） */
export function naiveEntropy(pw: string): number {
  const n = Array.from(pw).length;
  const k = poolSize(pw);
  return n && k ? n * log2(k) : 0;
}

const unleet = (s: string) => s.toLowerCase().replace(/[@43!10$57+98]/g, (c) => LEET[c] ?? c);

function caseBits(token: string): number {
  if (token === token.toLowerCase()) return 0;
  if (token === token.toUpperCase() || /^[A-Z][^A-Z]*$/.test(token)) return 1;
  return Math.min(token.length, 4);
}

/** パターンを全部探す（重なりあり） */
export function findPatterns(pw: string): Match[] {
  const chars = Array.from(pw);
  const s = chars.join('');
  const lower = chars.map((c) => c.toLowerCase());
  const out: Match[] = [];
  const n = chars.length;
  const tok = (i: number, j: number) => chars.slice(i, j + 1).join('');

  // よく使われるパスワード・単語（大文字小文字・記号への置き換え（leet）も見る）
  const leetLower = chars.map((c) => unleet(c));
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      const raw = lower.slice(i, j + 1).join('');
      const un = leetLower.slice(i, j + 1).join('');
      const idx = COMMON_PASSWORDS.indexOf(raw) >= 0 ? COMMON_PASSWORDS.indexOf(raw) : COMMON_PASSWORDS.indexOf(un);
      if (idx >= 0) {
        const t = tok(i, j);
        const leetBits = raw === COMMON_PASSWORDS[idx] ? 0 : 1;
        out.push({ kind: 'common', i, j, token: t, bits: log2(idx + 2) + caseBits(t) + leetBits });
      }
    }
  }

  // キーボード配列（4 文字以上、逆向きも）
  for (const row of KEYBOARD_ROWS) {
    for (const r of [row, Array.from(row).reverse().join('')]) {
      for (let i = 0; i < n; i++) {
        let j = i;
        let p = r.indexOf(lower[i]);
        if (p < 0) continue;
        while (j + 1 < n && r[p + 1] !== undefined && lower[j + 1] === r[p + 1]) {
          j++;
          p++;
        }
        if (j - i + 1 >= 4) out.push({ kind: 'keyboard', i, j, token: tok(i, j), bits: log2(KEYBOARD_ROWS.length * 2 * 12) + log2(j - i + 1) + caseBits(tok(i, j)) });
      }
    }
  }

  // 連続（abc・123・cba・987。3 文字以上）
  {
    let i = 0;
    while (i < n - 1) {
      const d = chars[i + 1].codePointAt(0)! - chars[i].codePointAt(0)!;
      const ok = (a: string) => /[a-z0-9]/i.test(a);
      if ((d === 1 || d === -1) && ok(chars[i]) && ok(chars[i + 1])) {
        let j = i + 1;
        while (j + 1 < n && ok(chars[j + 1]) && chars[j + 1].codePointAt(0)! - chars[j].codePointAt(0)! === d) j++;
        if (j - i + 1 >= 3) {
          const base = /[0-9]/.test(chars[i]) ? log2(10) : log2(26);
          out.push({ kind: 'sequence', i, j, token: tok(i, j), bits: base + log2(j - i + 1) + (d < 0 ? 1 : 0) });
          i = j;
          continue;
        }
      }
      i++;
    }
  }

  // 繰り返し（aaa・abcabc・1212）
  for (let i = 0; i < n; i++) {
    for (let len = 1; len <= Math.floor((n - i) / 2); len++) {
      const unit = chars.slice(i, i + len).join('');
      let k = i + len;
      let times = 1;
      while (k + len <= n && chars.slice(k, k + len).join('') === unit) {
        k += len;
        times++;
      }
      if (times >= 2 && (len > 1 || times >= 3)) {
        const unitBits = Math.max(len * log2(Math.max(poolSize(unit), 10)), 1);
        out.push({ kind: 'repeat', i, j: k - 1, token: tok(i, k - 1), bits: unitBits + log2(times) });
      }
    }
  }

  // 日付（19900101・900101・1990/1/1・0101 のような月日）と西暦
  const dateRes: [RegExp, number][] = [
    [/(19|20)\d\d[-/.]?(0[1-9]|1[0-2])[-/.]?(0[1-9]|[12]\d|3[01])/g, log2(100 * 365)],
    [/(0[1-9]|1[0-2])[-/.]?(0[1-9]|[12]\d|3[01])[-/.]?(19|20)\d\d/g, log2(100 * 365)],
    [/\d\d(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/g, log2(100 * 365)],
  ];
  if (pw.length === s.length) {
    for (const [re, bits] of dateRes) {
      for (const m of s.matchAll(re)) out.push({ kind: 'date', i: m.index!, j: m.index! + m[0].length - 1, token: m[0], bits });
    }
    for (const m of s.matchAll(/(?<!\d)(19[5-9]\d|20[0-4]\d)(?!\d)/g)) out.push({ kind: 'year', i: m.index!, j: m.index! + 3, token: m[0], bits: log2(100) });
  }
  return out;
}

export type Strength = {
  length: number;
  pool: number;
  naiveBits: number;
  /** パターンを考えた実質のエントロピー（ビット） */
  bits: number;
  /** 0: とても弱い 〜 4: とても強い */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  /** 実質の値で使われたパターン（左から） */
  patterns: Match[];
  warnings: string[];
  suggestions: string[];
  classes: CharClasses;
};

export const SCORE_LABEL = ['とても弱い', '弱い', 'ふつう', '強い', 'とても強い'] as const;

export function scoreOf(bits: number): 0 | 1 | 2 | 3 | 4 {
  if (bits < 28) return 0;
  if (bits < 40) return 1;
  if (bits < 60) return 2;
  if (bits < 80) return 3;
  return 4;
}

export function checkStrength(pw: string): Strength {
  const chars = Array.from(pw);
  const n = chars.length;
  const pool = poolSize(pw);
  const perChar = pool ? log2(pool) : 0;
  const all = findPatterns(pw);
  // best[k] = 先頭 k 文字の最小ビット数。パターンを使ったか（from）も覚える
  const best = new Array<number>(n + 1).fill(Infinity);
  const from: (Match | null)[] = new Array(n + 1).fill(null);
  best[0] = 0;
  for (let k = 1; k <= n; k++) {
    best[k] = best[k - 1] + perChar;
    from[k] = null;
    for (const m of all) {
      if (m.j + 1 !== k) continue;
      // パターンを並べる分の手間（どこから始まるか）として 1 ビット足す
      const v = best[m.i] + m.bits + 1;
      if (v < best[k]) {
        best[k] = v;
        from[k] = m;
      }
    }
  }
  const used: Match[] = [];
  for (let k = n; k > 0; ) {
    const m = from[k];
    if (m) {
      used.unshift(m);
      k = m.i;
    } else k--;
  }
  const naive = naiveEntropy(pw);
  const bits = n ? Math.min(naive, best[n]) : 0;
  const c = classes(pw);
  const score = n ? scoreOf(bits) : 0;
  const warnings: string[] = [];
  const kinds = new Set(used.map((m) => m.kind));
  const tokens = (k: PatternKind) => used.filter((m) => m.kind === k).map((m) => `「${m.token}」`).join('');
  if (kinds.has('common')) warnings.push(`よく使われるパスワード・単語 ${tokens('common')} が含まれています。辞書を使った攻撃で最初に試されます。`);
  if (kinds.has('keyboard')) warnings.push(`キーボードの並び ${tokens('keyboard')} が含まれています。`);
  if (kinds.has('sequence')) warnings.push(`連続した文字 ${tokens('sequence')} が含まれています。`);
  if (kinds.has('repeat')) warnings.push(`繰り返し ${tokens('repeat')} が含まれています。`);
  if (kinds.has('date') || kinds.has('year')) warnings.push(`日付や西暦 ${tokens('date')}${tokens('year')} に見える部分があります。誕生日や記念日は推測されやすい情報です。`);
  if (n && n < 8) warnings.push('8 文字未満です。短いパスワードは総当たりですぐに見つかります。');
  if (n && /^\d+$/.test(pw)) warnings.push('数字だけです。数字だけの並びは組み合わせが少なくなります。');
  const suggestions: string[] = [];
  if (n && n < 12) suggestions.push('長さを 12 文字以上（できれば 16 文字以上）にしましょう。長さがいちばん効きます。');
  const missing = [!c.upper && '英大文字', !c.lower && '英小文字', !c.digits && '数字', !c.symbols && '記号'].filter(Boolean);
  if (n && missing.length >= 2) suggestions.push(`${missing.join('・')}を混ぜると、組み合わせの数が増えます。`);
  if (used.length) suggestions.push('意味のある言葉・並び・日付を避けて、ランダムに作ったパスワード（上の「パスワード生成」）を使いましょう。');
  if (n && score >= 3) suggestions.push('このパスワードはほかのサイトで使い回さず、パスワード管理アプリに保存しましょう。');
  if (n && score < 3 && !used.length && n >= 12) suggestions.push('文字の種類を増やすか、さらに長くすると強くなります。');
  return { length: n, pool, naiveBits: naive, bits, score, label: SCORE_LABEL[score], patterns: used, warnings, suggestions, classes: c };
}

/** 攻撃の前提（1 秒あたりに試せる回数） */
export const SCENARIOS = [
  { id: 'online', label: 'ネット越しに試す（回数制限あり）', rate: 10 / 3600, note: '1 時間に 10 回まで試せる、ログイン画面への攻撃' },
  { id: 'online-fast', label: 'ネット越しに試す（制限なし）', rate: 10, note: '回数制限のないログイン画面に 1 秒 10 回' },
  { id: 'offline-slow', label: '流出したデータを解析（遅いハッシュ）', rate: 1e4, note: 'bcrypt などで保存されたものを 1 秒 1 万回' },
  { id: 'offline-fast', label: '流出したデータを解析（速いハッシュ）', rate: 1e10, note: 'MD5・SHA-1 などで保存されたものを GPU で 1 秒 100 億回' },
] as const;

/** 見つかるまでの平均時間（秒）。候補の半分を試したところで見つかるとみなす */
export function crackSeconds(bits: number, rate: number): number {
  return Math.pow(2, Math.max(0, bits - 1)) / rate;
}

/** 秒をわかりやすい日本語に（一瞬・○秒・○分・○時間・○日・○年・○万年・○億年・それ以上） */
export function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec > 1e16 * 31557600) return '1 京年以上';
  if (sec < 1) return '一瞬（1 秒未満）';
  const units: [number, string][] = [
    [31557600, '年'],
    [86400, '日'],
    [3600, '時間'],
    [60, '分'],
    [1, '秒'],
  ];
  for (const [u, name] of units) {
    if (sec >= u) {
      const v = sec / u;
      if (name === '年') return formatYears(v);
      return `約 ${Math.floor(v)} ${name}`;
    }
  }
  return '一瞬（1 秒未満）';
}

function formatYears(y: number): string {
  const big: [number, string][] = [
    [1e12, '兆'],
    [1e8, '億'],
    [1e4, '万'],
  ];
  for (const [u, name] of big) if (y >= u) return `約 ${Math.floor(y / u).toLocaleString('ja-JP')} ${name}年`;
  return `約 ${Math.floor(y).toLocaleString('ja-JP')} 年`;
}
