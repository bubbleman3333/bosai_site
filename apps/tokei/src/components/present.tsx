import { STOPPED, elapsed, isFresh, isRunning, toggle } from '../core/clockwork.ts';
import { MIN, formatClock } from '../core/duration.ts';
import { SCHEMES, presPhase, type Scheme } from '../core/present.ts';
import { presQuery, type PresState } from '../core/state.ts';
import type { Ctx } from './ctx.ts';
import { DurationFields, Toggle, fitStyle } from './ui.tsx';

const PHASE_LABEL = { normal: '', yellow: 'まもなく終了', red: '残りわずか', over: '時間超過' } as const;

export const presActions = {
  toggle: (c: Ctx) => c.update((s) => ({ ...s, pres: { ...s.pres, run: toggle(s.pres.run, Date.now()) } })),
  reset: (c: Ctx) => c.update((s) => ({ ...s, pres: { ...s.pres, run: STOPPED } })),
};

export function PresDisplay({ p, now, big = false }: { p: PresState; now: number; big?: boolean }) {
  const rem = p.dur - elapsed(p.run, now);
  const phase = presPhase(rem, p.yellow, p.red);
  const time = phase === 'over' ? `+${formatClock(-rem)}` : formatClock(rem, { mode: 'ceil' });
  return (
    <div class={`pres-display scheme-${p.scheme} phase-${phase}${big ? ' is-big' : ''}`} data-testid="pres-display" data-phase={phase}>
      <p class="pres-label" aria-live="polite">
        {PHASE_LABEL[phase] || (isRunning(p.run) ? '残り時間' : isFresh(p.run) ? '持ち時間' : '一時停止中')}
      </p>
      <p class={big ? 'huge-num num' : 'big-num num'} data-testid="pres-time" style={big ? fitStyle(time) : undefined}>
        {time}
      </p>
    </div>
  );
}

export function PresentView({ c }: { c: Ctx }) {
  const { s, now } = c;
  const p = s.pres;
  const running = isRunning(p.run);
  const set = (x: Partial<PresState>) => c.update((st) => ({ ...st, pres: { ...st.pres, ...x } }));
  return (
    <div class="view view-pres">
      <section class="card display-card" aria-labelledby="pres-h">
        <h2 id="pres-h" class="visually-hidden">
          プレゼン・授業タイマー
        </h2>
        <PresDisplay p={p} now={now} />
        <div class="actions actions-big">
          <button type="button" class="btn btn-round" onClick={() => presActions.reset(c)} disabled={isFresh(p.run)}>
            リセット
          </button>
          <button type="button" class={`btn btn-round ${running ? '' : 'btn-primary'}`} data-testid="pres-toggle" onClick={() => presActions.toggle(c)}>
            {running ? '一時停止' : isFresh(p.run) ? 'スタート' : '再開'}
          </button>
          <button type="button" class="btn btn-round" data-testid="pres-big" onClick={() => c.openBig({ kind: 'pres' })}>
            全画面
          </button>
        </div>
        <div class="actions">
          <button type="button" class="btn btn-ghost" onClick={() => c.share(presQuery(p), 'プレゼンの設定')}>
            共有
          </button>
        </div>
      </section>

      <section class="card" aria-labelledby="pres-set-h">
        <h2 id="pres-set-h" class="card-h">
          持ち時間と色
        </h2>
        <div class="chips" aria-label="持ち時間のプリセット">
          {[3, 5, 10, 15, 20, 30, 45, 50, 60, 90].map((m) => (
            <button type="button" class={`chip${p.dur === m * MIN ? ' is-on' : ''}`} aria-pressed={p.dur === m * MIN} onClick={() => set({ dur: m * MIN, run: STOPPED, yellow: Math.min(p.yellow, m * MIN), red: Math.min(p.red, m * MIN) })}>
              {m}分
            </button>
          ))}
        </div>
        <div class="plan-grid">
          <div class="field">
            <span class="label">持ち時間</span>
            <DurationFields id="pres-dur" label="持ち時間" value={p.dur} onChange={(v) => set({ dur: v, run: STOPPED })} />
          </div>
          <div class="field">
            <span class="label">黄色にする（残り）</span>
            <DurationFields id="pres-y" label="黄色にする残り時間" value={p.yellow} onChange={(v) => set({ yellow: v })} hours={false} allowZero />
          </div>
          <div class="field">
            <span class="label">赤にする（残り）</span>
            <DurationFields id="pres-r" label="赤にする残り時間" value={p.red} onChange={(v) => set({ red: v })} hours={false} allowZero />
          </div>
          <div class="field">
            <label for="pres-scheme">配色</label>
            <select id="pres-scheme" value={p.scheme} onChange={(e) => set({ scheme: (e.currentTarget as HTMLSelectElement).value as Scheme })}>
              {SCHEMES.map((x) => (
                <option value={x.id}>{x.name}</option>
              ))}
            </select>
          </div>
        </div>
        <fieldset class="fieldset">
          <legend>ベル・音</legend>
          <Toggle id="pres-ybell" label="黄色になったら 1 回（予鈴）" checked={p.yellowBell} onChange={(v) => set({ yellowBell: v })} />
          <Toggle id="pres-1min" label="残り 1 分で音" checked={p.oneMin} onChange={(v) => set({ oneMin: v })} />
          <Toggle id="pres-end" label="終了で 2 回" checked={p.endBell} onChange={(v) => set({ endBell: v })} />
        </fieldset>
        <p class="hint">時間を過ぎると「+00:12」のように超過時間を赤で数えます。全画面では大きな文字で表示し、広告は出しません。</p>
      </section>
    </div>
  );
}
