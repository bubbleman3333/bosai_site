/** 集計・複数の表・手順とレシピ・書き出しのパネル */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { toDelimited } from '../lib/convert.ts';
import { DEFAULT_EXPORT, FORMATS, exportFile, exportText, type ExportOptions, type Format } from '../lib/io.ts';
import { concatTables, diffTables, joinTables, type JoinHow } from '../lib/multi.ts';
import { describeStep, reusable, type Step } from '../lib/ops.ts';
import { AGG_LABEL, columnStats, pivot, type Agg } from '../lib/stats.ts';
import { recipeToText, type Recipe } from '../lib/storage.ts';
import { fmtNum, type Table } from '../lib/table.ts';
import { Block, Check, ColSelect, Radio, Select, Text } from './fields.tsx';

export type Doc = { id: string; name: string; table: Table };

const MAX_PREVIEW_ROWS = 200;

// ---- 集計 ----

export function StatsPanel(p: { table: Table; selCol: string | null; onOpen: (name: string, t: Table) => void; copy: (s: string, what: string) => void }) {
  const { table } = p;
  const stats = useMemo(() => columnStats(table), [table]);
  const [row, setRow] = useState('');
  const [col, setCol] = useState('');
  const [val, setVal] = useState('');
  const [agg, setAgg] = useState<Agg>('sum');
  useEffect(() => {
    if (!table.headers.includes(row)) {
      // 種類の少ない文字の列を行に、数の列を値に
      const cat = stats.filter((s) => s.sum === null && s.unique > 1 && s.unique <= Math.max(20, table.rows.length / 3)).sort((a, b) => a.unique - b.unique)[0];
      const num = stats.find((s) => s.sum !== null);
      setRow(cat?.name ?? table.headers[0] ?? '');
      setVal(num?.name ?? '');
    }
    if (col && !table.headers.includes(col)) setCol('');
  }, [table.headers.join('\u0001')]);
  useEffect(() => {
    if (p.selCol && table.headers.includes(p.selCol)) setRow(p.selCol);
  }, [p.selCol]);
  const result = useMemo(() => {
    if (!row) return null;
    try {
      return pivot(table, { row, col: col || undefined, value: val || undefined, agg });
    } catch (e) {
      return (e as Error).message;
    }
  }, [table, row, col, val, agg]);
  const n = (v: number | null) => (v === null ? '—' : fmtNum(Math.round(v * 100) / 100));
  return (
    <div class="panel-body">
      <Block title="列ごとの集計">
        <div class="mini-table-wrap" role="region" aria-label="列ごとの集計" tabIndex={0}>
          <table class="mini-table stats" data-testid="stats">
            <thead>
              <tr>
                <th scope="col">列</th>
                <th scope="col">件数</th>
                <th scope="col">空欄</th>
                <th scope="col">種類</th>
                <th scope="col">合計</th>
                <th scope="col">平均</th>
                <th scope="col">最小</th>
                <th scope="col">最大</th>
                <th scope="col">多い値</th>
              </tr>
            </thead>
            <tbody>
              {stats.slice(0, 100).map((s) => (
                <tr key={s.name}>
                  <th scope="row">{s.name}</th>
                  <td class="num">{s.filled}</td>
                  <td class="num">{s.empty}</td>
                  <td class="num">{s.unique}</td>
                  <td class="num">{n(s.sum)}</td>
                  <td class="num">{n(s.avg)}</td>
                  <td class="num">{n(s.min)}</td>
                  <td class="num">{n(s.max)}</td>
                  <td class="top">{s.top.map(([v, c]) => `${v.length > 12 ? v.slice(0, 12) + '…' : v}（${c}）`).join('、')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Block>
      <Block title="ピボット（グループごとの集計）">
        <div class="grid2">
          <ColSelect table={table} value={row} onChange={setRow} label="行に並べる列" testid="pv-row" />
          <ColSelect table={table} value={col} onChange={setCol} label="列に並べる列" none="（使わない）" />
          <ColSelect table={table} value={val} onChange={setVal} label="集計する値" none="（行の数を数える）" testid="pv-val" />
          {val && <Select label="集計のしかた" value={agg} onChange={setAgg} options={Object.entries(AGG_LABEL) as [Agg, string][]} testid="pv-agg" />}
        </div>
        {typeof result === 'string' && (
          <p class="error" role="alert">
            {result}
          </p>
        )}
        {result && typeof result !== 'string' && (
          <>
            <div class="mini-table-wrap" role="region" aria-label="ピボットの結果" tabIndex={0}>
              <table class="mini-table" data-testid="pivot">
                <thead>
                  <tr>
                    {result.headers.map((h) => (
                      <th key={h} scope="col">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.slice(0, 100).map((r, i) => (
                    <tr key={i} class={i === result.rows.length - 1 && r[0] === '合計' ? 'total' : undefined}>
                      {r.map((v, c) => (c === 0 ? <th scope="row" key={c}>{v}</th> : <td key={c} class="num">{v}</td>))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p class="row-btns wrap">
              <button type="button" class="btn primary" onClick={() => p.onOpen(`集計（${row}）`, result)}>
                新しい表として開く
              </button>
              <button type="button" class="btn" onClick={() => p.copy(toDelimited(result, { delimiter: '\t', eol: '\n' }), '集計の結果')}>
                コピー（Excel に貼れる形）
              </button>
            </p>
          </>
        )}
      </Block>
    </div>
  );
}

// ---- 複数の表 ----

export function MultiPanel(p: { docs: Doc[]; current: Doc; onResult: (name: string, t: Table, note: string) => void; preset?: string; onError: (msg: string) => void }) {
  const others = p.docs.filter((d) => d.id !== p.current.id);
  const [mode, setMode] = useState<'concat' | 'join' | 'diff'>(p.preset === 'join' ? 'join' : p.preset === 'diff' ? 'diff' : 'concat');
  const [otherId, setOtherId] = useState(others[0]?.id ?? '');
  const [picked, setPicked] = useState<string[]>(p.docs.map((d) => d.id));
  const [byName, setByName] = useState(true);
  const [source, setSource] = useState(true);
  const [lKey, setLKey] = useState('');
  const [rKey, setRKey] = useState('');
  const [how, setHow] = useState<JoinHow>('left');
  const [loose, setLoose] = useState(true);
  const [dKey, setDKey] = useState('');
  const [showSame, setShowSame] = useState(false);
  useEffect(() => {
    if (p.preset === 'join' || p.preset === 'diff' || p.preset === 'concat') setMode(p.preset);
  }, [p.preset]);
  useEffect(() => {
    if (!others.some((d) => d.id === otherId)) setOtherId(others[0]?.id ?? '');
    setPicked((x) => {
      const ids = p.docs.map((d) => d.id);
      const kept = x.filter((id) => ids.includes(id));
      return [...kept, ...ids.filter((id) => !kept.includes(id) && !x.includes(id))];
    });
  }, [p.docs.map((d) => d.id).join(',')]);
  const other = others.find((d) => d.id === otherId);
  // 共通の列をキーの候補に
  useEffect(() => {
    if (!other) return;
    const common = p.current.table.headers.find((h) => other.table.headers.includes(h));
    const k = common ?? p.current.table.headers[0] ?? '';
    setLKey(k);
    setRKey(common ?? other.table.headers[0] ?? '');
    setDKey(common ?? '');
  }, [otherId, p.current.id, p.current.table.headers.join('\u0001'), other?.table.headers.join('\u0001')]);

  const run = () => {
    try {
      if (mode === 'concat') {
        const list = p.docs.filter((d) => picked.includes(d.id));
        const t = concatTables(
          list.map((d) => ({ name: d.name, table: d.table })),
          { mode: byName ? 'byName' : 'byPosition', source },
        );
        p.onResult('縦に結合', t, `${list.length} つの表を縦に結合しました（${t.rows.length} 行）`);
      } else if (mode === 'join' && other) {
        const r = joinTables(p.current.table, other.table, { leftKey: lKey, rightKey: rKey, how, loose });
        p.onResult(
          `${p.current.name}＋${other.name}`,
          r.table,
          `キーが一致した行: ${r.matched}、見つからなかった行: ${r.unmatched}${r.dupKeys ? `（右の表でキーが重なる ${r.dupKeys} 行は最初の行を使いました）` : ''}`,
        );
      } else if (mode === 'diff' && other) {
        const r = diffTables(p.current.table, other.table, { key: dKey || undefined, showSame, loose });
        p.onResult(`差分（${p.current.name}→${other.name}）`, r.table, `追加 ${r.added}・削除 ${r.removed}${dKey ? `・変更 ${r.changed}` : ''}・同じ ${r.same}`);
      }
    } catch (e) {
      p.onError((e as Error).message);
    }
  };

  if (p.docs.length < 2)
    return (
      <div class="panel-body">
        <Block title="複数の表を扱う">
          <p>2 つ目のファイルを読み込むと、縦に結合・キーで横に結合（VLOOKUP）・差分ができます。上の「ファイルを開く」から、もう 1 つ読み込んでください（複数のファイルをまとめて選べます）。</p>
        </Block>
      </div>
    );

  return (
    <div class="panel-body">
      <Block title="複数の表を扱う">
        <Radio
          name="multimode"
          legend="すること"
          value={mode}
          onChange={setMode}
          options={[
            ['concat', '縦に結合', '同じ形の表を下につなげる（月ごとの CSV をまとめる）'],
            ['join', 'キーで横に結合（VLOOKUP）', '共通の列（ID など）で、もう 1 つの表の列を足す'],
            ['diff', '差分', '2 つの表の違い（追加・削除・変更）'],
          ]}
        />
        {mode === 'concat' && (
          <>
            <fieldset class="cols-box">
              <legend>結合する表（上から順に）</legend>
              {p.docs.map((d) => (
                <label key={d.id} class="check">
                  <input type="checkbox" checked={picked.includes(d.id)} onChange={(e) => setPicked((e.target as HTMLInputElement).checked ? [...picked, d.id] : picked.filter((x) => x !== d.id))} />
                  <span>
                    {d.name}（{d.table.rows.length} 行）
                  </span>
                </label>
              ))}
            </fieldset>
            <Check label="列名で合わせる（順番が違っても同じ名前の列に入れる）" checked={byName} onChange={setByName} />
            <Check label="元のファイル名の列を付ける" checked={source} onChange={setSource} />
          </>
        )}
        {mode !== 'concat' && (
          <Select
            label={mode === 'join' ? '足す側の表（右）' : '比べる相手（新しい方）'}
            value={otherId}
            onChange={setOtherId}
            options={others.map((d) => [d.id, `${d.name}（${d.table.rows.length} 行）`] as [string, string])}
            testid="other-doc"
          />
        )}
        {mode === 'join' && other && (
          <>
            <div class="grid2">
              <ColSelect table={p.current.table} value={lKey} onChange={setLKey} label={`キー（${p.current.name}）`} testid="join-left" />
              <ColSelect table={other.table} value={rKey} onChange={setRKey} label={`キー（${other.name}）`} testid="join-right" />
            </div>
            <Select
              label="残す行"
              value={how}
              onChange={setHow}
              options={[
                ['left', `${p.current.name}の行をすべて残す（VLOOKUP と同じ）`],
                ['inner', '両方にある行だけ'],
                ['outer', '両方の行をすべて'],
              ]}
            />
            <Check label="全角半角・空白・大文字小文字の違いを無視してキーを比べる" checked={loose} onChange={setLoose} />
          </>
        )}
        {mode === 'diff' && other && (
          <>
            <ColSelect table={p.current.table} value={dKey} onChange={setDKey} label="行を対応づけるキーの列" none="（使わない: 行の中身で比べる）" testid="diff-key" />
            <Check label="同じ行も結果に出す" checked={showSame} onChange={setShowSame} />
            <Check label="全角半角・空白の違いを無視する" checked={loose} onChange={setLoose} />
            <p class="hint">「{p.current.name}」を古い方、「{other.name}」を新しい方として比べます。変わったセルは「古い値 → 新しい値」になります。</p>
          </>
        )}
        <button type="button" class="btn primary" onClick={run} disabled={mode === 'concat' ? picked.length < 2 : !other}>
          {mode === 'concat' ? '縦に結合する' : mode === 'join' ? '横に結合する' : '差分を出す'}
        </button>
        <p class="hint">結果は新しい表として開きます。元の表はそのまま残ります。</p>
      </Block>
    </div>
  );
}

// ---- 手順・レシピ ----

export function RecipePanel(p: {
  steps: Step[];
  recipes: Recipe[];
  onSave: (name: string) => void;
  onApply: (r: Recipe) => void;
  onDelete: (id: string) => void;
  onReset: () => void;
  onImport: (text: string) => void;
  copy: (s: string, what: string) => void;
}) {
  const [name, setName] = useState('');
  const [imp, setImp] = useState('');
  const usable = p.steps.filter(reusable);
  return (
    <div class="panel-body">
      <Block title="この表に行った手順">
        {p.steps.length === 0 ? (
          <p class="hint">まだ操作していません。列の削除や並べ替えをすると、ここに手順が残ります。</p>
        ) : (
          <ol class="steps" data-testid="steps">
            {p.steps.map((s, i) => (
              <li key={i} class={reusable(s) ? undefined : 'muted'}>
                {describeStep(s)}
              </li>
            ))}
          </ol>
        )}
        <p class="row-btns wrap">
          <button type="button" class="btn" disabled={!p.steps.length} onClick={p.onReset}>
            読み込んだときに戻す
          </button>
        </p>
      </Block>
      <Block title="レシピとして保存">
        <p class="hint">同じ手順を、来月の CSV など別のファイルにもワンクリックで使えます（セルの手入力・行の削除は入りません）。保存先はこの端末のブラウザです。</p>
        <div class="inline-form">
          <Text label="レシピの名前" value={name} onInput={setName} placeholder="例: 会員名簿の整形" testid="recipe-name" />
          <button
            type="button"
            class="btn primary"
            disabled={!usable.length || !name.trim()}
            onClick={() => {
              p.onSave(name.trim());
              setName('');
            }}
          >
            保存
          </button>
        </div>
      </Block>
      <Block title="保存したレシピ">
        {p.recipes.length === 0 ? (
          <p class="hint">保存したレシピはまだありません。</p>
        ) : (
          <ul class="recipes" data-testid="recipes">
            {p.recipes.map((r) => (
              <li key={r.id}>
                <div class="recipe-head">
                  <strong>{r.name}</strong>
                  <span class="hint">（{r.steps.length} 手順）</span>
                </div>
                <details>
                  <summary>手順を見る</summary>
                  <ol class="steps">
                    {r.steps.map((s, i) => (
                      <li key={i}>{describeStep(s)}</li>
                    ))}
                  </ol>
                </details>
                <p class="row-btns wrap">
                  <button type="button" class="btn primary small" onClick={() => p.onApply(r)}>
                    この表に使う
                  </button>
                  <button type="button" class="btn small" onClick={() => p.copy(recipeToText(r), 'レシピ')}>
                    コピー（共有用）
                  </button>
                  <button type="button" class="btn small danger" onClick={() => p.onDelete(r.id)}>
                    削除
                  </button>
                </p>
              </li>
            ))}
          </ul>
        )}
        <details class="import">
          <summary>コピーしたレシピを取り込む</summary>
          <label class="sr-only" for="recipe-import">
            レシピの文字
          </label>
          <textarea id="recipe-import" rows={3} value={imp} onInput={(e) => setImp((e.target as HTMLTextAreaElement).value)} placeholder='{"hyouRecipe":1,…}' />
          <button
            type="button"
            class="btn small"
            disabled={!imp.trim()}
            onClick={() => {
              p.onImport(imp);
              setImp('');
            }}
          >
            取り込む
          </button>
        </details>
      </Block>
    </div>
  );
}

// ---- 書き出し ----

export function ExportPanel(p: { table: Table; name: string; preset?: string; copy: (s: string, what: string) => void; download: (bytes: Uint8Array, filename: string, mime: string) => void; notify: (msg: string) => void }) {
  const [fmt, setFmt] = useState<Format>((FORMATS.find((f) => f.id === p.preset)?.id as Format) ?? 'csv-bom');
  const [o, setO] = useState<ExportOptions>(DEFAULT_EXPORT);
  const [fname, setFname] = useState(p.name);
  useEffect(() => setFname(p.name), [p.name]);
  useEffect(() => {
    const f = FORMATS.find((x) => x.id === p.preset);
    if (f) setFmt(f.id);
  }, [p.preset]);
  const set = <K extends keyof ExportOptions>(k: K, v: ExportOptions[K]) => setO({ ...o, [k]: v });
  const meta = FORMATS.find((f) => f.id === fmt)!;
  const preview = useMemo(() => {
    if (!meta.text) return '';
    const t = { headers: p.table.headers, rows: p.table.rows.slice(0, MAX_PREVIEW_ROWS) };
    return exportText(t, fmt, o);
  }, [p.table, fmt, o]);
  const sjMissing = useMemo(() => {
    if (fmt !== 'csv-sjis') return [];
    return exportFile({ headers: p.table.headers, rows: p.table.rows.slice(0, 20000) }, 'csv-sjis', o, '').missing;
  }, [p.table, fmt, o]);
  const save = () => {
    const r = exportFile(p.table, fmt, o, fname || p.name);
    p.download(r.bytes, r.filename, r.mime);
    p.notify(`${r.filename} を保存しました${r.missing.length ? `（Shift_JIS で表せない ${r.missing.length} 種類の文字は「?」にしました）` : ''}`);
  };
  const csvLike = fmt === 'csv-bom' || fmt === 'csv' || fmt === 'csv-sjis' || fmt === 'tsv';
  return (
    <div class="panel-body">
      <Block title="形式を選ぶ">
        <div class="formats" role="radiogroup" aria-label="書き出す形式">
          {FORMATS.map((f) => (
            <label key={f.id} class={`format${fmt === f.id ? ' on' : ''}`}>
              <input type="radio" name="fmt" value={f.id} checked={fmt === f.id} onChange={() => setFmt(f.id)} />
              <span>{f.label}</span>
            </label>
          ))}
        </div>
        {fmt === 'csv-bom' && <p class="hint good">Excel でダブルクリックして開いても文字化けしません。迷ったらこれ。</p>}
        {fmt === 'csv-sjis' && <p class="hint">会計ソフトや古い業務システムが「Shift_JIS の CSV」を指定しているときに。</p>}
        {sjMissing.length > 0 && (
          <p class="warn" role="status">
            Shift_JIS で表せない文字があります: {sjMissing.slice(0, 10).join(' ')}
            {sjMissing.length > 10 ? ' …' : ''}（保存すると「?」になります。「置換」で別の文字にできます）
          </p>
        )}
      </Block>
      <Block title="オプション">
        <div class="opts">
          {(csvLike || fmt === 'xlsx') && <Check label="1 行目に見出しを入れる" checked={o.header} onChange={(v) => set('header', v)} />}
          {csvLike && (
            <>
              <Select
                label="改行コード"
                value={o.eol}
                onChange={(v) => set('eol', v)}
                options={[
                  ['crlf', 'CRLF（Windows・Excel）'],
                  ['lf', 'LF（Mac・Linux・プログラム）'],
                ]}
              />
              <Check label="すべてのセルを " checked={o.quoteAll} onChange={(v) => set('quoteAll', v)} hint="で囲む" />
              <Check label="= + - @ で始まるセルの先頭に ' を付ける" checked={o.guardFormula} onChange={(v) => set('guardFormula', v)} hint="（表計算ソフトで数式として動かないように）" />
            </>
          )}
          {fmt === 'xlsx' && (
            <>
              <Check label="数字のセルを数値にする" checked={o.xlsxNumbers} onChange={(v) => set('xlsxNumbers', v)} hint="（0 で始まる番号や 16 桁以上は文字のまま）" />
              <Text label="シート名" value={o.sheetName} onInput={(v) => set('sheetName', v)} />
            </>
          )}
          {fmt === 'json' && (
            <>
              <Select
                label="形"
                value={o.jsonShape}
                onChange={(v) => set('jsonShape', v)}
                options={[
                  ['objects', 'オブジェクトの配列 [{"列名": 値}]'],
                  ['arrays', '配列の配列 [["列名"], [値]]'],
                ]}
              />
              <Check label="数・true/false・空（null）を JSON の型にする" checked={o.jsonTypes} onChange={(v) => set('jsonTypes', v)} />
            </>
          )}
          {fmt === 'md' && (
            <Select
              label="寄せ"
              value={o.mdAlign}
              onChange={(v) => set('mdAlign', v)}
              options={[
                ['auto', '自動（数の列は右寄せ）'],
                ['none', '指定しない'],
                ['left', '左寄せ'],
                ['center', '中央'],
                ['right', '右寄せ'],
              ]}
            />
          )}
          {fmt === 'sql' && (
            <>
              <Text label="テーブル名" value={o.sqlTable} onInput={(v) => set('sqlTable', v)} mono />
              <Select
                label="データベース"
                value={o.sqlDialect}
                onChange={(v) => set('sqlDialect', v)}
                options={[
                  ['standard', '標準 SQL（"列名"）'],
                  ['postgres', 'PostgreSQL'],
                  ['mysql', 'MySQL・MariaDB（`列名`）'],
                  ['sqlite', 'SQLite'],
                  ['sqlserver', 'SQL Server（[列名]・N\'…\'）'],
                ]}
              />
              <Select
                label="1 つの INSERT に入れる行数"
                value={String(o.sqlBatch)}
                onChange={(v) => set('sqlBatch', Number(v))}
                options={[
                  ['1', '1 行ずつ'],
                  ['100', '100 行ずつ'],
                  ['1000', '1000 行ずつ'],
                ]}
              />
              <Check label="空のセルを NULL にする" checked={o.sqlEmptyNull} onChange={(v) => set('sqlEmptyNull', v)} />
              <Check label="CREATE TABLE 文も付ける" checked={o.sqlCreate} onChange={(v) => set('sqlCreate', v)} />
            </>
          )}
          <Text label="ファイル名" value={fname} onInput={setFname} hint={`拡張子 .${meta.ext} は自動で付きます`} testid="filename" />
        </div>
      </Block>
      <div class="export-actions">
        <button type="button" class="btn primary big" onClick={save} data-testid="download">
          {meta.short} で保存
        </button>
        {meta.text && (
          <button type="button" class="btn big" onClick={() => p.copy(exportText(p.table, fmt, o), meta.short)}>
            コピー
          </button>
        )}
      </div>
      {meta.text && (
        <div class="field">
          <label for="export-preview">
            プレビュー{p.table.rows.length > MAX_PREVIEW_ROWS ? `（先頭の ${MAX_PREVIEW_ROWS} 行）` : ''}
          </label>
          <textarea id="export-preview" class="preview mono" readOnly rows={10} value={preview} data-testid="export-preview" />
        </div>
      )}
    </div>
  );
}
