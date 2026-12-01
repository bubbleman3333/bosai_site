/** ビジネスメールの組み立て（丁寧さの選択・差し込み欄の埋め込み）。純粋な関数だけ */
import { ATENA, CLOSING, OPENING, PURPOSES, SIGNATURE, SLOT_LABEL, groupOf, purposeById, type Audience, type Politeness, type Purpose, type PurposeDef, type SlotKey } from '../data/mail.ts';

export type Values = Partial<Record<SlotKey, string>>;
export type Section = 'subject' | 'opening' | 'body' | 'closing';
export const SECTIONS: Section[] = ['subject', 'opening', 'body', 'closing'];
export type Variants = Record<Section, number>;
export const ZERO: Variants = { subject: 0, opening: 0, body: 0, closing: 0 };

export type Choice = { purpose: Purpose; audience: Audience; level: Politeness; variants: Variants };

const LEVEL_INDEX: Record<Politeness, number> = { saijou: 0, teinei: 1, kantan: 2 };

/** [[a|b|c]] を丁寧さで選ぶ（選択肢の中の改行も可）。選んだ結果が空になった行は消し、もとからの空行は残す */
export function resolveLevelBlock(tpl: string, level: Politeness): string {
  const i = LEVEL_INDEX[level];
  const marked = tpl.replace(/\[\[([\s\S]*?)\]\]/g, (_, inner: string) => {
    const alts = inner.split('|');
    const v = alts[Math.min(i, alts.length - 1)];
    return v === '' ? '\u0000' : v;
  });
  return marked
    .split('\n')
    .filter((l) => l.replace(/\u0000/g, '').trim() !== '' || (l.trim() === '' && !l.includes('\u0000')))
    .map((l) => l.replace(/\u0000/g, ''))
    .join('\n');
}

export type Seg = { text: string; slot?: SlotKey; filled?: boolean };

/** {key} {key?} {key?の} を埋めて、差し込み欄の位置がわかる形で返す */
export function fillSegs(tpl: string, v: Values): Seg[] {
  const out: Seg[] = [];
  const re = /\{(\w+)(\?([^}]*))?\}/g;
  let pos = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tpl))) {
    if (m.index > pos) out.push({ text: tpl.slice(pos, m.index) });
    const key = m[1] as SlotKey;
    const val = (v[key] ?? '').trim();
    if (m[2] !== undefined) {
      if (val) out.push({ text: val + (m[3] ?? ''), slot: key, filled: true });
    } else if (val) out.push({ text: val, slot: key, filled: true });
    else out.push({ text: `【${SLOT_LABEL[key]}】`, slot: key, filled: false });
    pos = re.lastIndex;
  }
  if (pos < tpl.length) out.push({ text: tpl.slice(pos) });
  return out;
}

export const segText = (s: Seg[]) => s.map((x) => x.text).join('');

export type Built = {
  subject: Seg[];
  atena: Seg[];
  opening: Seg[];
  body: Seg[];
  closing: Seg[];
  signature: Seg[];
};

export const variantCount = (p: PurposeDef, a: Audience, s: Section): number => {
  const g = groupOf(a);
  if (s === 'subject') return p.subject[g].length;
  if (s === 'opening') return (p.opening?.[g] ?? OPENING[g]).length;
  if (s === 'body') return p.body[g].length;
  return (p.closing?.[g] ?? CLOSING[g]).length;
};

/** 選んだ条件でメールを組み立てる */
export function buildMail(c: Choice, v: Values): Built {
  const p = purposeById(c.purpose) ?? PURPOSES[0];
  const g = groupOf(c.audience);
  const at = (list: string[], i: number) => list[((i % list.length) + list.length) % list.length];
  const r = (t: string) => fillSegs(resolveLevelBlock(t, c.level), v);
  return {
    subject: r(at(p.subject[g], c.variants.subject)),
    atena: r(ATENA[g]),
    opening: r(at(p.opening?.[g] ?? OPENING[g], c.variants.opening)),
    body: r(at(p.body[g], c.variants.body)),
    closing: r(at(p.closing?.[g] ?? CLOSING[g], c.variants.closing)),
    signature: r(SIGNATURE[g]),
  };
}

/** 本文（件名を除く）の文字列 */
export function bodyText(b: Built, withSignature = true): string {
  const parts = [b.atena, b.opening, b.body, b.closing, ...(withSignature ? [b.signature] : [])].map(segText).filter((t) => t.trim() !== '');
  return parts.join('\n\n');
}

export const subjectText = (b: Built) => segText(b.subject);
export const fullText = (b: Built, withSignature = true) => `件名: ${subjectText(b)}\n\n${bodyText(b, withSignature)}`;

/** 未入力の差し込み欄（重複なし、出てきた順） */
export function missingSlots(b: Built): SlotKey[] {
  const keys: SlotKey[] = [];
  for (const segs of Object.values(b)) for (const s of segs) if (s.slot && s.filled === false && !keys.includes(s.slot)) keys.push(s.slot);
  return keys;
}

/** このメールで使われる差し込み欄（入力欄を出す順に） */
export function usedSlots(c: Choice): SlotKey[] {
  const b = buildMail(c, {});
  const used = new Set<SlotKey>();
  for (const segs of Object.values(b)) for (const s of segs) if (s.slot) used.add(s.slot);
  // 省略できる欄（部署）は値が空だと出てこないので、テンプレートから拾う
  const p = purposeById(c.purpose) ?? PURPOSES[0];
  const g = groupOf(c.audience);
  const all = [p.subject[g], p.opening?.[g] ?? OPENING[g], p.body[g], p.closing?.[g] ?? CLOSING[g], [ATENA[g], SIGNATURE[g]]].flat().join('\n');
  for (const m of all.matchAll(/\{(\w+)\?/g)) used.add(m[1] as SlotKey);
  const order: SlotKey[] = ['aiteKaisha', 'aiteBusho', 'aiteName', 'keishou', 'youken', 'nichiji', 'jibunKaisha', 'jibunBusho', 'jibunName'];
  return order.filter((k) => used.has(k));
}
