/**
 * 画面のキーボードの配列と、どの指で押すか。JIS（日本語キーボード）と US（英語キーボード）。
 * 入力の判定は押された「文字」で行うので、配列の違いは画面の表示（どこを押すか）だけに使う。
 */

export type Finger = 'lp' | 'lr' | 'lm' | 'li' | 'ri' | 'rm' | 'rr' | 'rp' | 'th';

export const FINGER_NAME: Record<Finger, string> = {
  lp: '左手の小指',
  lr: '左手の薬指',
  lm: '左手の中指',
  li: '左手の人さし指',
  ri: '右手の人さし指',
  rm: '右手の中指',
  rr: '右手の薬指',
  rp: '右手の小指',
  th: '親指',
};

/** 1 つのキー: [ふつうに押した文字, Shift を押した文字] */
export type KeyDef = { base: string; shift: string; finger: Finger; w?: number; home?: boolean };
export type Layout = 'jis' | 'us';

const F_ROW: Finger[] = ['lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp', 'rp'];

function row(base: string[], shift: string[], fingers: Finger[] = F_ROW): KeyDef[] {
  return base.map((b, i) => ({ base: b, shift: shift[i] ?? '', finger: fingers[i] ?? 'rp' }));
}

const LETTERS_TOP = 'qwertyuiop'.split('');
const LETTERS_HOME = 'asdfghjkl'.split('');
const LETTERS_BOTTOM = 'zxcvbnm'.split('');

export const LAYOUTS: Record<Layout, KeyDef[][]> = {
  jis: [
    row('1234567890-^\\'.split(''), ['!', '"', '#', '$', '%', '&', "'", '(', ')', '', '=', '~', '|']),
    row([...LETTERS_TOP, '@', '['], [...LETTERS_TOP.map((c) => c.toUpperCase()), '`', '{']),
    row([...LETTERS_HOME, ';', ':', ']'], [...LETTERS_HOME.map((c) => c.toUpperCase()), '+', '*', '}']),
    row([...LETTERS_BOTTOM, ',', '.', '/', '\\'], [...LETTERS_BOTTOM.map((c) => c.toUpperCase()), '<', '>', '?', '_']),
  ],
  us: [
    row('`1234567890-='.split(''), ['~', '!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', '+'], ['lp', 'lp', 'lr', 'lm', 'li', 'li', 'ri', 'ri', 'rm', 'rr', 'rp', 'rp', 'rp']),
    row([...LETTERS_TOP, '[', ']', '\\'], [...LETTERS_TOP.map((c) => c.toUpperCase()), '{', '}', '|']),
    row([...LETTERS_HOME, ';', "'"], [...LETTERS_HOME.map((c) => c.toUpperCase()), ':', '"']),
    row([...LETTERS_BOTTOM, ',', '.', '/'], [...LETTERS_BOTTOM.map((c) => c.toUpperCase()), '<', '>', '?']),
  ],
};
for (const l of Object.values(LAYOUTS)) for (const k of l[2]) if ('asdfjkl;'.includes(k.base)) k.home = true;

/** テンキー（7 8 9 / 4 5 6 / 1 2 3 / 0 .）。人さし指 1 4 7、中指 2 5 8、薬指 3 6 9、親指 0 */
export const TENKEY: KeyDef[][] = [
  [
    { base: '/', shift: '', finger: 'rm' },
    { base: '*', shift: '', finger: 'rr' },
    { base: '-', shift: '', finger: 'rp' },
  ],
  [
    { base: '7', shift: '', finger: 'ri' },
    { base: '8', shift: '', finger: 'rm' },
    { base: '9', shift: '', finger: 'rr' },
    { base: '+', shift: '', finger: 'rp' },
  ],
  [
    { base: '4', shift: '', finger: 'ri' },
    { base: '5', shift: '', finger: 'rm', home: true },
    { base: '6', shift: '', finger: 'rr' },
    { base: ',', shift: '', finger: 'rp' },
  ],
  [
    { base: '1', shift: '', finger: 'ri' },
    { base: '2', shift: '', finger: 'rm' },
    { base: '3', shift: '', finger: 'rr' },
  ],
  [
    { base: '0', shift: '', finger: 'th', w: 2 },
    { base: '.', shift: '', finger: 'rr' },
  ],
];

export type KeyHint = { key: KeyDef; shift: boolean; finger: Finger; shiftFinger?: Finger } | null;

/** 文字を打つのにどのキーを押すか（Shift も） */
export function findKey(ch: string, layout: Layout): KeyHint {
  if (ch === ' ') return { key: { base: ' ', shift: ' ', finger: 'th' }, shift: false, finger: 'th' };
  for (const r of LAYOUTS[layout]) {
    for (const k of r) {
      if (k.base === ch) return { key: k, shift: false, finger: k.finger };
      if (k.shift === ch) {
        // 押すキーと反対の手の小指で Shift
        const left = k.finger.startsWith('l');
        return { key: k, shift: true, finger: k.finger, shiftFinger: left ? 'rp' : 'lp' };
      }
    }
  }
  return null;
}

/** 文字を押すときの説明（例: 左手の人さし指で F） */
export function fingerText(ch: string, layout: Layout): string {
  if (!ch) return '';
  const h = findKey(ch, layout);
  const label = ch === ' ' ? 'スペース' : ch.toUpperCase();
  if (!h) return `「${label}」`;
  if (h.shift) return `${FINGER_NAME[h.shiftFinger!]}で Shift を押しながら、${FINGER_NAME[h.finger]}で ${h.key.base.toUpperCase()}`;
  return `${FINGER_NAME[h.finger]}で ${label}`;
}
