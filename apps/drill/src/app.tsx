import { createPortal } from 'preact/compat';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { generate, reviveProblems } from './gen/index.ts';
import { ALL_LEVELS, TOPICS, levelById, matchLevel, topicById, type Layout, type TopicId } from './gen/topics.ts';
import type { Problem } from './gen/types.ts';
import { pageSize } from './lib/layout.ts';
import { bestTime, dropMissed, pushMissed, sanitizeRecords, streak, tagStats, type Session } from './lib/records.ts';
import { dailySeed, randomSeed } from './lib/rng.ts';
import { autoTitle, decodeShare, encodeShare, sanitize, type Settings } from './lib/settings.ts';
import { load, remove, save } from './lib/storage.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { LevelPicker, MasuOptions, Options, PrintOptions, SeedBox, TopicTabs } from './components/Controls.tsx';
import { Favorites, MAX_FAVS, type Fav } from './components/Favorites.tsx';
import { Records } from './components/Records.tsx';
import { MasuSheets, ProblemSheets, type SheetMeta } from './components/Sheet.tsx';
import { Solve, type FinishInfo } from './components/Solve.tsx';
import { Dialog, copyText } from './components/ui.tsx';

export type Boot = { page: string; topic?: string; level?: string; layout?: string; grade?: number };

const THEME_KEY = 'drill:theme';
type Theme = 'auto' | 'light' | 'dark';
const APPS_ROOT = import.meta.env.VITE_APPS_ROOT_NORM || '/bosai_site/';
const MM_PX = 96 / 25.4;

function initialSettings(boot: Boot): { s: Settings; fromShare: boolean } {
  const hash = typeof location !== 'undefined' ? location.hash : '';
  const m = hash.match(/[#&]s=([A-Za-z0-9_-]+)/);
  if (m) {
    const shared = decodeShare(m[1]);
    if (shared) return { s: shared, fromShare: true };
  }
  const saved = load<unknown>('settings', null);
  const s = sanitize(saved, randomSeed());
  if (boot.page !== 'top' && boot.topic && TOPICS.some((t) => t.id === boot.topic)) {
    s.topic = boot.topic as TopicId;
    const lv = boot.level ? levelById(boot.level) : undefined;
    if (lv && lv.topic === s.topic) s.opts = { ...s.opts, [s.topic]: structuredClone(lv.opts) };
    if (boot.layout === 'hissan' || boot.layout === 'expr') s.layout = { ...s.layout, [s.topic]: boot.layout };
    s.title = '';
  }
  return { s, fromShare: false };
}

export function App({ boot }: { boot: Boot }) {
  const init = useMemo(() => initialSettings(boot), []);
  const [s, setS] = useState<Settings>(init.s);
  const [grade, setGrade] = useState<number>(boot.grade ?? 0);
  const [mode, setMode] = useState<'sheet' | 'solve'>('sheet');
  const [solveSet, setSolveSet] = useState<{ problems: Problem[]; title: string; key: number } | null>(null);
  const [records, setRecords] = useState<Session[]>(() => sanitizeRecords(load('records', [])));
  const [missed, setMissed] = useState<Problem[]>(() => reviveProblems(load('missed', [])));
  const [favs, setFavs] = useState<Fav[]>(() => {
    const v = load<unknown>('favs', []);
    return Array.isArray(v) ? v.filter((f) => f && typeof f.name === 'string').map((f) => ({ name: String(f.name).slice(0, 30), at: Number(f.at) || 0, s: sanitize(f.s) })) : [];
  });
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const t = localStorage.getItem(THEME_KEY);
      return t === 'light' || t === 'dark' ? t : 'auto';
    } catch {
      return 'auto';
    }
  });
  const [dialog, setDialog] = useState<'share' | 'keys' | 'print' | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimer = useRef<number>(0);
  const toast = (m: string) => {
    setToastMsg(m);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(''), 2600);
  };

  const upd = (patch: Partial<Settings>) => setS((prev) => ({ ...prev, ...patch }));
  const setOpts = (o: Record<string, unknown>) => setS((prev) => ({ ...prev, opts: { ...prev.opts, [prev.topic]: o } }));
  const setLayout = (l: Layout) => setS((prev) => ({ ...prev, layout: { ...prev.layout, [prev.topic]: l } }));
  const setTopic = (t: TopicId) => setS((prev) => ({ ...prev, topic: t }));

  // 保存（端末の中だけ）
  useEffect(() => {
    save('settings', s);
  }, [s]);
  useEffect(() => {
    if (init.fromShare) toast('共有された設定でプリントを開きました');
  }, []);

  useEffect(() => {
    if (theme === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
    try {
      if (theme === 'auto') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* 保存できなくても動かす */
    }
  }, [theme]);

  const topic = topicById(s.topic);
  const level = matchLevel(topic, s.opts[s.topic] ?? {});
  const title = s.title.trim() || autoTitle(s, level?.name);
  const problems = useMemo(() => generate(s), [s.topic, s.opts, s.layout, s.count, s.seed]);
  const today = dailySeed(new Date());
  const daily = s.seed === today;

  const meta: SheetMeta = { title, paper: s.paper, orient: s.orient, nameDate: s.nameDate, seed: s.seed, footer: 'Drill（どりる）' };

  // 印刷の紙の大きさ（@page）
  useEffect(() => {
    let el = document.getElementById('drill-page') as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = 'drill-page';
      document.head.append(el);
    }
    const p = pageSize(s.paper, s.orient);
    el.textContent = `@page{size:${p.w}mm ${p.h}mm;margin:0}`;
  }, [s.paper, s.orient]);

  const newSeed = () => {
    upd({ seed: randomSeed() });
    toast('新しい問題にしました');
  };
  const dailyToggle = () => {
    upd({ seed: today });
    toast('今日の問題にしました（日付から作るので、明日はちがう問題になります）');
  };
  const doPrint = () => {
    setDialog(null);
    // 印刷のダイアログが開くまで画面が止まるので、描画が済んでから呼ぶ
    requestAnimationFrame(() => window.print());
  };
  const startSolve = (list?: Problem[], t?: string) => {
    if (s.topic === 'masu') return;
    setSolveSet((prev) => ({ problems: list ?? problems, title: t ?? title, key: (prev?.key ?? 0) + 1 }));
    setMode('solve');
  };

  const onFinish = (set: { problems: Problem[]; title: string }) => (ok: boolean[], ms: number): FinishInfo => {
    const at = Date.now();
    const prevBest = bestTime(records, set.title);
    const sess: Session = { at, topic: s.topic, title: set.title, total: ok.length, correct: ok.filter(Boolean).length, ms, tags: tagStats(set.problems, ok) };
    const next = [...records, sess].slice(-300);
    setRecords(next);
    save('records', next);
    const wrong = set.problems.filter((_, i) => !ok[i]);
    const right = set.problems.filter((_, i) => ok[i]);
    const m = pushMissed(dropMissed(missed, right), wrong);
    setMissed(m);
    save('missed', m);
    return { best: bestTime(next, set.title), prevBest, streak: streak(next, at).days };
  };

  // キーボード操作（入力中は効かない）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable], .dlg')) return;
      const k = e.key.toLowerCase();
      if (mode === 'solve') {
        if (e.key === 'Escape') setMode('sheet');
        return;
      }
      if (k === 'n') newSeed();
      else if (k === 'p') doPrint();
      else if (k === 's' && s.topic !== 'masu') startSolve();
      else if (k === 'd') dailyToggle();
      else if (e.key === '?') setDialog('keys');
      else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  // プレビューの縮小（紙の幅を画面の幅に合わせる）
  const pvRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [pv, setPv] = useState({ scale: 0.5, h: 0 });
  const page = pageSize(s.paper, s.orient);
  useLayoutEffect(() => {
    const el = pvRef.current;
    const inner = innerRef.current;
    if (!el || !inner) return;
    // transform で縮めても元の高さのまま場所を取るので、縮めた高さを枠に入れる
    const fit = () => {
      const scale = Math.min(1, el.clientWidth / (page.w * MM_PX));
      setPv({ scale, h: Math.ceil(inner.offsetHeight * scale) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [page.w, mode]);

  const sheets = s.topic === 'masu' ? <MasuSheets m={s.masu} meta={meta} /> : <ProblemSheets problems={problems} meta={meta} answers={s.answers} />;
  const printRoot = typeof document !== 'undefined' ? document.getElementById('print-root') : null;
  const shareUrl = typeof location !== 'undefined' ? `${location.origin}${location.pathname}#s=${encodeShare(s)}` : '';
  const sheetCount = s.topic === 'masu' ? null : problems.length;
  const gradeLevels = grade ? ALL_LEVELS.filter((l) => l.grade === grade) : [];

  return (
    <div class="app" data-mode={mode}>
      <div class="toolbar">
        <TopicTabs s={s} onTopic={setTopic} />
        <div class="tool-btns">
          <button type="button" class="btn-icon theme-btn" onClick={() => setTheme(theme === 'auto' ? 'dark' : theme === 'dark' ? 'light' : 'auto')} aria-label={`画面の色: ${theme === 'auto' ? '自動' : theme === 'dark' ? 'ダーク' : 'ライト'}（押して切り替え）`}>
            {theme === 'dark' ? '🌙' : theme === 'light' ? '☀️' : '🌓'}
          </button>
          <button type="button" class="btn-icon" onClick={() => setDialog('keys')} aria-label="キーボード操作">
            ⌨
          </button>
        </div>
      </div>

      {mode === 'solve' && solveSet ? (
        <div id="panel" role="tabpanel" aria-labelledby={`tab-${s.topic}`}>
        <Solve
          key={solveSet.key}
          problems={solveSet.problems}
          title={solveSet.title}
          onFinish={onFinish(solveSet)}
          onExit={() => setMode('sheet')}
          onNew={() => {
            const seed = randomSeed();
            const next = { ...s, seed };
            setS(next);
            setSolveSet({ problems: generate(next), title, key: solveSet.key + 1 });
          }}
          onRetry={(list) => setSolveSet({ problems: list, title: list.length === solveSet.problems.length ? solveSet.title : 'まちがえた問題', key: solveSet.key + 1 })}
        />
        </div>
      ) : (
        <div class="layout" id="panel" role="tabpanel" aria-labelledby={`tab-${s.topic}`}>
          <div class="side">
            {grade ? (
              <section class="card grade-picks" aria-labelledby="gp-h">
                <h2 class="card-h" id="gp-h">
                  {grade}年生のおすすめ
                </h2>
                <div class="levels">
                  {gradeLevels.map((l) => {
                    const on = l.topic === s.topic && matchLevel(topicById(l.topic), s.opts[l.topic] ?? {})?.id === l.id;
                    return (
                      <button key={l.id} type="button" class={`level${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setS((prev) => ({ ...prev, topic: l.topic, opts: { ...prev.opts, [l.topic]: structuredClone(l.opts) } }))}>
                        <span class="t-badge">{topicById(l.topic).short}</span>
                        {l.name}
                      </button>
                    );
                  })}
                  <button type="button" class="level" data-topic="masu" aria-pressed={s.topic === 'masu'} onClick={() => setTopic('masu')}>
                    <span class="t-badge">マス目</span>漢字・ひらがな練習
                  </button>
                </div>
              </section>
            ) : null}
            {s.topic === 'masu' ? <MasuOptions s={s} upd={upd} /> : <LevelPicker s={s} setOpts={setOpts} grade={grade} setGrade={setGrade} />}
            <Options s={s} setOpts={setOpts} setLayout={setLayout} appsRoot={APPS_ROOT} />
            <PrintOptions s={s} upd={upd} />
            {s.topic !== 'masu' ? <SeedBox s={s} upd={upd} onNew={newSeed} onDaily={dailyToggle} daily={daily} /> : null}
            <Favorites
              favs={favs}
              current={title}
              onSave={(name) => {
                const next = [{ name: name.slice(0, 30), s: { ...s }, at: Date.now() }, ...favs.filter((f) => f.name !== name)].slice(0, MAX_FAVS);
                setFavs(next);
                save('favs', next);
                toast(`「${name}」を保存しました`);
              }}
              onLoad={(f) => {
                setS(sanitize(f.s, s.seed));
                toast(`「${f.name}」を開きました`);
              }}
              onDelete={(f) => {
                const next = favs.filter((x) => x !== f);
                setFavs(next);
                save('favs', next);
              }}
            />
          </div>

          <div class="main-col">
            <div class="actions" role="group" aria-label="プリントの操作">
              <button type="button" class="btn primary" onClick={() => setDialog('print')} data-testid="print">
                🖨 印刷・PDF
              </button>
              {s.topic !== 'masu' ? (
                <>
                  <button type="button" class="btn accent" onClick={() => startSolve()} data-testid="solve-start">
                    ✏️ 画面で解く
                  </button>
                  <button type="button" class="btn" onClick={newSeed}>
                    🔀 新しい問題
                  </button>
                </>
              ) : null}
              <button type="button" class="btn" onClick={() => setDialog('share')}>
                🔗 共有
              </button>
            </div>
            <p class="pv-info" aria-live="polite">
              {title}
              {sheetCount !== null ? `・${sheetCount}問` : ''}・{s.paper}
              {s.orient === 'portrait' ? '縦' : '横'}
              {s.topic !== 'masu' && s.answers ? '・答えつき' : ''}
            </p>
            <div class="preview" ref={pvRef} aria-label="印刷プレビュー" role="region" style={{ height: pv.h ? `${pv.h}px` : undefined }}>
              <div class="pv-scale" ref={innerRef} style={{ transform: `scale(${pv.scale})`, width: `${page.w}mm` }}>
                {sheets}
              </div>
            </div>
            <AdSlot />
            <Records
              records={records}
              missed={missed}
              now={Date.now()}
              onMissed={() => startSolve(missed.slice(-20), 'まちがえた問題')}
              onClear={() => {
                if (!confirm('記録とまちがえた問題を、この端末から消しますか？')) return;
                setRecords([]);
                setMissed([]);
                remove('records');
                remove('missed');
              }}
            />
          </div>
        </div>
      )}

      {printRoot ? createPortal(<div class="print-sheets">{sheets}</div>, printRoot) : null}

      {dialog === 'print' ? (
        <Dialog title="印刷・PDF に保存" onClose={() => setDialog(null)} id="print-dlg">
          <p>
            ブラウザの印刷の画面が開きます。PDF にするときは、送信先（プリンター）で「PDF に保存」を選んでください。
          </p>
          <ul class="tips">
            <li>
              用紙は <strong>{s.paper}（{s.orient === 'portrait' ? '縦' : '横'}）</strong>、倍率は「100%」または「既定」にします。
            </li>
            <li>「ヘッダーとフッター」はオフにすると、紙面がきれいに収まります。</li>
            {s.topic !== 'masu' && s.answers ? <li>答えのページは、問題のページのあとに続きます。</li> : null}
          </ul>
          <div class="dlg-actions">
            <button type="button" class="btn primary" onClick={doPrint} data-autofocus data-testid="print-go">
              印刷する
            </button>
          </div>
        </Dialog>
      ) : null}
      {dialog === 'share' ? (
        <Dialog title="このプリントを共有" onClose={() => setDialog(null)} id="share-dlg">
          <p>同じ設定・同じシードのプリントが開く URL です。設定は URL の「#」より後ろに入るので、サーバーには送られません。</p>
          <label class="field">
            <span>共有 URL</span>
            <input type="text" readOnly value={shareUrl} onFocus={(e) => (e.currentTarget as HTMLInputElement).select()} />
          </label>
          <div class="dlg-actions">
            <button type="button" class="btn primary" onClick={async () => toast((await copyText(shareUrl)) ? 'URL をコピーしました' : 'コピーできませんでした')}>
              URL をコピー
            </button>
          </div>
        </Dialog>
      ) : null}
      {dialog === 'keys' ? (
        <Dialog title="キーボード操作" onClose={() => setDialog(null)} id="keys-dlg">
          <dl class="keys">
            <dt><kbd>N</kbd></dt><dd>新しい問題</dd>
            <dt><kbd>D</kbd></dt><dd>今日の問題</dd>
            <dt><kbd>P</kbd></dt><dd>印刷・PDF</dd>
            <dt><kbd>S</kbd></dt><dd>画面で解く（採点モード）</dd>
            <dt><kbd>Enter</kbd></dt><dd>採点モードで次の答えへ（最後は答え合わせ）</dd>
            <dt><kbd>Esc</kbd></dt><dd>採点モードをやめる・ダイアログを閉じる</dd>
            <dt><kbd>←</kbd><kbd>→</kbd></dt><dd>プリントの種類（タブ）を切り替え</dd>
            <dt><kbd>?</kbd></dt><dd>この一覧</dd>
          </dl>
        </Dialog>
      ) : null}
      <div class="toast" role="status" aria-live="polite">
        {toastMsg}
      </div>
    </div>
  );
}
