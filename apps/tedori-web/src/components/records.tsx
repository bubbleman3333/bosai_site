import { useState } from 'preact/hooks';
import { BATCH_MAX, batchToCsv, batchTotals, calcRow, parseBatchText, type BatchRow } from '../core/batch.ts';
import { formatPermille, formatYen } from '../core/calc.ts';
import { DEFAULTS_AS_OF_LABEL, DEFAULT_PLATFORMS, OFFICIAL_LINKS, RAKUMA_RATE_CHOICES } from '../core/config.ts';
import { csvFileName } from '../core/csv.ts';
import { amount } from '../core/form.ts';
import { historyToCsv, jpDateTime, type HistoryEntry } from '../core/history.ts';
import type { Settings } from '../core/settings.ts';
import { DEFAULT_SHIPPING } from '../core/config.ts';
import { newId } from '../core/storage.ts';
import type { PlatformConfig, PlatformId, Rounding, ShippingMethod } from '../core/types.ts';
import { Unverified, download } from './ui.tsx';

/** 確認つきの削除ボタン（ブラウザの confirm を使わない） */
function ConfirmButton({ label, confirmLabel, onConfirm }: { label: string; confirmLabel: string; onConfirm: () => void }) {
  const [ask, setAsk] = useState(false);
  if (!ask)
    return (
      <button type="button" class="btn ghost danger" onClick={() => setAsk(true)}>
        {label}
      </button>
    );
  return (
    <span class="confirm" role="group" aria-label="確認">
      <span>{confirmLabel}</span>
      <button
        type="button"
        class="btn danger-solid"
        onClick={() => {
          setAsk(false);
          onConfirm();
        }}
      >
        消す
      </button>
      <button type="button" class="btn ghost" onClick={() => setAsk(false)}>
        やめる
      </button>
    </span>
  );
}

/** 1 つのセルの数字入力（打ちかけの不正な文字列は手元に持ち、正しくなったら反映） */
function NumCell({ value, label, onChange }: { value: number; label: string; onChange: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? String(value);
  const n = amount(shown, 0);
  const bad = !Number.isInteger(n) || n < 0 || n > 9_999_999;
  return (
    <input
      type="text"
      inputMode="numeric"
      class="cell-num"
      aria-label={label}
      aria-invalid={bad ? 'true' : undefined}
      value={shown}
      onInput={(e) => {
        const v = (e.currentTarget as HTMLInputElement).value;
        setText(v);
        const x = amount(v, 0);
        if (Number.isInteger(x) && x >= 0 && x <= 9_999_999) onChange(x);
      }}
      onBlur={() => setText(null)}
    />
  );
}

/* ───────── まとめて計算 ───────── */

export function BatchView(props: { rows: BatchRow[]; setRows: (rows: BatchRow[]) => void; platforms: PlatformConfig[]; defaultPf: PlatformId; toast: (s: string) => void }) {
  const { rows, setRows, platforms } = props;
  const [paste, setPaste] = useState('');
  const t = batchTotals(rows, platforms);
  const update = (id: string, patch: Partial<BatchRow>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const add = () => {
    if (rows.length >= BATCH_MAX) return props.toast(`${BATCH_MAX} 行までです`);
    setRows([...rows, { id: newId(), name: '', pf: props.defaultPf, price: 1000, cost: 0, ship: 0, other: 0 }]);
    requestAnimationFrame(() => (document.querySelector('.batch-tbl tbody tr:last-child input') as HTMLInputElement | null)?.focus());
  };
  const importText = () => {
    const got = parseBatchText(paste, props.defaultPf, newId);
    if (!got.length) return props.toast('読み取れる行がありませんでした（商品名・販売価格… の順で入れてください）');
    setRows([...rows, ...got].slice(0, BATCH_MAX));
    setPaste('');
    props.toast(`${got.length} 行を取り込みました`);
  };
  return (
    <div class="stack">
      <section class="card" aria-labelledby="batch-h">
        <h2 id="batch-h" class="card-h">
          まとめて計算（{rows.length} 件）
        </h2>
        <dl class="totals" data-testid="batch-totals">
          <div>
            <dt>売上の合計</dt>
            <dd>{formatYen(t.price)}</dd>
          </div>
          <div>
            <dt>手数料</dt>
            <dd>{formatYen(t.fee)}</dd>
          </div>
          <div>
            <dt>送料</dt>
            <dd>{formatYen(t.ship)}</dd>
          </div>
          <div>
            <dt>手取り</dt>
            <dd>{formatYen(t.payout)}</dd>
          </div>
          <div>
            <dt>利益</dt>
            <dd class={t.profit < 0 ? 'neg' : 'pos'} data-testid="batch-profit">
              {formatYen(t.profit)}
            </dd>
          </div>
          <div>
            <dt>利益率</dt>
            <dd>{formatPermille(t.marginPermille)}</dd>
          </div>
          {t.losses > 0 && (
            <div>
              <dt>赤字の商品</dt>
              <dd class="neg">{t.losses} 件</dd>
            </div>
          )}
        </dl>
        <div class="table-wrap">
          <table class="tbl batch-tbl">
            <caption class="sr-only">商品ごとの計算（送料は出品者負担として計算）</caption>
            <thead>
              <tr>
                <th scope="col">商品名</th>
                <th scope="col">出品先</th>
                <th scope="col">販売価格</th>
                <th scope="col">仕入れ値</th>
                <th scope="col">送料</th>
                <th scope="col">経費</th>
                <th scope="col">手取り</th>
                <th scope="col">利益</th>
                <th scope="col">
                  <span class="sr-only">操作</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const r = calcRow(row, platforms);
                const n = `${i + 1} 行目の`;
                return (
                  <tr key={row.id} class={r?.isLoss ? 'loss-row' : ''}>
                    <td>
                      <input type="text" class="cell-name" aria-label={`${n}商品名`} value={row.name} maxLength={60} onInput={(e) => update(row.id, { name: (e.currentTarget as HTMLInputElement).value })} />
                    </td>
                    <td>
                      <select aria-label={`${n}出品先`} value={row.pf} onChange={(e) => update(row.id, { pf: (e.currentTarget as HTMLSelectElement).value as PlatformId })}>
                        {platforms.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <NumCell label={`${n}販売価格`} value={row.price} onChange={(x) => update(row.id, { price: x })} />
                    </td>
                    <td>
                      <NumCell label={`${n}仕入れ値`} value={row.cost} onChange={(x) => update(row.id, { cost: x })} />
                    </td>
                    <td>
                      <NumCell label={`${n}送料`} value={row.ship} onChange={(x) => update(row.id, { ship: x })} />
                    </td>
                    <td>
                      <NumCell label={`${n}経費`} value={row.other} onChange={(x) => update(row.id, { other: x })} />
                    </td>
                    <td class="num">{r ? formatYen(r.payout) : '—'}</td>
                    <td class={`num ${r?.isLoss ? 'neg' : 'pos'}`} data-testid="row-profit">
                      {r ? formatYen(r.profit) : '—'}
                    </td>
                    <td class="row-actions">
                      <button type="button" class="icon-btn" aria-label={`${n}商品を複製`} onClick={() => setRows([...rows.slice(0, i + 1), { ...row, id: newId() }, ...rows.slice(i + 1)].slice(0, BATCH_MAX))}>
                        ⧉
                      </button>
                      <button type="button" class="icon-btn" aria-label={`${n}商品を削除`} onClick={() => setRows(rows.filter((x) => x.id !== row.id))}>
                        ×
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <p class="muted">「行を追加」か、下の欄に表計算ソフトからコピーした表を貼り付けてください。</p>}
        <div class="form-actions">
          <button type="button" class="btn" onClick={add}>
            ＋ 行を追加
          </button>
          <button type="button" class="btn ghost" disabled={!rows.length} onClick={() => download(csvFileName('batch', new Date()), batchToCsv(rows, platforms))}>
            CSV で保存
          </button>
          {rows.length > 0 && <ConfirmButton label="表を空にする" confirmLabel={`${rows.length} 件を消しますか？`} onConfirm={() => setRows([])} />}
        </div>
      </section>
      <section class="card" aria-labelledby="paste-h">
        <h2 id="paste-h" class="card-h">
          貼り付けてまとめて入力
        </h2>
        <label for="batch-paste" class="block-label">
          1 行に「商品名・販売価格・仕入れ値・送料・その他経費」（タブ区切りかカンマ区切り。後ろの 3 つは省略可。出品先名の列があれば使います）
        </label>
        <textarea id="batch-paste" rows={4} value={paste} placeholder={'ワンピース\t3000\t1000\t210\n文庫本 3 冊\t800\t300\t175'} onInput={(e) => setPaste((e.currentTarget as HTMLTextAreaElement).value)} />
        <div class="form-actions">
          <button type="button" class="btn" disabled={!paste.trim()} onClick={importText}>
            取り込む
          </button>
        </div>
      </section>
    </div>
  );
}

/* ───────── 計算履歴 ───────── */

export function HistoryView(props: { list: HistoryEntry[]; setList: (l: HistoryEntry[]) => void; platforms: PlatformConfig[]; restore: (e: HistoryEntry) => void }) {
  const { list, platforms } = props;
  const [q, setQ] = useState('');
  const nameOf = (id: string) => platforms.find((p) => p.id === id)?.name ?? id;
  const shown = q.trim() ? list.filter((e) => e.memo.includes(q.trim()) || nameOf(e.platform).includes(q.trim())) : list;
  const sum = shown.reduce((a, e) => a + e.profit, 0);
  return (
    <section class="card" aria-labelledby="hist-h">
      <h2 id="hist-h" class="card-h">
        計算履歴（{list.length} 件）
      </h2>
      {list.length === 0 ? (
        <p class="muted">「計算」タブの「履歴に保存」で、計算結果をこの端末に残せます。</p>
      ) : (
        <>
          <div class="field">
            <label for="hist-q">メモ・出品先でしぼりこむ</label>
            <input id="hist-q" type="search" value={q} onInput={(e) => setQ((e.currentTarget as HTMLInputElement).value)} />
          </div>
          <p class="small muted">
            表示中 {shown.length} 件・利益の合計 <strong class={sum < 0 ? 'neg' : 'pos'}>{formatYen(sum)}</strong>
          </p>
          <ul class="hist-list" data-testid="history">
            {shown.map((e) => (
              <li key={e.id} class="hist-item">
                <div class="hist-main">
                  <strong>{e.memo || '（メモなし）'}</strong>
                  <span class="muted small">
                    {jpDateTime(e.savedAt)}・{nameOf(e.platform)}・{e.shipName}
                  </span>
                  <span class="small">
                    販売 {formatYen(e.price)} → 手取り {formatYen(e.payout)}・利益 <span class={e.profit < 0 ? 'neg' : 'pos'}>{formatYen(e.profit)}</span>（{formatPermille(e.marginPermille)}）
                  </span>
                </div>
                <div class="hist-actions">
                  <button type="button" class="chip" aria-label={`${e.memo || '履歴'}を計算に戻す`} onClick={() => props.restore(e)}>
                    計算に戻す
                  </button>
                  <button type="button" class="icon-btn" aria-label={`${e.memo || '履歴'}を削除`} onClick={() => props.setList(list.filter((x) => x.id !== e.id))}>
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div class="form-actions">
            <button type="button" class="btn ghost" onClick={() => download(csvFileName('history', new Date()), historyToCsv(shown, platforms))}>
              CSV で保存
            </button>
            <ConfirmButton label="履歴をすべて消す" confirmLabel={`${list.length} 件を消しますか？`} onConfirm={() => props.setList([])} />
          </div>
        </>
      )}
    </section>
  );
}

/* ───────── 設定 ───────── */

const ROUND_LABEL: Record<Rounding, string> = { floor: '切り捨て', round: '四捨五入', ceil: '切り上げ' };

export function SettingsView(props: {
  settings: Settings;
  setSettings: (s: Settings) => void;
  platforms: PlatformConfig[];
  shipping: ShippingMethod[];
  theme: string;
  setTheme: (t: string) => void;
  clearAll: () => void;
}) {
  const { settings, setSettings, platforms, shipping } = props;
  const set = (patch: Partial<Settings>) => setSettings({ ...settings, ...patch });
  const [shipPf, setShipPf] = useState<PlatformId>(settings.defaultPf);
  return (
    <div class="stack">
      <section class="card" aria-labelledby="set-fee-h">
        <h2 id="set-fee-h" class="card-h">
          販売手数料
        </h2>
        <p class="hint">初期値は {DEFAULTS_AS_OF_LABEL}時点のものです。各サービスの公式ページで確認してから変えてください。</p>
        <div class="table-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th scope="col">出品先</th>
                <th scope="col">料率</th>
                <th scope="col">1 円未満</th>
                <th scope="col">公式</th>
              </tr>
            </thead>
            <tbody>
              {platforms.map((p) => {
                const def = DEFAULT_PLATFORMS.find((d) => d.id === p.id)!;
                const choices = p.id === 'rakuma' ? RAKUMA_RATE_CHOICES : [...new Set([def.feePermille, p.feePermille, 30, 50, 80, 100, 120])].sort((a, b) => a - b);
                return (
                  <tr key={p.id}>
                    <th scope="row">{p.name}</th>
                    <td>
                      <select aria-label={`${p.name}の料率`} value={String(p.feePermille)} onChange={(e) => set({ fees: { ...settings.fees, [p.id]: Number((e.currentTarget as HTMLSelectElement).value) } })}>
                        {choices.map((c) => (
                          <option key={c} value={String(c)}>
                            {formatPermille(c)}
                            {c === def.feePermille ? '（初期値）' : ''}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select aria-label={`${p.name}の 1 円未満の扱い`} value={p.rounding} onChange={(e) => set({ rounding: { ...settings.rounding, [p.id]: (e.currentTarget as HTMLSelectElement).value as Rounding } })}>
                        {(['floor', 'round', 'ceil'] as Rounding[]).map((r) => (
                          <option key={r} value={r}>
                            {ROUND_LABEL[r]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <a href={OFFICIAL_LINKS[p.id].fee} target="_blank" rel="noopener noreferrer">
                        公式サイト<span class="sr-only">（{p.name}・新しいタブ）</span>
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div class="field">
          <label for="def-pf">最初に選ぶ出品先</label>
          <select id="def-pf" value={settings.defaultPf} onChange={(e) => set({ defaultPf: (e.currentTarget as HTMLSelectElement).value as PlatformId })}>
            {platforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section class="card" aria-labelledby="set-ship-h">
        <h2 id="set-ship-h" class="card-h">
          送料
        </h2>
        <p class="hint">
          <Unverified /> の金額は {DEFAULTS_AS_OF_LABEL}時点の初期値で、公式で再確認できていません。正しい金額に直すと印が外れ、この端末で次からその金額を使います。
        </p>
        <fieldset class="seg seg-sm">
          <legend>サービス</legend>
          <div class="seg-row">
            {platforms.map((p) => (
              <label class="seg-item" key={p.id}>
                <input type="radio" name="set-ship-pf" checked={shipPf === p.id} onChange={() => setShipPf(p.id)} />
                <span>{p.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div class="table-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th scope="col">配送方法</th>
                <th scope="col">送料</th>
                <th scope="col">
                  <span class="sr-only">操作</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shipping
                .filter((s) => s.platform === shipPf)
                .map((s) => {
                  const def = DEFAULT_SHIPPING.find((d) => d.id === s.id)!;
                  const edited = settings.ship[s.id] !== undefined;
                  return (
                    <tr key={s.id}>
                      <th scope="row">
                        {s.name}
                        <small class="muted block">{s.service}</small>
                      </th>
                      <td>
                        <span class="cell-money">
                          ¥
                          <NumCell label={`${s.name}（${s.service}）の送料`} value={s.amount} onChange={(x) => set({ ship: { ...settings.ship, [s.id]: x } })} />
                        </span>
                        {s.unverified ? <Unverified /> : <span class="badge badge-ok">確認済み</span>}
                      </td>
                      <td>
                        {edited && (
                          <button
                            type="button"
                            class="chip"
                            aria-label={`${s.name}を初期値（${formatYen(def.amount)}）に戻す`}
                            onClick={() => {
                              const next = { ...settings.ship };
                              delete next[s.id];
                              set({ ship: next });
                            }}
                          >
                            初期値に戻す
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        <p class="small">
          <a href={OFFICIAL_LINKS[shipPf].ship} target="_blank" rel="noopener noreferrer">
            {platforms.find((p) => p.id === shipPf)!.name}の公式サイトで送料を確認する<span class="sr-only">（新しいタブ）</span>
          </a>
        </p>
      </section>

      <section class="card" aria-labelledby="set-view-h">
        <h2 id="set-view-h" class="card-h">
          表示とデータ
        </h2>
        <div class="field">
          <label for="theme">画面の明るさ</label>
          <select id="theme" value={props.theme} onChange={(e) => props.setTheme((e.currentTarget as HTMLSelectElement).value)}>
            <option value="">端末の設定に合わせる</option>
            <option value="light">ライト</option>
            <option value="dark">ダーク</option>
          </select>
        </div>
        <p class="hint">履歴・まとめて計算の表・設定は、この端末のブラウザにだけ保存されています（外部には送信しません）。</p>
        <div class="form-actions">
          <button type="button" class="btn ghost" onClick={() => setSettings({ ...settings, fees: {}, rounding: {}, ship: {} })}>
            料率・送料を初期値に戻す
          </button>
          <ConfirmButton label="この端末のデータをすべて消す" confirmLabel="履歴・表・設定を消しますか？" onConfirm={props.clearAll} />
        </div>
      </section>
    </div>
  );
}
