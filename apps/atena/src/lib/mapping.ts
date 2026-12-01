/**
 * CSV の列と住所録の項目の対応づけ。見出しの言葉から自動で推定し、画面で直せる。
 * 姓・名、都道府県・市区町村・住所1 のように分かれた列は、取り込むときにつなげる。
 */
import { HONORIFICS, emptyContact, type Contact, type FieldKey, type Honorific } from './types.ts';
import { normalizeZip } from './contacts.ts';

export type Mapping = Partial<Record<FieldKey, number>>;

/** 見出しの言葉（小文字・空白なしで比べる）。上ほど優先 */
const RULES: [FieldKey, RegExp][] = [
  ['zip', /^(郵便番号|〒|郵便|zip|zipcode|postal|postalcode|postcode|〒番号)/],
  ['kana', /(ふりがな|フリガナ|よみ|ヨミ|カナ|かな|kana|furigana)/],
  ['honorific', /^(敬称|honorific)/],
  ['joint', /^(連名|joint|同居家族|家族)/],
  ['sei', /^(姓|苗字|名字|氏|lastname|familyname|sei)$/],
  ['mei', /^(名|firstname|givenname|mei)$/],
  ['company', /(会社|勤務先|法人|団体|company|organization|組織|社名|店名|学校)/],
  ['dept', /(部署|所属|部門|department|dept|課)/],
  ['title', /(役職|肩書|title|position)/],
  ['pref', /^(都道府県|県|prefecture|pref)$/],
  ['city', /^(市区町村|市町村|city)$/],
  ['addr2', /(住所2|住所２|建物|マンション|ビル|アパート|部屋|address2|building)/],
  ['addr1', /(住所1|住所１|住所|番地|所在地|address1|address|addr)/],
  ['group', /(グループ|分類|区分|種別|group|category|タグ|tag)/],
  ['note', /(メモ|備考|note|memo|コメント)/],
  ['name', /(氏名|名前|お名前|宛名|name|フルネーム|姓名|宛先)/],
];

export function guessMapping(header: string[]): Mapping {
  const m: Mapping = {};
  const used = new Set<number>();
  header.forEach((raw, i) => {
    const h = raw.replace(/[\s　_\-・]/g, '').toLowerCase();
    if (!h) return;
    for (const [key, re] of RULES) {
      if (m[key] !== undefined) continue;
      if (re.test(h)) {
        m[key] = i;
        used.add(i);
        return;
      }
    }
  });
  return m;
}

/** 1 行目が見出しか（郵便番号らしい値や、住所らしい長い値が無ければ見出し） */
export function looksLikeHeader(row: string[]): boolean {
  if (!row.length) return false;
  if (row.some((c) => /^\s*〒?\d{3}-?\d{4}\s*$/.test(c))) return false;
  return Object.keys(guessMapping(row)).length >= 2;
}

const HON_SET = new Set<string>(HONORIFICS.filter(Boolean));

const cell = (row: string[], i: number | undefined) => (i === undefined ? '' : (row[i] ?? '').trim());

/** 連名の欄（「花子・一郎」「花子、一郎」「花子 様/一郎 様」）を分ける */
export function splitJoint(raw: string, fallback: Honorific): { name: string; honorific: Honorific }[] {
  return raw
    .split(/[、,，・\/／;；|]|\s{2,}|\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/^(.*?)\s*(様|御中|殿|先生|さん|くん|ちゃん)$/);
      return m ? { name: m[1].trim(), honorific: m[2] as Honorific } : { name: s, honorific: fallback };
    });
}

export function rowToContact(row: string[], m: Mapping, defaultHonorific: Honorific = '様'): Contact {
  let name = cell(row, m.name);
  const sei = cell(row, m.sei);
  const mei = cell(row, m.mei);
  if (!name && (sei || mei)) name = [sei, mei].filter(Boolean).join(' ');
  let honorific = cell(row, m.honorific) as Honorific;
  // 氏名の末尾の敬称（例: 山田太郎様）を外す
  const hm = name.match(/^(.*?)\s*(様|御中|殿|先生)$/);
  if (hm && hm[1]) {
    name = hm[1];
    if (!honorific) honorific = hm[2] as Honorific;
  }
  const company = cell(row, m.company);
  if (!HON_SET.has(honorific)) honorific = name ? defaultHonorific : company ? '御中' : defaultHonorific;
  const addr1 = [cell(row, m.pref), cell(row, m.city), cell(row, m.addr1)].filter(Boolean).join('');
  return emptyContact({
    name,
    kana: cell(row, m.kana),
    honorific,
    joint: splitJoint(cell(row, m.joint), honorific === '御中' ? '様' : honorific),
    company,
    dept: cell(row, m.dept),
    title: cell(row, m.title),
    zip: normalizeZip(cell(row, m.zip)),
    addr1,
    addr2: cell(row, m.addr2),
    group: cell(row, m.group),
    note: cell(row, m.note),
  });
}

/** 取り込み。宛名（氏名か会社名）も住所も空の行は飛ばす */
export function rowsToContacts(rows: string[][], m: Mapping, hasHeader: boolean, defaultHonorific: Honorific = '様'): Contact[] {
  return rows
    .slice(hasHeader ? 1 : 0)
    .map((r) => rowToContact(r, m, defaultHonorific))
    .filter((c) => c.name || c.company || c.addr1);
}
