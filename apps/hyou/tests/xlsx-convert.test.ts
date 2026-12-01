import { readFileSync } from 'node:fs';
import { strToU8, unzipSync, strFromU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { fromJson, toHtml, toJson, toMarkdown, toSql, fromMarkdown } from '../src/lib/convert.ts';
import { DEFAULT_EXPORT, exportFile, exportText, loadBytes } from '../src/lib/io.ts';
import { asNumberCell, readXlsx, serialToText, writeXlsx } from '../src/lib/xlsx.ts';
import { parseCsv } from '../src/lib/csv.ts';
import { decodeAuto } from '../src/lib/charset.ts';
import type { Table } from '../src/lib/table.ts';

const T: Table = {
  headers: ['ID', '名前', 'メモ', '金額'],
  rows: [
    ['001', '山田 太郎', 'カンマ,と"引用"', '1200'],
    ['002', '<b>佐藤</b>', '改行\nあり', '35.5'],
    ['003', "O'Brien", '', ''],
  ],
};

describe('Excel（.xlsx）', () => {
  it('openpyxl で作ったファイルを読む（2 シート・日付・小数・セル内改行・引用符・先頭 0 の文字）', () => {
    const sheets = readXlsx(new Uint8Array(readFileSync(new URL('../e2e/fixtures/meibo.xlsx', import.meta.url))));
    expect(sheets.map((s) => s.name)).toEqual(['名簿', '部署']);
    const [head, r1, r2, , r4] = sheets[0].rows;
    expect(head).toEqual(['社員番号', '氏名', '住所', '入社日', '給与', '郵便番号']);
    expect(r1).toEqual(['1001', '山田 太郎', '東京都千代田区千代田1-1', '2020/04/01', '300000', '0123']);
    expect(r2[4]).toBe('285000.5');
    expect(r4[1]).toBe('高橋 "次郎"');
    expect(r4[2]).toBe('北海道札幌市中央区北1条西2丁目\n第2ビル');
    expect(r4[4]).toBe('0.3');
    expect(sheets[1].rows).toEqual([['社員番号', '部署'], ['1001', '総務部'], ['1003', '営業部']]);
  });

  it('書いて読むと元に戻る（数・先頭 0・記号・改行・空欄・シート名の禁止文字）', () => {
    const rows = [T.headers, ...T.rows];
    const bytes = writeXlsx([{ name: '名簿/2026[1]', rows }]);
    const back = readXlsx(bytes);
    expect(back[0].name).toBe('名簿_2026_1_');
    expect(back[0].rows).toEqual(rows.map((r) => (r.every((c) => c === '') ? [] : r)).map((r, i) => (i === 3 ? ['003', "O'Brien"] : r)));
    // 1 行目は太字・固定、数は数値のセル、先頭 0 は文字のセル
    const files = unzipSync(bytes);
    const xml = strFromU8(files['xl/worksheets/sheet1.xml']);
    expect(xml).toContain('state="frozen"');
    expect(xml).toContain('<c r="D2"><v>1200</v></c>');
    expect(xml).toContain('<c r="A2" t="inlineStr"><is><t xml:space="preserve">001</t>');
  });

  it('数値として書くかどうか', () => {
    expect(asNumberCell('123')).toBe(true);
    expect(asNumberCell('-1.5')).toBe(true);
    expect(asNumberCell('0123')).toBe(false);
    expect(asNumberCell('1234567890123456')).toBe(false);
    expect(asNumberCell('1,000')).toBe(false);
    expect(asNumberCell('1e5')).toBe(false);
  });

  it('共有文字列のふりがな（rPh）は読まず、日付の書式は日付にする', () => {
    const files = {
      '[Content_Types].xml': strToU8('<Types/>'),
      'xl/workbook.xml': strToU8('<workbook><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="rId1" Target="/xl/worksheets/a.xml"/></Relationships>'),
      'xl/sharedStrings.xml': strToU8('<sst><si><r><t>山</t></r><r><t>田</t></r><rPh sb="0" eb="2"><t>ヤマダ</t></rPh></si><si><t xml:space="preserve"> A&amp;B </t></si></sst>'),
      'xl/styles.xml': strToU8('<styleSheet><numFmts><numFmt numFmtId="176" formatCode="yyyy&quot;年&quot;m&quot;月&quot;d&quot;日&quot;"/><numFmt numFmtId="177" formatCode="0.00E+00"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="176"/><xf numFmtId="14"/><xf numFmtId="177"/><xf numFmtId="20"/></cellXfs></styleSheet>'),
      'xl/worksheets/a.xml': strToU8(
        '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="3"><c r="A3" s="1"><v>46357</v></c><c r="B3" s="2"><v>45658</v></c><c r="C3" s="3"><v>12345</v></c><c r="D3" s="4"><v>0.5</v></c><c r="E3" t="b"><v>1</v></c><c r="F3" t="str"><f>A1</f><v>計算</v></c></row></sheetData></worksheet>',
      ),
    };
    const s = readXlsx(zipSync(files));
    expect(s[0].rows).toEqual([['山田', '', ' A&B '], [], ['2026/12/01', '2025/01/01', '12345', '12:00', 'TRUE', '計算']]);
    expect(serialToText(46357.375, 'datetime')).toBe('2026/12/01 9:00');
  });

  it('壊れたファイルはわかる言葉で失敗する', () => {
    expect(() => readXlsx(new Uint8Array([0x50, 0x4b, 3, 4, 1, 2]))).toThrow(/Excel/);
    expect(() => readXlsx(zipSync({ 'a.xml': strToU8('<x/>') }))).toThrow(/xlsx/);
  });
});

describe('変換', () => {
  it('JSON（オブジェクトの配列・配列の配列・型あり／なし）と往復', () => {
    const j = toJson(T, { types: true });
    const parsed = JSON.parse(j);
    expect(parsed[0]).toEqual({ ID: '001', 名前: '山田 太郎', メモ: 'カンマ,と"引用"', 金額: 1200 });
    expect(parsed[2].金額).toBeNull();
    expect(fromJson(toJson(T, { types: false }))).toEqual(T);
    expect(JSON.parse(toJson(T, { shape: 'arrays' }))[0]).toEqual(T.headers);
    expect(fromJson('{"items":[{"a":1}]}').rows).toEqual([['1']]);
    expect(fromJson('{"a":1}\n{"a":2}\n').rows).toEqual([['1'], ['2']]);
    expect(() => fromJson('{"a":')).toThrow(/JSON/);
  });

  it('Markdown: | をエスケープ、改行は <br>、数の列は右寄せ。読み直せる', () => {
    const md = toMarkdown({ headers: ['名前', '数'], rows: [['a|b', '1'], ['改\n行', '22']] });
    expect(md).toBe('| 名前     |  数 |\n| -------- | --: |\n| a\\|b     |   1 |\n| 改<br>行 |  22 |\n');
    expect(fromMarkdown(md)).toEqual({ headers: ['名前', '数'], rows: [['a|b', '1'], ['改\n行', '22']] });
  });

  it('HTML: エスケープして thead・tbody', () => {
    const h = toHtml(T);
    expect(h).toContain('<th scope="col">名前</th>');
    expect(h).toContain('<td>&lt;b&gt;佐藤&lt;/b&gt;</td>');
    expect(h).toContain('<td>改行<br>あり</td>');
  });

  it('SQL: 引用符の重ね、数の列は引用符なし、空は NULL、まとめて INSERT、方言ごとの識別子', () => {
    const s = toSql(T, { table: 'members', batch: 1 });
    expect(s.split('\n')[0]).toBe(`INSERT INTO "members" ("ID", "名前", "メモ", "金額") VALUES ('001', '山田 太郎', 'カンマ,と"引用"', 1200);`);
    expect(s).toContain(`'O''Brien', NULL, NULL);`);
    const m = toSql(T, { table: 't', dialect: 'mysql', batch: 100, create: true });
    expect(m).toContain('CREATE TABLE `t` (');
    expect(m).toContain('`金額` NUMERIC');
    expect(m.match(/INSERT/g)).toHaveLength(1);
    expect(toSql(T, { dialect: 'sqlserver' })).toContain("N'山田 太郎'");
  });

  it('書き出し: CSV（BOM 付き）・Shift_JIS・TSV が読み直すと同じ表になる', () => {
    for (const f of ['csv-bom', 'csv', 'csv-sjis', 'tsv'] as const) {
      const out = exportFile(T, f, DEFAULT_EXPORT, '名簿');
      const back = loadBytes(out.filename, out.bytes)[0].table;
      expect(back, f).toEqual(T);
    }
    const bom = exportFile(T, 'csv-bom', DEFAULT_EXPORT, '名簿');
    expect([...bom.bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(bom.filename).toBe('名簿.csv');
    const sj = exportFile(T, 'csv-sjis', DEFAULT_EXPORT, 'x');
    expect(decodeAuto(sj.bytes).enc).toBe('shift_jis');
    const x = exportFile(T, 'xlsx', DEFAULT_EXPORT, 'x');
    expect(loadBytes('x.xlsx', x.bytes)[0].table).toEqual(T);
    expect(exportText(T, 'csv', { ...DEFAULT_EXPORT, header: false, eol: 'lf' }).split('\n')[0]).toBe('001,山田 太郎,"カンマ,と""引用""",1200');
    expect(parseCsv(exportText(T, 'tsv', DEFAULT_EXPORT)).delimiter).toBe('\t');
  });
});
