import { useMemo, useState } from 'preact/hooks';
import { DIGITS_OPTIONS, formatQ, normalizeInput, readInput, type Digits } from '../core/format.ts';
import { type Q, add, div, mul, q, sub, toDecimalString, trunc } from '../core/rational.ts';
import { SUGGESTED_FAVS, favLabel, sameFav, type Fav } from '../core/state.ts';
import { CATEGORIES, INCH, categoryById, convert, rate, toBase, unitById, type Category, type Unit } from '../core/units.ts';
import type { Ctx } from './ctx.ts';
import { ExactMark, NumField, copyText } from './ui.tsx';

const unitLabel = (u: Unit) => (u.name === u.sym ? u.name : `${u.name}（${u.sym}）`);

/** 長さ（m）をフィート・インチの表記に */
export function feetInches(m: Q): string {
  const inches = div(m, INCH);
  const neg = inches.n < 0n;
  const abs = neg ? q(-inches.n, inches.d) : inches;
  const ft = trunc(div(abs, q(12n)));
  const rest = sub(abs, q(ft * 12n));
  const rs = toDecimalString(rest, 2).replace(/\.?0+$/, '');
  return `${neg ? '−' : ''}${ft}′ ${rs}″`;
}

export function ConvertView({ ctx }: { ctx: Ctx }) {
  const { conv } = ctx.state;
  const cat = categoryById(conv.c) ?? CATEGORIES[0];
  const fu = unitById(cat, conv.f) ?? cat.units[0];
  const tu = unitById(cat, conv.t) ?? cat.units[1];
  const src = conv.side === 'a' ? fu : tu;
  const dst = conv.side === 'a' ? tu : fu;
  const r = readInput(conv.x);
  let out: Q | null = null;
  let convErr = '';
  if (r.ok) {
    try {
      out = convert(r.value, src, dst);
    } catch {
      convErr = '0 は換算できません（L/100km の 0 は「走れない」意味になります）';
    }
  }
  const outF = out ? formatQ(out, ctx.fmt) : null;
  const aVal = conv.side === 'a' ? conv.x : (outF?.text ?? '');
  const bVal = conv.side === 'b' ? conv.x : (outF?.text ?? '');
  const aQ = conv.side === 'a' ? (r.ok ? r.value : null) : out;
  const bQ = conv.side === 'b' ? (r.ok ? r.value : null) : out;
  const fav: Fav = { c: cat.id, f: fu.id, t: tu.id };
  const isFav = ctx.favs.some((x) => sameFav(x, fav));
  const [keypad, setKeypad] = useState(false);

  const setCat = (c: Category) => {
    const keep = readInput(conv.x).ok ? conv.x : '1';
    ctx.patch('conv', { c: c.id, f: c.from, t: c.to, side: 'a', x: keep });
  };
  const swap = () => ctx.patch('conv', { f: tu.id, t: fu.id, side: 'a', x: conv.side === 'a' ? conv.x : (outF?.plain ?? conv.x) });
  const sentence = aQ && bQ ? `${formatQ(aQ, ctx.fmt).text} ${fu.sym} ${outF?.exact ? '=' : '≈'} ${formatQ(bQ, ctx.fmt).text} ${tu.sym}` : '';
  const copyResult = async () => {
    if (!sentence) return;
    const ok = await copyText(sentence);
    ctx.toast(ok ? `コピーしました: ${sentence}` : 'コピーできませんでした');
  };

  const baseVal = r.ok && !convErr ? (() => {
    try {
      return toBase(r.value, src);
    } catch {
      return null;
    }
  })() : null;

  return (
    <div class="convert">
      <FavStrip ctx={ctx} />
      <fieldset class="cats">
        <legend class="sr-only">分類</legend>
        <div class="cat-items">
          {CATEGORIES.map((c) => (
            <label key={c.id} class={c.id === cat.id ? 'on' : undefined}>
              <input type="radio" name="cat" value={c.id} checked={c.id === cat.id} onChange={() => setCat(c)} />
              <span>{c.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <UnitSearch ctx={ctx} />

      <div class="pair" data-testid="pair">
        <div class="side">
          <NumField
            id="conv-a"
            testId="conv-a"
            head={<UnitSelect id="unit-a" label="左の単位" cat={cat} value={fu.id} onChange={(id) => ctx.patch('conv', { f: id })} />}
            label={`${fu.name}の値`}
            labelHidden
            value={aVal}
            computed={conv.side !== 'a'}
            fmt={ctx.fmt}
            suffix={fu.sym}
            big
            onInput={(v) => ctx.patch('conv', { side: 'a', x: v })}
          />
        </div>
        <button type="button" class="swap" onClick={swap} aria-label="左右の単位を入れかえる（S）" title="左右の単位を入れかえる（S）">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
        <div class="side">
          <NumField
            id="conv-b"
            testId="conv-b"
            head={<UnitSelect id="unit-b" label="右の単位" cat={cat} value={tu.id} onChange={(id) => ctx.patch('conv', { t: id })} />}
            label={`${tu.name}の値`}
            labelHidden
            value={bVal}
            computed={conv.side !== 'b'}
            fmt={ctx.fmt}
            suffix={tu.sym}
            big
            onInput={(v) => ctx.patch('conv', { side: 'b', x: v })}
          />
        </div>
      </div>

      {convErr && (
        <p class="notice warn" role="alert">
          {convErr}
        </p>
      )}

      <div class="result-card" aria-live="polite" data-testid="result">
        {sentence ? (
          <p class="sentence">
            <span class="s-a">
              {formatQ(aQ!, ctx.fmt).text} <small>{fu.name}</small>
            </span>
            <ExactMark exact={!!outF?.exact} />
            <span class="s-b">
              {formatQ(bQ!, ctx.fmt).text} <small>{tu.name}</small>
            </span>
          </p>
        ) : (
          <p class="sentence muted">どちらかの欄に数値を入れると、反対の欄に換算が出ます。</p>
        )}
        {out && !outF?.exact && out.d <= 100000n && out.d > 1n && (
          <p class="frac">
            分数で: {conv.side === 'a' ? 'B' : 'A'} = {out.n.toString()}/{out.d.toString()}
          </p>
        )}
        {cat.id === 'length' && baseVal && <p class="frac">フィート・インチで: {feetInches(baseVal)}</p>}
        <RateLine cat={cat} fu={fu} tu={tu} ctx={ctx} />
        <div class="card-actions">
          <button type="button" class={`btn ghost fav-btn${isFav ? ' on' : ''}`} aria-pressed={isFav} onClick={() => ctx.toggleFav(fav)}>
            <span aria-hidden="true">{isFav ? '★' : '☆'}</span> お気に入り
          </button>
          <button type="button" class="btn ghost" onClick={copyResult} disabled={!sentence}>
            結果をコピー
          </button>
          <button type="button" class="btn ghost" onClick={ctx.copyUrl}>
            URL をコピー
          </button>
          <button type="button" class="btn ghost" aria-expanded={keypad} onClick={() => setKeypad(!keypad)}>
            電卓
          </button>
          <button
            type="button"
            class="btn ghost"
            onClick={() => {
              ctx.patch('table', { c: cat.id, f: fu.id, t: tu.id });
              ctx.go('table');
            }}
          >
            換算表へ
          </button>
        </div>
        <DigitsSelect ctx={ctx} id="digits-inline" />
      </div>

      {keypad && <Keypad value={conv.x} onChange={(x) => ctx.patch('conv', { x })} />}

      {cat.id === 'length' && <FeetInchBox ctx={ctx} />}

      <AllUnits cat={cat} src={src} value={r.ok && !convErr ? r.value : null} ctx={ctx} current={dst.id} />
      {cat.note && <p class="cat-note">{cat.note}</p>}
    </div>
  );
}

function UnitSelect(props: { id: string; label: string; cat: Category; value: string; onChange: (id: string) => void }) {
  return (
    <span class="unit-select">
      <select id={props.id} aria-label={props.label} value={props.value} onChange={(e) => props.onChange((e.currentTarget as HTMLSelectElement).value)}>
        {props.cat.units.map((u) => (
          <option key={u.id} value={u.id}>
            {unitLabel(u)}
          </option>
        ))}
      </select>
    </span>
  );
}

function RateLine({ cat, fu, tu, ctx }: { cat: Category; fu: Unit; tu: Unit; ctx: Ctx }) {
  if (fu.id === tu.id) return null;
  if (cat.id === 'temp' || cat.id === 'fuel') {
    const defs = [fu.def, tu.def].filter(Boolean);
    return defs.length ? <p class="rate">{defs.join(' ／ ')}</p> : null;
  }
  const r1 = formatQ(rate(fu, tu), ctx.fmt);
  const r2 = formatQ(rate(tu, fu), ctx.fmt);
  return (
    <div class="rate">
      <p>
        1 {fu.sym} {r1.exact ? '=' : '≈'} {r1.text} {tu.sym} ／ 1 {tu.sym} {r2.exact ? '=' : '≈'} {r2.text} {fu.sym}
      </p>
      {(fu.def || tu.def) && <p class="def">{[fu.def, tu.def].filter(Boolean).join(' ／ ')}</p>}
    </div>
  );
}

export function DigitsSelect({ ctx, id }: { ctx: Ctx; id: string }) {
  return (
    <p class="digits">
      <label for={id}>表示桁</label>
      <select id={id} value={ctx.settings.digits} onChange={(e) => ctx.setSettings({ ...ctx.settings, digits: (e.currentTarget as HTMLSelectElement).value as Digits })}>
        {DIGITS_OPTIONS.map((o) => (
          <option key={o.v} value={o.v}>
            {o.label}
          </option>
        ))}
      </select>
    </p>
  );
}

function FavStrip({ ctx }: { ctx: Ctx }) {
  const list = ctx.favs.length ? ctx.favs : SUGGESTED_FAVS;
  const { conv } = ctx.state;
  return (
    <nav class="fav-strip" aria-label={ctx.favs.length ? 'お気に入りの換算' : 'よく使う換算'}>
      <p class="fav-h">{ctx.favs.length ? '★ お気に入り' : 'よく使う換算'}</p>
      <ul>
        {list.map((f) => {
          const on = conv.c === f.c && conv.f === f.f && conv.t === f.t;
          return (
            <li key={`${f.c}-${f.f}-${f.t}`}>
              <button type="button" class={`chip${on ? ' on' : ''}`} aria-current={on ? 'true' : undefined} onClick={() => ctx.patch('conv', { c: f.c, f: f.f, t: f.t, side: 'a', x: readInput(conv.x).ok ? (conv.side === 'a' ? conv.x : '1') : '1' })}>
                {favLabel(f)}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function UnitSearch({ ctx }: { ctx: Ctx }) {
  const [qs, setQs] = useState('');
  const hits = useMemo(() => {
    const s = normalizeInput(qs).toLowerCase().replace(/\s+/g, '');
    if (!s) return [];
    const out: { c: Category; u: Unit }[] = [];
    for (const c of CATEGORIES)
      for (const u of c.units) {
        const hay = `${u.name}${u.sym}${u.id}${u.alias ?? ''}${c.name}`.toLowerCase().replace(/\s+/g, '');
        if (hay.includes(s)) out.push({ c, u });
      }
    return out.slice(0, 10);
  }, [qs]);
  const pick = (c: Category, u: Unit) => {
    const t = u.id === c.to ? c.from : c.to;
    ctx.patch('conv', { c: c.id, f: u.id, t, side: 'a', x: readInput(ctx.state.conv.x).ok && ctx.state.conv.side === 'a' ? ctx.state.conv.x : '1' });
    setQs('');
    requestAnimationFrame(() => (document.getElementById('conv-a') as HTMLInputElement | null)?.focus());
  };
  return (
    <div class="usearch">
      <label for="unit-search" class="sr-only">
        単位を探す
      </label>
      <input id="unit-search" type="search" placeholder="単位を探す（例: 坪、ポンド、mph、合）" value={qs} autoComplete="off" onInput={(e) => setQs((e.currentTarget as HTMLInputElement).value)} />
      {qs.trim() && (
        <ul class="usearch-hits" aria-label="見つかった単位">
          {hits.length === 0 && <li class="muted">見つかりませんでした</li>}
          {hits.map(({ c, u }) => (
            <li key={`${c.id}-${u.id}`}>
              <button type="button" class="chip" onClick={() => pick(c, u)}>
                {unitLabel(u)} <small>{c.name}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AllUnits({ cat, src, value, ctx, current }: { cat: Category; src: Unit; value: Q | null; ctx: Ctx; current: string }) {
  return (
    <section class="all-units" aria-labelledby="all-h">
      <h2 id="all-h">すべての単位で</h2>
      {value ? (
        <div class="table-wrap" role="region" aria-labelledby="all-h" tabindex={0}>
          <table class="units-table" data-testid="all-units">
            <tbody>
              {cat.units.map((u) => {
                let v: Q | null = null;
                try {
                  v = convert(value, src, u);
                } catch {
                  v = null;
                }
                const f = v ? formatQ(v, ctx.fmt) : null;
                return (
                  <tr key={u.id} class={u.id === current ? 'cur' : undefined}>
                    <th scope="row">{unitLabel(u)}</th>
                    <td class="num">
                      {f ? (
                        <>
                          {!f.exact && <span class="approx-sign">≈ </span>}
                          {f.text}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td class="act">
                      {u.id !== src.id && (
                        <button type="button" class="mini" onClick={() => ctx.patch('conv', ctx.state.conv.side === 'a' ? { t: u.id } : { f: u.id })} aria-label={`選ぶ（${u.name}を結果の単位にする）`}>
                          選ぶ
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p class="muted">数値を入れると、{cat.name}のすべての単位での値を一覧にします。</p>
      )}
    </section>
  );
}

function FeetInchBox({ ctx }: { ctx: Ctx }) {
  const [ft, setFt] = useState('5');
  const [inch, setInch] = useState('10');
  const rf = readInput(ft || '0');
  const ri = readInput(inch || '0');
  const cm = rf.ok && ri.ok ? mul(add(mul(q(12n), rf.value), ri.value), q('2.54')) : null;
  return (
    <section class="ftin" aria-labelledby="ftin-h">
      <h2 id="ftin-h">フィート・インチ（身長など）→ cm</h2>
      <div class="ftin-row">
        <NumField id="ftin-ft" label="フィート" value={ft} onInput={setFt} suffix="ft" fmt={ctx.fmt} />
        <NumField id="ftin-in" label="インチ" value={inch} onInput={setInch} suffix="in" fmt={ctx.fmt} />
        <p class="ftin-out" aria-live="polite" data-testid="ftin-out">
          {cm ? (
            <>
              {ft || 0}′ {inch || 0}″ = <strong>{formatQ(cm, ctx.fmt).text} cm</strong>
            </>
          ) : (
            '数値を入れてください'
          )}
        </p>
      </div>
    </section>
  );
}

const KEYS = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '(', ')', '+', '%', '⌫', 'C', '='];
function Keypad({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const press = (k: string) => {
    if (k === 'C') return onChange('');
    if (k === '⌫') return onChange(value.slice(0, -1));
    if (k === '=') {
      const r = readInput(value);
      if (r.ok) onChange(formatQ(r.value, { digits: 'auto', group: false }).plain);
      return;
    }
    onChange(value + k);
  };
  return (
    <div class="keypad" role="group" aria-label="電卓（入力した側の欄に入ります）">
      {KEYS.map((k) => (
        <button key={k} type="button" class={`key${/[÷×−+%()=]/.test(k) ? ' op' : ''}`} onClick={() => press(k)} aria-label={k === '⌫' ? '⌫（1 文字消す）' : k === 'C' ? 'C（すべて消す）' : undefined}>
          {k}
        </button>
      ))}
    </div>
  );
}
