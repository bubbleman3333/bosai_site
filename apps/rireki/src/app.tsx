import { createPortal } from 'preact/compat';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { checkResume, countByLevel, type Issue } from './core/checks.ts';
import { freshStore, loadStore, saveStore, todayYmd, wipeAll } from './core/store.ts';
import type { Paper, Resume, Store, Theme } from './core/types.ts';
import type { ExampleKind, Situation } from './data/examples.ts';
import { AdSlot } from './components/AdSlot.tsx';
import { CvEditor } from './components/CvEditor.tsx';
import { Drafts } from './components/Drafts.tsx';
import { Examples } from './components/Examples.tsx';
import { Hayami } from './components/Hayami.tsx';
import { ResumeEditor } from './components/ResumeEditor.tsx';
import { CvSheet, ResumeSheets } from './components/sheets.tsx';
import { Dialog, Toast } from './components/ui.tsx';

type Tab = 'resume' | 'cv' | 'hayami' | 'examples' | 'drafts';
type Doc = 'resume' | 'cv';
const TABS: { id: Tab; label: string }[] = [
  { id: 'resume', label: '履歴書' },
  { id: 'cv', label: '職務経歴書' },
  { id: 'hayami', label: '学歴の早見表' },
  { id: 'examples', label: '文例' },
  { id: 'drafts', label: '下書き・保存' },
];

/** A4・B5 の紙の幅（px、96dpi） */
const PAPER_PX: Record<Paper, number> = { A4: (210 / 25.4) * 96, B5: (182 / 25.4) * 96 };
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const MOD = isMac ? '⌘' : 'Ctrl';

function parseInit(init: string | undefined) {
  const q = new URLSearchParams(init ?? '');
  const tab = (TABS.find((t) => t.id === q.get('tab'))?.id ?? 'resume') as Tab;
  const k = q.get('k');
  const s = q.get('s');
  return {
    tab,
    kind: (['motivation', 'pr', 'wish'].includes(k ?? '') ? k : 'motivation') as ExampleKind,
    tag: (['shinsotsu', 'tenshoku', 'arubaito', 'part', 'mikeiken', 'blank'].includes(s ?? '') ? s : '') as Situation | '',
    format: q.get('f') === 'jis' || q.get('f') === 'mhlw' ? (q.get('f') as Resume['format']) : null,
    paper: q.get('p') === 'B5' || q.get('p') === 'A4' ? (q.get('p') as Paper) : null,
    sec: q.get('sec') ?? '',
    course: q.get('c'),
  };
}

const isBlank = (r: Resume) => !r.name && !r.birth && !r.edu.length && !r.work.length && !r.motivation;

/** 紙面を枠の幅に合わせて縮小して見せる（印刷は別の実寸のもの） */
function Preview(p: { paper: Paper; children: preact.ComponentChildren; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.5);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setZoom(Math.min(1, Math.max(0.2, (el.clientWidth - 2) / PAPER_PX[p.paper])));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [p.paper]);
  return (
    <div class="preview" ref={ref} role="region" aria-label={p.label} data-testid="preview" data-zoom={zoom.toFixed(3)}>
      <div class="preview-zoom" style={{ zoom }}>
        {p.children}
      </div>
    </div>
  );
}

export function App({ init }: { init?: string }) {
  const boot = useMemo(() => parseInit(init), [init]);
  const [store, setStoreRaw] = useState<Store>(() => {
    const s = loadStore();
    const cur = s.drafts.find((d) => d.id === s.current)!;
    // ランディングの初期設定は、まだ何も書いていない下書きにだけ当てる
    if (isBlank(cur) && (boot.format || boot.paper || boot.course)) {
      const patched: Resume = {
        ...cur,
        format: boot.format ?? cur.format,
        paper: boot.paper ?? cur.paper,
        adjust: boot.course ? { ...cur.adjust, course: boot.course as Resume['adjust']['course'] } : cur.adjust,
      };
      return { ...s, drafts: s.drafts.map((d) => (d.id === cur.id ? patched : d)) };
    }
    return s;
  });
  const [tab, setTab] = useState<Tab>(boot.tab);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [exKind, setExKind] = useState<ExampleKind>(boot.kind);
  const [exTag, setExTag] = useState<Situation | ''>(boot.tag);
  const [dlg, setDlg] = useState<'' | 'checks' | 'print' | 'wipe' | 'help'>('');
  const [toast, setToast] = useState('');
  const [saved, setSaved] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [printDoc, setPrintDoc] = useState<Doc>(boot.tab === 'cv' ? 'cv' : 'resume');
  const dirty = useRef(false);
  const toastTimer = useRef<number>(0);
  const today = todayYmd();

  const r = store.drafts.find((d) => d.id === store.current) ?? store.drafts[0];
  const issues = useMemo(() => checkResume(r, today), [r, today]);
  const counts = countByLevel(issues);

  const notify = (m: string) => {
    setToast(m);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3500);
  };
  const setStore = (s: Store) => {
    dirty.current = true;
    setStoreRaw(s);
  };
  const set = (patch: Partial<Resume>) => setStore({ ...store, drafts: store.drafts.map((d) => (d.id === r.id ? { ...d, ...patch, updatedAt: Date.now() } : d)) });

  // 自動保存（入力が止まって 400ms 後）
  useEffect(() => {
    if (!dirty.current) return;
    const t = setTimeout(() => setSaved(saveStore(store) ? 'ok' : 'fail'), 400);
    return () => clearTimeout(t);
  }, [store]);
  // ページを離れる・隠れるときは、待たずに保存する
  const latest = useRef(store);
  latest.current = store;
  useEffect(() => {
    const flush = () => {
      if (dirty.current) saveStore(latest.current);
    };
    const onVis = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
  const saveNow = () => {
    const ok = saveStore(latest.current);
    setSaved(ok ? 'ok' : 'fail');
    notify(ok ? 'この端末に保存しました' : '保存できませんでした（容量がいっぱいです。写真の多い下書きを削除してください）');
  };

  // テーマ（編集画面だけ。紙面はいつも白）
  useEffect(() => {
    const t = store.settings.theme;
    if (t === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = t;
  }, [store.settings.theme]);

  // 印刷する紙の大きさ（@page）
  useEffect(() => {
    let el = document.getElementById('rk-page') as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = 'rk-page';
      document.head.append(el);
    }
    // B5 は日本の履歴書で使う JIS B5（182×257mm）。CSS の「B5」は ISO B5（176×250mm）なので mm で書く
    el.textContent = printDoc === 'cv' ? '@page{size:210mm 297mm;margin:14mm 16mm}' : `@page{size:${r.paper === 'B5' ? '182mm 257mm' : '210mm 297mm'};margin:0}`;
  }, [printDoc, r.paper]);

  // 印刷するもの（履歴書・職務経歴書）はタブに合わせる
  useEffect(() => {
    if (tab === 'cv') setPrintDoc('cv');
    else if (tab === 'resume') setPrintDoc('resume');
  }, [tab]);

  // ランディングの指定（sec=photo など）へ移動
  useEffect(() => {
    if (!boot.sec) return;
    // 該当の欄（PDF のページなら「印刷・PDF」のボタン）を枠で目立たせる。最初の画面の位置は動かさない
    const map: Record<string, string> = { photo: '#sec-photo', licenses: '#sec-licenses', history: '#sec-history', output: '[data-testid="open-print"]' };
    const sel = map[boot.sec];
    if (sel) requestAnimationFrame(() => document.querySelector(sel)?.classList.add('flash'));
  }, []);

  const print = (doc: Doc) => {
    setPrintDoc(doc);
    setDlg('');
    // 描画が済んでから印刷の画面を開く
    setTimeout(() => window.print(), 60);
  };

  const goField = (field: string) => {
    setDlg('');
    const isCv = field.startsWith('cv.');
    setTab(isCv ? 'cv' : 'resume');
    setView('edit');
    // ダイアログが閉じてフォーカスが戻ったあとで移す
    setTimeout(() =>
      requestAnimationFrame(() => {
        const sel = `[data-field="${field}"]`;
        const el = document.querySelector<HTMLElement>(`#app ${sel}`) ?? document.querySelector<HTMLElement>(`#app [data-field="${field.split('.')[0]}"]`);
        if (!el) return;
        el.closest('details')?.setAttribute('open', '');
        el.scrollIntoView({ block: 'center' });
        el.focus();
      }),
    40);
  };

  const doWipe = () => {
    const n = wipeAll();
    dirty.current = false;
    setStoreRaw(freshStore());
    setSaved('idle');
    setDlg('');
    setTab('resume');
    notify(`この端末から消去しました（${n} 件のデータ）。ダウンロードしたファイルがあれば削除してください。`);
  };

  // キーボード操作
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveNow();
      } else if (mod && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        print(tab === 'cv' ? 'cv' : 'resume');
      } else if (e.altKey && /^[1-5]$/.test(e.key)) {
        e.preventDefault();
        setTab(TABS[+e.key - 1].id);
      } else if (e.key === '?' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        setDlg('help');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onTabKey = (e: KeyboardEvent, i: number) => {
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : null;
    if (n === null) return;
    e.preventDefault();
    const t = TABS[(n + TABS.length) % TABS.length];
    setTab(t.id);
    requestAnimationFrame(() => document.getElementById(`tab-${t.id}`)?.focus());
  };

  const setTheme = (theme: Theme) => {
    const next = { ...store, settings: { ...store.settings, theme } };
    setStore(next);
    // 色の設定は次に開いたときの最初の描画で使うので、すぐ保存する
    saveStore(next);
  };
  const docTab = tab === 'resume' || tab === 'cv';

  return (
    <div class="app" data-tab={tab}>
      <div class="bar" role="toolbar" aria-label="操作">
        <div class="bar-l">
          <label class="sr-only" for="draft-sel">
            編集中の下書き
          </label>
          <select id="draft-sel" class="draft-sel" value={store.current} onChange={(e) => setStore({ ...store, current: e.currentTarget.value })} data-testid="draft-select">
            {store.drafts.map((d) => (
              <option value={d.id} key={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <span class={`save-state ${saved}`} data-testid="save-state" aria-live="polite">
            {saved === 'ok' ? 'この端末に保存済み' : saved === 'fail' ? '保存できません（容量）' : '端末の中だけに保存'}
          </span>
        </div>
        <div class="bar-r">
          <button type="button" class={`btn check-btn${counts.error ? ' has-err' : ''}`} onClick={() => setDlg('checks')} data-testid="open-checks">
            チェック
            <span class="cnt" aria-label={`要修正 ${counts.error} 件、注意 ${counts.warn} 件`}>
              {counts.error + counts.warn}
            </span>
          </button>
          <button type="button" class="btn primary" onClick={() => setDlg('print')} data-testid="open-print">
            印刷・PDF
          </button>
          <button type="button" class="btn wipe-btn" onClick={() => setDlg('wipe')} data-testid="wipe">
            この端末から消去
          </button>
          <label class="sr-only" for="theme-sel">
            画面の色
          </label>
          <select id="theme-sel" class="theme-sel" value={store.settings.theme} onChange={(e) => setTheme(e.currentTarget.value as Theme)} data-testid="theme">
            <option value="auto">色: 自動</option>
            <option value="light">色: ライト</option>
            <option value="dark">色: ダーク</option>
          </select>
          <button type="button" class="icon-btn" aria-label="キーボード操作の一覧" onClick={() => setDlg('help')}>
            ?
          </button>
        </div>
      </div>

      <div class="tabs" role="tablist" aria-label="機能">
        {TABS.map((t, i) => (
          <button
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            key={t.id}
            aria-selected={tab === t.id}
            aria-controls="panel"
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} class={`panel view-${view}`}>
        {docTab && (
          <div class="view-switch" role="group" aria-label="表示">
            <button type="button" aria-pressed={view === 'edit'} class={view === 'edit' ? 'on' : ''} onClick={() => setView('edit')} data-testid="view-edit">
              入力
            </button>
            <button type="button" aria-pressed={view === 'preview'} class={view === 'preview' ? 'on' : ''} onClick={() => {
                setView('preview');
                requestAnimationFrame(() => document.getElementById('panel')?.scrollIntoView({ block: 'start' }));
              }} data-testid="view-preview">
              プレビュー
            </button>
          </div>
        )}
        {docTab ? (
          <div class="work">
            <div class="work-edit">
              {tab === 'resume' ? (
                <ResumeEditor
                  r={r}
                  set={set}
                  today={today}
                  goHayami={() => setTab('hayami')}
                  goExamples={(k) => {
                    setExKind(k);
                    setExTag('');
                    setTab('examples');
                  }}
                />
              ) : (
                <CvEditor
                  r={r}
                  set={set}
                  goExamples={() => {
                    setExKind('pr');
                    setTab('examples');
                  }}
                />
              )}
              <AdSlot />
            </div>
            <div class="work-preview">
              <div class="pv-head">
                <p class="pv-title">{tab === 'resume' ? `プレビュー（${r.paper}・2 枚・${r.format === 'mhlw' ? '厚生労働省の様式例' : 'JIS 規格の様式'}）` : 'プレビュー（A4）'}</p>
                {issues.length > 0 && tab === 'resume' && (
                  <button type="button" class="link-btn" onClick={() => setDlg('checks')}>
                    要修正 {counts.error}・注意 {counts.warn}・確認 {counts.info}
                  </button>
                )}
              </div>
              {tab === 'resume' ? (
                <Preview paper={r.paper} label="履歴書のプレビュー">
                  <ResumeSheets r={r} today={today} />
                </Preview>
              ) : (
                <Preview paper="A4" label="職務経歴書のプレビュー">
                  <CvSheet r={r} today={today} />
                </Preview>
              )}
            </div>
          </div>
        ) : tab === 'hayami' ? (
          <Hayami
            r={r}
            set={set}
            onInserted={() => {
              notify('学歴欄に入れました。学校名の【　】を書き換えてください。');
              setTab('resume');
              requestAnimationFrame(() => document.getElementById('sec-history')?.scrollIntoView({ block: 'start' }));
            }}
          />
        ) : tab === 'examples' ? (
          <Examples r={r} set={set} kind={exKind} setKind={setExKind} tag={exTag} setTag={setExTag} notify={notify} />
        ) : (
          <Drafts store={store} setStore={setStore} open={(id) => { setStore({ ...store, current: id }); setTab('resume'); }} notify={notify} wipe={() => setDlg('wipe')} />
        )}
      </div>

      <Dialog open={dlg === 'checks'} onClose={() => setDlg('')} title="よくある間違いのチェック" testId="checks-dialog" wide>
        {issues.length === 0 ? (
          <p class="msg ok">見つかった問題はありません。印刷する前に、もう一度全体を読み返しましょう。</p>
        ) : (
          <>
            <p class="hint">押すと、その欄に移動します。自動では書き換えません。</p>
            <ul class="issues" data-testid="issues">
              {issues.map((x: Issue) => (
                <li key={x.id} class={`issue ${x.level}`} data-issue={x.id}>
                  <button type="button" onClick={() => goField(x.field)}>
                    <span class="lv">{x.level === 'error' ? '要修正' : x.level === 'warn' ? '注意' : '確認'}</span>
                    {x.msg}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Dialog>

      <Dialog open={dlg === 'print'} onClose={() => setDlg('')} title="印刷・PDF で保存" testId="print-dialog">
        {counts.error > 0 && (
          <p class="msg err">
            要修正が {counts.error} 件あります。
            <button type="button" class="link-btn" onClick={() => setDlg('checks')}>
              チェックを見る
            </button>
          </p>
        )}
        <ol class="steps">
          <li>下のボタンで印刷の画面を開きます（用紙は {printDoc === 'cv' ? 'A4' : r.paper} が自動で選ばれます）。</li>
          <li>PDF にするときは、送信先（プリンター）を「PDF に保存」にします。</li>
          <li>倍率は 100%（「実際のサイズ」）、余白は「なし」かデフォルト、「ヘッダーとフッター」はオフにします。</li>
        </ol>
        <p class="hint">PDF はこの端末の中で作られ、外部には送信されません。共用のパソコンでは、保存した PDF を使い終わったら削除してください。</p>
        <p class="dlg-actions">
          <button type="button" class="btn primary" onClick={() => print('resume')} data-testid="print-resume">
            履歴書（{r.paper}・2 枚）を印刷
          </button>
          <button type="button" class="btn" onClick={() => print('cv')} data-testid="print-cv">
            職務経歴書（A4）を印刷
          </button>
        </p>
      </Dialog>

      <Dialog open={dlg === 'wipe'} onClose={() => setDlg('')} title="この端末から消去" testId="wipe-dialog">
        <p>この端末のブラウザに保存している Rireki の下書き（{store.drafts.length} 件）・写真・設定をすべて消します。元には戻せません。</p>
        <p class="hint">学校・図書館・職場などの共用パソコンで使ったときは、必ず消してください。残しておきたい場合は、先に「下書き・保存」からバックアップを自分の USB メモリなどに保存します。</p>
        <p class="dlg-actions">
          <button type="button" class="btn danger" onClick={doWipe} data-testid="wipe-confirm">
            すべて消去する
          </button>
          <button type="button" class="btn" onClick={() => setDlg('')}>
            やめる
          </button>
        </p>
      </Dialog>

      <Dialog open={dlg === 'help'} onClose={() => setDlg('')} title="キーボード操作" testId="help-dialog">
        <dl class="keys">
          <dt>
            <kbd>{MOD}</kbd> + <kbd>S</kbd>
          </dt>
          <dd>この端末に保存（入力は自動でも保存されます）</dd>
          <dt>
            <kbd>{MOD}</kbd> + <kbd>P</kbd>
          </dt>
          <dd>印刷・PDF（表示中の書類）</dd>
          <dt>
            <kbd>Alt</kbd> + <kbd>1</kbd>〜<kbd>5</kbd>
          </dt>
          <dd>履歴書・職務経歴書・早見表・文例・下書きの切り替え</dd>
          <dt>
            <kbd>←</kbd> <kbd>→</kbd>
          </dt>
          <dd>（上のタブで）タブの移動</dd>
          <dt>
            <kbd>Enter</kbd>
          </dt>
          <dd>（学歴・職歴の内容の欄で）下に行を追加</dd>
          <dt>
            <kbd>Alt</kbd> + <kbd>↑</kbd> <kbd>↓</kbd>
          </dt>
          <dd>（学歴・職歴の内容の欄で）行を上下に移動</dd>
          <dt>
            <kbd>?</kbd>
          </dt>
          <dd>この一覧</dd>
        </dl>
      </Dialog>

      <Toast msg={toast} />

      {createPortal(
        <div id="print-root" aria-hidden="true" data-doc={printDoc}>
          {printDoc === 'cv' ? <CvSheet r={r} today={today} /> : <ResumeSheets r={r} today={today} />}
        </div>,
        document.body,
      )}
    </div>
  );
}
