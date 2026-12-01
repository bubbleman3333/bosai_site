import { useEffect, useRef } from 'preact/hooks';
import { STOPPED, elapsed, isRunning, pause, progress, remaining, start, timerStatus } from '../core/clockwork.ts';
import { formatClock } from '../core/duration.ts';
import type { Timer } from '../core/clockwork.ts';
import { swActions } from './stopwatch.tsx';
import { BigClock } from './clock.tsx';
import type { Big, Ctx } from './ctx.ts';
import { IntervalDisplay, ivActions } from './interval.tsx';
import { fitStyle } from './ui.tsx';
import { PresDisplay, presActions } from './present.tsx';

/** 画面いっぱいの表示（授業・プレゼン・キッチン・筋トレで離れて見る用）。広告は出さない */
export function BigView({ c, big, onClose }: { c: Ctx; big: Big; onClose: () => void }) {
  const { s, now } = c;
  const closeRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    (mainRef.current ?? closeRef.current)?.focus();
  }, []);

  let body = null;
  let mainLabel = '';
  let onMain: (() => void) | null = null;
  let onReset: (() => void) | null = null;
  let scheme = 'standard';
  let title = '';

  if (big.kind === 'timer') {
    const t = s.timers.find((x) => x.id === big.id);
    if (t) {
      const st = timerStatus(t, now);
      const rem = remaining(t, now);
      title = t.name;
      body = (
        <div class={`big-timer status-${st}`} data-status={st}>
          <p class="big-name">{t.name}</p>
          <p class="huge-num num" data-testid="big-time" style={fitStyle(st === 'done' ? `+${formatClock(-rem)}` : formatClock(rem, { mode: 'ceil' }))}>
            {st === 'done' ? `+${formatClock(-rem)}` : formatClock(rem, { mode: 'ceil' })}
          </p>
          <div class="big-bar" aria-hidden="true">
            <span style={{ width: `${progress(t, now) * 100}%` }} />
          </div>
          {st === 'done' && <p class="big-alert">時間です</p>}
        </div>
      );
      const set = (f: (x: Timer) => Timer) => c.update((x) => ({ ...x, timers: x.timers.map((y) => (y.id === t.id ? f(y) : y)) }));
      mainLabel = st === 'done' ? '止める' : st === 'running' ? '一時停止' : st === 'paused' ? '再開' : 'スタート';
      onMain = () => set((y) => (st === 'done' ? { ...y, run: STOPPED } : y.run.at === null ? { ...y, run: start(y.run, Date.now()) } : { ...y, run: pause(y.run, Date.now()) }));
      onReset = st === 'idle' ? null : () => set((y) => ({ ...y, run: STOPPED }));
    } else body = <p class="big-name">このタイマーは削除されました</p>;
  } else if (big.kind === 'sw') {
    title = 'ストップウォッチ';
    const t = elapsed(s.sw.run, now);
    body = (
      <div class="big-sw">
        <p class="huge-num num" data-testid="big-time" style={fitStyle(formatClock(t, { hundredths: true }))}>
          {formatClock(t, { hundredths: true })}
        </p>
        {s.sw.laps.length > 0 && <p class="big-name num">ラップ {s.sw.laps.length}</p>}
      </div>
    );
    mainLabel = isRunning(s.sw.run) ? 'ストップ' : 'スタート';
    onMain = () => swActions.toggle(c);
    onReset = () => swActions.lapOrReset(c);
  } else if (big.kind === 'iv') {
    title = 'インターバル';
    body = <IntervalDisplay iv={s.iv} now={now} big />;
    mainLabel = isRunning(s.iv.run) ? '一時停止' : 'スタート';
    onMain = () => ivActions.toggle(c);
    onReset = () => ivActions.reset(c);
  } else if (big.kind === 'pres') {
    title = 'プレゼン';
    scheme = s.pres.scheme;
    body = <PresDisplay p={s.pres} now={now} big />;
    mainLabel = isRunning(s.pres.run) ? '一時停止' : 'スタート';
    onMain = () => presActions.toggle(c);
    onReset = () => presActions.reset(c);
  } else {
    title = '時計';
    body = <BigClock now={now} h12={c.settings.h12} big />;
  }

  return (
    <div class={`big-overlay scheme-${scheme}`} role="dialog" aria-modal="true" aria-label={`全画面表示: ${title}`} data-testid="big">
      <div class="big-body">{body}</div>
      <div class="big-controls">
        {onReset && (
          <button type="button" class="btn big-btn" onClick={onReset}>
            {big.kind === 'sw' && isRunning(s.sw.run) ? 'ラップ' : 'リセット'}
          </button>
        )}
        {onMain && (
          <button ref={mainRef} type="button" class="btn big-btn btn-primary" data-testid="big-main" onClick={onMain}>
            {mainLabel}
          </button>
        )}
        <button ref={closeRef} type="button" class="btn big-btn" data-testid="big-close" onClick={onClose}>
          閉じる（Esc）
        </button>
      </div>
    </div>
  );
}
