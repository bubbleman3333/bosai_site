/**
 * 宛名の組み立て（敬称・連名・会社あて）と注意。DOM に触れない純粋な関数だけ。
 */
import { addressToVertical, normalizeZip, type HyphenStyle, type NumStyle } from './kanji.ts';

export type Keisho = '様' | '先生' | '殿' | 'くん' | 'ちゃん';
export type Person = { mei: string; keisho: Keisho };
export type AtenaInput = {
  kind: 'kojin' | 'houjin';
  zip: string;
  address1: string;
  address2: string;
  sei: string;
  people: Person[];
  company: string;
  dept: string;
  title: string;
  /** 会社あてで担当者の名前（空なら会社・部署に「御中」） */
  personName: string;
  num: NumStyle;
  hyphen: HyphenStyle;
  sender: { zip: string; address: string; name: string };
};

export type AtenaOut = {
  zip: string | null;
  address1: string;
  address2: string;
  /** 宛名の行（右から順に）。各行は [肩書き（小さく）, 名前, 敬称] */
  names: { pre: string; name: string; keisho: string }[];
  company: string;
  dept: string;
  sender: { zip: string | null; address: string; name: string };
  notes: { level: 'warn' | 'info'; text: string }[];
};

export const KEISHO_GUIDE: { k: string; use: string; note: string }[] = [
  { k: '様', use: '個人あて（目上・目下を問わず）', note: 'もっとも一般的。迷ったら「様」' },
  { k: '御中', use: '会社・団体・部署あて（担当者の名前がわからないとき）', note: '個人名に「様」をつけるときは「御中」はつけない' },
  { k: '先生', use: '恩師・医師・弁護士など', note: '「先生様」とは書かない（敬称の重ね）' },
  { k: '殿', use: '公用文や、目上から目下へ', note: '個人あての年賀状では「様」が無難' },
  { k: '各位', use: '多くの人へ同じ文を送るとき', note: '「各位様」「皆様各位」とは書かない' },
];

const TITLES = /(社長|部長|課長|係長|主任|専務|常務|取締役|室長|所長|店長|支店長|院長|会長|理事長)/;

export function buildAtena(i: AtenaInput): AtenaOut {
  const notes: AtenaOut['notes'] = [];
  const v = (s: string) => addressToVertical(s, { num: i.num, hyphen: i.hyphen });
  const zip = i.zip.trim() ? normalizeZip(i.zip) : null;
  if (i.zip.trim() && !zip) notes.push({ level: 'warn', text: '郵便番号は 7 桁の数字で入れてください（例: 100-0001）。' });
  const names: AtenaOut['names'] = [];
  let company = '';
  let dept = '';
  if (i.kind === 'kojin') {
    const people = i.people.filter((p) => p.mei.trim());
    const sei = i.sei.trim();
    people.forEach((p, idx) => {
      names.push({ pre: '', name: idx === 0 ? `${sei}　${p.mei.trim()}` : p.mei.trim(), keisho: p.keisho });
    });
    if (!people.length && sei) names.push({ pre: '', name: sei, keisho: '様' });
    if (people.length > 4) notes.push({ level: 'info', text: '連名は 4 人程度までが読みやすい目安です。多いときは世帯主の名前に「ご家族様」「御一同様」と添える書き方もあります。' });
    if (people.length > 1) notes.push({ level: 'info', text: '連名は、名字を最初の人だけに書き、ほかの人は名前だけを頭をそろえて並べます。敬称は一人ずつつけます。' });
    if (people.some((p) => p.keisho === '殿')) notes.push({ level: 'info', text: '「殿」は目上から目下への敬称とされることが多く、個人あての年賀状では「様」が無難です。' });
    if (people.some((p) => /様$|先生$|殿$/.test(p.mei.trim()))) notes.push({ level: 'warn', text: '名前の欄に敬称が入っています。敬称は右の選択だけにしましょう（「様様」のように重なります）。' });
  } else {
    company = i.company.trim();
    dept = i.dept.trim();
    if (/㈱|㈲|\(株\)|（株）|\(有\)|（有）/.test(company)) notes.push({ level: 'warn', text: '会社名は「㈱」「（株）」と略さず、「株式会社」と正式に書きましょう。' });
    if (/御中/.test(company + dept) && i.personName.trim()) notes.push({ level: 'warn', text: '担当者の名前に「様」をつけるときは、会社名・部署名に「御中」はつけません。' });
    const pn = i.personName.trim();
    if (pn) {
      if (TITLES.test(pn) && /[部課長社]様$|長様$/.test(pn)) notes.push({ level: 'warn', text: '「部長様」のように役職に「様」をつけるのは敬称の重ねです。役職は名前の上に小さく書き、名前に「様」をつけます。' });
      names.push({ pre: i.title.trim(), name: pn.replace(/様$/, ''), keisho: '様' });
    } else {
      // 担当者がいないときは、いちばん小さい単位（部署 → 会社）に御中
      if (dept) dept = `${dept.replace(/御中$/, '').trim()}　御中`;
      else if (company) company = `${company.replace(/御中$/, '').trim()}　御中`;
      if (i.title.trim()) notes.push({ level: 'info', text: '役職は担当者の名前を入れたときに名前の上に書きます。' });
    }
  }
  return {
    zip,
    address1: v(i.address1),
    address2: v(i.address2),
    names,
    company: v(company),
    dept: v(dept),
    sender: { zip: i.sender.zip.trim() ? normalizeZip(i.sender.zip) : null, address: v(i.sender.address), name: i.sender.name.trim() },
    notes,
  };
}
