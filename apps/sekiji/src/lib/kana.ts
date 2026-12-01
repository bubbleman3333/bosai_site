/** よみの正規化と五十音順（受付名簿） */

/** カタカナ・半角カナをひらがなに。空白は除く */
export function toHiragana(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s　]/g, '');
}

const GYOU: [string, string][] = [
  ['あ', 'ぁあぃいぅうぇえぉおゔ'],
  ['か', 'かがきぎくぐけげこごゕゖ'],
  ['さ', 'さざしじすずせぜそぞ'],
  ['た', 'ただちぢっつづてでとど'],
  ['な', 'なにぬねの'],
  ['は', 'はばぱひびぴふぶぷへべぺほぼぽ'],
  ['ま', 'まみむめも'],
  ['や', 'ゃやゅゆょよ'],
  ['ら', 'らりるれろ'],
  ['わ', 'ゎわゐゑをん'],
];

/** よみの最初の文字から「あ行」「か行」… を返す。ひらがな以外は「その他」 */
export function gyouOf(yomi: string): string {
  const c = toHiragana(yomi).charAt(0);
  for (const [g, chars] of GYOU) if (chars.includes(c)) return `${g}行`;
  return 'その他';
}

export const GYOU_ORDER = [...GYOU.map(([g]) => `${g}行`), 'その他'];

const collator = new Intl.Collator('ja', { sensitivity: 'base', numeric: true });

/** 五十音順に並べる（よみが無い人は氏名で、最後に） */
export function sortByKana<T extends { yomi: string; name: string }>(list: T[]): T[] {
  return list.slice().sort((a, b) => {
    const ya = toHiragana(a.yomi);
    const yb = toHiragana(b.yomi);
    if (!ya !== !yb) return ya ? -1 : 1;
    const ga = GYOU_ORDER.indexOf(gyouOf(ya || a.name));
    const gb = GYOU_ORDER.indexOf(gyouOf(yb || b.name));
    return ga - gb || collator.compare(ya || a.name, yb || b.name) || collator.compare(a.name, b.name);
  });
}
