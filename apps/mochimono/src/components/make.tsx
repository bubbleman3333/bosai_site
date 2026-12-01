import { useMemo } from 'preact/hooks';
import { buildItems, normalizeCond } from '../core/build.ts';
import { mdw } from '../core/dates.ts';
import { SEASONS, type Cond, type List, type MyTemplate, type Template } from '../core/types.ts';
import { TEMPLATES, tplById } from '../data/templates.ts';
import { Stepper } from './ui.tsx';

export type Pick = { tpl: string; cond: Cond | null };

export function MakeView(props: {
  pick: Pick;
  setPick: (p: Pick) => void;
  myTemplates: MyTemplate[];
  current: List | null;
  today: string;
  defaultCondOf: (t: Template) => Cond;
  onCreate: (t: Template, c: Cond) => void;
  onCreateMine: (m: MyTemplate) => void;
  onRebuild: (t: Template, c: Cond) => void;
}) {
  const { pick } = props;
  const tpl = tplById(pick.tpl);
  const mine = pick.tpl.startsWith('my:') ? props.myTemplates.find((m) => `my:${m.id}` === pick.tpl) : undefined;
  const cond = tpl ? (pick.cond ?? props.defaultCondOf(tpl)) : null;
  const items = useMemo(() => (tpl && cond ? buildItems(tpl, cond) : []), [tpl, cond]);
  const setCond = (c: Partial<Cond>) => tpl && cond && props.setPick({ tpl: tpl.id, cond: normalizeCond(tpl, { ...cond, ...c }) });
  const choose = (id: string) => props.setPick({ tpl: id, cond: null });
  const canRebuild = tpl && props.current && props.current.tpl === tpl.id;

  return (
    <div class="make">
      <section class="card" aria-labelledby="tpl-h">
        <h2 id="tpl-h" class="card-h">
          <span class="step-no">1</span>テンプレートを選ぶ
        </h2>
        <div class="tpl-grid" role="group" aria-labelledby="tpl-h" data-testid="tpl-grid">
          {TEMPLATES.map((t) => (
            <button type="button" key={t.id} class="tpl-btn" aria-pressed={pick.tpl === t.id} data-tpl={t.id} onClick={() => choose(t.id)}>
              <span class="tpl-emoji" aria-hidden="true">
                {t.emoji}
              </span>
              <span class="tpl-name">{t.short}</span>
            </button>
          ))}
          {props.myTemplates.map((m) => (
            <button type="button" key={m.id} class="tpl-btn mine" aria-pressed={pick.tpl === `my:${m.id}`} data-tpl={`my:${m.id}`} onClick={() => choose(`my:${m.id}`)}>
              <span class="tpl-emoji" aria-hidden="true">
                ⭐
              </span>
              <span class="tpl-name">{m.name}</span>
            </button>
          ))}
        </div>
      </section>

      {tpl && cond && (
        <section class="card" aria-labelledby="cond-h" id="cond">
          <h2 id="cond-h" class="card-h">
            <span class="step-no">2</span>
            {tpl.name}の条件
          </h2>
          <p class="muted small">{tpl.desc}</p>
          {tpl.caution && <p class="caution small">{tpl.caution}</p>}
          <div class="cond-grid">
            {tpl.dur && <Stepper id="c-n" label={tpl.dur.label} value={cond.n} min={tpl.dur.min} max={tpl.dur.max} unit={tpl.dur.unit} onChange={(n) => setCond({ n })} />}
            {tpl.people && <Stepper id="c-a" label="大人" value={cond.adults} min={0} max={20} unit="人" onChange={(adults) => setCond({ adults })} />}
            {tpl.people && <Stepper id="c-k" label="子ども" value={cond.kids} min={0} max={20} unit="人" onChange={(kids) => setCond({ kids })} />}
            {tpl.kind === 'todo' && (
              <div class="field">
                <label for="c-date">{tpl.dateLabel}</label>
                <input id="c-date" type="date" value={cond.date ?? ''} onChange={(e) => setCond({ date: (e.currentTarget as HTMLInputElement).value })} />
              </div>
            )}
          </div>
          {tpl.season && (
            <fieldset class="chips">
              <legend>季節</legend>
              {SEASONS.map((s) => (
                <label key={s.id} class="chip">
                  <input type="radio" name="season" value={s.id} checked={cond.season === s.id} onChange={() => setCond({ season: s.id })} />
                  <span>{s.label}</span>
                </label>
              ))}
            </fieldset>
          )}
          {tpl.options.length > 0 && (
            <fieldset class="chips">
              <legend>当てはまるもの</legend>
              {tpl.options.map((o) => (
                <label key={o.id} class="chip">
                  <input type="checkbox" data-opt={o.id} checked={cond.opts.includes(o.id)} onChange={(e) => setCond({ opts: (e.currentTarget as HTMLInputElement).checked ? [...cond.opts, o.id] : cond.opts.filter((x) => x !== o.id) })} />
                  <span>{o.label}</span>
                </label>
              ))}
            </fieldset>
          )}
          <div class="make-foot">
            <p class="make-count" aria-live="polite" data-testid="preview-count">
              <strong>{items.length}</strong> 項目
              {tpl.kind === 'todo' && cond.date ? `・${tpl.dateLabel} ${mdw(cond.date)}` : ''}
            </p>
            <div class="btn-row">
              <button type="button" class="btn primary big" data-testid="create" onClick={() => props.onCreate(tpl, cond)}>
                このリストで始める
              </button>
              {canRebuild && (
                <button type="button" class="btn" data-testid="rebuild" onClick={() => props.onRebuild(tpl, cond)}>
                  今のリストの条件を変える
                </button>
              )}
            </div>
            {canRebuild && <p class="muted small">「条件を変える」は、チェックと自分で足した項目を残したまま、数量や項目を入れ直します。</p>}
          </div>
          <details class="preview">
            <summary>入る項目を見る</summary>
            <ul class="preview-list">
              {items.map((i) => (
                <li key={i.id}>
                  {i.name}
                  {(i.qty !== 1 || i.unit) && <span class="qty-tag">{`${i.qty}${i.unit}`}</span>}
                </li>
              ))}
            </ul>
          </details>
        </section>
      )}

      {mine && (
        <section class="card" aria-labelledby="mine-h">
          <h2 id="mine-h" class="card-h">
            <span class="step-no">2</span>
            {mine.name}
          </h2>
          <p class="muted">自分のテンプレート（{mine.items.length} 項目）。チェックが外れた状態で新しいリストを作ります。</p>
          <button type="button" class="btn primary big" data-testid="create-mine" onClick={() => props.onCreateMine(mine)}>
            このテンプレートで始める
          </button>
        </section>
      )}
    </div>
  );
}
