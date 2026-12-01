import { STOPPED, elapsed, isFresh, isRunning, toggle } from '../core/clockwork.ts';
import { formatClock, formatJa } from '../core/duration.ts';
import { PRESETS, intervalAt, segLabel, segments, totalDuration, type Plan, type PresetId } from '../core/interval.ts';
import { intervalQuery, type IntervalState } from '../core/state.ts';
import type { Ctx } from './ctx.ts';
import { DurationFields, Toggle, fitStyle } from './ui.tsx';

export const isFocusPlan = (p: Plan) => p.work >= 10 * 60_000;

export const ivActions = {
  toggle: (c: Ctx) =>
    c.update((s) => {
      const total = totalDuration(s.iv.plan);
      // 終わっていたら最初から
      const run = elapsed(s.iv.run, Date.now()) >= total ? toggle(STOPPED, Date.now()) : toggle(s.iv.run, Date.now());
      return { ...s, iv: { ...s.iv, run } };
    }),
  reset: (c: Ctx) => c.update((s) => ({ ...s, iv: { ...s.iv, run: STOPPED } })),
  /** 次の区間へ飛ばす */
  skip: (c: Ctx) =>
    c.update((s) => {
      const now = Date.now();
      const segs = segments(s.iv.plan);
      const at = intervalAt(segs, elapsed(s.iv.run, now));
      if (at.done || !at.seg) return s;
      const target = at.seg.start + at.seg.dur;
      return { ...s, iv: { ...s.iv, run: s.iv.run.at === null ? { acc: target, at: null } : { acc: target, at: now } } };
    }),
};

export function IntervalDisplay({ iv, now, big = false }: { iv: IntervalState; now: number; big?: boolean }) {
  const segs = segments(iv.plan);
  const t = elapsed(iv.run, now);
  const at = intervalAt(segs, t);
  const focus = isFocusPlan(iv.plan);
  const kind = at.done ? 'done' : isFresh(iv.run) ? 'ready' : at.seg!.kind;
  const label = at.done ? '完了' : isFresh(iv.run) ? 'スタートを押すと始まります' : segLabel(at.seg!.kind, focus);
  const round = at.seg ? Math.max(1, at.seg.round) : iv.plan.rounds;
  const time = formatClock(at.done ? 0 : isFresh(iv.run) ? (segs[0]?.dur ?? 0) : at.segRemaining, { mode: 'ceil' });
  return (
    <div class={`iv-display iv-${kind}${big ? ' is-big' : ''}`} data-testid="iv-display" data-phase={kind}>
      <p class="iv-phase" aria-live="polite">
        {label}
      </p>
      <p class={big ? 'huge-num num' : 'big-num num'} data-testid="iv-time" style={big ? fitStyle(time, 38) : undefined}>
        {time}
      </p>
      <p class="iv-meta">
        <span data-testid="iv-round">
          {round} / {iv.plan.rounds} 回目
        </span>
        <span>
          全体の残り <span class="num">{formatClock(at.done ? 0 : isFresh(iv.run) ? totalDuration(iv.plan) : at.totalRemaining, { mode: 'ceil' })}</span>
        </span>
      </p>
      <div class="timeline" aria-hidden="true">
        {segs.map((sg, i) => (
          <span class={`tl tl-${sg.kind}${i === at.index ? ' is-now' : i < at.index ? ' is-past' : ''}`} style={{ flexGrow: sg.dur }} />
        ))}
      </div>
    </div>
  );
}

export function IntervalView({ c }: { c: Ctx }) {
  const { s, now } = c;
  const iv = s.iv;
  const running = isRunning(iv.run);
  const t = elapsed(iv.run, now);
  const total = totalDuration(iv.plan);
  const setPlan = (p: Partial<Plan>) => c.update((x) => ({ ...x, iv: { ...x.iv, plan: { ...x.iv.plan, ...p }, preset: 'custom', run: STOPPED } }));
  const usePreset = (id: PresetId) => c.update((x) => ({ ...x, iv: { ...x.iv, plan: PRESETS[id].plan, preset: id, run: STOPPED } }));
  const p = iv.plan;
  return (
    <div class="view view-iv">
      <section class="card display-card" aria-labelledby="iv-h">
        <h2 id="iv-h" class="visually-hidden">
          インターバルタイマー
        </h2>
        <IntervalDisplay iv={iv} now={now} />
        <div class="actions actions-big">
          <button type="button" class="btn btn-round" onClick={() => ivActions.reset(c)} disabled={isFresh(iv.run)}>
            リセット
          </button>
          <button type="button" class={`btn btn-round ${running ? '' : 'btn-primary'}`} data-testid="iv-toggle" onClick={() => ivActions.toggle(c)}>
            {running ? '一時停止' : isFresh(iv.run) || t >= total ? 'スタート' : '再開'}
          </button>
          <button type="button" class="btn btn-round" onClick={() => ivActions.skip(c)} disabled={isFresh(iv.run) || t >= total}>
            次へ
          </button>
        </div>
        <div class="actions">
          <button type="button" class="btn btn-ghost" onClick={() => c.openBig({ kind: 'iv' })}>
            全画面
          </button>
          <button type="button" class="btn btn-ghost" onClick={() => c.share(intervalQuery(iv), 'インターバルの設定')}>
            共有
          </button>
        </div>
      </section>

      <section class="card" aria-labelledby="iv-set-h">
        <h2 id="iv-set-h" class="card-h">
          メニュー
        </h2>
        <div class="chips" role="radiogroup" aria-label="よく使うメニュー">
          {(Object.keys(PRESETS) as PresetId[]).map((id) => (
            <button type="button" role="radio" aria-checked={iv.preset === id} class={`chip${iv.preset === id ? ' is-on' : ''}`} onClick={() => usePreset(id)}>
              {PRESETS[id].name}
            </button>
          ))}
        </div>
        <div class="plan-grid">
          <div class="field">
            <span class="label" id="iv-work-l">
              {isFocusPlan(p) ? '集中' : '運動'}
            </span>
            <DurationFields id="iv-work" label={isFocusPlan(p) ? '集中の時間' : '運動の時間'} value={p.work} onChange={(v) => setPlan({ work: v })} hours={false} />
          </div>
          <div class="field">
            <span class="label">休憩</span>
            <DurationFields id="iv-rest" label="休憩の時間" value={p.rest} onChange={(v) => setPlan({ rest: v })} hours={false} allowZero />
          </div>
          <div class="field">
            <label for="iv-rounds">回数</label>
            <input id="iv-rounds" type="number" inputMode="numeric" min={1} max={99} value={p.rounds} onInput={(e) => setPlan({ rounds: Math.min(99, Math.max(1, Number((e.currentTarget as HTMLInputElement).value) || 1)) })} />
          </div>
          <div class="field">
            <span class="label">準備（最初）</span>
            <DurationFields id="iv-prep" label="準備の時間" value={p.prep} onChange={(v) => setPlan({ prep: v })} hours={false} allowZero />
          </div>
          <div class="field">
            <span class="label">長い休憩</span>
            <DurationFields id="iv-long" label="長い休憩の時間" value={p.longRest} onChange={(v) => setPlan({ longRest: v })} hours={false} allowZero />
          </div>
          <div class="field">
            <label for="iv-every">長い休憩は何回ごと（0 でなし）</label>
            <input id="iv-every" type="number" inputMode="numeric" min={0} max={99} value={p.longEvery} onInput={(e) => setPlan({ longEvery: Math.min(99, Math.max(0, Number((e.currentTarget as HTMLInputElement).value) || 0)) })} />
          </div>
          <div class="field">
            <span class="label">クールダウン（最後）</span>
            <DurationFields id="iv-cool" label="クールダウンの時間" value={p.cool} onChange={(v) => setPlan({ cool: v })} hours={false} allowZero />
          </div>
        </div>
        <Toggle id="iv-countdown" label="運動の前に 3・2・1 の合図を鳴らす" checked={iv.countdown} onChange={(v) => c.update((x) => ({ ...x, iv: { ...x.iv, countdown: v } }))} />
        <p class="summary" data-testid="iv-total">
          合計 <strong>{formatJa(total)}</strong>（{segments(p).length} 区間）
        </p>
      </section>
    </div>
  );
}
