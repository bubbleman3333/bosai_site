import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decodeText, docxToText, docxXmlToText, safeFileName } from '../src/lib/file.ts';
import { charKind, findAll, kanjiAdvice, kindBreakdown, wordRanking } from '../src/lib/stats.ts';
import {
  DEFAULT_SETTINGS,
  FREE_DRAFT_LIMIT,
  KEY_DRAFTS,
  KEY_SETTINGS,
  displayTitle,
  draftLimit,
  loadDrafts,
  loadSettings,
  saveDrafts,
  saveSettings,
  titleFrom,
} from '../src/lib/storage.ts';
import {
  alnumToHalf,
  applyTransform,
  collapseSpaces,
  halfKanaToFull,
  hiraToKata,
  indentParagraphs,
  kataToHira,
  removeBlankLines,
  removeNewlines,
  removeSpaces,
  toCommaPeriod,
  toFullWidth,
  toHalfWidth,
  toTouten,
  trimLines,
  unifyNewlines,
  TRANSFORMS,
} from '../src/lib/transform.ts';

describe('整形', () => {
  it('全角→半角（句読点・かぎ括弧はそのまま）', () => {
    expect(toHalfWidth('ＡＢＣ　１２３！（注）「あ」、。')).toBe('ABC 123!(注)「あ」、。');
  });
  it('半角→全角', () => {
    expect(toFullWidth('ABC 123!')).toBe('ＡＢＣ　１２３！');
  });
  it('往復で元に戻る（ASCII）', () => {
    const s = 'Hello, World! 2026 (test) #tag @me';
    expect(toHalfWidth(toFullWidth(s))).toBe(s);
  });
  it('英数字だけ半角', () => {
    expect(alnumToHalf('ＡＢ１２！　')).toBe('AB12！　');
  });
  it('半角カナ→全角（濁点・半濁点・記号）', () => {
    expect(halfKanaToFull('ｶﾞｲﾄﾞﾌﾞｯｸ｡ﾊﾟﾝ･ｳﾞｧｲｵﾘﾝ｢ｰ｣')).toBe('ガイドブック。パン・ヴァイオリン「ー」');
  });
  it('改行を削除（日本語はつなげる・英単語は空白で）', () => {
    expect(removeNewlines('今日は\n晴れ。\r\nHello\nworld')).toBe('今日は晴れ。Hello world');
    expect(removeNewlines('あ\n  い')).toBe('あい');
  });
  it('改行をそろえる', () => {
    expect(unifyNewlines('a\r\nb\rc\n\n\n\nd')).toBe('a\nb\nc\n\nd');
  });
  it('空行を削除', () => {
    expect(removeBlankLines('a\n\n  \nb\n')).toBe('a\nb');
  });
  it('空白を削除・行頭行末の空白・連続空白', () => {
    expect(removeSpaces('あ い　う\tえ\nお')).toBe('あいうえ\nお');
    expect(trimLines('  あ  \n　い　\r\nう')).toBe('あ\nい\r\nう');
    expect(collapseSpaces('a   b　　c 　d')).toBe('a b　c　d');
  });
  it('ひらがな⇔カタカナ', () => {
    expect(hiraToKata('もじかぞえ、ゔぁ')).toBe('モジカゾエ、ヴァ');
    expect(kataToHira('モジカゾエー')).toBe('もじかぞえー');
  });
  it('句読点の統一', () => {
    expect(toCommaPeriod('あ、い。')).toBe('あ，い．');
    expect(toTouten('あ，い．')).toBe('あ、い。');
  });
  it('段落の頭を 1 字下げ', () => {
    expect(indentParagraphs('あ\n\n「い」\n　う\nえ')).toBe('　あ\n\n「い」\n　う\n　え');
  });
  it('選択範囲だけに適用', () => {
    const r = applyTransform('ＡＢＣＤ', 'toHalf', { start: 1, end: 3 });
    expect(r.text).toBe('ＡBCＤ');
    expect([r.start, r.end]).toEqual([1, 3]);
  });
  it('すべての整形が id を持ち、空文字で壊れない', () => {
    for (const t of TRANSFORMS) expect(t.fn('')).toBe('');
  });
});

describe('文字種・漢字率', () => {
  it('種類の判定', () => {
    expect([...'あアー漢々Aa１9、!😀'].map(charKind)).toEqual(['hiragana', 'katakana', 'katakana', 'kanji', 'kanji', 'alpha', 'alpha', 'digit', 'digit', 'punct', 'punct', 'other']);
    expect(charKind(' ')).toBe(null);
  });
  it('内訳と漢字率（空白・改行は除く）', () => {
    const b = kindBreakdown('漢字かな\nカナ AB');
    expect(b.total).toBe(8);
    expect(b.counts.kanji).toBe(2);
    expect(b.kanjiRate).toBeCloseTo(0.25);
  });
  it('漢字率のアドバイス', () => {
    expect(kanjiAdvice(0.25, 100)).toContain('読みやすい');
    expect(kanjiAdvice(0.5, 100)).toContain('かたい');
    expect(kanjiAdvice(0.1, 100)).toContain('やわらかい');
    expect(kanjiAdvice(0.5, 10)).toContain('50 字以上');
  });
});

describe('よく使う語', () => {
  it('回数の多い順。助詞・数字は除く', () => {
    const r = wordRanking('文章チェックで文章を直す。文章は大事。チェックも大事。2026年');
    expect(r[0]).toEqual({ word: '文章', count: 3 });
    expect(r.find((w) => w.word === 'チェック')?.count).toBe(2);
    expect(r.some((w) => w.word === 'は' || w.word === '2026')).toBe(false);
  });
  it('英単語は大文字小文字をまとめる', () => {
    expect(wordRanking('Apple apple APPLE banana')[0]).toEqual({ word: 'apple', count: 3 });
  });
  it('出現位置', () => {
    expect(findAll('文章と文章', '文章')).toEqual([
      { start: 0, end: 2 },
      { start: 3, end: 5 },
    ]);
    expect(findAll('Apple apple', 'apple')).toHaveLength(2);
  });
});

describe('ファイル', () => {
  it('UTF-8（BOM あり・なし）', () => {
    const u = new TextEncoder().encode('こんにちは');
    expect(decodeText(u)).toBe('こんにちは');
    expect(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...u]))).toBe('こんにちは');
  });
  it('Shift_JIS を自動判定', () => {
    // 「あいう」の Shift_JIS
    expect(decodeText(new Uint8Array([0x82, 0xa0, 0x82, 0xa2, 0x82, 0xa4]))).toBe('あいう');
  });
  it('UTF-16LE（BOM）', () => {
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0x42, 0x30]))).toBe('あ');
  });
  it('docx の XML から段落・タブ・改行・実体参照を取り出す', () => {
    const xml =
      '<w:document><w:body><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>見出し</w:t></w:r></w:p>' +
      '<w:p><w:r><w:t xml:space="preserve">本文 </w:t></w:r><w:r><w:t>&lt;A&amp;B&gt;</w:t><w:tab/><w:t>X</w:t><w:br/><w:t>Y</w:t></w:r></w:p><w:p/>' +
      '<w:p><w:r><w:t>終わり</w:t></w:r></w:p></w:body></w:document>';
    expect(docxXmlToText(xml)).toBe('見出し\n本文 <A&B>\tX\nY\n\n終わり');
  });
  it('docx（ZIP）を展開して本文を読む', async () => {
    const xml = '<w:document><w:body><w:p><w:r><w:t>こんにちは</w:t></w:r></w:p><w:p><w:r><w:t>二段落目</w:t></w:r></w:p></w:body></w:document>';
    const zip = makeZip([
      ['[Content_Types].xml', '<Types/>'],
      ['word/document.xml', xml],
    ]);
    expect(await docxToText(zip)).toBe('こんにちは\n二段落目');
  });
  it('docx でないものはエラー', async () => {
    await expect(docxToText(new TextEncoder().encode('not a zip'))).rejects.toThrow();
  });
  it('ファイル名', () => {
    expect(safeFileName('レポート: 第1回/下書き')).toBe('レポート 第1回下書き.txt');
    expect(safeFileName('  ')).toBe('mojikazoe.txt');
  });
});

/** テスト用の最小 ZIP（deflate） */
function makeZip(files: Array<[string, string]>): Uint8Array {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const [name, body] of files) {
    const nameB = enc.encode(name);
    const raw = enc.encode(body);
    const comp = new Uint8Array(deflateRawSync(raw));
    const lh = new Uint8Array(30 + nameB.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(8, 8, true);
    lv.setUint32(18, comp.length, true);
    lv.setUint32(22, raw.length, true);
    lv.setUint16(26, nameB.length, true);
    lh.set(nameB, 30);
    const ch = new Uint8Array(46 + nameB.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, 8, true);
    cv.setUint32(20, comp.length, true);
    cv.setUint32(24, raw.length, true);
    cv.setUint16(28, nameB.length, true);
    cv.setUint32(42, offset, true);
    ch.set(nameB, 46);
    locals.push(lh, comp);
    centrals.push(ch);
    offset += lh.length + comp.length;
  }
  const cdSize = centrals.reduce((a, b) => a + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  const all = [...locals, ...centrals, eocd];
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
  let p = 0;
  for (const a of all) {
    out.set(a, p);
    p += a.length;
  }
  return out;
}

describe('保存', () => {
  const mem = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
  };
  it('初回は空の下書きが 1 つ', () => {
    const s = loadDrafts(mem());
    expect(s.drafts).toHaveLength(1);
    expect(s.currentId).toBe(s.drafts[0].id);
  });
  it('保存して読み直せる', () => {
    const st = mem();
    const d = { id: 'a', title: '', text: '本文', updatedAt: 1 };
    saveDrafts({ drafts: [d], currentId: 'a' }, st);
    expect(loadDrafts(st)).toEqual({ drafts: [d], currentId: 'a' });
  });
  it('壊れたデータは捨てて新しく始める', () => {
    const st = mem();
    st.setItem(KEY_DRAFTS, '{broken');
    expect(loadDrafts(st).drafts).toHaveLength(1);
    st.setItem(KEY_DRAFTS, JSON.stringify({ drafts: [{ id: 1 }], currentId: 'x' }));
    expect(loadDrafts(st).drafts[0].text).toBe('');
  });
  it('currentId が無ければ先頭', () => {
    const st = mem();
    saveDrafts({ drafts: [{ id: 'a', title: '', text: '', updatedAt: 1 }], currentId: 'zzz' }, st);
    expect(loadDrafts(st).currentId).toBe('a');
  });
  it('容量オーバーなら false', () => {
    const st = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: () => {} };
    expect(saveDrafts({ drafts: [], currentId: '' }, st)).toBe(false);
  });
  it('設定は既定値とマージ', () => {
    const st = mem();
    st.setItem(KEY_SETTINGS, JSON.stringify({ theme: 'dark' }));
    expect(loadSettings(st)).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark' });
    saveSettings({ ...DEFAULT_SETTINGS, fontSize: 'xl' }, st);
    expect(loadSettings(st).fontSize).toBe('xl');
  });
  it('タイトルは 1 行目から', () => {
    expect(titleFrom('\n  志望動機の下書き  \n本文')).toBe('志望動機の下書き');
    expect(titleFrom('')).toBe('無題の下書き');
    expect(displayTitle({ id: 'a', title: '自分で付けた名前', text: 'x', updatedAt: 0 })).toBe('自分で付けた名前');
  });
  it('無料版の上限', () => {
    expect(draftLimit(false)).toBe(FREE_DRAFT_LIMIT);
    expect(draftLimit(true)).toBe(Infinity);
  });
});
