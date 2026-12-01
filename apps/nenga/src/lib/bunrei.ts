/**
 * 年賀状の文例メーカー（組み合わせの提案）と、文面のチェック（「去年」・句読点・賀詞の重なり・忌み言葉など）。
 * DOM に触れない純粋な関数だけ。
 */
import { BODY, GASHI, GROUP_OF, NEWS_LINES, RECIPIENTS, SHORT_GASHI, SOEGAKI, type DateStyle, type Gashi, type News, type Recipient, type Relation, type Tone } from '../data/phrases.ts';
import { toKanjiDigits } from './kanji.ts';
import { reiwaKanji } from './dates.ts';

export type MakerInput = { recipient: Recipient; relation: Relation; news: News; tone: Tone; year: number; dateStyle: DateStyle };

export type Proposal = { id: string; gashi: string; body: string[]; soegaki: string; date: string };

export type Note = { level: 'info' | 'warn'; text: string };

/** 相手と関係・トーンから、実際に使うトーン（目上・仕事の相手には丁寧にそろえる） */
export function effectiveTone(i: Pick<MakerInput, 'recipient' | 'relation' | 'tone'>): Tone {
  const r = RECIPIENTS.find((x) => x.id === i.recipient)!;
  if (i.tone === 'casual' && (r.formalOnly || i.relation === 'ue')) return 'polite';
  return i.tone;
}

/** 使える賀詞（目上には略式の 1〜2 文字とくだけた賀詞を出さない） */
export function gashiFor(i: Pick<MakerInput, 'recipient' | 'relation' | 'tone'>): Gashi[] {
  const r = RECIPIENTS.find((x) => x.id === i.recipient)!;
  const tone = effectiveTone(i);
  if (r.business) return GASHI.filter((g) => g.kind === 'formal' || (g.kind === 'sentence' && g.text.startsWith('謹んで')));
  if (i.relation === 'ue' || r.formalOnly) return GASHI.filter((g) => g.kind === 'formal' || g.kind === 'sentence');
  if (tone === 'casual') return GASHI.filter((g) => g.kind === 'casual' || g.kind === 'short' || g.text === 'あけましておめでとうございます');
  return GASHI.filter((g) => g.kind !== 'casual');
}

export function dateLine(year: number, style: DateStyle): string {
  if (style === 'none') return '';
  if (style === 'seireki-gantan') return `${toKanjiDigits(year)}年　元旦`;
  return `${reiwaKanji(year)}　${style === 'reiwa-ganjitsu' ? '元日' : '元旦'}`;
}

/** 文例の候補を作る。seed を変えると別の組み合わせになる（同じ入力・同じ seed なら同じ結果） */
export function makeProposals(i: MakerInput, count = 4, seed = 0): Proposal[] {
  const group = GROUP_OF[i.recipient];
  const tone = effectiveTone(i);
  const parts = (tone === 'casual' && BODY[group].casual) || BODY[group].polite;
  const gashi = gashiFor(i);
  const soe = (tone === 'casual' && SOEGAKI[group].casual) || SOEGAKI[group].polite;
  const workish = group === 'business' || group === 'work' || group === 'teacher';
  const news = i.news === 'none' ? [] : workish ? NEWS_LINES[i.news].work : tone === 'casual' ? NEWS_LINES[i.news].casual : NEWS_LINES[i.news].polite;
  const date = dateLine(i.year, i.dateStyle);
  const out: Proposal[] = [];
  const seen = new Set<string>();
  const total = gashi.length * parts.thanks.length * parts.wish.length * parts.close.length;
  for (let k = 0; out.length < count && k < total * 2; k++) {
    const n = seed * count + k;
    const g = gashi[n % gashi.length];
    const t = parts.thanks[(n + Math.floor(n / gashi.length)) % parts.thanks.length];
    const w = parts.wish[(n + Math.floor(n / 2)) % parts.wish.length];
    const c = parts.close[(n + Math.floor(n / 3)) % parts.close.length];
    const nl = news.length ? news[n % news.length] : null;
    const s = soe[(n * 3 + 1) % soe.length];
    // 「旧年中は」で始まる感謝と、近況の「昨年」の文が続いても意味は通るが、近況は感謝のあとに置く
    const body = [t, ...(nl ? [nl] : []), w, c];
    const key = [g.text, ...body, s].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: `p${n}`, gashi: g.text, body, soegaki: s, date });
  }
  return out;
}

export function proposalText(p: Proposal, withSoegaki = true): string {
  return [p.gashi, '', ...p.body, ...(p.date ? ['', p.date] : []), ...(withSoegaki && p.soegaki ? ['', p.soegaki] : [])].join('\n');
}

/** 選んだ条件に合わせて自動で出す注意 */
export function makerNotes(i: MakerInput): Note[] {
  const r = RECIPIENTS.find((x) => x.id === i.recipient)!;
  const notes: Note[] = [];
  if (i.relation === 'ue' || r.formalOnly)
    notes.push({ level: 'info', text: '目上の方には「賀正」「迎春」「寿」など 1〜2 文字の賀詞は略式のため避け、「謹賀新年」や「謹んで新春のお慶びを申し上げます」などを使います。' });
  if (i.tone === 'casual' && effectiveTone(i) === 'polite') notes.push({ level: 'warn', text: `${r.label}（目上）にはカジュアルな文面は失礼になりやすいため、丁寧な文例を表示しています。` });
  notes.push({ level: 'info', text: '「去年」の「去」は忌み言葉とされるため、「昨年」「旧年」を使います。' });
  notes.push({ level: 'info', text: '年賀状は句読点（、。）を使わないのが慣習です。区切りは空白や改行にします。' });
  if (i.dateStyle !== 'none') notes.push({ level: 'info', text: '「元旦」は 1 月 1 日の朝の意味なので、「一月元旦」「元旦の朝」とは書きません。' });
  if (r.business) notes.push({ level: 'info', text: '取引先には、社名と役職・氏名を正式に書き、添え書きは手書きで一言添えると印象がよくなります。' });
  if (i.news === 'hikkoshi') notes.push({ level: 'info', text: '新しい住所は差出人の欄にはっきり書きましょう。' });
  if (i.news === 'shussan' || i.news === 'kekkon')
    notes.push({ level: 'info', text: '家族の写真や報告は、相手の状況（喪中の方・子どもを望んでいる方など）によっては控える心づかいも大切です。' });
  return notes;
}

export type Issue = { id: string; level: 'error' | 'warn' | 'info'; text: string; hit: string };

const IMI = /(去る|去り|去っ|終わる|終わり|終わっ|失う|失っ|滅び|倒れ|衰え|破れ|枯れ|絶え|離れ|別れ|崩れ|割れ|落ち(?!着))/g;
const KUTOUTEN = /[、。，．]/;

/** 文面のチェック。ue: 目上の相手か。mode: 'nenga'（年賀状）/ 'mochu'（喪中・寒中など、お祝いの言葉を避ける文面） */
export function checkText(text: string, o: { ue?: boolean; mode?: 'nenga' | 'mochu' } = {}): Issue[] {
  const mode = o.mode ?? 'nenga';
  const out: Issue[] = [];
  const t = text;
  const m1 = t.match(/去年/);
  if (m1) out.push({ id: 'kyonen', level: 'error', text: '「去年」は「去」が忌み言葉とされます。「昨年」または「旧年」に言いかえましょう。', hit: m1[0] });
  const m2 = t.match(KUTOUTEN);
  if (m2) out.push({ id: 'kutouten', level: 'warn', text: '句読点（、。）は使わないのが慣習です（「区切りをつけない」「縁が切れない」ように）。空白や改行で区切りましょう。', hit: m2[0] });
  const imi = [...new Set([...t.replace(/去年/g, '').matchAll(IMI)].map((m) => m[0]))];
  if (imi.length) out.push({ id: 'imi', level: 'warn', text: `お祝いの便りでは避けたい言葉（忌み言葉）が入っています: ${imi.join('・')}`, hit: imi[0] });
  const m3 = t.match(/新年(あけまして|明けまして)/);
  if (m3) out.push({ id: 'shinnen-akemashite', level: 'warn', text: '「新年あけまして」は意味が重なります（「あけまして」は「年が明けて」の意味）。「あけましておめでとうございます」だけにしましょう。', hit: m3[0] });
  if (/元旦/.test(t) && /(一月|1月|１月|正月)\s*元旦|元旦の朝/.test(t))
    out.push({ id: 'gantan', level: 'warn', text: '「元旦」は 1 月 1 日の朝のことです。「一月元旦」「元旦の朝」は意味が重なります。', hit: '元旦' });
  const fourGashi = t.match(/(謹賀新年|恭賀新年|賀正|迎春|謹んで新[春年])/);
  if (fourGashi && /(あけまして|明けまして)おめでと/.test(t)) out.push({ id: 'gashi-double', level: 'warn', text: '賀詞が重なっています（例:「謹賀新年」と「あけましておめでとうございます」）。どちらか一つにしましょう。', hit: fourGashi[0] });
  if (o.ue) {
    const lines = t.split(/\n/).map((l) => l.trim());
    const short = lines.find((l) => SHORT_GASHI.includes(l));
    if (short) out.push({ id: 'short-gashi', level: 'warn', text: `「${short}」など 1〜2 文字の賀詞は略式です。目上の方には「謹賀新年」や文章の賀詞を使いましょう。`, hit: short });
  }
  const m4 = t.match(/お(体|身体|からだ)[をに]?(ご)?自愛/);
  if (m4) out.push({ id: 'jiai', level: 'info', text: '「ご自愛」は「自分の体を大切にする」意味なので、「お体」と重なります。「ご自愛ください」だけで十分です。', hit: m4[0] });
  if (/(拝啓|敬具|謹啓|前略)/.test(t)) out.push({ id: 'haikei', level: 'info', text: '年賀状は賀詞が頭語の代わりになるため、「拝啓」「敬具」などは書かないのが一般的です。', hit: t.match(/(拝啓|敬具|謹啓|前略)/)![0] });
  if (/〇〇|◯◯|○○/.test(t)) out.push({ id: 'placeholder', level: 'info', text: '「〇〇」の部分を書きかえましょう。', hit: '〇〇' });
  if (mode === 'mochu') {
    const m5 = t.match(/(おめでと|賀正|謹賀|恭賀|迎春|お慶び|お喜び)/);
    if (m5) out.push({ id: 'mochu-celebrate', level: 'warn', text: '喪中の便りや喪中の方への便りでは、「おめでとう」などのお祝いの言葉は使いません。', hit: m5[0] });
  }
  return out;
}

/** はがきの文字数・行数の目安（1 行の文字数を指定して折り返したときの行数） */
export function lineEstimate(text: string, perLine: number): { chars: number; lines: number } {
  const ls = text.split('\n');
  const chars = text.replace(/\n/g, '').length;
  const lines = ls.reduce((s, l) => s + Math.max(1, Math.ceil([...l].length / perLine)), 0);
  return { chars, lines };
}
