/**
 * 変換・整形の一覧（画面のボタンとレシピの部品）。DOM に触れない純粋な関数だけ。
 * 1 つの操作 = 入力の文字列 → 出力の文字列（とお知らせ）。レシピはこれを上から順に当てる。
 */
import { changeCase, identCase, type CaseMode, type IdentCase } from './case.ts';
import type { ByteFormat, Encoding } from './charset.ts';
import { base64Decode, base64Encode, bytesToText, htmlEscape, htmlUnescape, showBytes, unicodeEscape, unicodeUnescape, urlDecode, urlEncode, type UniStyle, type UrlMode } from './encode.ts';
import { hiraToKata, kataToHira } from './kana.ts';
import { arabicToKansuji, kansujiToArabic, type KansujiStyle } from './kansuji.ts';
import { toKyujitai, toShinjitai } from './kyuji.ts';
import {
  addAffix,
  breakAfterSentences,
  dedupeLines,
  joinLines,
  joinParagraphLines,
  numberLines,
  removeAffix,
  removeEmptyLines,
  removeNewlines,
  removeNumbering,
  removeSpaces,
  reverseText,
  sortLines,
  spacesToTabs,
  splitToLines,
  tabsToSpaces,
  wrapLines,
  type EmptyMode,
  type JoinWith,
  type SortMode,
  type SpaceMode,
} from './lines.ts';
import { fixMojibake, PATTERNS } from './mojibake.ts';
import { applyRules, type Rule } from './replace.ts';
import { kanaToRomaji, romajiToKana, type LongVowel, type RomajiCase, type RomajiStyle } from './romaji.ts';
import { normalizeEol } from './text.ts';
import { toHankaku, toZenkaku } from './width.ts';

export type Cat = 'convert' | 'format' | 'replace' | 'encode' | 'mojibake';
export const CATS: { id: Cat; label: string }[] = [
  { id: 'convert', label: '変換' },
  { id: 'format', label: '整形' },
  { id: 'replace', label: '置換' },
  { id: 'encode', label: 'エンコード' },
  { id: 'mojibake', label: '文字化け' },
];

export type ParamVal = string | number | boolean | Rule[];
export type Params = Record<string, ParamVal>;

export type ParamDef =
  | { k: string; type: 'bool'; label: string; def: boolean }
  | { k: string; type: 'select'; label: string; def: string; options: [string, string][] }
  | { k: string; type: 'text'; label: string; def: string; placeholder?: string }
  | { k: string; type: 'number'; label: string; def: number; min: number; max: number }
  | { k: string; type: 'rules'; label: string; def: Rule[] };

export type Out = { text: string; note?: string; error?: string; counts?: number[]; errors?: (string | null)[] };

export type OpDef = {
  id: string;
  cat: Cat;
  /** ボタンの文字（短く） */
  label: string;
  /** 1 行の説明 */
  desc: string;
  params: ParamDef[];
  /** 「例を入れる」で入る文 */
  sample: string;
  run: (text: string, p: Params) => Out;
};

const ENC_TEXT: [string, string][] = [
  ['utf-8', 'UTF-8'],
  ['shift_jis', 'Shift_JIS'],
  ['euc-jp', 'EUC-JP'],
];
const ENC_BYTES: [string, string][] = [...ENC_TEXT, ['utf-16be', 'UTF-16BE'], ['utf-16le', 'UTF-16LE']];
const WIDTH_PARAMS: ParamDef[] = [
  { k: 'alnum', type: 'bool', label: '英数字', def: true },
  { k: 'symbol', type: 'bool', label: '記号', def: true },
  { k: 'kana', type: 'bool', label: 'カタカナ', def: true },
  { k: 'space', type: 'bool', label: 'スペース', def: true },
];
const w = (p: Params) => ({ alnum: !!p.alnum, symbol: !!p.symbol, kana: !!p.kana, space: !!p.space });
const t = (s: string): Out => ({ text: s });

const SAMPLE_WIDTH = 'ＡＢＣ\u3000１２３\u3000カタカナ\u3000データ（パソコン）！\nTEL：０３－１２３４－５６７８';
const SAMPLE_LINES = 'りんご\nみかん\nバナナ\nりんご\n\nいちご\nみかん\nぶどう';
const SAMPLE_PDF = 'この文章はPDFからコピーしたため、\n行の途中で改行が入ってしまって\nいます。\n\n段落と段落のあいだの空行は\nそのまま残ります。';

export const OPS: OpDef[] = [
  // ---- 変換 ----
  { id: 'hankaku', cat: 'convert', label: '全角→半角', desc: '全角の英数字・記号・カタカナ・スペースを半角に（種類ごとに選べます）', params: WIDTH_PARAMS, sample: SAMPLE_WIDTH, run: (s, p) => t(toHankaku(s, w(p))) },
  { id: 'zenkaku', cat: 'convert', label: '半角→全角', desc: '半角の英数字・記号・カタカナ・スペースを全角に（ｶﾞ は ガ にまとめます）', params: WIDTH_PARAMS, sample: 'ABC 123 ｶﾀｶﾅ ﾃﾞｰﾀ(ﾊﾟｿｺﾝ)!', run: (s, p) => t(toZenkaku(s, w(p))) },
  { id: 'katakana', cat: 'convert', label: 'ひらがな→カタカナ', desc: 'ひらがなをカタカナに', params: [], sample: 'やまだ たろう\nとうきょうと しんじゅくく', run: (s) => t(hiraToKata(s)) },
  { id: 'hiragana', cat: 'convert', label: 'カタカナ→ひらがな', desc: 'カタカナ（半角カナも）をひらがなに', params: [{ k: 'halfKana', type: 'bool', label: '半角カナも変換', def: true }], sample: 'ヤマダ タロウ\nｽｽﾞｷ ﾊﾅｺ', run: (s, p) => t(kataToHira(s, { halfKana: !!p.halfKana })) },
  { id: 'upper', cat: 'convert', label: '大文字に', desc: '英字をすべて大文字に（全角の英字も）', params: [], sample: 'Hello World\nｔｏｋｙｏ', run: (s) => t(changeCase(s, 'upper')) },
  { id: 'lower', cat: 'convert', label: '小文字に', desc: '英字をすべて小文字に（全角の英字も）', params: [], sample: 'HELLO WORLD\nＴＯＫＹＯ', run: (s) => t(changeCase(s, 'lower')) },
  {
    id: 'case', cat: 'convert', label: '先頭だけ大文字', desc: '単語の先頭だけ大文字・文の先頭だけ大文字・大文字と小文字を入れかえ',
    params: [{ k: 'mode', type: 'select', label: '形', def: 'title', options: [['title', '単語の先頭（Hello World）'], ['sentence', '文の先頭（Hello world. Bye.）'], ['swap', '入れかえ（hELLO）']] }],
    sample: 'the quick brown fox. it jumps over the lazy dog.', run: (s, p) => t(changeCase(s, p.mode as CaseMode)),
  },
  {
    id: 'ident', cat: 'convert', label: 'camelCase・snake_case', desc: 'プログラムの名前の書き方を変える（1 行ずつ）',
    params: [{ k: 'mode', type: 'select', label: '形', def: 'camel', options: [['camel', 'camelCase'], ['pascal', 'PascalCase'], ['snake', 'snake_case'], ['constant', 'CONSTANT_CASE'], ['kebab', 'kebab-case'], ['dot', 'dot.case'], ['space', 'space case']] }],
    sample: 'user_name\nget-item-list\nMaxRetryCount', run: (s, p) => t(identCase(s, p.mode as IdentCase)),
  },
  {
    id: 'romaji', cat: 'convert', label: 'かな→ローマ字', desc: 'ひらがな・カタカナをローマ字に（ヘボン式・パスポート・訓令式・ワープロ式）',
    params: [
      { k: 'style', type: 'select', label: '方式', def: 'hepburn', options: [['hepburn', 'ヘボン式'], ['passport', 'パスポート（外務省ヘボン式）'], ['kunrei', '訓令式'], ['wapuro', 'ワープロ式（キー入力）']] },
      { k: 'long', type: 'select', label: '長音', def: 'keep', options: [['keep', 'そのまま（ou・uu）'], ['macron', 'マクロン（ō・ū）'], ['omit', '書かない（o・u）']] },
      { k: 'case', type: 'select', label: '大文字', def: 'capital', options: [['capital', '単語の先頭（Yamada Tarou）'], ['lower', 'すべて小文字'], ['upper', 'すべて大文字']] },
    ],
    sample: 'やまだ たろう\nしんばし いっちょうめ\nラーメン', run: (s, p) => t(kanaToRomaji(s, { style: p.style as RomajiStyle, long: p.long as LongVowel, case: p.case as RomajiCase })),
  },
  {
    id: 'kana', cat: 'convert', label: 'ローマ字→かな', desc: 'ローマ字をひらがな・カタカナに（shi/si・tsu/tu など、どの書き方でも）',
    params: [{ k: 'to', type: 'select', label: '変換先', def: 'hira', options: [['hira', 'ひらがな'], ['kata', 'カタカナ']] }],
    sample: 'konnichiha\nshimbashi\nra-men', run: (s, p) => t(romajiToKana(s, p.to as 'hira' | 'kata')),
  },
  { id: 'shinjitai', cat: 'convert', label: '旧字体→新字体', desc: '旧字体（國・學・櫻 など）と人名の異体字（髙・﨑 など）を新字体に', params: [], sample: '舊字體の國語辭典\n髙橋さんと山﨑さん', run: (s) => t(toShinjitai(s)) },
  { id: 'kyujitai', cat: 'convert', label: '新字体→旧字体', desc: '新字体を旧字体に（代表的なもの）', params: [], sample: '旧字体の国語辞典\n桜の満開', run: (s) => t(toKyujitai(s)) },
  { id: 'kansuji2num', cat: 'convert', label: '漢数字→数字', desc: '二千二十六・二〇二六・3万5千 などを算用数字に', params: [{ k: 'comma', type: 'bool', label: '3 けたごとにカンマ', def: false }], sample: '令和八年十二月一日\n価格は三万五千円、在庫は二〇二六個', run: (s, p) => t(kansujiToArabic(s, { comma: !!p.comma })) },
  {
    id: 'num2kansuji', cat: 'convert', label: '数字→漢数字', desc: '算用数字を漢数字に（縦書きの原稿や文書に）',
    params: [{ k: 'style', type: 'select', label: '書き方', def: 'unit', options: [['unit', '位取り（二千二十六）'], ['digit', '1 けたずつ（二〇二六）']] }],
    sample: '2026年12月1日\n第3条第2項', run: (s, p) => t(arabicToKansuji(s, p.style as KansujiStyle)),
  },
  {
    id: 'normalize', cat: 'convert', label: '機種依存文字をふつうに', desc: '①→1、㈱→(株)、㌔→キロ、ｶﾞ→ガ など（Unicode の NFKC 正規化）',
    params: [{ k: 'form', type: 'select', label: '方法', def: 'NFKC', options: [['NFKC', 'NFKC（互換文字もふつうの文字に）'], ['NFC', 'NFC（濁点などの結合だけ）'], ['NFD', 'NFD（濁点などを分ける）'], ['NFKD', 'NFKD']] }],
    sample: '①②③ ㈱ ㌔ ㍍ Ⅳ ﾃﾞｰﾀ', run: (s, p) => t(s.normalize(p.form as 'NFC')),
  },

  // ---- 整形 ----
  {
    id: 'rm-newlines', cat: 'format', label: '改行を削除', desc: '改行をすべて消して 1 行にする',
    params: [{ k: 'join', type: 'select', label: 'つなぎ方', def: 'auto', options: [['auto', '自動（英単語のあいだだけ空白）'], ['none', '何も入れない'], ['space', '半角スペースを入れる']] }],
    sample: SAMPLE_PDF, run: (s, p) => t(removeNewlines(s, p.join as JoinWith)),
  },
  {
    id: 'join-para', cat: 'format', label: '文中の改行だけ削除', desc: '段落（空行で区切ったまとまり）は残し、段落の中の改行だけ消す。PDF のコピーに',
    params: [{ k: 'join', type: 'select', label: 'つなぎ方', def: 'auto', options: [['auto', '自動（英単語のあいだだけ空白）'], ['none', '何も入れない'], ['space', '半角スペースを入れる']] }],
    sample: SAMPLE_PDF, run: (s, p) => t(joinParagraphLines(s, p.join as JoinWith)),
  },
  { id: 'sentence-break', cat: 'format', label: '文末で改行', desc: '「。」「！」「？」のあとで改行する', params: [], sample: '今日は晴れです。明日は雨でしょう。傘を忘れずに！', run: (s) => t(breakAfterSentences(s)) },
  {
    id: 'wrap', cat: 'format', label: '文字数で折り返す', desc: '指定の文字数ごとに改行を入れる（句読点は行頭に来ないように）',
    params: [{ k: 'width', type: 'number', label: '1 行の文字数', def: 20, min: 1, max: 1000 }, { k: 'kinsoku', type: 'bool', label: '句読点を行頭にしない', def: true }],
    sample: 'この文章を二十文字ごとに折り返します。原稿用紙やテロップ、SNS の投稿の下書きに便利です。', run: (s, p) => t(wrapLines(s, Number(p.width), !!p.kinsoku)),
  },
  {
    id: 'spaces', cat: 'format', label: '空白を削除', desc: '空白（半角・全角・タブ）をすべて消す、行頭・行末だけ消す、続いた空白を 1 つにまとめる',
    params: [
      { k: 'mode', type: 'select', label: 'どこを', def: 'all', options: [['all', 'すべて消す'], ['edges', '行頭・行末だけ消す'], ['collapse', '続いた空白を 1 つに'], ['between-ja', '日本語の文字のあいだだけ消す']] },
      { k: 'half', type: 'bool', label: '半角スペース', def: true },
      { k: 'full', type: 'bool', label: '全角スペース', def: true },
      { k: 'tab', type: 'bool', label: 'タブ', def: true },
    ],
    sample: '\u3000山田\u3000太郎\u3000\n  東京都  新宿区  \n\tTEL\t03-1234-5678', run: (s, p) => t(removeSpaces(s, p.mode as SpaceMode, { half: !!p.half, full: !!p.full, tab: !!p.tab })),
  },
  {
    id: 'tabs', cat: 'format', label: 'タブ⇔空白', desc: 'タブを空白に、または行頭の空白をタブに',
    params: [{ k: 'dir', type: 'select', label: '向き', def: 'tab2space', options: [['tab2space', 'タブ → 空白'], ['space2tab', '行頭の空白 → タブ'], ['full2half', '全角スペース → 半角']] }, { k: 'width', type: 'number', label: 'タブの幅', def: 4, min: 1, max: 16 }],
    sample: '名前\t年齢\t都道府県\n山田\t30\t東京', run: (s, p) => t(p.dir === 'space2tab' ? spacesToTabs(s, Number(p.width)) : p.dir === 'full2half' ? s.replace(/\u3000/g, ' ') : tabsToSpaces(s, Number(p.width))),
  },
  {
    id: 'empty-lines', cat: 'format', label: '空行を削除', desc: '空の行（空白だけの行も）を消す、続いた空行を 1 つにまとめる',
    params: [{ k: 'mode', type: 'select', label: 'どれを', def: 'all', options: [['all', 'すべての空行'], ['collapse', '続いた空行を 1 つに'], ['edges', '先頭と末尾の空行だけ']] }],
    sample: '1 行目\n\n\n2 行目\n   \n3 行目\n', run: (s, p) => t(removeEmptyLines(s, p.mode as EmptyMode)),
  },
  {
    id: 'dedupe', cat: 'format', label: '重複行を削除', desc: '同じ行を 1 つにまとめる（最初の行を残す）',
    params: [
      { k: 'mode', type: 'select', label: '残す行', def: 'first', options: [['first', '重複は最初の 1 行だけ残す'], ['unique-only', '1 回しか出ない行だけ残す'], ['dup-only', '重複していた行だけ（1 行ずつ）']] },
      { k: 'trim', type: 'bool', label: '前後の空白を無視', def: true },
      { k: 'ignoreCase', type: 'bool', label: '大文字・小文字を区別しない', def: false },
      { k: 'keepEmpty', type: 'bool', label: '空行は消さない', def: false },
    ],
    sample: SAMPLE_LINES,
    run: (s, p) => {
      const r = dedupeLines(s, { mode: p.mode as 'first', trim: !!p.trim, ignoreCase: !!p.ignoreCase, keepEmpty: !!p.keepEmpty });
      return { text: r.text, note: `${r.removed} 行を削除しました` };
    },
  },
  {
    id: 'sort', cat: 'format', label: '行を並べ替え', desc: 'あいうえお順・数の順・文字数順・逆順・シャッフル',
    params: [
      { k: 'mode', type: 'select', label: '順番', def: 'aiueo', options: [['aiueo', 'あいうえお順（ABC 順）'], ['numeric', '数の大きさ順（行の中の最初の数）'], ['length', '文字数順'], ['codepoint', '文字コード順'], ['reverse', '今の順番の逆'], ['shuffle', 'シャッフル（ランダム）']] },
      { k: 'desc', type: 'bool', label: '降順（大きい順・逆から）', def: false },
      { k: 'skipEmpty', type: 'bool', label: '空行を除く', def: true },
    ],
    sample: 'みかん 120円\nりんご 98円\nバナナ 200円\nいちご 450円\nぶどう 300円', run: (s, p) => t(sortLines(s, p.mode as SortMode, { desc: !!p.desc, skipEmpty: !!p.skipEmpty })),
  },
  {
    id: 'affix', cat: 'format', label: '行頭・行末に文字を付ける', desc: '各行の頭やおしりに同じ文字を付ける（箇条書きの「・」、引用の「> 」、CSV の「"」など）',
    params: [{ k: 'prefix', type: 'text', label: '行頭', def: '・', placeholder: '例: ・ ' }, { k: 'suffix', type: 'text', label: '行末', def: '', placeholder: '例: 、' }, { k: 'skipEmpty', type: 'bool', label: '空行には付けない', def: true }],
    sample: SAMPLE_LINES, run: (s, p) => t(addAffix(s, { prefix: String(p.prefix), suffix: String(p.suffix), skipEmpty: !!p.skipEmpty })),
  },
  {
    id: 'unaffix', cat: 'format', label: '行頭・行末の文字を外す', desc: '各行の頭やおしりの決まった文字を取る',
    params: [{ k: 'prefix', type: 'text', label: '行頭', def: '> ', placeholder: '例: > ' }, { k: 'suffix', type: 'text', label: '行末', def: '', placeholder: '' }],
    sample: '> 引用 1 行目\n> 引用 2 行目', run: (s, p) => t(removeAffix(s, { prefix: String(p.prefix), suffix: String(p.suffix) })),
  },
  {
    id: 'number', cat: 'format', label: '番号を付ける', desc: '行頭に 1. 2. 3. や (1) (2)、第1条 などの番号を付ける',
    params: [
      { k: 'format', type: 'text', label: '形（{n} が番号）', def: '{n}. ', placeholder: '{n}. ' },
      { k: 'start', type: 'number', label: '最初の番号', def: 1, min: -100000, max: 1000000 },
      { k: 'step', type: 'number', label: '増やす数', def: 1, min: -1000, max: 1000 },
      { k: 'pad', type: 'number', label: '0 で埋めるけた数', def: 0, min: 0, max: 10 },
      { k: 'skipEmpty', type: 'bool', label: '空行は飛ばす', def: true },
    ],
    sample: SAMPLE_LINES, run: (s, p) => t(numberLines(s, { format: String(p.format), start: Number(p.start), step: Number(p.step), pad: Number(p.pad), skipEmpty: !!p.skipEmpty })),
  },
  { id: 'unnumber', cat: 'format', label: '番号・記号を外す', desc: '行頭の 1. (1) ① ・ - などを外す', params: [], sample: '1. りんご\n2. みかん\n(3) バナナ\n・いちご', run: (s) => t(removeNumbering(s)) },
  {
    id: 'join-lines', cat: 'format', label: '行をつなげる', desc: '行を区切り文字（、 , タブなど）でつないで 1 行にする',
    params: [{ k: 'sep', type: 'text', label: '区切り（\\t はタブ）', def: '、', placeholder: '、' }, { k: 'skipEmpty', type: 'bool', label: '空行を除く', def: true }],
    sample: SAMPLE_LINES, run: (s, p) => t(joinLines(s, String(p.sep).replace(/\\t/g, '\t').replace(/\\n/g, '\n'), !!p.skipEmpty)),
  },
  {
    id: 'split-lines', cat: 'format', label: '区切りで行に分ける', desc: 'カンマや読点で区切った文字を 1 行ずつに',
    params: [{ k: 'sep', type: 'text', label: '区切り（\\t はタブ）', def: ',', placeholder: ',' }, { k: 'trim', type: 'bool', label: '前後の空白を取る', def: true }],
    sample: 'りんご, みかん, バナナ, いちご', run: (s, p) => t(splitToLines(s, String(p.sep).replace(/\\t/g, '\t'), !!p.trim)),
  },
  { id: 'reverse', cat: 'format', label: '文字を逆順に', desc: '1 行ずつ、文字の並びを逆にする（絵文字も崩れません）', params: [], sample: 'しんぶんし\nたけやぶやけた 🎋', run: (s) => t(reverseText(s)) },

  // ---- 置換 ----
  {
    id: 'replace', cat: 'replace', label: '一括置換', desc: '複数のルールを上から順に置換（正規表現も使えます）',
    params: [
      { k: 'rules', type: 'rules', label: '置換ルール', def: [{ from: '(株)', to: '株式会社', regex: false, ignoreCase: false, on: true }, { from: '下さい', to: 'ください', regex: false, ignoreCase: false, on: true }] },
      { k: 'escapes', type: 'bool', label: '\\n を改行、\\t をタブとして扱う', def: true },
    ],
    sample: '(株)山田商事 御中\nご確認下さい。よろしくお願い致します。',
    run: (s, p) => {
      const r = applyRules(s, (p.rules as Rule[]) ?? [], { escapes: !!p.escapes });
      const total = r.counts.reduce((a, b) => a + b, 0);
      return { text: r.text, counts: r.counts, errors: r.errors, note: `${total} か所を置換しました`, error: r.errors.find((e) => e) ?? undefined };
    },
  },
  { id: 'strip-tags', cat: 'replace', label: 'HTML タグを削除', desc: '<p> や <br> などのタグを消して文字だけにする（<br> と </p> は改行に）', params: [], sample: '<p>こんにちは、<b>世界</b>！</p><p>2 行目<br>3 行目</p>', run: (s) => t(htmlUnescape(s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n').replace(/<[^>]*>/g, '')).replace(/\n{3,}/g, '\n\n').replace(/\n+$/, '')) },

  // ---- エンコード ----
  {
    id: 'url-enc', cat: 'encode', label: 'URL エンコード', desc: '日本語や記号を %E3%81%82 の形に（UTF-8）',
    params: [{ k: 'mode', type: 'select', label: '範囲', def: 'component', options: [['component', '記号も変換（クエリの値に）'], ['uri', 'URL の形（: / ? & =）は残す'], ['all', '英数字もすべて']] }, { k: 'plus', type: 'bool', label: '空白を + にする', def: false }],
    sample: 'https://example.com/search?q=東京 ラーメン&page=1', run: (s, p) => urlEncode(s, p.mode as UrlMode, !!p.plus),
  },
  {
    id: 'url-dec', cat: 'encode', label: 'URL デコード', desc: '%E3%81%82 の形を読める文字に戻す',
    params: [{ k: 'plus', type: 'bool', label: '+ を空白に', def: true }, { k: 'enc', type: 'select', label: '文字コード', def: 'utf-8', options: ENC_TEXT }],
    sample: 'https://example.com/search?q=%E6%9D%B1%E4%BA%AC+%E3%83%A9%E3%83%BC%E3%83%A1%E3%83%B3', run: (s, p) => urlDecode(s, !!p.plus, p.enc as Encoding),
  },
  {
    id: 'b64-enc', cat: 'encode', label: 'Base64 エンコード', desc: '文字を Base64 に（UTF-8。URL 用の形も）',
    params: [{ k: 'urlSafe', type: 'bool', label: 'URL 用（- _ を使い、= を省く）', def: false }, { k: 'enc', type: 'select', label: '文字コード', def: 'utf-8', options: ENC_TEXT }, { k: 'wrap', type: 'number', label: '折り返し（0 でなし、メールは 76）', def: 0, min: 0, max: 1000 }],
    sample: 'こんにちは、世界！', run: (s, p) => base64Encode(s, { urlSafe: !!p.urlSafe, enc: p.enc as Encoding, wrap: Number(p.wrap) }),
  },
  {
    id: 'b64-dec', cat: 'encode', label: 'Base64 デコード', desc: 'Base64 を文字に戻す（URL 用・改行入りも）',
    params: [{ k: 'enc', type: 'select', label: '文字コード', def: 'utf-8', options: ENC_TEXT }],
    sample: '44GT44KT44Gr44Gh44Gv44CB5LiW55WM77yB', run: (s, p) => base64Decode(s, p.enc as Encoding),
  },
  {
    id: 'html-esc', cat: 'encode', label: 'HTML エスケープ', desc: '< > & " \' を &lt; などに（ブログやコードの貼りつけに）',
    params: [{ k: 'quotes', type: 'bool', label: '" と \' も変換', def: true }, { k: 'nl2br', type: 'bool', label: '改行を <br> に', def: false }],
    sample: '<a href="https://example.com">リンク & 説明</a>', run: (s, p) => t(htmlEscape(s, { quotes: !!p.quotes, nl2br: !!p.nl2br })),
  },
  { id: 'html-unesc', cat: 'encode', label: 'HTML アンエスケープ', desc: '&lt; &amp; &#12354; などを文字に戻す', params: [], sample: '&lt;p&gt;Tom &amp; Jerry&lt;/p&gt; &#x3042;&#12356;', run: (s) => t(htmlUnescape(s)) },
  {
    id: 'uni-esc', cat: 'encode', label: 'Unicode エスケープ', desc: '日本語などを \\u3042 の形に（JavaScript・JSON・Python・CSS・HTML）',
    params: [{ k: 'style', type: 'select', label: '形', def: 'js', options: [['js', '\\u3042（JavaScript・JSON・Java）'], ['es6', '\\u{3042}（ES2015）'], ['python', '\\u3042・\\U0001F600（Python）'], ['uplus', 'U+3042'], ['html-hex', '&#x3042;'], ['html-dec', '&#12354;'], ['css', '\\3042（CSS）']] }, { k: 'all', type: 'bool', label: '英数字もすべて', def: false }],
    sample: 'あいう ABC 😀', run: (s, p) => t(unicodeEscape(s, p.style as UniStyle, !!p.all)),
  },
  { id: 'uni-unesc', cat: 'encode', label: 'Unicode アンエスケープ', desc: '\\u3042・\\u{1F600}・U+3042・&#x3042; などを文字に戻す', params: [], sample: '\\u3053\\u3093\\u306b\\u3061\\u306f \\ud83d\\ude00', run: (s) => t(unicodeUnescape(s)) },
  {
    id: 'bytes', cat: 'encode', label: 'バイト列を表示', desc: 'UTF-8・Shift_JIS などで何バイトになるか、16 進数で表示',
    params: [{ k: 'enc', type: 'select', label: '文字コード', def: 'utf-8', options: ENC_BYTES }, { k: 'fmt', type: 'select', label: '形', def: 'hex', options: [['hex', 'E3 81 82'], ['percent', '%E3%81%82'], ['escape', '\\xE3\\x81\\x82'], ['decimal', '227 129 130（10 進）']] }, { k: 'perChar', type: 'bool', label: '1 文字ずつ表示', def: false }],
    sample: 'あA漢①', run: (s, p) => showBytes(s, p.enc as Encoding, p.fmt as ByteFormat, !!p.perChar),
  },
  {
    id: 'bytes-dec', cat: 'encode', label: 'バイト列→文字', desc: '16 進数のバイト列（E3 81 82 など）を文字に戻す',
    params: [{ k: 'enc', type: 'select', label: '文字コード', def: 'utf-8', options: ENC_BYTES }],
    sample: 'E3 81 82 E3 81 84 E3 81 86', run: (s, p) => bytesToText(s, p.enc as Encoding),
  },

  // ---- 文字化け ----
  {
    id: 'mojibake', cat: 'mojibake', label: '文字化けを直す', desc: '「縺ゅ」「ã‚¢」「‚±‚ñ」のような文字化けを、元の文字コードを推定して戻してみる',
    params: [{ k: 'pattern', type: 'select', label: '化け方', def: 'auto', options: [['auto', '自動で推定'], ...PATTERNS.map((p) => [p.id, p.label] as [string, string])] }],
    sample: "縺薙ｓ縺ｫ縺｡縺ｯ",
    run: (s, p) => {
      const r = fixMojibake(s, String(p.pattern));
      return r.label ? { text: r.text, note: `推定: ${r.label}` } : { text: r.text, note: s.includes('\ufffd') ? '「\ufffd」の部分は元のデータが失われているため、文字列からは戻せません。元のファイルを「ファイルを開く」で読み直すと、文字コードを自動で判別します' : 'それらしい直し方が見つかりませんでした' };
    },
  },
];

export const OP_MAP = new Map(OPS.map((o) => [o.id, o]));

export type Step = { op: string; p: Params };

export const defaults = (op: OpDef): Params => Object.fromEntries(op.params.map((d) => [d.k, Array.isArray(d.def) ? d.def.map((r) => ({ ...r })) : d.def]));

export const newStep = (id: string): Step => ({ op: id, p: defaults(OP_MAP.get(id)!) });

/** 保存されていた値をいまの定義にあわせる（足りない値は既定値、型の違う値は捨てる） */
export function sanitizeStep(x: unknown): Step | null {
  if (!x || typeof x !== 'object') return null;
  const s = x as { op?: unknown; p?: unknown };
  const op = typeof s.op === 'string' ? OP_MAP.get(s.op) : undefined;
  if (!op) return null;
  const p = defaults(op);
  const src = (s.p && typeof s.p === 'object' ? s.p : {}) as Record<string, unknown>;
  for (const d of op.params) {
    const v = src[d.k];
    if (d.type === 'bool' && typeof v === 'boolean') p[d.k] = v;
    else if (d.type === 'select' && typeof v === 'string' && d.options.some((o) => o[0] === v)) p[d.k] = v;
    else if (d.type === 'text' && typeof v === 'string') p[d.k] = v.slice(0, 1000);
    else if (d.type === 'number' && typeof v === 'number' && Number.isFinite(v)) p[d.k] = Math.min(d.max, Math.max(d.min, v));
    else if (d.type === 'rules' && Array.isArray(v))
      p[d.k] = v
        .filter((r): r is Rule => !!r && typeof r === 'object' && typeof (r as Rule).from === 'string' && typeof (r as Rule).to === 'string')
        .slice(0, 200)
        .map((r) => ({ from: r.from, to: r.to, regex: !!r.regex, ignoreCase: !!r.ignoreCase, on: r.on !== false }));
  }
  return { op: op.id, p };
}

export type StepResult = { out: Out; ms: number };

/** レシピを上から順に当てる。各ステップの結果（お知らせ・エラー）も返す */
export function runSteps(input: string, steps: Step[]): { text: string; results: StepResult[] } {
  let text = normalizeEol(input);
  const results: StepResult[] = [];
  for (const st of steps) {
    const op = OP_MAP.get(st.op);
    if (!op) continue;
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    let out: Out;
    try {
      out = op.run(text, st.p);
    } catch (e) {
      out = { text, error: `変換できませんでした（${(e as Error).message}）` };
    }
    results.push({ out, ms: (typeof performance !== 'undefined' ? performance.now() : 0) - t0 });
    text = out.text;
  }
  return { text, results };
}
