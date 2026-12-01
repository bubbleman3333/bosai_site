import { describe, expect, it } from 'vitest';
import {
  addAffix,
  breakAfterSentences,
  dedupeLines,
  joinLines,
  joinParagraphLines,
  leadingNumber,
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
} from '../src/lib/lines.ts';
import { countGraphemes, detectEol, graphemes, normalizeEol } from '../src/lib/text.ts';

describe('文字の数え方', () => {
  it('結合文字・絵文字・サロゲートペアを 1 文字に', () => {
    expect(countGraphemes('が')).toBe(1);
    expect(countGraphemes('か\u3099')).toBe(1);
    expect(countGraphemes('👨‍👩‍👧🇯🇵𠮷')).toBe(3);
    expect(graphemes('')).toEqual([]);
  });
  it('改行コードをそろえる・見分ける', () => {
    expect(normalizeEol('a\r\nb\rc\n')).toBe('a\nb\nc\n');
    expect(detectEol('a\r\nb')).toBe('crlf');
    expect(detectEol('a\nb')).toBe('lf');
    expect(detectEol('a\rb')).toBe('cr');
  });
});

describe('改行', () => {
  it('改行を削除（日本語はそのまま、英単語のあいだは空白）', () => {
    expect(removeNewlines('今日は\n晴れです。\nHello\nworld')).toBe('今日は晴れです。Hello world');
    expect(removeNewlines('a\nb', 'none')).toBe('ab');
    expect(removeNewlines('あ\nい', 'space')).toBe('あ い');
    expect(removeNewlines('\n\n')).toBe('');
  });
  it('文中の改行だけ削除（段落は残す）', () => {
    const src = 'この文章は\nPDF から\nコピーしました。\n\n次の段落\nです。\n  \n3 つめ';
    expect(joinParagraphLines(src)).toBe('この文章はPDF からコピーしました。\n\n次の段落です。\n\n3 つめ');
  });
  it('文末で改行（閉じかっこの後ろで）', () => {
    expect(breakAfterSentences('晴れです。雨です！「はい。」と言った。')).toBe('晴れです。\n雨です！\n「はい。」\nと言った。');
    expect(breakAfterSentences('URL は https://a.com/?q=1 です。')).toBe('URL は https://a.com/?q=1 です。');
  });
  it('文字数で折り返す（句読点は前の行に。絵文字は 1 文字）', () => {
    expect(wrapLines('あいうえおかきくけこ', 5)).toBe('あいうえお\nかきくけこ');
    expect(wrapLines('あいうえ、おかき', 4)).toBe('あいうえ、\nおかき');
    expect(wrapLines('あいうえ、おかき', 4, false)).toBe('あいうえ\n、おかき');
    expect(wrapLines('👨‍👩‍👧👨‍👩‍👧👨‍👩‍👧', 2)).toBe('👨‍👩‍👧👨‍👩‍👧\n👨‍👩‍👧');
  });
});

describe('空白・タブ・空行', () => {
  const src = '\u3000山田\u3000太郎\u3000\n  東京都  新宿区  \n\tTEL\t03';
  it('すべて削除・行頭行末だけ・まとめる', () => {
    expect(removeSpaces(src, 'all')).toBe('山田太郎\n東京都新宿区\nTEL03');
    expect(removeSpaces(src, 'edges')).toBe('山田\u3000太郎\n東京都  新宿区\nTEL\t03');
    expect(removeSpaces('a   b\u3000\u3000c', 'collapse')).toBe('a b\u3000c');
    expect(removeSpaces('山田 太郎 Taro Yamada', 'between-ja')).toBe('山田太郎 Taro Yamada');
  });
  it('種類を選べる（全角だけ・タブだけ）', () => {
    expect(removeSpaces('a b\u3000c\td', 'all', { half: false, full: true, tab: false })).toBe('a bc\td');
    expect(removeSpaces('a b\u3000c\td', 'all', { half: false, full: false, tab: true })).toBe('a b\u3000cd');
    expect(removeSpaces('a b', 'all', { half: false, full: false, tab: false })).toBe('a b');
  });
  it('タブ⇔空白', () => {
    expect(tabsToSpaces('a\tbc\td', 4)).toBe('a   bc  d');
    expect(spacesToTabs('        x\n  y', 4)).toBe('\t\tx\n  y');
  });
  it('空行を削除・まとめる・先頭末尾だけ', () => {
    const s = '\n\na\n\n \nb\n\n';
    expect(removeEmptyLines(s, 'all')).toBe('a\nb');
    expect(removeEmptyLines(s, 'collapse')).toBe('\na\n\nb\n');
    expect(removeEmptyLines(s, 'edges')).toBe('a\n\n \nb');
  });
});

describe('重複・並べ替え', () => {
  const s = 'りんご\nみかん\n Apple\nりんご\napple\n\n\nみかん';
  it('重複行を削除（最初を残す・前後の空白・大文字小文字）', () => {
    expect(dedupeLines(s, { mode: 'first', trim: true, ignoreCase: false, keepEmpty: false })).toEqual({ text: 'りんご\nみかん\n Apple\napple\n', removed: 3 });
    expect(dedupeLines(s, { mode: 'first', trim: true, ignoreCase: true, keepEmpty: true }).text).toBe('りんご\nみかん\n Apple\n\n');
  });
  it('1 回だけの行・重複していた行だけ', () => {
    const t = 'a\nb\na\nc\nb\na';
    expect(dedupeLines(t, { mode: 'unique-only', trim: false, ignoreCase: false, keepEmpty: false }).text).toBe('c');
    expect(dedupeLines(t, { mode: 'dup-only', trim: false, ignoreCase: false, keepEmpty: false }).text).toBe('a\nb');
  });
  it('あいうえお順（ひらがな・カタカナ同じ、数字は数の順）', () => {
    expect(sortLines('さくら\nアイス\nかめ\nいぬ', 'aiueo')).toBe('アイス\nいぬ\nかめ\nさくら');
    expect(sortLines('item10\nitem2\nitem1', 'aiueo')).toBe('item1\nitem2\nitem10');
    expect(sortLines('b\na\nc', 'aiueo', { desc: true })).toBe('c\nb\na');
  });
  it('数の順（行の中の最初の数。数の無い行は最後）・文字数順・逆順', () => {
    expect(sortLines('みかん 120円\nりんご 98円\nメモ\nいちご 1,450円\n−\n－5 度', 'numeric')).toBe('－5 度\nりんご 98円\nみかん 120円\nいちご 1,450円\n−\nメモ');
    expect(sortLines('ccc\na\nbb', 'length')).toBe('a\nbb\nccc');
    expect(sortLines('1\n2\n3', 'reverse')).toBe('3\n2\n1');
    expect(sortLines('a\n\nb', 'aiueo', { skipEmpty: true })).toBe('a\nb');
    expect(leadingNumber('第3.5回')).toBe(3.5);
    expect(leadingNumber('なし')).toBeNull();
  });
  it('シャッフルは並びだけ変わる（行はなくならない）', () => {
    const src = Array.from({ length: 50 }, (_, i) => `行${i}`).join('\n');
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const out = sortLines(src, 'shuffle', { random: rnd });
    expect(out).not.toBe(src);
    expect(out.split('\n').sort()).toEqual(src.split('\n').sort());
  });
});

describe('行頭・行末・番号・つなぐ', () => {
  it('行頭・行末に付けて、外す（往復）', () => {
    const s = 'a\n\nb';
    const added = addAffix(s, { prefix: '・', suffix: '。', skipEmpty: true });
    expect(added).toBe('・a。\n\n・b。');
    expect(removeAffix(added, { prefix: '・', suffix: '。' })).toBe(s);
    expect(addAffix(s, { prefix: '"', suffix: '",', skipEmpty: false })).toBe('"a",\n"",\n"b",');
  });
  it('番号を付ける（形・開始・増分・0 埋め・空行を飛ばす）と、外す', () => {
    const s = 'a\nb\n\nc';
    expect(numberLines(s, { format: '{n}. ', start: 1, step: 1, pad: 0, skipEmpty: true })).toBe('1. a\n2. b\n\n3. c');
    expect(numberLines('a\nb', { format: '第{n}条 ', start: 10, step: 10, pad: 3, skipEmpty: false })).toBe('第010条 a\n第020条 b');
    expect(numberLines('a', { format: ') ', start: 1, step: 1, pad: 0, skipEmpty: false })).toBe('1) a');
    expect(removeNumbering('1. a\n(2) b\n③ c\n・d\n- e\n10）f')).toBe('a\nb\nc\nd\ne\nf');
  });
  it('行をつなげる・区切りで分ける（往復）', () => {
    expect(joinLines('a\n\nb\nc', '、')).toBe('a、b、c');
    expect(splitToLines('a, b ,c', ',')).toBe('a\nb\nc');
    expect(splitToLines(joinLines('x\ny', '\t'), '\t')).toBe('x\ny');
  });
  it('文字を逆順に（絵文字・結合文字を崩さない）', () => {
    expect(reverseText('あいう👨‍👩‍👧か\u3099\nabc')).toBe('か\u3099👨‍👩‍👧ういあ\ncba');
  });
});
