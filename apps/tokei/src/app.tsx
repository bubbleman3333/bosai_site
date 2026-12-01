import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { STOPPED, elapsed, endsAt, isRunning, remaining, start, timerStatus } from './core/clockwork.ts';
import { formatClock, nextTimeOfDay } from './core/duration.ts';
import { PRESETS, intervalAt, segLabel, segments } from './core/interval.ts';
import { finishedNow, plannedSounds } from './core/schedule.ts';
import {
  DEFAULT_IV,
  DEFAULT_SETTINGS,
  DEFAULT_STATE,
  VIEWS,
  VIEW_SHORT,
  makeTimer,
  parseQuery,
  sanitizeSettings,
  sanitizeState,
  type AppState,
  type Intent,
  type Settings,
  type View,
} from './core/state.ts';
import { localZone } from './core/zones.ts';
import { audioReady, setVolume, stopAllSounds, syncSounds, unlockAudio } from './audio.ts';
import { exitFullscreen, enterFullscreen, notify, setWakeLock, vibrate } from './device.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { BigView } from './components/big.tsx';
import { ClockView } from './components/clock.tsx';
import type { Big, Ctx } from './components/ctx.ts';
import { IntervalView, isFocusPlan, ivActions } from './components/interval.tsx';
import { PresentView, presActions } from './components/present.tsx';
import { KeyList, SettingsView } from './components/settings.tsx';
import { StopwatchView, swActions } from './components/stopwatch.tsx';
import { TimerView } from './components/timer.tsx';
import { copyText } from './components/ui.tsx';

export const KEYS = { state: 'tokei:v1:state', settings: 'tokei:v1:settings' } as const;

function load(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function save(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 容量不足・プライベートモード */
  }
}

const isTyping = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

function applyTheme(t: Settings['theme']) {
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

type Applied = { state: AppState; focusId: string | null; section: 'world' | 'jihou' | null };

/** 共有 URL・ランディングの指示を状態に反映する（同じ URL を何度開いてもタイマーが増えないように） */
export function applyIntent(s: AppState, it: Intent, now: number): Applied {
  let state: AppState = { ...s, view: it.view };
  let focusId: string | null = null;
  let section: Applied['section'] = null;
  switch (it.view) {
    case 'timer': {
      if (it.until) {
        const target = nextTimeOfDay(it.until, now);
        if (target !== null) {
          const name = `${it.until}まで`;
          const same = s.timers.find((t) => t.name === name && Math.abs((endsAt(t) ?? 0) - target) < 2000);
          if (same) focusId = same.id;
          else {
            const t = { ...makeTimer(target - now, { name, sound: it.sound, now }), run: start(STOPPED, now) };
            state = { ...state, timers: [t, ...s.timers].slice(0, 12) };
            focusId = t.id;
          }
        }
      } else if (it.dur) {
        const tmp = makeTimer(it.dur, { name: it.name, sound: it.sound, now });
        const match = s.timers.filter((t) => t.dur === it.dur && t.name === tmp.name && timerStatus(t, now) !== 'done');
        // 待機中を優先、無ければ動いているもの（同じページを開き直しても増やさない）
        const same = match.find((t) => timerStatus(t, now) === 'idle') ?? match[0];
        if (same) {
          state = { ...state, timers: [same, ...s.timers.filter((t) => t !== same)] };
          focusId = same.id;
        } else {
          state = { ...state, timers: [tmp, ...s.timers].slice(0, 12) };
          focusId = tmp.id;
        }
      }
      break;
    }
    case 'interval': {
      const plan = it.plan ?? (it.preset ? PRESETS[it.preset].plan : null);
      if (plan && JSON.stringify(plan) !== JSON.stringify(s.iv.plan)) state = { ...state, iv: { ...DEFAULT_IV, countdown: s.iv.countdown, plan, preset: it.preset ?? 'custom', run: STOPPED } };
      break;
    }
    case 'present': {
      const p = { ...s.pres };
      if (it.dur !== undefined) p.dur = it.dur;
      if (it.yellow !== undefined) p.yellow = it.yellow;
      if (it.red !== undefined) p.red = it.red;
      if (it.scheme) p.scheme = it.scheme;
      if (p.dur !== s.pres.dur) p.run = STOPPED;
      state = { ...state, pres: p };
      break;
    }
    case 'clock': {
      section = it.section ?? null;
      state = { ...state, clock: { ...s.clock, cities: it.cities ?? s.clock.cities, chime: it.chime ?? s.clock.chime } };
      break;
    }
  }
  return { state, focusId, section };
}

function initialState(page: string, init: string | undefined): Applied {
  const saved = sanitizeState(load(KEYS.state));
  const now = Date.now();
  const fromUrl = parseQuery(location.search);
  if (fromUrl) {
    // 一度読んだら URL からは消す（再読み込みで二重に作らない。ブックマークは開くたびに同じ結果）
    try {
      history.replaceState(history.state, '', location.pathname + location.hash);
    } catch {
      /* 無視 */
    }
    return applyIntent(saved, fromUrl, now);
  }
  if (page !== 'top' && init) {
    const it = parseQuery(init);
    if (it) return applyIntent(saved, it, now);
  }
  return { state: saved, focusId: null, section: null };
}

/** タブのタイトルに出す文字（動いているものの残り時間） */
function titleText(s: AppState, now: number): string | null {
  const done = s.timers.find((t) => timerStatus(t, now) === 'done');
  if (done) return `⏰ 時間です（${done.name}）`;
  const running = s.timers.filter((t) => isRunning(t.run)).sort((a, b) => remaining(a, now) - remaining(b, now))[0];
  if (running) return `▶ ${formatClock(remaining(running, now), { mode: 'ceil' })} ${running.name}`;
  if (isRunning(s.pres.run)) {
    const r = s.pres.dur - elapsed(s.pres.run, now);
    return r <= 0 ? `⏰ 超過 +${formatClock(-r)}` : `▶ ${formatClock(r, { mode: 'ceil' })} プレゼン`;
  }
  if (isRunning(s.iv.run)) {
    const at = intervalAt(segments(s.iv.plan), elapsed(s.iv.run, now));
    if (!at.done && at.seg) return `▶ ${formatClock(at.segRemaining, { mode: 'ceil' })} ${segLabel(at.seg.kind, isFocusPlan(s.iv.plan))}`;
  }
  if (isRunning(s.sw.run)) return `▶ ${formatClock(elapsed(s.sw.run, now))} ストップウォッチ`;
  return null;
}

export function App({ page, init }: { page: string; init?: string }) {
  const first = useMemo(() => initialState(page, init), []);
  const [s, setS] = useState<AppState>(first.state);
  const [settings, setSettingsState] = useState<Settings>(() => sanitizeSettings(load(KEYS.settings) ?? DEFAULT_SETTINGS));
  const [now, setNow] = useState(() => Date.now());
  const [big, setBig] = useState<Big | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [help, setHelp] = useState(false);
  const toastTimer = useRef(0);
  const notified = useRef(new Set(finishedNow(first.state, Date.now()).map((f) => f.key)));
  const baseTitle = useRef(document.title);
  const stateRef = useRef(s);
  stateRef.current = s;
  const bigRef = useRef(big);
  bigRef.current = big;
  const helpRef = useRef(help);
  helpRef.current = help;

  const toast = (m: string) => {
    setToastMsg(m);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(''), 3500);
  };
  const update = (f: (x: AppState) => AppState) => {
    unlockAudio();
    setS((prev) => f(prev));
  };
  const setSettings = (p: Partial<Settings>) =>
    setSettingsState((prev) => {
      const next = { ...prev, ...p };
      save(KEYS.settings, next);
      return next;
    });
  const setView = (v: View) => update((x) => ({ ...x, view: v }));
  const openBig = (b: Big) => {
    unlockAudio();
    setBig(b);
    void enterFullscreen();
  };
  const closeBig = () => {
    setBig(null);
    void exitFullscreen();
  };
  const share = async (query: string, label: string) => {
    const url = `${location.origin}${import.meta.env.BASE_URL}${query}`;
    const ok = await copyText(url);
    toast(ok ? `${label}の共有 URL をコピーしました` : `コピーできませんでした: ${url}`);
  };

  // 時を刻む（表示用）。経過は開始時刻との差で計算するので、この間隔が乱れても時間はずれない
  const fast = isRunning(s.sw.run) && (s.view === 'stopwatch' || big?.kind === 'sw');
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), fast ? 50 : 250);
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [fast]);

  // 保存など（描画の直後に同期で。useEffect は次の描画フレームまで遅れるので、すぐ閉じられても保存されるように）
  useLayoutEffect(() => save(KEYS.state, s), [s]);
  useLayoutEffect(() => applyTheme(settings.theme), [settings.theme]);
  useLayoutEffect(() => setVolume(settings.volume), [settings.volume]);

  // 音の予約・終わったときのお知らせ・タイトル・画面を消さない
  const tz = useMemo(() => localZone(), []);
  useLayoutEffect(() => {
    syncSounds(plannedSounds(s, settings, now, tz), now);
    for (const f of finishedNow(s, now)) {
      if (notified.current.has(f.key)) continue;
      notified.current.add(f.key);
      if (settings.vibrate) vibrate([300, 150, 300, 150, 600]);
      if (settings.notify && document.visibilityState !== 'visible') void notify(f.title, f.body, f.key);
      if (document.visibilityState === 'visible') toast(`${f.title}: ${f.body}`);
    }
    const tt = settings.titleTime ? titleText(s, now) : null;
    const next = tt ? `${tt}｜Tokei` : baseTitle.current;
    if (document.title !== next) document.title = next;
  });
  const anyRunning = s.timers.some((t) => isRunning(t.run)) || isRunning(s.sw.run) || isRunning(s.iv.run) || isRunning(s.pres.run);
  useLayoutEffect(() => setWakeLock(settings.wakeLock && (anyRunning || !!big)), [settings.wakeLock, anyRunning, !!big]);

  // 画面のどこかに触れたら音を使えるようにする（ブラウザの決まり）
  useEffect(() => {
    const f = () => unlockAudio();
    document.addEventListener('pointerdown', f, { capture: true });
    document.addEventListener('keydown', f, { capture: true });
    const onFs = () => {
      if (!document.fullscreenElement && bigRef.current) setBig(null);
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      document.removeEventListener('pointerdown', f, { capture: true });
      document.removeEventListener('keydown', f, { capture: true });
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  const ctx: Ctx = { s, now, settings, update, setSettings, setView, toast, openBig, share, focusId: first.focusId, section: first.section };
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  // キーボード操作
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const c = ctxRef.current;
      const st = stateRef.current;
      if (e.key === 'Escape') {
        if (helpRef.current) setHelp(false);
        else if (bigRef.current) closeBig();
        else {
          // 鳴っているタイマーを止める
          const n = Date.now();
          if (st.timers.some((t) => timerStatus(t, n) === 'done')) update((x) => ({ ...x, timers: x.timers.map((t) => (timerStatus(t, n) === 'done' ? { ...t, run: STOPPED } : t)) }));
          else stopAllSounds();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || helpRef.current) return;
      // ボタンにフォーカスがあるときの Space・Enter はボタンに任せる
      const onButton = e.target instanceof HTMLElement && /^(BUTTON|A|SUMMARY)$/.test(e.target.tagName);
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const b = bigRef.current;
      const view = b ? ({ timer: 'timer', sw: 'stopwatch', iv: 'interval', pres: 'present', clock: 'clock' } as const)[b.kind] : st.view;
      const n = Date.now();
      const topTimer = b?.kind === 'timer' ? st.timers.find((t) => t.id === b.id) : st.timers[0];
      if (k === ' ' && !onButton) {
        e.preventDefault();
        if (view === 'timer' && topTimer) {
          const status = timerStatus(topTimer, n);
          update((x) => ({ ...x, timers: x.timers.map((t) => (t.id !== topTimer.id ? t : status === 'done' ? { ...t, run: STOPPED } : { ...t, run: t.run.at === null ? start(t.run, n) : { acc: elapsed(t.run, n), at: null } })) }));
        } else if (view === 'stopwatch') swActions.toggle(c);
        else if (view === 'interval') ivActions.toggle(c);
        else if (view === 'present') presActions.toggle(c);
      } else if (k === 'r') {
        if (view === 'timer' && topTimer) update((x) => ({ ...x, timers: x.timers.map((t) => (t.id === topTimer.id ? { ...t, run: STOPPED } : t)) }));
        else if (view === 'stopwatch') update((x) => ({ ...x, sw: { run: STOPPED, laps: [] } }));
        else if (view === 'interval') ivActions.reset(c);
        else if (view === 'present') presActions.reset(c);
      } else if (k === 'l' && view === 'stopwatch') {
        if (isRunning(st.sw.run)) swActions.lapOrReset(c);
      } else if (k === 'f') {
        if (b) closeBig();
        else if (st.view === 'timer' && topTimer) openBig({ kind: 'timer', id: topTimer.id });
        else if (st.view === 'stopwatch') openBig({ kind: 'sw' });
        else if (st.view === 'interval') openBig({ kind: 'iv' });
        else if (st.view === 'present') openBig({ kind: 'pres' });
        else if (st.view === 'clock') openBig({ kind: 'clock' });
      } else if (/^[1-6]$/.test(k) && !b) {
        setView(VIEWS[Number(k) - 1]);
      } else if (k === 'n' && !b) {
        e.preventDefault();
        setView('timer');
        setTimeout(() => document.getElementById('new-dur-m')?.focus(), 0);
      } else if (k === '?') {
        setHelp(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const tabsRef = useRef<HTMLDivElement>(null);
  const onTabKey = (e: KeyboardEvent) => {
    const i = VIEWS.indexOf(s.view);
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % VIEWS.length;
    else if (e.key === 'ArrowLeft') j = (i - 1 + VIEWS.length) % VIEWS.length;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = VIEWS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    setView(VIEWS[j]);
    setTimeout(() => tabsRef.current?.querySelector<HTMLButtonElement>(`#tab-${VIEWS[j]}`)?.focus(), 0);
  };

  const clearAll = () => {
    stopAllSounds();
    try {
      localStorage.removeItem(KEYS.state);
      localStorage.removeItem(KEYS.settings);
    } catch {
      /* 無視 */
    }
    setS(DEFAULT_STATE);
    setSettingsState(DEFAULT_SETTINGS);
    toast('すべてのデータを消しました');
  };

  const needTap = anyRunning && !audioReady();

  return (
    <div class="app" data-view={s.view}>
      <div class="tabs" role="tablist" aria-label="機能" ref={tabsRef} onKeyDown={onTabKey}>
        {VIEWS.map((v) => (
          <button
            type="button"
            role="tab"
            id={`tab-${v}`}
            aria-selected={s.view === v}
            aria-controls="panel"
            tabIndex={s.view === v ? 0 : -1}
            class={`tab tab-${v}`}
            onClick={() => setView(v)}
          >
            <span class="tab-icon" aria-hidden="true" />
            <span class="tab-text">
              {VIEW_SHORT[v].split('|').map((part, i) => (
                <>
                  {i > 0 && <wbr />}
                  {part}
                </>
              ))}
            </span>
          </button>
        ))}
      </div>
      {needTap && (
        <button type="button" class="sound-banner" onClick={() => unlockAudio()}>
          🔈 音を鳴らすには、ここをタップしてください（ブラウザの決まりで、画面に触れるまで音が出せません）
        </button>
      )}
      <div id="panel" role="tabpanel" aria-labelledby={`tab-${s.view}`} class="panel">
        {s.view === 'timer' && <TimerView c={ctx} />}
        {s.view === 'stopwatch' && <StopwatchView c={ctx} />}
        {s.view === 'interval' && <IntervalView c={ctx} />}
        {s.view === 'present' && <PresentView c={ctx} />}
        {s.view === 'clock' && <ClockView c={ctx} />}
        {s.view === 'settings' && <SettingsView c={ctx} onClearAll={clearAll} />}
      </div>
      <p class="kbd-hint">
        <button type="button" class="link-btn" onClick={() => setHelp(true)}>
          キーボード操作（?）
        </button>
        <span aria-hidden="true">・</span>Space で開始／停止
      </p>
      {!big && <AdSlot />}
      {big && <BigView c={ctx} big={big} onClose={closeBig} />}
      {help && (
        <div class="modal-back" onClick={(e) => e.target === e.currentTarget && setHelp(false)}>
          <div class="modal" role="dialog" aria-modal="true" aria-labelledby="help-h">
            <h2 id="help-h">キーボード操作</h2>
            <KeyList />
            <button
              type="button"
              class="btn"
              ref={(el) => el?.focus()}
              onClick={() => setHelp(false)}
            >
              閉じる
            </button>
          </div>
        </div>
      )}
      <div class="toast" role="status" aria-live="polite">
        {toastMsg}
      </div>
    </div>
  );
}
