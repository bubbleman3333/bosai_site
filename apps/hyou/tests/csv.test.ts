import { describe, expect, it } from 'vitest';
import { decodeAuto, encodeSjis, utf8 } from '../src/lib/charset.ts';
import { detectDelimiter, parseCsv, stringifyCsv } from '../src/lib/csv.ts';
import { loadBytes, loadText } from '../src/lib/io.ts';
import { fromMatrix, toNumber, uniqueHeaders } from '../src/lib/table.ts';

describe('CSV の解析', () => {
  it('引用符の中のカンマ・改行・"" を正しく読む', () => {
    const r = parseCsv('名前,メモ\r\n"山田, 太郎","1行目\r\n2行目"\r\n"高橋 ""次郎""",\r\n');
    expect(r.rows).toEqual([
      ['名前', 'メモ'],
      ['山田, 太郎', '1行目\r\n2行目'],
      ['高橋 "次郎"', ''],
    ]);
  });

  it('LF・CR・CRLF のどれでも、末尾の改行の有無にかかわらず同じ', () => {
    const want = [['a', 'b'], ['1', '2']];
    expect(parseCsv('a,b\n1,2').rows).toEqual(want);
    expect(parseCsv('a,b\r1,2\r').rows).toEqual(want);
    expect(parseCsv('a,b\r\n1,2\r\n').rows).toEqual(want);
  });

  it('空のセル・空行・末尾のカンマを保つ', () => {
    expect(parseCsv('a,,c\n\n,,\n').rows).toEqual([['a', '', 'c'], [''], ['', '', '']]);
    expect(parseCsv('"",x').rows).toEqual([['', 'x']]);
  });

  it('BOM を取りのぞく', () => {
    expect(parseCsv('﻿見出し,b\n1,2').rows[0]).toEqual(['見出し', 'b']);
  });

  it('閉じていない引用符は、その行で文字として扱い、警告する（ファイルの残り全部を 1 セルにしない）', () => {
    const r = parseCsv('a,b\n"abc,def\n1,2\n');
    expect(r.rows).toEqual([['a', 'b'], ['"abc', 'def'], ['1', '2']]);
    expect(r.warnings.length).toBe(1);
  });

  it('途中の引用符（ゆるい CSV）は文字のまま', () => {
    expect(parseCsv('5"x,7\n').rows).toEqual([['5"x', '7']]);
  });

  it('区切りを自動で見分ける（カンマ・タブ・セミコロン・縦棒、引用符の中は数えない）', () => {
    expect(detectDelimiter('a\tb\tc\n1\t2\t3\n')).toBe('\t');
    expect(detectDelimiter('a;b;c\n1;2,5;3\n4;5;6\n')).toBe(';');
    expect(detectDelimiter('a|b\n1|2\n')).toBe('|');
    expect(detectDelimiter('"x;y;z",b\n"p;q;r",c\n')).toBe(',');
    expect(detectDelimiter('名前\n山田\n')).toBe(',');
  });

  it('書き出し: 必要なときだけ引用符で囲み、"" にする。往復で元に戻る', () => {
    const rows = [['名前', 'メモ', '数'], ['山田, 太郎', '改行\nあり', '1'], ['"引用"', ' 前後の空白 ', ''], ['', '', '']];
    const s = stringifyCsv(rows);
    expect(s).toBe('名前,メモ,数\r\n"山田, 太郎","改行\nあり",1\r\n"""引用"""," 前後の空白 ",\r\n,,\r\n');
    expect(parseCsv(s).rows).toEqual(rows);
    expect(parseCsv(stringifyCsv(rows, { delimiter: '\t', eol: '\n' })).rows).toEqual(rows);
    expect(stringifyCsv([['a', 'b']], { quoteAll: true })).toBe('"a","b"\r\n');
  });

  it('数式の先頭（= + - @）に \' を付けられる（数は対象外）', () => {
    expect(stringifyCsv([['=SUM(A1)', '-1', '@x', '+81']], { guardFormula: true })).toBe("'=SUM(A1),-1,'@x,+81\r\n");
  });
});

describe('文字コード', () => {
  const text = '氏名,住所\r\n山田太郎,東京都千代田区\r\nｶﾀｶﾅ,①～\r\n';

  it('UTF-8（BOM あり・なし）・Shift_JIS・UTF-16 を見分けて読む', () => {
    expect(decodeAuto(utf8(text, false))).toMatchObject({ text, enc: 'utf-8', bom: false });
    expect(decodeAuto(utf8(text, true))).toMatchObject({ text, enc: 'utf-8', bom: true });
    const sj = encodeSjis(text);
    expect(sj.missing).toEqual([]);
    expect(decodeAuto(sj.bytes)).toMatchObject({ text, enc: 'shift_jis', lossy: false });
    // Excel の「Unicode テキスト」（UTF-16LE・BOM 付き）
    const u16 = new Uint8Array(text.length * 2 + 2);
    u16.set([0xff, 0xfe]);
    for (let i = 0; i < text.length; i++) {
      u16[2 + i * 2] = text.charCodeAt(i) & 0xff;
      u16[2 + i * 2 + 1] = text.charCodeAt(i) >> 8;
    }
    expect(decodeAuto(u16)).toMatchObject({ text, enc: 'utf-16le', bom: true });
  });

  it('Shift_JIS に無い文字は ? にして知らせる。〜 − は Windows の形に言い換える', () => {
    const r = encodeSjis('髙橋😀〜−');
    expect(r.missing).toEqual(['😀']);
    expect(new TextDecoder('shift_jis').decode(r.bytes)).toBe('髙橋?～－');
  });

  it('Shift_JIS の CSV ファイルを表として読む', () => {
    const [l] = loadBytes('名簿.csv', encodeSjis(text).bytes);
    expect(l.table.headers).toEqual(['氏名', '住所']);
    expect(l.table.rows[1]).toEqual(['ｶﾀｶﾅ', '①～']);
    expect(l.info).toContain('Shift_JIS');
    expect(l.name).toBe('名簿');
  });
});

describe('表の形', () => {
  it('見出しの空欄・重なりを直し、行の長さをそろえる', () => {
    expect(uniqueHeaders(['名前', '', '名前', '名前'])).toEqual(['名前', '列2', '名前 (2)', '名前 (3)']);
    const t = fromMatrix([['a', 'b'], ['1'], ['1', '2', '3']], true);
    expect(t.headers).toEqual(['a', 'b', '列3']);
    expect(t.rows).toEqual([['1', '', ''], ['1', '2', '3']]);
    expect(fromMatrix([['x', 'y']], false).headers).toEqual(['列1', '列2']);
  });

  it('数として読む（全角・カンマ・円・%・△）', () => {
    expect(toNumber('1,234')).toBe(1234);
    expect(toNumber('１２３')).toBe(123);
    expect(toNumber('¥1,000')).toBe(1000);
    expect(toNumber('500円')).toBe(500);
    expect(toNumber('50%')).toBe(0.5);
    expect(toNumber('△100')).toBe(-100);
    expect(toNumber('1-2-3')).toBeNull();
    expect(toNumber('')).toBeNull();
    expect(toNumber('12,34')).toBeNull();
  });

  it('貼り付け: Excel のコピー（TSV・セル内改行）・Markdown の表・JSON', () => {
    const tsv = loadText('名前\tメモ\n山田\t"1行目\n2行目"\n');
    expect(tsv.table.rows).toEqual([['山田', '1行目\n2行目']]);
    const md = loadText('| a | b |\n|---|--:|\n| 1 | x\\|y |\n');
    expect(md.table).toEqual({ headers: ['a', 'b'], rows: [['1', 'x|y']] });
    const js = loadText('[{"a":1,"b":{"c":"x"}},{"a":2,"d":true}]');
    expect(js.table).toEqual({ headers: ['a', 'b.c', 'd'], rows: [['1', 'x', ''], ['2', '', 'true']] });
  });
});
