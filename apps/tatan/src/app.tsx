import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CUSTOM, DURATIONS, ENGLISH, PRACTICE, TEXTS, buildItems, courseById, parseCustom, testCourse, type Course, type Lang } from './lib/courses.ts';
import { Session, type SessionResult } from './lib/session.ts';
import { earnedBadges, goalProgress, rankOf, streak, weakKeys, ymd, type RecordItem } from './lib/stats.ts';
import {
  clearRecords,
  exportJson,
  loadStore,
  mergeKeyStats,
  saveBadges,
  saveCustom,
  saveDaily,
  saveHistory,
  saveKeyStats,
  saveLearned,
  saveSettings,
  type Settings,
  type Store,
} from './lib/storage.ts';
import { Play } from './components/Play.tsx';
import { Result } from './components/Result.tsx';
import { Growth } from './components/Growth.tsx';
import { SettingsDialog } from './components/Settings.tsx';
import { MobileNotice } from './components/MobileNotice.tsx';
import { FingerLegend } from './components/Keyboard.tsx';
import { AdSlot } from './components/AdSlot.tsx';
import type { Tab } from './site.ts';

const TABS: { id: Tab; label: string }[] = [
  { id: 'test', label: '測定' },
  { id: 'practice', label: '練習' },
  { id: 'text', label: '文章' },
  { id: 'english', label: '英語' },
  { id: 'custom', label: '自分の文章' },
  { id: 'growth', label: '記録' },
];

const CUSTOM_SAMPLE = 'おはようございます\nきょうも いちにち がんばろう\n今日は晴れ｜きょうははれ\nThank you for your help.';

type Phase = { kind: 'select' } | { kind: 'play'; session: Session; id: number } | { kind: 'result'; r: SessionResult; best: RecordItem | null; newBadges: string[] };

function applyLook(s: Settings) {
  const el = document.documentElement;
  if (s.theme === 'auto') delete el.dataset.theme;
  else el.dataset.theme = s.theme;
  el.dataset.font = s.fontSize;
}

export function App({ tab: tab0, course: course0 }: { page?: string; tab?: string; course?: string }) {
  const [store, setStore] = useState<Store>(() => loadStore());
  const s = store.settings;
  const initialTab = (TABS.find((t) => t.id === tab0)?.id ?? 'test') as Tab;
  const [tab, setTab] = useState<Tab>(initialTab);
  const [sec, setSec] = useState<number>(60);
  const [lang, setLang] = useState<Lang>('ja');
  const [phase, setPhase] = useState<Phase>({ kind: 'select' });
  const [lastCourse, setLastCourse] = useState<Course | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [custom, setCustom] = useState(store.custom || '');
  const [mobile] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(hover: none) and (pointer: coarse)').matches);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const highlight = course0 && courseById(course0) ? course0 : null;

  useEffect(() => {
    applyLook(s);
  }, []);

  const today = ymd(Date.now());
  const st = useMemo(() => streak(Object.keys(store.daily).filter((d) => store.daily[d] > 0), today), [store.daily, today]);
  const msToday = store.daily[today] ?? 0;
  const goal = goalProgress(msToday, s.goalMin);
  const rank = rankOf(store.history.slice(-10).reduce((m, r) => Math.max(m, r.score), 0));
  const pageUrl = typeof location !== 'undefined' ? location.href.split(/[?#]/)[0] : '';

  const updateSettings = (n: Settings) => {
    saveSettings(n);
    applyLook(n);
    setStore((x) => ({ ...x, settings: n }));
  };

  const start = (c: Course) => {
    let items;
    if (c.id === 'custom') {
      saveCustom(custom);
      items = parseCustom(custom).items;
      if (!items.length) return;
    } else {
      items = buildItems(c, { weak: weakKeys(store.keyStats, 5, 3).map((w) => w.key) });
    }
    setLastCourse(c);
    setPhase({ kind: 'play', id: Date.now() + Math.random(), session: new Session(c, items, { style: s.style, learned: s.adapt ? store.learned : {} }) });
  };

  const finish = (r: SessionResult) => {
    if (r.correct === 0) {
      setPhase({ kind: 'select' });
      return;
    }
    const prev = store.history.filter((h) => h.course === r.course);
    const best = prev.length ? prev.reduce((a, b) => (b.score > a.score ? b : a)) : null;
    const rec: RecordItem = { at: r.at, mode: r.mode, course: r.course, label: r.label, ms: r.ms, correct: r.correct, miss: r.miss, kpm: r.kpm, wpm: r.wpm, acc: r.acc, score: r.score };
    const history = [...store.history, rec];
    const keyStats = mergeKeyStats(store.keyStats, r.keyStats);
    const day = ymd(r.at);
    const daily = { ...store.daily, [day]: (store.daily[day] ?? 0) + r.ms };
    const learned = s.adapt ? { ...store.learned, ...r.learned } : store.learned;
    const totalKeys = history.reduce((a, h) => a + h.correct, 0);
    const stNow = streak(Object.keys(daily), ymd(Date.now()));
    const got = earnedBadges({ history, streakBest: stNow.best, totalKeys });
    const newBadges = got.filter((id) => !store.badges[id]);
    const badges = { ...store.badges };
    for (const id of newBadges) badges[id] = r.at;
    saveHistory(history);
    saveKeyStats(keyStats);
    saveDaily(daily);
    saveLearned(learned);
    saveBadges(badges);
    setStore((x) => ({ ...x, history, keyStats, daily, learned, badges }));
    setPhase({ kind: 'result', r, best, newBadges });
  };

  // 途中でやめたときは記録しない
  const quit = () => setPhase({ kind: 'select' });

  const selectTab = (t: Tab) => {
    setTab(t);
    setPhase({ kind: 'select' });
  };

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % TABS.length;
    if (e.key === 'ArrowLeft') j = (i - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') j = 0;
    if (e.key === 'End') j = TABS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    selectTab(TABS[j].id);
    tabRefs.current[TABS[j].id]?.focus();
  };

  // 選ぶ画面: 測定タブではスペースキーでスタート
  useEffect(() => {
    if (phase.kind !== 'select' || tab !== 'test') return;
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== ' ' || /^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(t.tagName) || settingsOpen) return;
      e.preventDefault();
      start(testCourse(sec, lang));
    };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [phase.kind, tab, sec, lang, settingsOpen, store]);

  const exportData = () => {
    const blob = new Blob([exportJson(store)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tatan-records-${today}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const clearAll = () => {
    if (!confirm('練習の記録（履歴・苦手キー・連続日数・バッジ）をすべて消します。よろしいですか？')) return;
    clearRecords();
    setStore((x) => ({ ...x, history: [], keyStats: {}, daily: {}, badges: {}, learned: {} }));
  };

  const courseCards = (list: Course[]) => (
    <ul class="courses">
      {list.map((c) => (
        <li key={c.id}>
          <button type="button" class={`course${highlight === c.id ? ' is-pick' : ''}`} onClick={() => start(c)} data-course={c.id}>
            <span class="course-name">{c.label}</span>
            <span class="course-desc">{c.desc}</span>
            <span class="course-meta">{'count' in c.limit ? `${c.limit.count} 行` : `${c.limit.sec / 60} 分`}</span>
          </button>
        </li>
      ))}
    </ul>
  );

  const customParsed = parseCustom(custom);

  const selectView = () => {
    switch (tab) {
      case 'test':
        return (
          <div class="pick">
            <fieldset class="seg">
              <legend>時間</legend>
              {DURATIONS.map((d) => (
                <label key={d} class={sec === d ? 'is-on' : ''}>
                  <input type="radio" name="sec" checked={sec === d} onChange={() => setSec(d)} />
                  {d / 60} 分
                </label>
              ))}
            </fieldset>
            <fieldset class="seg">
              <legend>ことば</legend>
              {(
                [
                  ['ja', '日本語（ローマ字）'],
                  ['en', '英語'],
                ] as [Lang, string][]
              ).map(([v, l]) => (
                <label key={v} class={lang === v ? 'is-on' : ''}>
                  <input type="radio" name="lang" checked={lang === v} onChange={() => setLang(v)} />
                  {l}
                </label>
              ))}
            </fieldset>
            <button type="button" class="btn btn-primary btn-start" onClick={() => start(testCourse(sec, lang))}>
              {sec / 60} 分測定をスタート <kbd>Space</kbd>
            </button>
            <p class="hint">最初のキーを打った瞬間から計ります。日本語入力はオフ（半角英数）にしてください。</p>
          </div>
        );
      case 'practice':
        return (
          <div class="pick">
            <p class="pick-lead">F と J の突起に人さし指を置いて。画面のキーボードは指ごとに色分けしています。</p>
            <FingerLegend />
            {courseCards(PRACTICE)}
          </div>
        );
      case 'text':
        return <div class="pick">{courseCards(TEXTS)}</div>;
      case 'english':
        return (
          <div class="pick">
            {courseCards(ENGLISH)}
            <p class="hint">時間を決めて測るときは「測定」タブで「英語」を選んでください。大文字と小文字は区別します。</p>
          </div>
        );
      case 'custom':
        return (
          <div class="pick">
            <label class="field" for="custom-text">
              練習する文章（1 行ずつお題になります。漢字の行は「文｜よみ」）
            </label>
            <textarea id="custom-text" class="custom-text" rows={7} value={custom} onInput={(e) => setCustom((e.currentTarget as HTMLTextAreaElement).value)} placeholder={CUSTOM_SAMPLE} />
            <p class="hint" role="status">
              使える行: {customParsed.items.length}
              {customParsed.skipped.length > 0 && `・よみのない漢字があり飛ばす行: ${customParsed.skipped.length}（「文｜よみ」の形で書いてください）`}
            </p>
            <div class="row-btns">
              <button type="button" class="btn btn-primary" disabled={!customParsed.items.length} onClick={() => start(CUSTOM)}>
                この文章で練習
              </button>
              <button type="button" class="btn" onClick={() => setCustom(CUSTOM_SAMPLE)}>
                例を入れる
              </button>
              <button type="button" class="btn btn-ghost" onClick={() => setCustom('')} disabled={!custom}>
                消す
              </button>
            </div>
            <p class="hint">貼り付けた文章はこの端末の中だけで使い、外部には送信しません。</p>
          </div>
        );
      case 'growth':
        return (
          <Growth
            history={store.history}
            keyStats={store.keyStats}
            streak={st}
            msToday={msToday}
            goalMin={s.goalMin}
            badges={store.badges}
            layout={s.layout}
            onGoal={(m) => updateSettings({ ...s, goalMin: m })}
            onExport={exportData}
            onClear={clearAll}
            onWeak={() => start(courseById('weak')!)}
          />
        );
    }
  };

  return (
    <div class="app">
      {mobile && <MobileNotice url={pageUrl} />}
      <div class="status" aria-label="今日の状況" role="group">
        <span class="st-item">
          <span class="st-k">段位</span>
          <span class="st-v" data-testid="st-rank">
            Lv.{rank.lv} {rank.name}
          </span>
        </span>
        <span class="st-item">
          <span class="st-k">連続</span>
          <span class="st-v" data-testid="st-streak">
            {st.current} 日
          </span>
        </span>
        <span class="st-item st-goal">
          <span class="st-k">今日</span>
          <span class="st-v">
            {goal.min}/{s.goalMin} 分
          </span>
          <span class="st-bar" aria-hidden="true">
            <span style={{ width: `${goal.pct}%` }} />
          </span>
        </span>
        <button type="button" class="btn btn-ghost st-set" onClick={() => setSettingsOpen(true)} aria-haspopup="dialog">
          ⚙ 設定
        </button>
      </div>
      <div class="tabs" role="tablist" aria-label="練習の種類">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[t.id] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="panel"
            tabIndex={tab === t.id ? 0 : -1}
            class="tab"
            onClick={() => selectTab(t.id)}
            onKeyDown={(e) => onTabKey(e as unknown as KeyboardEvent, i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div class="panel" role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`}>
        {phase.kind === 'select' && selectView()}
        {phase.kind === 'play' && <Play key={phase.id} session={phase.session} settings={s} onFinish={finish} onQuit={quit} />}
        {phase.kind === 'result' && (
          <Result
            r={phase.r}
            best={phase.best}
            newBadges={phase.newBadges}
            pageUrl={pageUrl}
            onAgain={() => lastCourse && start(lastCourse)}
            onBack={() => setPhase({ kind: 'select' })}
            onWeak={() => start(courseById('weak')!)}
          />
        )}
      </div>
      {phase.kind === 'select' && tab !== 'growth' && <AdSlot />}
      <SettingsDialog open={settingsOpen} settings={s} onChange={updateSettings} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
