import { useState } from 'preact/hooks';
import { addDays, dayLabel, generateWeek, newSeed, normalizeOpts, rerollDay, type Part } from '../core/menu.ts';
import { CAT_JA, GENRE_JA, MAIN_JA, type GenOpts, type Genre, type MainIng, type Recipe, type Week } from '../core/types.ts';
import { useApp } from './ctx.ts';
import { NumInput, Stepper, copyText, printSheet } from './ui.tsx';

const TIMES = [
  { v: 0, label: '上限なし' },
  { v: 15, label: '15 分以内' },
  { v: 20, label: '20 分以内' },
  { v: 30, label: '30 分以内' },
  { v: 45, label: '45 分以内' },
];
const AVOIDABLE: MainIng[] = ['chicken', 'pork', 'beef', 'ground', 'fish', 'seafood', 'egg', 'tofu'];

/** 献立の条件 */
function OptsForm(props: { opts: GenOpts; start: string; seed: number; onChange: (o: GenOpts, start: string, seed: number) => void }) {
  const { store, set } = useApp();
  const o = props.opts;
  const up = (p: Partial<GenOpts>) => props.onChange(normalizeOpts({ ...o, ...p }), props.start, props.seed);
  const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  return (
    <div class="opts">
      <div class="field-row">
        <Stepper id="opt-days" label="日数" value={o.days} min={1} max={14} unit="日" onChange={(v) => up({ days: v })} />
        <Stepper id="opt-servings" label="人数" value={store.servings} min={1} max={12} unit="人" onChange={(v) => set((s) => ({ ...s, servings: v }))} />
      </div>
      <div class="field-row">
        <div class="field">
          <label for="opt-start">始める日</label>
          <input id="opt-start" type="date" value={props.start} onChange={(e) => props.onChange(o, (e.currentTarget as HTMLInputElement).value || props.start, props.seed)} />
        </div>
        <div class="field">
          <label for="opt-time">主菜の調理時間</label>
          <select id="opt-time" data-testid="opt-time" value={o.maxTime} onChange={(e) => up({ maxTime: Number((e.currentTarget as HTMLSelectElement).value) })}>
            {TIMES.map((t) => (
              <option value={t.v} key={t.v}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div class="checks">
        <label class="check">
          <input type="checkbox" checked={o.balance} onChange={(e) => up({ balance: (e.currentTarget as HTMLInputElement).checked })} />
          和洋中のバランスをとる
        </label>
        <label class="check">
          <input type="checkbox" data-testid="opt-tsukurioki" checked={o.tsukurioki} onChange={(e) => up({ tsukurioki: (e.currentTarget as HTMLInputElement).checked })} />
          副菜は作り置き（2〜3 日続けて食べる）
        </label>
        <label class="check">
          <input type="checkbox" checked={o.soup} onChange={(e) => up({ soup: (e.currentTarget as HTMLInputElement).checked })} />
          汁物もつける
        </label>
      </div>
      <fieldset class="chips">
        <legend>ジャンル（選ばなければすべて）</legend>
        {(['wa', 'yo', 'chu'] as Genre[]).map((g) => (
          <label class="chip" key={g}>
            <input type="checkbox" checked={o.genres.includes(g)} onChange={() => up({ genres: toggle(o.genres, g) })} />
            {GENRE_JA[g]}
          </label>
        ))}
      </fieldset>
      <fieldset class="chips">
        <legend>使わない主材料（苦手・アレルギーなど）</legend>
        {AVOIDABLE.map((m) => (
          <label class="chip" key={m}>
            <input type="checkbox" checked={o.avoid.includes(m)} onChange={() => up({ avoid: toggle(o.avoid, m) })} />
            {MAIN_JA[m]}
          </label>
        ))}
      </fieldset>
      <p class="note small">主材料での除外は料理の中心になる材料だけです。アレルギーのある方は、材料をひとつずつ確かめてください。</p>
      <div class="field">
        <label for="opt-seed">献立番号（同じ番号・条件なら同じ献立になります）</label>
        <NumInput id="opt-seed" testid="opt-seed" min={1} max={99999} value={props.seed} onChange={(v) => props.onChange(o, props.start, v)} />
      </div>
    </div>
  );
}

function Dish(props: { label: string; r: Recipe | undefined; onReroll: () => void; cont?: boolean; testid: string }) {
  const { openRecipe } = useApp();
  if (!props.r) return null;
  return (
    <div class={`dish dish-${props.r.cat}`} data-testid={props.testid}>
      <span class="dish-cat">{props.label}</span>
      <button type="button" class="dish-title" onClick={() => openRecipe(props.r!.id)}>
        {props.r.title}
        {props.cont && <span class="badge">作り置き</span>}
      </button>
      <span class="dish-meta">
        {GENRE_JA[props.r.genre]}・{props.r.time}分
      </span>
      <button type="button" class="icon-btn small" aria-label={`${props.label}（${props.r.title}）を入れ替える`} onClick={props.onReroll}>
        ↻
      </button>
    </div>
  );
}

export function weekText(week: Week, byId: Map<string, Recipe>): string {
  return [
    '1週間の献立',
    ...week.days.map((d, i) => {
      const names = [d.main, d.side, d.soup].map((id) => (id ? byId.get(id)?.title : '')).filter(Boolean);
      return `${dayLabel(addDays(week.start, i))} ${names.join('／')}`;
    }),
  ].join('\n');
}

export function MenuView() {
  const { store, set, recipes, byId, notify, go, today, appsRoot } = useApp();
  const week = store.week;
  const [draft, setDraft] = useState<{ opts: GenOpts; start: string; seed: number }>(() => ({ opts: week?.opts ?? normalizeOpts({}), start: week?.start ?? today, seed: week?.seed ?? newSeed() }));
  const [open, setOpen] = useState(!week);

  const make = (seed: number) => {
    const r = generateWeek(recipes, draft.opts, seed, draft.start);
    if (r.empty) {
      notify('条件に合う主菜がありません。調理時間やジャンルの条件をゆるめてください');
      return;
    }
    setDraft((d) => ({ ...d, seed }));
    set((s) => ({ ...s, week: r.week, checked: [] }));
    setOpen(false);
    notify(r.relaxed ? `献立番号 ${seed} で作りました（候補が少ないため、一部の条件をゆるめています）` : `献立番号 ${seed} で ${r.week.days.length} 日分を作りました`);
  };
  const reroll = (i: number, part: Part) => {
    if (!week) return;
    const prev = week;
    const next = rerollDay(recipes, week, i, part);
    if (!next) {
      notify('条件に合うほかの候補がありません');
      return;
    }
    set((s) => ({ ...s, week: next }));
    notify(`${dayLabel(addDays(week.start, i))}を入れ替えました`, () => set((s) => ({ ...s, week: prev })));
  };

  const totalTime = (i: number) => {
    const d = week!.days[i];
    const ts = [d.main, d.side, d.soup].map((id) => (id ? byId.get(id)?.time ?? 0 : 0));
    return Math.max(...ts);
  };

  return (
    <section aria-labelledby="menu-h" class="panel">
      <h2 id="menu-h" class="panel-h">
        1週間の献立
      </h2>
      <details class="opts-box" open={open} onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>条件{week ? `（献立番号 ${week.seed}・${week.opts.days} 日・${store.servings} 人）` : ''}</summary>
        <OptsForm opts={draft.opts} start={draft.start} seed={draft.seed} onChange={(o, start, seed) => setDraft({ opts: o, start, seed })} />
        <div class="actions">
          <button type="button" class="btn" onClick={() => make(draft.seed)}>
            この番号で作る
          </button>
        </div>
      </details>
      <div class="actions main-actions">
        <button type="button" class="btn primary big" data-testid="make-week" onClick={() => make(newSeed())}>
          {week ? '新しい献立を作る' : '1週間の献立を作る'}
        </button>
      </div>
      {week ? (
        <>
          <ol class="week" data-testid="week">
            {week.days.map((d, i) => {
              const date = addDays(week.start, i);
              const cont = week.opts.tsukurioki && i > 0 && week.days[i - 1].side === d.side;
              return (
                <li class={`day ${date === today ? 'is-today' : ''}`} key={i} data-day={i}>
                  <div class="day-head">
                    <span class="day-date">
                      {dayLabel(date)}
                      {date === today && <span class="badge today">今日</span>}
                    </span>
                    <span class="day-time">約 {totalTime(i)} 分</span>
                    <button type="button" class="btn small" data-testid={`reroll-${i}`} onClick={() => reroll(i, 'all')}>
                      この日を入れ替え
                    </button>
                  </div>
                  <Dish label={CAT_JA.main} r={byId.get(d.main)} onReroll={() => reroll(i, 'main')} testid={`main-${i}`} />
                  <Dish label={CAT_JA.side} r={byId.get(d.side)} onReroll={() => reroll(i, 'side')} cont={cont} testid={`side-${i}`} />
                  {d.soup && <Dish label={CAT_JA.soup} r={byId.get(d.soup)} onReroll={() => reroll(i, 'soup')} testid={`soup-${i}`} />}
                </li>
              );
            })}
          </ol>
          <div class="actions">
            <button type="button" class="btn primary" data-testid="to-shop" onClick={() => go('shop')}>
              🛒 買い物リストを見る
            </button>
            <button type="button" class="btn" data-testid="print-week" onClick={() => printSheet('week')}>
              🖨 献立表を印刷（A4）
            </button>
            <button type="button" class="btn" onClick={async () => notify((await copyText(weekText(week, byId))) ? '献立をテキストでコピーしました' : 'コピーできませんでした')}>
              📋 テキストでコピー
            </button>
            <a class="btn" href={`${appsRoot}tokei/`}>
              ⏱ タイマー（Tokei）
            </a>
          </div>
          <p class="note">料理名を押すと、材料（{store.servings} 人分に換算）と作り方が出ます。「↻」でその料理だけ、「この日を入れ替え」でその日の料理をまとめて入れ替えます。ほかの日は変わりません。</p>
        </>
      ) : (
        <p class="empty">条件を選んで「1週間の献立を作る」を押すと、主菜・副菜・汁物の 1 週間の献立ができます。主菜の主材料（鶏・豚・魚など）が前の日と続かないように組みます。</p>
      )}
    </section>
  );
}

/** 印刷用の 1 週間の献立表（A4 縦 1 枚） */
export function PrintWeek() {
  const { store, byId } = useApp();
  const week = store.week;
  if (!week) return null;
  return (
    <div class="print-sheet print-week" data-kind="week" aria-hidden="true">
      <h2>1週間の献立表</h2>
      <p class="print-meta">
        {dayLabel(week.start)} から {week.days.length} 日分・{store.servings} 人分・献立番号 {week.seed}
      </p>
      <table>
        <thead>
          <tr>
            <th>日付</th>
            <th>主菜</th>
            <th>副菜</th>
            <th>汁物</th>
            <th>メモ</th>
          </tr>
        </thead>
        <tbody>
          {week.days.map((d, i) => (
            <tr key={i}>
              <th>{dayLabel(addDays(week.start, i))}</th>
              <td>{byId.get(d.main)?.title}</td>
              <td>{byId.get(d.side)?.title}</td>
              <td>{d.soup ? byId.get(d.soup)?.title : ''}</td>
              <td />
            </tr>
          ))}
        </tbody>
      </table>
      <p class="print-foot">Kondate（こんだて）で作成</p>
    </div>
  );
}
