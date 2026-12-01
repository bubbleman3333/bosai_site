import { useEffect, useRef, useState } from 'preact/hooks';
import { STOPPED, addTime, defaultTimerName, pause, progress, remaining, start, timerStatus, type SoundId, type Timer } from '../core/clockwork.ts';
import { MIN, formatClock, formatJa, nextTimeOfDay } from '../core/duration.ts';
import { SOUNDS, SOUND_CHOICES } from '../core/sounds.ts';
import { MAX_TIMERS, PRESET_TIMERS, makeTimer, newId, timerQuery, type AppState } from '../core/state.ts';
import type { Ctx } from './ctx.ts';
import { DurationFields, Ring } from './ui.tsx';

const STATUS_LABEL = { idle: '待機中', running: '計測中', paused: '一時停止中', done: '時間です' } as const;

/** タイマーを追加する（上限を超えたら終わったもの・古いものから消す） */
function withTimer(s: AppState, t: Timer): AppState {
  let list = [t, ...s.timers];
  if (list.length > MAX_TIMERS) list = list.slice(0, MAX_TIMERS);
  return { ...s, timers: list };
}

export function TimerView({ c }: { c: Ctx }) {
  const { s, now, settings } = c;
  const [dur, setDur] = useState(5 * MIN);
  const [name, setName] = useState('');
  const [sound, setSound] = useState<SoundId>(settings.sound);
  const [until, setUntil] = useState('');

  const add = (d: number, opts: { name?: string; sound?: SoundId; run?: boolean } = {}) => {
    if (s.timers.length >= MAX_TIMERS) c.toast(`タイマーは ${MAX_TIMERS} 個までです。いちばん古いものを消しました`);
    const t = makeTimer(d, { name: opts.name, sound: opts.sound ?? settings.sound, now });
    const tt = opts.run === false ? t : { ...t, run: start(STOPPED, Date.now()) };
    c.update((x) => withTimer(x, tt));
    if (opts.run !== false) c.toast(`${tt.name}をスタートしました`);
    return tt;
  };

  const addUntil = () => {
    const target = nextTimeOfDay(until, Date.now());
    if (target === null) {
      c.toast('時刻は「15:00」のように入れてください');
      return;
    }
    add(target - Date.now(), { name: `${until}まで`, sound });
  };

  const saveFav = () => {
    const n = name.trim() || defaultTimerName(dur);
    if (s.favs.some((f) => f.dur === dur && f.name === n)) {
      c.toast('同じ設定がもう保存されています');
      return;
    }
    c.update((x) => ({ ...x, favs: [{ id: newId(), name: n, dur, sound }, ...x.favs].slice(0, 20) }));
    c.toast(`「${n}」をよく使う設定に保存しました`);
  };

  return (
    <div class="view view-timer">
      <section class="card" aria-labelledby="presets-h">
        <h2 id="presets-h" class="card-h">
          ワンタップでスタート
        </h2>
        <div class="chips" data-testid="presets">
          {PRESET_TIMERS.map((d) => (
            <button type="button" class="chip chip-big" onClick={() => add(d)} data-dur={d}>
              {formatJa(d)}
            </button>
          ))}
        </div>
        {s.favs.length > 0 && (
          <>
            <h3 class="sub-h">よく使う設定</h3>
            <ul class="favs" data-testid="favs">
              {s.favs.map((f) => (
                <li>
                  <button type="button" class="chip" onClick={() => add(f.dur, { name: f.name, sound: f.sound })}>
                    {f.name}
                    <span class="chip-sub">{formatJa(f.dur)}</span>
                  </button>
                  <button type="button" class="icon-btn" aria-label={`よく使う設定「${f.name}」を削除`} onClick={() => c.update((x) => ({ ...x, favs: x.favs.filter((y) => y.id !== f.id) }))}>
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {s.timers.length > 0 && (
        <section aria-labelledby="timers-h" style={{ order: c.focusId ? -1 : 0 }}>
          <div class="row-between">
            <h2 id="timers-h" class="section-h">
              タイマー（{s.timers.length}）
            </h2>
            {s.timers.length > 1 && (
              <button type="button" class="btn btn-ghost btn-sm" onClick={() => c.update((x) => ({ ...x, timers: x.timers.filter((t) => timerStatus(t, Date.now()) !== 'done' && timerStatus(t, Date.now()) !== 'idle') }))}>
                終わった・待機中を片づける
              </button>
            )}
          </div>
          <ul class="timers" data-testid="timers">
            {s.timers.map((t) => (
              <TimerCard key={t.id} t={t} c={c} />
            ))}
          </ul>
        </section>
      )}

      <section class="card" aria-labelledby="custom-h">
        <h2 id="custom-h" class="card-h">
          時間を決めてタイマーを作る
        </h2>
        <DurationFields id="new-dur" label="タイマーの時間" value={dur} onChange={setDur} />
        <div class="chips chips-sm" aria-label="時間を足す">
          {[10_000, 30_000, MIN, 5 * MIN].map((d) => (
            <button type="button" class="chip" onClick={() => setDur((x) => Math.min(x + d, 99 * 3600_000))}>
              +{formatJa(d)}
            </button>
          ))}
          <button type="button" class="chip" onClick={() => setDur(MIN)}>
            1分に戻す
          </button>
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="new-name">名前（なくても可）</label>
            <input id="new-name" type="text" maxLength={40} placeholder="例: パスタ・休み時間・発表" value={name} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
          </div>
          <div class="field">
            <label for="new-sound">終了の音</label>
            <select id="new-sound" value={sound} onChange={(e) => setSound((e.currentTarget as HTMLSelectElement).value as SoundId)}>
              {SOUND_CHOICES.map((id) => (
                <option value={id}>{SOUNDS[id].name}</option>
              ))}
            </select>
          </div>
        </div>
        <div class="actions">
          <button type="button" class="btn btn-primary" data-testid="add-start" onClick={() => add(dur, { name, sound })}>
            {formatJa(dur)}でスタート
          </button>
          <button type="button" class="btn" onClick={() => add(dur, { name, sound, run: false })}>
            追加だけする
          </button>
          <button type="button" class="btn btn-ghost" onClick={saveFav}>
            ☆ よく使う設定に保存
          </button>
        </div>
        <h3 class="sub-h">決まった時刻まで（カウントダウン）</h3>
        <div class="inline-form">
          <label for="until">終わる時刻</label>
          <input id="until" type="time" value={until} onInput={(e) => setUntil((e.currentTarget as HTMLInputElement).value)} />
          <button type="button" class="btn" onClick={addUntil} disabled={!until}>
            この時刻まで数える
          </button>
        </div>
        <p class="hint">例: 授業が 10:45 に終わるなら「10:45」。今日の時刻を過ぎていれば明日のその時刻までです。</p>
      </section>
    </div>
  );
}

function TimerCard({ t, c }: { t: Timer; c: Ctx }) {
  const { now } = c;
  const st = timerStatus(t, now);
  const rem = remaining(t, now);
  const startRef = useRef<HTMLButtonElement>(null);
  const focused = c.focusId === t.id;
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (focused) startRef.current?.focus({ preventScroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const set = (f: (x: Timer) => Timer) => c.update((s) => ({ ...s, timers: s.timers.map((x) => (x.id === t.id ? f(x) : x)) }));
  const toggleRun = () => set((x) => (x.run.at === null ? { ...x, run: start(x.run, Date.now()) } : { ...x, run: pause(x.run, Date.now()) }));
  const reset = () => set((x) => ({ ...x, run: STOPPED }));
  const over = st === 'done';
  return (
    <li class={`timer-card status-${st}${focused ? ' is-focus' : ''}`} data-testid="timer-card" data-status={st} aria-labelledby={`tn-${t.id}`}>
      <div class="timer-top">
        <Ring value={over ? 1 : progress(t, now)} cls={over ? 'ring-done' : ''} />
        <div class="timer-main">
          {editing ? (
            <input
              class="name-input"
              type="text"
              maxLength={40}
              aria-label="タイマーの名前"
              value={t.name}
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => e.key === 'Enter' && setEditing(false)}
              onInput={(e) => {
                const v = (e.currentTarget as HTMLInputElement).value;
                set((x) => ({ ...x, name: v || defaultTimerName(x.dur) }));
              }}
            />
          ) : (
            <h3 class="timer-name" id={`tn-${t.id}`}>
              <button type="button" class="link-btn" onClick={() => setEditing(true)} aria-label={`${t.name}（名前を変える）`}>
                {t.name}
              </button>
            </h3>
          )}
          <p class="timer-time num" data-testid="timer-time" aria-live={over ? 'assertive' : 'off'}>
            {over ? `+${formatClock(-rem)}` : formatClock(rem, { mode: 'ceil' })}
          </p>
          <p class="timer-status">
            <span class="badge">{STATUS_LABEL[st]}</span> {formatJa(t.dur)}
            {over && <span class="over-note">（超過）</span>}
          </p>
        </div>
      </div>
      <div class="timer-actions">
        {over ? (
          <button ref={startRef} type="button" class="btn btn-alert" data-testid="timer-stop" onClick={reset}>
            止める
          </button>
        ) : (
          <button ref={startRef} type="button" class={`btn ${st === 'running' ? '' : 'btn-primary'}`} data-testid="timer-toggle" onClick={toggleRun}>
            {st === 'running' ? '一時停止' : st === 'paused' ? '再開' : 'スタート'}
          </button>
        )}
        <button type="button" class="btn" onClick={() => set((x) => addTime(x, MIN, Date.now()))}>
          +1分
        </button>
        {st !== 'idle' && !over && (
          <button type="button" class="btn" onClick={reset}>
            リセット
          </button>
        )}
        {over && (
          <button type="button" class="btn" onClick={() => set((x) => ({ ...x, run: start(STOPPED, Date.now()) }))}>
            もう一度
          </button>
        )}
        <button type="button" class="btn btn-ghost" onClick={() => c.openBig({ kind: 'timer', id: t.id })}>
          全画面
        </button>
        <button type="button" class="btn btn-ghost" onClick={() => c.share(timerQuery(t), t.name)}>
          共有
        </button>
        <button type="button" class="btn btn-ghost" aria-label={`${t.name}を削除`} onClick={() => c.update((s) => ({ ...s, timers: s.timers.filter((x) => x.id !== t.id) }))}>
          削除
        </button>
      </div>
    </li>
  );
}
