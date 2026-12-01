/**
 * 文章チェック。テキストを受け取り、問題の箇所（開始・終了位置）と理由を返す。
 * 位置は JavaScript の文字列インデックス（UTF-16）で、textarea の selectionStart/End にそのまま使える。
 *
 * どれも「機械的に見つけやすいもの」に絞った簡易チェックで、誤検出・見落としはありうる。
 */

import { CLOSE_BRACKETS, OPEN_BRACKETS, splitSentences, type Sentence } from './count.ts';

export type RuleId =
  | 'longSentence'
  | 'sameEnding'
  | 'noChain'
  | 'redundant'
  | 'raNuki'
  | 'widthMix'
  | 'halfKana'
  | 'punctMix'
  | 'doubleSpace'
  | 'trailingSpace'
  | 'styleMix'
  | 'manyCommas'
  | 'bracket';

export type Severity = 'warn' | 'info';

export type Issue = {
  rule: RuleId;
  start: number;
  end: number;
  message: string;
  /** 直し方の例 */
  hint?: string;
  severity: Severity;
};

export type RuleMeta = { id: RuleId; label: string; desc: string; severity: Severity };

export const RULES: RuleMeta[] = [
  { id: 'longSentence', label: '長すぎる文', desc: '一文が設定した字数を超えている', severity: 'warn' },
  { id: 'sameEnding', label: '同じ文末の連続', desc: '「〜です。〜です。〜です。」のように同じ文末が 3 回以上続く', severity: 'info' },
  { id: 'noChain', label: '「の」の連続', desc: '「東京の大学の研究室の先生」のように、一文の中で「の」が 3 回以上近くで続く', severity: 'info' },
  { id: 'redundant', label: '重複表現', desc: '「まず最初に」「頭痛が痛い」など意味が重なる言い方', severity: 'warn' },
  { id: 'raNuki', label: 'ら抜き言葉', desc: '「見れる」「来れる」「食べれる」など', severity: 'warn' },
  { id: 'styleMix', label: '文体の混在', desc: '「です・ます」と「だ・である」が混ざっている', severity: 'warn' },
  { id: 'widthMix', label: '全角・半角英数字の混在', desc: '「ＡＢＣ」と「ABC」、「１２」と「12」が混ざっている', severity: 'info' },
  { id: 'halfKana', label: '半角カタカナ', desc: '「ｶﾀｶﾅ」のような半角カナ', severity: 'info' },
  { id: 'punctMix', label: '句読点の混在', desc: '「、。」と「，．」が混ざっている', severity: 'info' },
  { id: 'manyCommas', label: '読点が多い文', desc: '一文に読点（、）が 4 つ以上ある', severity: 'info' },
  { id: 'doubleSpace', label: '連続した空白', desc: '文中にスペースが 2 つ以上続いている（行頭の字下げは除く）', severity: 'info' },
  { id: 'trailingSpace', label: '行末の空白', desc: '行の終わりに見えない空白がある', severity: 'info' },
  { id: 'bracket', label: '括弧の閉じ忘れ', desc: '「」（）などの対応が取れていない', severity: 'warn' },
];

export const RULE_LABEL = Object.fromEntries(RULES.map((r) => [r.id, r.label])) as Record<RuleId, string>;

export type CheckOptions = {
  /** 一文の上限（字） */
  maxSentence: number;
  /** 有効なルール（未指定はすべて） */
  enabled?: Partial<Record<RuleId, boolean>>;
};

export const DEFAULT_CHECK: CheckOptions = { maxSentence: 80 };

// ---- 個別ルール --------------------------------------------------------------

/** 文の本体（末尾の文末記号・閉じ括弧・空白を除く） */
function sentenceBody(s: Sentence): { text: string; end: number } {
  let e = s.text.length;
  while (e > 0 && /[。！？!?．.\s」』）)】〕］\]〉》”’]/.test(s.text[e - 1])) e--;
  return { text: s.text.slice(0, e), end: s.start + e };
}

function countLen(s: string): number {
  // 空白を除いた見た目の文字数（サロゲートペアを 1 字に）
  return Array.from(s.replace(/[\s　]/g, '')).length;
}

export function checkLongSentences(sentences: Sentence[], max: number): Issue[] {
  const out: Issue[] = [];
  for (const s of sentences) {
    const n = countLen(s.text);
    if (n > max) {
      out.push({
        rule: 'longSentence',
        start: s.start,
        end: s.end,
        severity: 'warn',
        message: `一文が ${n} 字あります（目安 ${max} 字以内）。`,
        hint: '読点の位置で 2 つの文に分けると読みやすくなります。',
      });
    }
  }
  return out;
}

/** 文末の言い方（「です」「ます」「た」など）。体言止めなどは末尾 2 字 */
export function sentenceEnding(body: string): string {
  const m = body.match(/(ませんでした|でしょうか|ましょう|でしょう|ました|ません|ですか|ますか|でした|ください|である|だった|です|ます|ない|だ|た|る)$/);
  if (m) return m[1];
  return Array.from(body).slice(-2).join('');
}

export function checkSameEnding(sentences: Sentence[], minRun = 3): Issue[] {
  const out: Issue[] = [];
  const items = sentences
    .filter((s) => s.terminated)
    .map((s) => {
      const b = sentenceBody(s);
      return { s, ending: b.text ? sentenceEnding(b.text) : '', bodyEnd: b.end };
    });
  let i = 0;
  while (i < items.length) {
    let j = i + 1;
    while (j < items.length && items[i].ending && items[j].ending === items[i].ending) j++;
    const run = j - i;
    if (items[i].ending && run >= minRun) {
      for (let k = i; k < j; k++) {
        const it = items[k];
        out.push({
          rule: 'sameEnding',
          start: it.bodyEnd - it.ending.length,
          end: it.bodyEnd,
          severity: 'info',
          message: `「〜${it.ending}」で終わる文が ${run} 回続いています。`,
          hint: '言い切り・体言止め・問いかけなど、文末に変化をつけるとリズムがよくなります。',
        });
      }
    }
    i = j;
  }
  return out;
}

export function checkNoChain(sentences: Sentence[], minCount = 3, maxGap = 8): Issue[] {
  const out: Issue[] = [];
  for (const s of sentences) {
    const pos: number[] = [];
    for (let i = 0; i < s.text.length; i++) {
      if (s.text[i] !== 'の') continue;
      const prev = s.text[i - 1] ?? '';
      // 「この・その・あの・どの」は除く
      const prev2 = s.text[i - 2] ?? '';
      if ('こそあど'.includes(prev) && (!/[ぁ-ゖ]/.test(prev2) || 'のをにがはでともへや'.includes(prev2))) continue;
      pos.push(i);
    }
    let a = 0;
    while (a < pos.length) {
      let b = a;
      while (b + 1 < pos.length && pos[b + 1] - pos[b] - 1 <= maxGap && !/[、，,。]/.test(s.text.slice(pos[b], pos[b + 1]))) b++;
      if (b - a + 1 >= minCount) {
        out.push({
          rule: 'noChain',
          start: s.start + pos[a],
          end: s.start + pos[b] + 1,
          severity: 'info',
          message: `「の」が ${b - a + 1} 回続いています。`,
          hint: '「東京の大学の研究室」→「東京にある大学の研究室」のように言い換えると読みやすくなります。',
        });
      }
      a = b + 1;
    }
  }
  return out;
}

/** 重複表現: [パターン, 言い換え] */
export const REDUNDANT: Array<[RegExp, string]> = [
  [/まず(?:一番)?最初に/g, '「まず」か「最初に」'],
  [/一番最初/g, '「最初」'],
  [/一番最後/g, '「最後」'],
  [/最後の最後/g, '「最後」'],
  [/頭痛が痛/g, '「頭が痛い」か「頭痛がする」'],
  [/馬から落馬/g, '「落馬」'],
  [/後で後悔/g, '「後悔」'],
  [/違和感を感じ/g, '「違和感を覚え」'],
  [/被害を被/g, '「被害を受け」'],
  [/犯罪を犯/g, '「罪を犯」'],
  [/返事を返/g, '「返事をす」'],
  [/過半数を超/g, '「過半数を占め」か「半数を超」'],
  [/今現在/g, '「現在」か「今」'],
  [/従来から/g, '「従来」か「以前から」'],
  [/元旦の朝/g, '「元旦」'],
  [/炎天下の下/g, '「炎天下」'],
  [/必ず必要/g, '「必要」か「必ず要る」'],
  [/あらかじめ予約/g, '「予約」'],
  [/あらかじめ予定/g, '「予定」'],
  [/まだ未[定完解]/g, '「未〜」か「まだ〜ない」'],
  [/(?:一番|最も)ベスト/g, '「ベスト」か「最もよい」'],
  [/日本に来日/g, '「来日」'],
  [/挙式を挙げ/g, '「式を挙げ」'],
  [/内定が決ま/g, '「内定す」か「内定をもらう」'],
  [/製造メーカー/g, '「メーカー」'],
  [/余分な贅肉/g, '「贅肉」'],
  [/各[^\s、。]{1,6}ごと/g, '「各〜」か「〜ごと」'],
  [/約[0-9０-９一二三四五六七八九十百千万]+[^\s、。]{0,3}(?:程度|ほど|くらい|ぐらい)/g, '「約」か「程度」のどちらか'],
  [/第[0-9０-９一二三四五六七八九十]+回目/g, '「第〜回」か「〜回目」'],
  [/思いがけないハプニング/g, '「ハプニング」'],
  [/排気ガス/g, '「排ガス」か「排気」（慣用として許容されることも）'],
  [/尽力を尽く/g, '「尽力す」'],
  [/収入が入/g, '「収入があ」'],
  [/射程距離/g, '「射程」（慣用として許容されることも）'],
  [/再度[^\s、。]{0,4}再/g, '「再度」か「再〜」'],
  [/すべて全部|全部すべて/g, '「すべて」か「全部」'],
  [/お(?:召し上がり|っしゃられ)になられ/g, '二重敬語。「お召し上がりになる」など'],
  [/おっしゃられ/g, '二重敬語。「おっしゃる」'],
  [/拝見させていただ/g, '「拝見し」（二重敬語）'],
];

export function checkRedundant(text: string): Issue[] {
  const out: Issue[] = [];
  for (const [re, fix] of REDUNDANT) {
    re.lastIndex = 0;
    for (const m of text.matchAll(re)) {
      out.push({
        rule: 'redundant',
        start: m.index!,
        end: m.index! + m[0].length,
        severity: 'warn',
        message: `「${m[0]}」は意味が重なっている可能性があります。`,
        hint: `${fix}で十分です。`,
      });
    }
  }
  return out;
}

/** ら抜き言葉（よく使う動詞に限る）。「見れば」「来れば」などの仮定形は正しいので除く */
const RANUKI_STEMS = [
  '見', '来', '着', '寝', '出', '居', '似', '煮',
  '食べ', '起き', '考え', '決め', '降り', '借り', '信じ', '投げ', '受け', '調べ', '覚え', '答え', '生き', '逃げ', '認め',
  '止め', '開け', '閉め', '見せ', '教え', '覚め', '伝え', '変え', '比べ', '続け', '辞め', '浴び', '感じ', '捨て', '建て',
  '育て', '着替え', '乗り換え', '見つけ', '片付け', '出かけ',
];

const RANUKI_TAIL = '(?=る|ない|なかっ|ます|ません|た|て|ず|そう)';
const RANUKI_RE = new RegExp(`(${RANUKI_STEMS.join('|')})れ${RANUKI_TAIL}`, 'g');
/** ひらがな書き。「みれる」は「うみれ…」などと区別するため、直前が文頭・記号・助詞のときだけ */
const RANUKI_HIRA_RE = new RegExp(`(たべ|おき|かんがえ|しんじ|こたえ|(?<=^|[\\s、。「『をがはもに])み)れ${RANUKI_TAIL}`, 'g');

export function checkRaNuki(text: string): Issue[] {
  const out: Issue[] = [];
  const push = (index: number, stem: string) => {
    const fixed = `${stem}られ`;
    out.push({
      rule: 'raNuki',
      start: index,
      end: index + stem.length + 1,
      severity: 'warn',
      message: `「${stem}れ〜」はら抜き言葉です。`,
      hint: `「${fixed}〜」が本来の形です。`,
    });
  };
  for (const m of text.matchAll(RANUKI_RE)) push(m.index!, m[1]);
  for (const m of text.matchAll(RANUKI_HIRA_RE)) push(m.index!, m[1]);
  return out;
}

const FULL_ALNUM = /[Ａ-Ｚａ-ｚ０-９]+/g;
const HALF_ALNUM = /[A-Za-z0-9]+/g;

export function checkWidthMix(text: string): Issue[] {
  const full = [...text.matchAll(FULL_ALNUM)];
  const half = [...text.matchAll(HALF_ALNUM)];
  if (full.length === 0 || half.length === 0) return [];
  // 少ない方を指摘する（同数なら全角を指摘）
  const flagFull = full.length <= half.length;
  const target = flagFull ? full : half;
  return target.map((m) => ({
    rule: 'widthMix' as const,
    start: m.index!,
    end: m.index! + m[0].length,
    severity: 'info' as const,
    message: `${flagFull ? '全角' : '半角'}の英数字「${m[0]}」があります。文章内では${flagFull ? '半角' : '全角'}が多く使われています。`,
    hint: '「整形」の「全角英数→半角」などで、どちらかにそろえられます。',
  }));
}

export function checkHalfKana(text: string): Issue[] {
  return [...text.matchAll(/[｡-ﾟ]+/g)].map((m) => ({
    rule: 'halfKana' as const,
    start: m.index!,
    end: m.index! + m[0].length,
    severity: 'info' as const,
    message: `半角カタカナ「${m[0]}」があります。`,
    hint: '「整形」の「半角カナ→全角」で直せます。環境によって文字化けすることがあります。',
  }));
}

export function checkPunctMix(text: string): Issue[] {
  const ja = [...text.matchAll(/[、。]/g)];
  const en = [...text.matchAll(/[，．]/g)];
  if (ja.length === 0 || en.length === 0) return [];
  const flagEn = en.length <= ja.length;
  const target = flagEn ? en : ja;
  return target.map((m) => ({
    rule: 'punctMix' as const,
    start: m.index!,
    end: m.index! + 1,
    severity: 'info' as const,
    message: `「${m[0]}」があります。文章内では「${flagEn ? '、。' : '，．'}」が多く使われています。`,
    hint: '「整形」の句読点の統一でそろえられます。',
  }));
}

export function checkSpaces(text: string): Issue[] {
  const out: Issue[] = [];
  for (const m of text.matchAll(/[ 　]{2,}/g)) {
    const i = m.index!;
    const lineStart = i === 0 || text[i - 1] === '\n';
    const lineEnd = i + m[0].length >= text.length || text[i + m[0].length] === '\n' || text[i + m[0].length] === '\r';
    if (lineStart || lineEnd) continue;
    out.push({
      rule: 'doubleSpace',
      start: i,
      end: i + m[0].length,
      severity: 'info',
      message: `空白が ${m[0].length} つ続いています。`,
      hint: '「整形」の「連続する空白を 1 つに」でまとめられます。',
    });
  }
  for (const m of text.matchAll(/(?<=\S)[ \t　]+(?=\r?\n|$)/g)) {
    out.push({
      rule: 'trailingSpace',
      start: m.index!,
      end: m.index! + m[0].length,
      severity: 'info',
      message: '行末に空白があります。',
      hint: '「整形」の「行頭・行末の空白を削除」で消せます。',
    });
  }
  return out;
}

const DESU_MASU = /(です|ます|でした|ました|ません|ませんでした|でしょう|ましょう|ください|ですか|ますか|でしょうか|ございます)$/;
const DA_DEARU = /(である|であった|であろう|だ|だった|だろう|ではない|ではなかった|ない|なかった|た|る|う|ぬ)$/;

export type Style = 'keitai' | 'joutai' | null;

/** 文体: 敬体（です・ます）／常体（だ・である）／判定しない */
export function sentenceStyle(body: string): Style {
  if (DESU_MASU.test(body)) return 'keitai';
  if (DA_DEARU.test(body)) return 'joutai';
  return null;
}

export function checkStyleMix(sentences: Sentence[]): Issue[] {
  const items: Array<{ s: Sentence; style: Style; body: string; end: number }> = [];
  for (const s of sentences) {
    if (!s.terminated) continue;
    const trimmed = s.text.trim();
    // 会話文だけの文（「…。」）は判定しない
    if (/^[「『]/.test(trimmed) && /[」』]$/.test(trimmed)) continue;
    const b = sentenceBody(s);
    const style = sentenceStyle(b.text);
    if (style) items.push({ s, style, body: b.text, end: b.end });
  }
  const k = items.filter((x) => x.style === 'keitai').length;
  const j = items.length - k;
  if (k === 0 || j === 0) return [];
  const minority: Style = j <= k ? 'joutai' : 'keitai';
  const majorityLabel = minority === 'joutai' ? '「です・ます」' : '「だ・である」';
  return items
    .filter((x) => x.style === minority)
    .map((x) => {
      const ending = sentenceEnding(x.body);
      return {
        rule: 'styleMix' as const,
        start: Math.max(x.s.start, x.end - ending.length),
        end: x.end,
        severity: 'warn' as const,
        message: `この文は${minority === 'joutai' ? '「だ・である」' : '「です・ます」'}調です。文章の多くは${majorityLabel}調です。`,
        hint: 'レポート・小論文は「だ・である」、ES や手紙は「です・ます」にそろえるのが基本です。',
      };
    });
}

export function checkManyCommas(sentences: Sentence[], max = 3): Issue[] {
  const out: Issue[] = [];
  for (const s of sentences) {
    const n = (s.text.match(/[、，,]/g) ?? []).length;
    if (n > max) {
      out.push({
        rule: 'manyCommas',
        start: s.start,
        end: s.end,
        severity: 'info',
        message: `一文に読点が ${n} つあります。`,
        hint: '読点が多い文は、2 つ以上の文に分けられないか見直しましょう。',
      });
    }
  }
  return out;
}

export function checkBrackets(text: string): Issue[] {
  const out: Issue[] = [];
  const stack: Array<{ ch: string; i: number }> = [];
  const pairOf = (close: string) => OPEN_BRACKETS[CLOSE_BRACKETS.indexOf(close)];
  // 引用符の “ ” ‘ ’ は対応が崩れやすいので「」（）などに限る
  const opens = '「『（(【〔［〈《';
  const closes = '」』）)】〕］〉》';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (opens.includes(ch)) stack.push({ ch, i });
    else if (closes.includes(ch)) {
      const want = pairOf(ch);
      // 対応する開き括弧を探す（途中の閉じ忘れも拾う）
      let k = stack.length - 1;
      while (k >= 0 && stack[k].ch !== want) k--;
      if (k < 0) {
        // 箇条書きの「1)」「a)」は閉じ括弧だけで使うので除く
        if (ch === ')' && /(^|[\s\n])[0-9A-Za-z０-９]{1,2}$/.test(text.slice(Math.max(0, i - 3), i))) continue;
        out.push({ rule: 'bracket', start: i, end: i + 1, severity: 'warn', message: `閉じ括弧「${ch}」に対応する「${want}」がありません。` });
        continue;
      }
      for (const u of stack.splice(k)) {
        if (u.ch === want) continue;
        out.push({ rule: 'bracket', start: u.i, end: u.i + 1, severity: 'warn', message: `「${u.ch}」が閉じられていません。` });
      }
    }
  }
  for (const u of stack) out.push({ rule: 'bracket', start: u.i, end: u.i + 1, severity: 'warn', message: `「${u.ch}」が閉じられていません。` });
  return out;
}

// ---- まとめ ------------------------------------------------------------------

export function runChecks(text: string, opts: Partial<CheckOptions> = {}): Issue[] {
  const o = { ...DEFAULT_CHECK, ...opts };
  const on = (id: RuleId) => o.enabled?.[id] !== false;
  if (!text.trim()) return [];
  const sentences = splitSentences(text);
  const all: Issue[] = [];
  if (on('longSentence')) all.push(...checkLongSentences(sentences, o.maxSentence));
  if (on('sameEnding')) all.push(...checkSameEnding(sentences));
  if (on('noChain')) all.push(...checkNoChain(sentences));
  if (on('redundant')) all.push(...checkRedundant(text));
  if (on('raNuki')) all.push(...checkRaNuki(text));
  if (on('styleMix')) all.push(...checkStyleMix(sentences));
  if (on('widthMix')) all.push(...checkWidthMix(text));
  if (on('halfKana')) all.push(...checkHalfKana(text));
  if (on('punctMix')) all.push(...checkPunctMix(text));
  if (on('manyCommas')) all.push(...checkManyCommas(sentences));
  if (on('bracket')) all.push(...checkBrackets(text));
  if (on('doubleSpace') || on('trailingSpace')) all.push(...checkSpaces(text).filter((x) => on(x.rule)));
  return all.sort((a, b) => a.start - b.start || b.end - a.end);
}

export type Segment = { text: string; issue?: Issue; index?: number };

/**
 * ハイライト用に、テキストを「ふつうの部分」と「指摘の部分」に分ける。
 * 重なる指摘は、短い（＝具体的な）ものを優先し、重なった残りは表示しない。
 */
export function segmentForHighlight(text: string, issues: Issue[]): Segment[] {
  const order = issues.map((iss, index) => ({ iss, index })).sort((a, b) => a.iss.end - a.iss.start - (b.iss.end - b.iss.start));
  const taken: Array<{ start: number; end: number; iss: Issue; index: number }> = [];
  for (const { iss, index } of order) {
    if (iss.end <= iss.start) continue;
    if (taken.some((t) => iss.start < t.end && t.start < iss.end)) continue;
    taken.push({ start: iss.start, end: iss.end, iss, index });
  }
  taken.sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let pos = 0;
  for (const t of taken) {
    if (t.start > pos) out.push({ text: text.slice(pos, t.start) });
    out.push({ text: text.slice(t.start, t.end), issue: t.iss, index: t.index });
    pos = t.end;
  }
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}
