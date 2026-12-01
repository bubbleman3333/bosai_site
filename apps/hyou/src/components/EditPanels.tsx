/** 表を編集するパネル: 列・行・整形・分割と結合・置換 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { applyStep, FILTER_CONDS, type FilterCond, type SplitMode, type Step } from '../lib/ops.ts';
import { NORMALIZE_LABEL, type NormalizeAction } from '../lib/text.ts';
import type { Table } from '../lib/table.ts';
import { Block, Check, ColChecks, ColSelect, Radio, Select, Text, useDefaultCol } from './fields.tsx';

export type PanelProps = { table: Table; selCol: string | null; apply: (s: Step) => boolean; preset?: string };

// ---- 列 ----

export function ColumnsPanel({ table, selCol, apply }: PanelProps) {
  const [order, setOrder] = useState<string[]>(table.headers);
  const [picked, setPicked] = useState<string[]>([]);
  const [renameFrom, setRenameFrom] = useState('');
  const [renameTo, setRenameTo] = useState('');
  const [numName, setNumName] = useState('No');
  useEffect(() => setOrder(table.headers), [table.headers.join('\u0001')]);
  useDefaultCol(table, selCol, renameFrom, setRenameFrom);
  useEffect(() => {
    if (selCol && table.headers.includes(selCol)) setPicked((p) => (p.includes(selCol) ? p : [...p, selCol]));
  }, [selCol]);
  const changed = order.join('\u0001') !== table.headers.join('\u0001');
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const o = order.slice();
    [o[i], o[j]] = [o[j], o[i]];
    setOrder(o);
  };
  const toTop = (i: number) => setOrder([order[i], ...order.filter((_, k) => k !== i)]);
  return (
    <div class="panel-body">
      <Block title="列の並べ替え・削除">
        <p class="hint">↑↓ で順番を変えて「この順にする」。チェックした列はまとめて削除・残すことができます。</p>
        <ol class="col-order" data-testid="col-order">
          {order.map((h, i) => (
            <li key={h}>
              <label class="check grow">
                <input type="checkbox" checked={picked.includes(h)} onChange={(e) => setPicked((e.target as HTMLInputElement).checked ? [...picked, h] : picked.filter((x) => x !== h))} />
                <span>{h}</span>
              </label>
              <button type="button" class="icon-btn" aria-label={`「${h}」を先頭へ`} onClick={() => toTop(i)} disabled={i === 0}>
                ⤒
              </button>
              <button type="button" class="icon-btn" aria-label={`「${h}」を上へ`} onClick={() => move(i, -1)} disabled={i === 0}>
                ↑
              </button>
              <button type="button" class="icon-btn" aria-label={`「${h}」を下へ`} onClick={() => move(i, 1)} disabled={i === order.length - 1}>
                ↓
              </button>
            </li>
          ))}
        </ol>
        <p class="row-btns">
          <button type="button" class="btn primary" disabled={!changed} onClick={() => apply({ op: 'reorderCols', order })}>
            この順にする
          </button>
          <button type="button" class="btn" disabled={!changed} onClick={() => setOrder(table.headers)}>
            順番を戻す
          </button>
        </p>
        <p class="row-btns">
          <button type="button" class="btn danger" disabled={!picked.length} onClick={() => apply({ op: 'deleteCols', cols: picked }) && setPicked([])}>
            チェックした列を削除（{picked.length}）
          </button>
          <button
            type="button"
            class="btn"
            disabled={!picked.length}
            onClick={() => apply({ op: 'deleteCols', cols: table.headers.filter((h) => !picked.includes(h)) }) && setPicked([])}
          >
            チェックした列だけ残す
          </button>
        </p>
      </Block>
      <Block title="列の名前を変える">
        <div class="grid2">
          <ColSelect table={table} value={renameFrom} onChange={setRenameFrom} label="変える列" />
          <Text label="新しい名前" value={renameTo} onInput={setRenameTo} placeholder="例: 氏名" />
        </div>
        <button type="button" class="btn primary" disabled={!renameTo.trim()} onClick={() => apply({ op: 'renameCol', from: renameFrom, to: renameTo }) && setRenameTo('')}>
          名前を変える
        </button>
      </Block>
      <Block title="そのほか">
        <p class="row-btns wrap">
          <button type="button" class="btn" onClick={() => apply({ op: 'removeEmptyCols' })}>
            空の列を削除
          </button>
          <button type="button" class="btn" onClick={() => apply({ op: 'promoteHeader' })}>
            1 行目を見出しにする
          </button>
          <button type="button" class="btn" onClick={() => apply({ op: 'demoteHeader' })}>
            見出しをデータの 1 行目に
          </button>
          <button type="button" class="btn" onClick={() => apply({ op: 'transpose' })}>
            行と列を入れ替え
          </button>
        </p>
        <div class="inline-form">
          <Text label="連番の列の名前" value={numName} onInput={setNumName} />
          <button type="button" class="btn" onClick={() => apply({ op: 'rowNumber', name: numName })}>
            連番の列を先頭に追加
          </button>
        </div>
      </Block>
    </div>
  );
}

// ---- 行 ----

export function RowsPanel({ table, selCol, apply, preset }: PanelProps) {
  const [sortCol, setSortCol] = useState('');
  const [desc, setDesc] = useState(false);
  const [sortAs, setSortAs] = useState<'auto' | 'number' | 'text'>('auto');
  const [sort2, setSort2] = useState('');
  const [desc2, setDesc2] = useState(false);
  const [fCol, setFCol] = useState('*');
  const [cond, setCond] = useState<FilterCond>('contains');
  const [fVal, setFVal] = useState('');
  const [fCase, setFCase] = useState(true);
  const [dCols, setDCols] = useState<string[]>([]);
  const [loose, setLoose] = useState(false);
  const [keep, setKeep] = useState<'first' | 'last'>('first');
  const [fillCols, setFillCols] = useState<string[]>([]);
  useDefaultCol(table, selCol, sortCol, setSortCol);
  useEffect(() => {
    if (selCol && table.headers.includes(selCol)) setFCol(selCol);
  }, [selCol]);
  useEffect(() => {
    if (fCol !== '*' && !table.headers.includes(fCol)) setFCol('*');
  }, [table.headers.join('\u0001')]);
  useEffect(() => {
    if (preset === 'dedupe') document.getElementById('blk-dedupe')?.scrollIntoView({ block: 'nearest' });
  }, [preset]);
  const dupCount = useMemo(() => {
    try {
      return table.rows.length - applyStep(table, { op: 'dedupe', cols: dCols, loose }).table.rows.length;
    } catch {
      return 0;
    }
  }, [table, dCols, loose]);
  const noValue = cond === 'empty' || cond === 'notEmpty';
  const order = (
    <Block title="重複行の削除" id="blk-dedupe">
      <ColChecks table={table} value={dCols} onChange={setDCols} legend="同じかどうかを比べる列" hint="選ばないときは、すべての列が同じ行を重複とみなします。" />
      <Check label="全角半角・大文字小文字・前後の空白の違いを無視する" checked={loose} onChange={setLoose} />
      <Radio
        name="keep"
        legend="残す行"
        value={keep}
        onChange={setKeep}
        options={[
          ['first', '最初の行を残す'],
          ['last', '最後の行を残す', '（新しい情報が下にあるとき）'],
        ]}
      />
      <p class="count" data-testid="dup-count">
        重複している行: <strong>{dupCount}</strong> 行
      </p>
      <button type="button" class="btn primary" onClick={() => apply({ op: 'dedupe', cols: dCols, loose, keep })} disabled={!dupCount}>
        重複行を削除
      </button>
    </Block>
  );
  return (
    <div class="panel-body">
      {preset === 'dedupe' && order}
      <Block title="並べ替え">
        <div class="grid2">
          <ColSelect table={table} value={sortCol} onChange={setSortCol} label="並べ替える列" testid="sort-col" />
          <Select
            label="並べ方"
            value={sortAs}
            onChange={setSortAs}
            options={[
              ['auto', '自動（数なら数の順）'],
              ['number', '数の順'],
              ['text', 'あいうえお順・文字の順'],
            ]}
          />
        </div>
        <Radio
          name="sortdir"
          legend="順番"
          value={desc ? 'desc' : 'asc'}
          onChange={(v) => setDesc(v === 'desc')}
          options={[
            ['asc', '小さい順（昇順）'],
            ['desc', '大きい順（降順）'],
          ]}
        />
        <div class="grid2">
          <ColSelect table={table} value={sort2} onChange={setSort2} label="同じときに次に見る列" none="（使わない）" />
          {sort2 && <Check label="次の列は大きい順" checked={desc2} onChange={setDesc2} />}
        </div>
        <button
          type="button"
          class="btn primary"
          onClick={() => apply({ op: 'sort', keys: [{ col: sortCol, desc, as: sortAs }, ...(sort2 ? [{ col: sort2, desc: desc2 }] : [])] })}
        >
          並べ替える
        </button>
      </Block>
      <Block title="絞り込み（条件に合う行だけ残す）">
        <div class="grid2">
          <ColSelect table={table} value={fCol} onChange={setFCol} label="列" all="どれかの列" testid="filter-col" />
          <Select label="条件" value={cond} onChange={setCond} options={FILTER_CONDS} testid="filter-cond" />
        </div>
        {!noValue && <Text label="値" value={fVal} onInput={setFVal} placeholder={cond === 'regex' ? '例: ^東京' : '例: 東京'} testid="filter-value" />}
        <Check label="大文字・小文字を区別しない" checked={fCase} onChange={setFCase} />
        <button type="button" class="btn primary" disabled={!noValue && fVal === ''} onClick={() => apply({ op: 'filter', col: fCol, cond, value: fVal, ignoreCase: fCase })}>
          絞り込む
        </button>
        <p class="hint">絞り込みで消えた行は「元に戻す」（Ctrl + Z）で戻せます。</p>
      </Block>
      {preset !== 'dedupe' && order}
      <Block title="空の行・空欄">
        <p class="row-btns wrap">
          <button type="button" class="btn" onClick={() => apply({ op: 'removeEmptyRows' })}>
            空の行を削除
          </button>
        </p>
        <ColChecks table={table} value={fillCols} onChange={setFillCols} legend="空欄を上のセルで埋める列" hint="Excel で結合されていたセルを CSV にすると、2 行目以降が空欄になります。" />
        <button type="button" class="btn" disabled={!fillCols.length} onClick={() => apply({ op: 'fillDown', cols: fillCols })}>
          空欄を上のセルで埋める
        </button>
      </Block>
    </div>
  );
}

// ---- 整形 ----

const GROUPS: [string, NormalizeAction[]][] = [
  ['空白', ['trim', 'collapse', 'removeSpaces', 'spaceHalf', 'spaceFull']],
  ['全角・半角', ['alnumHalf', 'alnumFull', 'kanaFull', 'kanaHalf', 'hyphen']],
  ['かな・英字', ['hiraToKata', 'kataToHira', 'upper', 'lower']],
  ['改行', ['removeNewlines']],
];
const PRESET_MEIBO: NormalizeAction[] = ['trim', 'collapse', 'alnumHalf', 'kanaFull', 'hyphen'];

export function CleanPanel({ table, selCol, apply }: PanelProps) {
  const [cols, setCols] = useState<string[]>([]);
  const [acts, setActs] = useState<NormalizeAction[]>(PRESET_MEIBO);
  useEffect(() => {
    if (selCol && table.headers.includes(selCol)) setCols((c) => (c.includes(selCol) ? c : [...c, selCol]));
  }, [selCol]);
  const preview = useMemo(() => {
    try {
      const r = applyStep({ headers: table.headers, rows: table.rows.slice(0, 2000) }, { op: 'normalize', cols, actions: acts });
      const changed: [string, string][] = [];
      r.table.rows.forEach((row, i) =>
        row.forEach((v, c) => {
          if (changed.length < 4 && v !== table.rows[i][c]) changed.push([table.rows[i][c], v]);
        }),
      );
      return changed;
    } catch {
      return [];
    }
  }, [table, cols, acts]);
  const toggle = (a: NormalizeAction, on: boolean) => {
    let next = on ? [...acts, a] : acts.filter((x) => x !== a);
    // 反対の動きは同時に選ばない
    const opp: Partial<Record<NormalizeAction, NormalizeAction>> = { alnumHalf: 'alnumFull', alnumFull: 'alnumHalf', kanaFull: 'kanaHalf', kanaHalf: 'kanaFull', spaceHalf: 'spaceFull', spaceFull: 'spaceHalf', hiraToKata: 'kataToHira', kataToHira: 'hiraToKata', upper: 'lower', lower: 'upper' };
    if (on && opp[a]) next = next.filter((x) => x !== opp[a]);
    setActs(next);
  };
  return (
    <div class="panel-body">
      <Block title="セルの文字をまとめて整える">
        <p class="row-btns wrap">
          <button type="button" class="btn small" onClick={() => setActs(PRESET_MEIBO)}>
            名簿の定番
          </button>
          <button type="button" class="btn small" onClick={() => setActs(['trim'])}>
            前後の空白だけ
          </button>
          <button type="button" class="btn small" onClick={() => setActs(['alnumHalf', 'hyphen'])}>
            数字と記号を半角に
          </button>
        </p>
        {GROUPS.map(([g, list]) => (
          <fieldset key={g} class="acts">
            <legend>{g}</legend>
            {list.map((a) => (
              <Check key={a} label={NORMALIZE_LABEL[a]} checked={acts.includes(a)} onChange={(on) => toggle(a, on)} />
            ))}
          </fieldset>
        ))}
        <ColChecks table={table} value={cols} onChange={setCols} legend="整える列" hint="選ばないときは、すべての列を整えます。" />
        {preview.length > 0 && (
          <div class="mini-preview" aria-label="変わるセルの例">
            <p class="hint">変わるセルの例:</p>
            <ul>
              {preview.map(([a, b], i) => (
                <li key={i}>
                  <del>{a || '（空）'}</del> → <ins>{b || '（空）'}</ins>
                </li>
              ))}
            </ul>
          </div>
        )}
        <button type="button" class="btn primary" disabled={!acts.length} onClick={() => apply({ op: 'normalize', cols, actions: GROUPS.flatMap(([, l]) => l).filter((a) => acts.includes(a)) })}>
          整える
        </button>
      </Block>
    </div>
  );
}

// ---- 分割・結合 ----

export function SplitPanel({ table, selCol, apply, preset }: PanelProps) {
  const [col, setCol] = useState('');
  const [mode, setMode] = useState<SplitMode>(preset === 'name' ? 'name' : preset === 'address' ? 'address' : 'delim');
  const [delim, setDelim] = useState(',');
  const [pattern, setPattern] = useState('(\\d{3})-(\\d{4})');
  const [keep, setKeep] = useState(false);
  const [mCols, setMCols] = useState<string[]>([]);
  const [sep, setSep] = useState(' ');
  const [mName, setMName] = useState('');
  const [mKeep, setMKeep] = useState(false);
  const [aName, setAName] = useState('');
  const [tmpl, setTmpl] = useState('');
  useEffect(() => {
    if (preset === 'name' || preset === 'address') setMode(preset);
  }, [preset]);
  useDefaultCol(table, selCol, col, setCol);
  // 住所・氏名らしい列を最初に選ぶ
  useEffect(() => {
    if (selCol) return;
    const want = mode === 'address' ? /住所|所在地|address/i : mode === 'name' ? /氏名|名前|お名前|name/i : null;
    const hit = want && table.headers.find((h) => want.test(h));
    if (hit) setCol(hit);
  }, [mode, table.headers.join('\u0001')]);
  const step: Step = { op: 'split', col, mode, delim, pattern, keep };
  const preview = useMemo(() => {
    if (!col) return null;
    try {
      return applyStep({ headers: table.headers, rows: table.rows.slice(0, 5) }, step).table;
    } catch (e) {
      return (e as Error).message;
    }
  }, [table, col, mode, delim, pattern, keep]);
  const newCols = preview && typeof preview !== 'string' ? preview.headers.filter((h) => !table.headers.includes(h) || (h === col && keep)) : [];
  return (
    <div class="panel-body">
      <Block title="列を分ける" id="blk-split">
        <ColSelect table={table} value={col} onChange={setCol} label="分ける列" testid="split-col" />
        <Radio
          name="splitmode"
          legend="分け方"
          value={mode}
          onChange={setMode}
          options={[
            ['address', '住所', '〒・都道府県・市区町村・町域以降に'],
            ['name', '氏名', '姓と名に（空白、無ければよくある名字で）'],
            ['delim', '区切り文字', '「,」「/」「-」など'],
            ['regex', '正規表現', '( ) で囲んだ部分ごとに'],
          ]}
        />
        {mode === 'delim' && <Text label="区切り文字" value={delim} onInput={setDelim} hint="タブは \t と書きます。" mono />}
        {mode === 'regex' && <Text label="正規表現" value={pattern} onInput={setPattern} mono />}
        <Check label="元の列も残す" checked={keep} onChange={setKeep} />
        {(mode === 'address' || mode === 'name') && <p class="hint">分け方を推定した行は「{col}_要確認」の列に印が付きます。絞り込みで確かめられます。</p>}
        {typeof preview === 'string' && (
          <p class="error" role="alert">
            {preview}
          </p>
        )}
        {preview && typeof preview !== 'string' && (
          <div class="mini-table-wrap" role="region" aria-label="分けた結果の例" tabIndex={0}>
            <table class="mini-table">
              <thead>
                <tr>
                  {newCols.map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r, i) => (
                  <tr key={i}>
                    {newCols.map((h) => (
                      <td key={h}>{r[preview.headers.indexOf(h)]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button type="button" class="btn primary" disabled={!col || typeof preview === 'string'} onClick={() => apply(step)}>
          分ける
        </button>
      </Block>
      <Block title="列をつなげる（結合）">
        <ColChecks table={table} value={mCols} onChange={setMCols} legend="つなげる列（チェックした順）" />
        <div class="grid2">
          <Text label="あいだに入れる文字" value={sep} onInput={setSep} hint="空白 1 つ、なしなど" />
          <Text label="新しい列の名前" value={mName} onInput={setMName} placeholder={mCols.join('') || '例: 氏名'} />
        </div>
        <Check label="元の列も残す" checked={mKeep} onChange={setMKeep} />
        <button type="button" class="btn primary" disabled={mCols.length < 2} onClick={() => apply({ op: 'merge', cols: mCols, sep, name: mName, keep: mKeep }) && setMCols([])}>
          つなげる
        </button>
      </Block>
      <Block title="列を追加（ほかの列を組み合わせる）">
        <div class="grid2">
          <Text label="列の名前" value={aName} onInput={setAName} placeholder="例: 宛名" />
          <Text label="中身（{列名} で差しこむ）" value={tmpl} onInput={setTmpl} placeholder={`例: {${table.headers[0] ?? '氏名'}} 様`} />
        </div>
        <button type="button" class="btn" disabled={!tmpl} onClick={() => apply({ op: 'addCol', name: aName, template: tmpl })}>
          列を追加
        </button>
      </Block>
    </div>
  );
}

// ---- 置換 ----

export function ReplacePanel({ table, selCol, apply }: PanelProps) {
  const [find, setFind] = useState('');
  const [repl, setRepl] = useState('');
  const [cols, setCols] = useState<string[]>([]);
  const [regex, setRegex] = useState(false);
  const [ic, setIc] = useState(false);
  const [whole, setWhole] = useState(false);
  useEffect(() => {
    if (selCol && table.headers.includes(selCol)) setCols([selCol]);
  }, [selCol]);
  const step: Step = { op: 'replace', cols, find, replace: repl, regex, ignoreCase: ic, whole };
  const res = useMemo(() => {
    if (!find) return null;
    try {
      const n = applyStep(table, step).note ?? '';
      return { n: Number(n.match(/\d+/)?.[0] ?? 0) };
    } catch (e) {
      return { err: (e as Error).message };
    }
  }, [table, find, repl, cols, regex, ic, whole]);
  return (
    <div class="panel-body">
      <Block title="検索と置換">
        <div class="grid2">
          <Text label="検索する文字" value={find} onInput={setFind} testid="find" mono={regex} />
          <Text label="置きかえる文字" value={repl} onInput={setRepl} testid="replace" hint={regex ? '$1 で ( ) の中身。空なら削除' : '空にすると削除'} mono={regex} />
        </div>
        <p class="row-btns wrap">
          <Check label="正規表現" checked={regex} onChange={setRegex} />
          <Check label="大文字・小文字を区別しない" checked={ic} onChange={setIc} />
          <Check label="セル全体が一致するときだけ" checked={whole} onChange={setWhole} />
        </p>
        <ColChecks table={table} value={cols} onChange={setCols} legend="対象の列" hint="選ばないときは、すべての列で置換します。" />
        {res && 'err' in res && (
          <p class="error" role="alert">
            {res.err}
          </p>
        )}
        {res && 'n' in res && (
          <p class="count" data-testid="find-count">
            見つかった数: <strong>{res.n}</strong> か所
          </p>
        )}
        <button type="button" class="btn primary" disabled={!res || !('n' in res) || !res.n} onClick={() => apply(step)}>
          すべて置換
        </button>
      </Block>
    </div>
  );
}
