/**
 * 宛名の紙面に置く文字の組み立て（DOM に触れない）。ラベル・封筒・はがきで共通。
 * 連名は全角の空白で姓と名の幅をそろえ、名の頭と敬称の位置がそろうようにする。
 */
import { addressee, normalizeZip, type NameLine } from './contacts.ts';
import type { Contact, Sender } from './types.ts';
import { toChome } from './vertical.ts';

const W = '　';
const len = (s: string) => [...s].length;

/** 連名をそろえた文字列にする（姓の欄・名の欄の幅を全角の空白で合わせる） */
export function alignNames(lines: NameLine[]): string[] {
  if (!lines.length) return [];
  const surW = Math.max(...lines.map((l) => len(l.sur)));
  const givenW = Math.max(...lines.map((l) => len(l.given)));
  return lines.map((l) => {
    const sur = surW ? l.sur + W.repeat(surW - len(l.sur)) + W : '';
    const given = l.given + (l.honorific ? W.repeat(givenW - len(l.given)) + W + l.honorific : '');
    return (sur + given).replace(/　+$/, '');
  });
}

export type Composed = {
  zip: string;
  addr: string[];
  /** 会社名・部署・役職 */
  org: string[];
  /** 氏名の行（連名もそろえ済み）。会社だけの宛先は「会社名 御中」がここに入る */
  names: string[];
};

export type ComposeOpts = { chome?: boolean };

export function composeContact(c: Contact, o: ComposeOpts = {}): Composed {
  const a = addressee(c);
  const fix = (s: string) => (o.chome ? toChome(s) : s);
  const addr = [fix(c.addr1.trim()), fix(c.addr2.trim())].filter(Boolean);
  let org = [...a.org];
  let names = alignNames(a.names);
  if (a.titleLine) {
    // 役職は氏名の前に（1 人目だけ）
    names = names.map((n, i) => (i === 0 ? `${a.titleLine}${W}${n}` : W.repeat(len(a.titleLine) + 1) + n));
  }
  if (!names.length && org.length) {
    // 会社・部署だけ: 最後の行に御中
    const last = org[org.length - 1];
    names = [a.orgHonorific ? `${last}${W}${a.orgHonorific}` : last];
    org = org.slice(0, -1);
  }
  return { zip: normalizeZip(c.zip), addr, org, names };
}

export function composeSender(s: Sender, o: ComposeOpts = {}): Composed & { tel: string } {
  const fix = (x: string) => (o.chome ? toChome(x) : x);
  const full = s.name.trim().replace(/[\s　]+/g, W);
  const sur = full.includes(W) ? full.split(W)[0] : '';
  const names = [full];
  if (s.joint.trim()) {
    // 差出人の連名（名だけ）は 1 人目の名の頭にそろえる
    for (const j of s.joint.split(/[、,・\/]/).map((x) => x.trim()).filter(Boolean)) names.push(W.repeat(sur ? len(sur) + 1 : 0) + j);
  }
  return {
    zip: normalizeZip(s.zip),
    addr: [fix(s.addr1.trim()), fix(s.addr2.trim())].filter(Boolean),
    org: s.company.trim() ? [s.company.trim()] : [],
    names: names.filter(Boolean),
    tel: s.tel.trim(),
  };
}

export const isEmptySender = (s: Sender) => !s.name.trim() && !s.company.trim() && !s.addr1.trim();

/**
 * 長い住所を 2 行に分ける位置（番地の数字の前）。縦書きで住所が長いときに使う。
 * 例: 東京都千代田区一番町12-3 → [東京都千代田区一番町, 12-3]。分けられないときは null
 */
export function splitAddress(addr: string): [string, string] | null {
  const m = addr.match(/^(.{4,}?[^\d０-９\-－ー])([\d０-９].*)$/);
  if (!m || [...m[2]].length < 2) return null;
  return [m[1], m[2]];
}
