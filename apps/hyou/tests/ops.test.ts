import { describe, expect, it } from 'vitest';
import { concatTables, diffTables, joinTables } from '../src/lib/multi.ts';
import { applyStep, applySteps, describeStep, reusable, type Step } from '../src/lib/ops.ts';
import { splitAddress, splitName } from '../src/lib/split.ts';
import { columnStats, pivot } from '../src/lib/stats.ts';
import { normalizeCell } from '../src/lib/text.ts';
import type { Table } from '../src/lib/table.ts';

const M: Table = {
  headers: ['氏名', '住所', '部署', '金額'],
  rows: [
    ['山田 太郎', '東京都千代田区千代田1-1', '総務', '1,200'],
    ['佐藤花子', '大阪府大阪市北区梅田3-1-1', '営業', '300'],
    ['ｽｽﾞｷ', '', '営業', ''],
    ['山田 太郎', '東京都千代田区千代田1-1', '総務', '1,200'],
    ['', '', '', ''],
    ['鈴木一郎', '神奈川県横浜市中区本町6-50', '総務', '50'],
  ],
};
const run = (s: Step, t = M) => applyStep(t, s).table;

describe('住所の分割', () => {
  it.each([
    ['東京都千代田区千代田1-1', '', '東京都', '千代田区', '千代田1-1'],
    ['〒100-0001 東京都千代田区千代田1-1', '100-0001', '東京都', '千代田区', '千代田1-1'],
    ['大阪府大阪市北区梅田3-1-1', '', '大阪府', '大阪市北区', '梅田3-1-1'],
    ['神奈川県横浜市中区本町6-50', '', '神奈川県', '横浜市中区', '本町6-50'],
    ['北海道札幌市中央区北1条西2丁目', '', '北海道', '札幌市中央区', '北1条西2丁目'],
    ['埼玉県さいたま市浦和区高砂3-15-1', '', '埼玉県', 'さいたま市浦和区', '高砂3-15-1'],
    ['三重県四日市市諏訪町1-5', '', '三重県', '四日市市', '諏訪町1-5'],
    ['広島県廿日市市下平良1-11-1', '', '広島県', '廿日市市', '下平良1-11-1'],
    ['東京都東村山市本町1-2-3', '', '東京都', '東村山市', '本町1-2-3'],
    ['長野県大町市大町3887', '', '長野県', '大町市', '大町3887'],
    ['東京都町田市森野2-2-22', '', '東京都', '町田市', '森野2-2-22'],
    ['千葉県市川市八幡1-1-1', '', '千葉県', '市川市', '八幡1-1-1'],
    ['北海道余市郡余市町朝日町26', '', '北海道', '余市郡余市町', '朝日町26'],
    ['奈良県大和郡山市北郡山町248-4', '', '奈良県', '大和郡山市', '北郡山町248-4'],
    ['愛知県蒲郡市旭町17-1', '', '愛知県', '蒲郡市', '旭町17-1'],
    ['京都府京都市中京区寺町通御池上る上本能寺前町488', '', '京都府', '京都市中京区', '寺町通御池上る上本能寺前町488'],
    ['沖縄県島尻郡南大東村南132', '', '沖縄県', '島尻郡南大東村', '南132'],
  ])('%s', (src, zip, pref, city, rest) => {
    expect(splitAddress(src)).toMatchObject({ zip, pref, city, rest, uncertain: false });
  });

  it('都道府県が無いときは要確認', () => {
    expect(splitAddress('千代田区千代田1-1')).toMatchObject({ pref: '', city: '千代田区', uncertain: true });
    expect(splitAddress('〒１００－０００１　東京都千代田区').zip).toBe('100-0001');
  });
});

describe('氏名の分割', () => {
  it('空白（半角・全角）で分ける', () => {
    expect(splitName('山田 太郎')).toEqual({ family: '山田', given: '太郎', uncertain: false });
    expect(splitName('山田　太郎')).toEqual({ family: '山田', given: '太郎', uncertain: false });
    expect(splitName('ヤマダ　タロウ')).toEqual({ family: 'ヤマダ', given: 'タロウ', uncertain: false });
    expect(splitName('Taro Yamada')).toEqual({ family: 'Taro', given: 'Yamada', uncertain: false });
  });
  it('空白が無いときはよくある名字で分ける。わからなければ要確認', () => {
    expect(splitName('佐藤花子')).toEqual({ family: '佐藤', given: '花子', uncertain: false });
    expect(splitName('佐々木健太')).toEqual({ family: '佐々木', given: '健太', uncertain: false });
    expect(splitName('長谷川一')).toEqual({ family: '長谷川', given: '一', uncertain: false });
    expect(splitName('林修')).toEqual({ family: '林', given: '修', uncertain: false });
    expect(splitName('勅使河原郎')).toMatchObject({ family: '勅使河原', given: '郎' });
    expect(splitName('薬師丸ひろ子')).toMatchObject({ uncertain: true });
    expect(splitName('ヤマダタロウ')).toEqual({ family: 'ヤマダタロウ', given: '', uncertain: true });
  });
});

describe('整形', () => {
  it('全角半角・カナ・空白', () => {
    expect(normalizeCell('　ＡＢＣ１２３　ｶﾞｷﾞ ﾊﾟ  x ', ['trim', 'alnumHalf', 'kanaFull', 'collapse'])).toBe('ABC123\u3000ガギ パ x');
    expect(normalizeCell('ガパ。', ['kanaHalf'])).toBe('ｶﾞﾊﾟ｡');
    expect(normalizeCell('03ー1234－5678', ['hyphen'])).toBe('03-1234-5678');
    expect(normalizeCell('やまだ', ['hiraToKata'])).toBe('ヤマダ');
    expect(normalizeCell('a\nb', ['removeNewlines'])).toBe('ab');
  });
});

describe('表の操作', () => {
  it('列の削除・並べ替え・名前変更', () => {
    expect(run({ op: 'deleteCols', cols: ['住所', '金額'] }).headers).toEqual(['氏名', '部署']);
    const r = run({ op: 'reorderCols', order: ['金額', '氏名'] });
    expect(r.headers).toEqual(['金額', '氏名', '住所', '部署']);
    expect(r.rows[0]).toEqual(['1,200', '山田 太郎', '東京都千代田区千代田1-1', '総務']);
    expect(run({ op: 'renameCol', from: '金額', to: '売上' }).headers[3]).toBe('売上');
    expect(() => run({ op: 'renameCol', from: '金額', to: '部署' })).toThrow(/すでに/);
    expect(() => run({ op: 'deleteCols', cols: ['なし'] })).toThrow(/列「なし」がありません/);
  });

  it('並べ替え: 数の列は数として、空欄は最後、同じ値は元の順（安定）、複数キー', () => {
    const r = run({ op: 'sort', keys: [{ col: '金額', desc: true }] });
    expect(r.rows.map((x) => x[3])).toEqual(['1,200', '1,200', '300', '50', '', '']);
    const r2 = run({ op: 'sort', keys: [{ col: '部署' }, { col: '金額', as: 'number' }] });
    expect(r2.rows.map((x) => `${x[2]}:${x[3]}`)).toEqual(['営業:300', '営業:', '総務:50', '総務:1,200', '総務:1,200', ':']);
  });

  it('絞り込み', () => {
    expect(run({ op: 'filter', col: '部署', cond: 'equals', value: '総務' }).rows).toHaveLength(3);
    expect(run({ op: 'filter', col: '金額', cond: 'gte', value: '300' }).rows).toHaveLength(3);
    expect(run({ op: 'filter', col: '*', cond: 'contains', value: '山田' }).rows).toHaveLength(2);
    expect(run({ op: 'filter', col: '住所', cond: 'empty' }).rows).toHaveLength(2);
    expect(run({ op: 'filter', col: '氏名', cond: 'regex', value: '^[山鈴]' }).rows).toHaveLength(3);
    expect(() => run({ op: 'filter', col: '氏名', cond: 'regex', value: '(a+)+' })).toThrow(/入れ子/);
  });

  it('重複行の削除（すべての列・列を指定・表記ゆれを無視・最後を残す）と空行の削除', () => {
    const a = applyStep(M, { op: 'dedupe', cols: [] });
    expect(a.table.rows).toHaveLength(5);
    expect(a.note).toContain('1 行');
    expect(run({ op: 'dedupe', cols: ['部署'] }).rows.map((r) => r[0])).toEqual(['山田 太郎', '佐藤花子', '']);
    const loose: Table = { headers: ['a'], rows: [['ＡＢＣ'], ['abc '], ['ｱ'], ['ア']] };
    expect(run({ op: 'dedupe', cols: [], loose: true }, loose).rows).toEqual([['ＡＢＣ'], ['ｱ']]);
    expect(run({ op: 'dedupe', cols: ['部署'], keep: 'last' }).rows.map((r) => r[0])).toEqual(['ｽｽﾞｷ', '', '鈴木一郎']);
    expect(run({ op: 'removeEmptyRows' }).rows).toHaveLength(5);
  });

  it('検索と置換（文字・正規表現・セル全体・列を指定）', () => {
    expect(run({ op: 'replace', cols: ['部署'], find: '総務', replace: '総務部' }).rows[0][2]).toBe('総務部');
    expect(run({ op: 'replace', cols: ['金額'], find: ',', replace: '' }).rows[0][3]).toBe('1200');
    expect(run({ op: 'replace', cols: ['住所'], find: '(\\d+)-(\\d+)', replace: '$1丁目$2番', regex: true }).rows[0][1]).toBe('東京都千代田区千代田1丁目1番');
    expect(run({ op: 'replace', cols: [], find: '営業', replace: 'x', whole: true }).rows[1][2]).toBe('x');
    expect(run({ op: 'replace', cols: [], find: '$', replace: '$$' }, { headers: ['a'], rows: [['$1']] }).rows[0][0]).toBe('$$1');
    const n = applyStep(M, { op: 'replace', cols: [], find: '山田', replace: 'ヤマダ' });
    expect(n.note).toBe('2 か所を置換しました');
  });

  it('分割: 住所・氏名（要確認の列つき）・区切り文字・正規表現', () => {
    const a = applyStep(M, { op: 'split', col: '住所', mode: 'address' });
    expect(a.table.headers).toEqual(['氏名', '都道府県', '市区町村', '町域・番地', '住所_要確認', '部署', '金額']);
    expect(a.table.rows[1].slice(1, 5)).toEqual(['大阪府', '大阪市北区', '梅田3-1-1', '']);
    const n = run({ op: 'split', col: '氏名', mode: 'name', keep: true });
    expect(n.headers.slice(0, 4)).toEqual(['氏名', '姓', '名', '氏名_要確認']);
    expect(n.rows[2].slice(0, 4)).toEqual(['ｽｽﾞｷ', 'ｽｽﾞｷ', '', '要確認']);
    const d = run({ op: 'split', col: 'a', mode: 'delim', delim: '-' }, { headers: ['a'], rows: [['1-2-3'], ['4']] });
    expect(d).toEqual({ headers: ['a_1', 'a_2', 'a_3'], rows: [['1', '2', '3'], ['4', '', '']] });
    const r = run({ op: 'split', col: 'a', mode: 'regex', pattern: '(\\d{3})-(\\d{4})' }, { headers: ['a'], rows: [['〒100-0001'], ['なし']] });
    expect(r.rows).toEqual([['100', '0001'], ['', '']]);
  });

  it('列の結合・列の追加（{列名}）・空欄を上で埋める・連番・行列の入れ替え・見出しの上げ下げ', () => {
    const t: Table = { headers: ['姓', '名', '組'], rows: [['山田', '太郎', 'A'], ['佐藤', '', ''], ['', '花子', 'B']] };
    expect(run({ op: 'merge', cols: ['姓', '名'], sep: ' ', name: '氏名' }, t)).toEqual({ headers: ['氏名', '組'], rows: [['山田 太郎', 'A'], ['佐藤', ''], ['花子', 'B']] });
    expect(run({ op: 'merge', cols: ['姓', '名'], sep: '', name: '', keep: true }, t).headers).toEqual(['姓', '名', '組', '姓名']);
    expect(run({ op: 'addCol', name: '宛名', template: '{姓} {名} 様' }, t).rows[0][3]).toBe('山田 太郎 様');
    expect(run({ op: 'fillDown', cols: ['組'] }, t).rows.map((r) => r[2])).toEqual(['A', 'A', 'B']);
    expect(run({ op: 'rowNumber', name: 'No' }, t).rows.map((r) => r[0])).toEqual(['1', '2', '3']);
    expect(run({ op: 'transpose' }, t).rows[0]).toEqual(['姓', '山田', '佐藤', '']);
    expect(run({ op: 'demoteHeader' }, t).rows[0]).toEqual(['姓', '名', '組']);
    expect(run({ op: 'promoteHeader' }, run({ op: 'demoteHeader' }, t))).toEqual(t);
  });

  it('レシピ: 手順を順に当て、失敗したところで止まる。説明文と再利用できるか', () => {
    const steps: Step[] = [
      { op: 'removeEmptyRows' },
      { op: 'dedupe', cols: [] },
      { op: 'normalize', cols: ['氏名'], actions: ['kanaFull'] },
      { op: 'sort', keys: [{ col: '金額' }] },
    ];
    const r = applySteps(M, steps);
    expect(r.error).toBeUndefined();
    expect(r.table.rows.map((x) => x[0])).toEqual(['鈴木一郎', '佐藤花子', '山田 太郎', 'スズキ']);
    const bad = applySteps(M, [{ op: 'removeEmptyRows' }, { op: 'deleteCols', cols: ['無い列'] }, { op: 'transpose' }]);
    expect(bad.failedAt).toBe(1);
    expect(bad.error).toContain('無い列');
    for (const s of steps) expect(describeStep(s).length).toBeGreaterThan(3);
    expect(reusable({ op: 'editCell', row: 0, col: 'a', value: '' })).toBe(false);
    expect(reusable({ op: 'transpose' })).toBe(true);
  });
});

describe('複数の表', () => {
  const A: Table = { headers: ['ID', '名前'], rows: [['1', '山田'], ['2', '佐藤'], ['3', '鈴木']] };
  const B: Table = { headers: ['ID', '部署'], rows: [['１', '総務'], ['3', '営業'], ['3', '重複'], ['4', '開発']] };

  it('縦に結合: 見出しの名前で合わせ（表記ゆれも）、無い列は空欄、元のファイル名の列', () => {
    const c = concatTables([
      { name: '4月', table: { headers: ['ID', '名前'], rows: [['1', 'a']] } },
      { name: '5月', table: { headers: ['名前', 'ＩＤ', 'メモ'], rows: [['b', '2', 'x']] } },
    ], { source: true });
    expect(c).toEqual({ headers: ['元のファイル', 'ID', '名前', 'メモ'], rows: [['4月', '1', 'a', ''], ['5月', '2', 'b', 'x']] });
    const p = concatTables([{ name: 'a', table: A }, { name: 'b', table: B }], { mode: 'byPosition' });
    expect(p.headers).toEqual(['ID', '名前']);
    expect(p.rows).toHaveLength(7);
  });

  it('キーで横に結合（VLOOKUP）: 全角半角のゆれを吸収、重なりは最初、左・内部・外部', () => {
    const l = joinTables(A, B, { leftKey: 'ID', rightKey: 'ID' });
    expect(l.table).toEqual({ headers: ['ID', '名前', '部署'], rows: [['1', '山田', '総務'], ['2', '佐藤', ''], ['3', '鈴木', '営業']] });
    expect([l.matched, l.unmatched, l.dupKeys]).toEqual([2, 1, 1]);
    expect(joinTables(A, B, { leftKey: 'ID', rightKey: 'ID', how: 'inner' }).table.rows).toHaveLength(2);
    expect(joinTables(A, B, { leftKey: 'ID', rightKey: 'ID', how: 'outer' }).table.rows.at(-1)).toEqual(['4', '', '開発']);
    expect(joinTables(A, B, { leftKey: 'ID', rightKey: 'ID', loose: false }).matched).toBe(1);
    expect(joinTables(A, A, { leftKey: 'ID', rightKey: 'ID' }).table.headers).toEqual(['ID', '名前', '名前（右）']);
  });

  it('差分: キーあり（追加・削除・変更「旧 → 新」）とキーなし（行の中身）', () => {
    const old: Table = { headers: ['ID', '名前', '電話'], rows: [['1', '山田', '03'], ['2', '佐藤', '06'], ['3', '鈴木', '011']] };
    const neu: Table = { headers: ['ID', '名前', '電話'], rows: [['1', '山田', '03'], ['3', '鈴木', '022'], ['4', '高橋', '092']] };
    const d = diffTables(old, neu, { key: 'ID' });
    expect([d.added, d.removed, d.changed, d.same]).toEqual([1, 1, 1, 1]);
    expect(d.table.headers).toEqual(['差分', '変わった列', 'ID', '名前', '電話']);
    expect(d.table.rows).toEqual([
      ['削除', '', '2', '佐藤', '06'],
      ['変更', '電話', '3', '鈴木', '011 → 022'],
      ['追加', '', '4', '高橋', '092'],
    ]);
    const n = diffTables(old, neu);
    expect([n.added, n.removed, n.same]).toEqual([2, 2, 1]);
  });
});

describe('集計', () => {
  it('列ごとの件数・合計・平均・最小・最大・多い値', () => {
    const s = columnStats(M);
    const amt = s.find((x) => x.name === '金額')!;
    expect(amt).toMatchObject({ filled: 4, empty: 2, unique: 3, sum: 2750, min: 50, max: 1200 });
    expect(amt.avg).toBeCloseTo(687.5);
    const dept = s.find((x) => x.name === '部署')!;
    expect(dept.sum).toBeNull();
    expect(dept.top[0]).toEqual(['総務', 3]);
  });

  it('ピボット: 行×列の合計、件数、合計行', () => {
    const p = pivot(M, { row: '部署', value: '金額', agg: 'sum' });
    expect(p).toEqual({ headers: ['部署', '金額の合計'], rows: [['（空欄）', ''], ['営業', '300'], ['総務', '2450'], ['合計', '2750']] });
    const c = pivot(M, { row: '部署', col: '金額', agg: 'count' });
    expect(c.headers[0]).toBe('部署');
    expect(c.headers.at(-1)).toBe('合計');
    const cnt = pivot(M, { row: '部署', agg: 'count' });
    expect(cnt.rows.find((r) => r[0] === '総務')).toEqual(['総務', '3']);
  });
});
