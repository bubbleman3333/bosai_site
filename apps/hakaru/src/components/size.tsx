import { HAT_NOTE, RING_NOTE, SIZE_KINDS, hatConvert, lookup, ringConvert, type HatSystem, type RingSystem, type SizeKind, type SizeTable } from '../core/sizes.ts';
import { sizeSystems, sizeTables } from '../core/state.ts';
import type { Ctx } from './ctx.ts';
import { Notice, Seg } from './ui.tsx';

const DEFAULT_VALUE: Record<SizeKind, string> = { shoe: '26.5', cloth: 'M', ring: '9', hat: '57' };

export function SizeView({ ctx }: { ctx: Ctx }) {
  const { size } = ctx.state;
  const tables = sizeTables(size.k);
  const table = tables.find((t) => t.id === size.g) ?? tables[0];
  const systems = sizeSystems(size.k, table?.id ?? '');
  const sys = systems.find((s) => s.id === size.s) ?? systems[0];

  const setKind = (k: SizeKind) => {
    const t = sizeTables(k)[0];
    const s = sizeSystems(k, t?.id ?? '')[0];
    const z = k === 'cloth' ? (t ? t.rows[2][0] : '') : DEFAULT_VALUE[k];
    ctx.patch('size', { k, g: t?.id ?? '', s: s.id, z });
  };
  const setTable = (g: string) => {
    const t = tables.find((x) => x.id === g)!;
    const s = t.columns.some((c) => c.id === sys.id) ? sys.id : t.columns[0].id;
    ctx.patch('size', { g, s, z: '' });
  };
  // 表記を変えたら、いま合っている行のその表記に入れかえる（同じサイズのまま）
  const setSys = (s: string) => {
    let z = '';
    if (table) {
      const l = lookup(table, sys.id, size.z);
      if (l.status === 'exact' || l.status === 'nearest') z = table.rows[l.row][table.columns.findIndex((c) => c.id === s)];
    }
    ctx.patch('size', { s, z });
  };
  const options = table ? table.rows.map((r) => r[table.columns.findIndex((c) => c.id === sys.id)]) : [];

  return (
    <div class="size">
      <Seg name="kind" legend="種類" value={size.k} options={SIZE_KINDS} onChange={setKind} />
      {tables.length > 1 && <Seg name="gender" legend="区分" value={table.id} options={tables} onChange={setTable} />}
      <div class="size-in">
        <p class="field">
          <label for="size-sys">もとの表記</label>
          <select id="size-sys" value={sys.id} onChange={(e) => setSys((e.currentTarget as HTMLSelectElement).value)}>
            {systems.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </p>
        <div class="field big">
          <label for="size-val">サイズ（{sys.name}）</label>
          <div class="input-row">
            <input id="size-val" type="text" list={options.length ? 'size-opts' : undefined} autoComplete="off" value={size.z} onInput={(e) => ctx.patch('size', { z: (e.currentTarget as HTMLInputElement).value })} />
          </div>
          {options.length > 0 && (
            <datalist id="size-opts">
              {options.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          )}
          {options.length > 0 && (
            <div class="quick-picks" role="group" aria-label="表のサイズから選ぶ">
              {options.map((o) => (
                <button key={o} type="button" class={`chip small${o === size.z ? ' on' : ''}`} onClick={() => ctx.patch('size', { z: o })}>
                  {o}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {table ? <TableResult table={table} col={sys.id} value={size.z} /> : size.k === 'ring' ? <RingResult sys={sys.id as RingSystem} value={size.z} /> : <HatResult sys={sys.id as HatSystem} value={size.z} />}
    </div>
  );
}

const outMsg = (below: boolean, min: string, max: string, unit = '') => `表の範囲外です（${below ? '小さすぎます' : '大きすぎます'}）。この表は ${min}〜${max}${unit} の範囲です。`;

function TableResult({ table, col, value }: { table: SizeTable; col: string; value: string }) {
  const l = lookup(table, col, value);
  const ci = table.columns.findIndex((c) => c.id === col);
  const unit = table.columns[ci].unit ?? '';
  const row = l.status === 'exact' || l.status === 'nearest' ? l.row : -1;
  return (
    <>
      <div class="result-card" aria-live="polite" data-testid="size-result">
        {l.status === 'empty' && <p class="muted">サイズを入れるか、下のボタンから選んでください。</p>}
        {l.status === 'invalid' && (
          <Notice kind="warn" testId="size-out">
            表にない書き方です。下の候補から選んでください。
          </Notice>
        )}
        {(l.status === 'below' || l.status === 'above') && (
          <Notice kind="warn" testId="size-out">
            {outMsg(l.status === 'below', l.min, l.max, unit ? ` ${unit}` : '')}
          </Notice>
        )}
        {row >= 0 && (
          <>
            {l.status === 'nearest' && <p class="near">表にないサイズなので、いちばん近い {table.rows[row][ci]}{unit ? ` ${unit}` : ''} の行を表示しています。</p>}
            <dl class="size-grid">
              {table.columns.map((c, i) => (
                <div key={c.id} class={i === ci ? 'src' : undefined} data-col={c.id}>
                  <dt>{c.name}</dt>
                  <dd>{table.rows[row][i]}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        <p class="src-note">
          <strong>目安</strong>です。{table.note}
        </p>
      </div>
      <section class="seo-like" aria-labelledby="size-table-h">
        <h2 id="size-table-h">{table.name}のサイズ表</h2>
        <div class="table-wrap" role="region" aria-labelledby="size-table-h" tabindex={0}>
          <table class="data-table">
            <thead>
              <tr>
                {table.columns.map((c) => (
                  <th key={c.id} scope="col">
                    {c.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} class={i === row ? 'cur' : undefined} aria-current={i === row ? 'true' : undefined}>
                  {r.map((v, j) => (j === 0 ? <th key={j} scope="row">{v}</th> : <td key={j}>{v}</td>))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function RingResult({ sys, value }: { sys: RingSystem; value: string }) {
  const r = ringConvert(sys, value);
  return (
    <>
      <div class="result-card" aria-live="polite" data-testid="size-result">
        {r.status === 'empty' && <p class="muted">サイズを入れてください（例: 9、US は 5、UK は J½、内周は 49）。</p>}
        {r.status === 'invalid' && <Notice kind="warn" testId="size-out">サイズとして読めません。日本は号数、UK は A〜Z の文字（J½ など）で入れてください。</Notice>}
        {(r.status === 'below' || r.status === 'above') && <Notice kind="warn" testId="size-out">{outMsg(r.status === 'below', '日本 1 号（内周 41 mm）', '30 号（内周 70 mm）')}</Notice>}
        {r.status === 'ok' && (
          <dl class="size-grid">
            {[
              ['jp', '日本（号）', r.jp],
              ['us', 'US', r.us],
              ['uk', 'UK', r.uk],
              ['eu', 'EU（ISO）', r.eu],
              ['circ', '内周', `${r.circ.toFixed(1)} mm`],
              ['dia', '内径', `${r.dia.toFixed(2)} mm`],
            ].map(([id, k, v]) => (
              <div key={id} class={id === sys ? 'src' : undefined} data-col={id}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <p class="src-note">
          <strong>目安</strong>です。{RING_NOTE}
        </p>
      </div>
    </>
  );
}

function HatResult({ sys, value }: { sys: HatSystem; value: string }) {
  const r = hatConvert(sys, value);
  return (
    <div class="result-card" aria-live="polite" data-testid="size-result">
      {r.status === 'empty' && <p class="muted">頭まわり（cm）などを入れてください。</p>}
      {r.status === 'invalid' && <Notice kind="warn" testId="size-out">サイズとして読めません（例: 57、7 1/8、M）。</Notice>}
      {(r.status === 'below' || r.status === 'above') && <Notice kind="warn" testId="size-out">{outMsg(r.status === 'below', '頭囲 50', '66 cm')}</Notice>}
      {r.status === 'ok' && (
        <dl class="size-grid">
          {[
            ['cm', '頭囲', `${r.cm.toFixed(1)} cm`],
            ['us', 'US', r.us],
            ['uk', 'UK', r.uk],
            ['jp', '日本', r.jp],
          ].map(([id, k, v]) => (
            <div key={id} class={id === sys ? 'src' : undefined} data-col={id}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <p class="src-note">
        <strong>目安</strong>です。{HAT_NOTE}
      </p>
    </div>
  );
}
