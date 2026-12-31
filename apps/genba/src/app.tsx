/** ページ側の画面。ゲーム本体は「出勤する」を押したときに読みこむ */
import { useEffect, useRef, useState } from 'preact/hooks';
import { ENDS, END_IDS, NOTES, NOTE_IDS } from './sim/story.ts';
import { clearAll, loadRecords, loadSave, loadStory, type Records } from './lib/storage.ts';
import type { Tab } from './site.ts';
import { AXES, AXIS_ORDER, PEOPLE, PERSON_ORDER, PROJECTS, PROJECT_ORDER } from './sim/people.ts';

const TABS: { id: Tab; label: string }[] = [
  { id: 'how', label: '1 日の流れ' },
  { id: 'level', label: '人とレベル' },
  { id: 'jobs', label: '現場と仕事' },
  { id: 'records', label: '記録' },
];
type GameModule = typeof import('./ui/game.tsx');
let mod: Promise<GameModule> | null = null;
function loadGame(): Promise<GameModule> {
  mod ??= import('./ui/game.tsx').catch((e: unknown) => {
    mod = null;
    throw e;
  });
  return mod;
}
/** ゲームを開いているあいだ、うしろのページを操作できないようにする */
function setPageInert(on: boolean): void {
  for (const el of Array.from(document.body.children)) {
    if (el.classList.contains('gb-root') || el.tagName === 'SCRIPT') continue;
    if (on) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  }
}
const HKEY = 'genbaGame';
const inGame = () => !!(history.state && (history.state as Record<string, unknown>)[HKEY]);

function Stage({ onClose, resume }: { onClose: () => void; resume: boolean }) {
  const [state, setState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [error, setError] = useState('');
  const btn = useRef<HTMLButtonElement>(null);
  const game = useRef<{ dispose: () => void } | null>(null);
  const closeRef = useRef<() => void>(() => {});
  const onPop = useRef(() => closeRef.current()).current;
  const close = () => {
    window.removeEventListener('popstate', onPop);
    game.current?.dispose();
    game.current = null;
    setPageInert(false);
    setState('idle');
    onClose();
    requestAnimationFrame(() => btn.current?.focus({ preventScroll: true }));
  };
  closeRef.current = close;
  // 「中断」もブラウザの「戻る」と同じ道を通す
  const exit = () => (inGame() ? history.back() : close());
  const play = () => {
    if (state !== 'idle') return;
    setError('');
    setState('loading');
    loadGame()
      .then((m) => {
        game.current = m.mountGame(exit);
        setPageInert(true);
        history.pushState({ [HKEY]: true }, '');
        window.addEventListener('popstate', onPop);
        setState('playing');
      })
      .catch(() => {
        setState('idle');
        setError('ゲームを読みこめませんでした。通信の状態を確かめて、もう一度お試しください。');
      });
  };
  useEffect(() => () => {
    window.removeEventListener('popstate', onPop);
    game.current?.dispose();
    setPageInert(false);
  }, []);
  return (
    <section class="stage" aria-label="ゲーム">
      <div class="stage-box"><img class="stage-img" src={`${import.meta.env.BASE_URL}poster.jpg`} width={1600} height={600} alt="ゲームの画面。窓の大きなオフィスに机が並び、同僚が PC に向かっている" /></div>
      <div class="stage-ui">
        <button ref={btn} type="button" class="play-btn" onClick={play} disabled={state !== 'idle'} data-testid="play">{state === 'loading' ? '読みこみ中…' : resume ? 'つづきから遊ぶ' : '入社する'}</button>
        <p class="stage-note">選ぶだけで進む 3D ストーリー。1 年ぶん 10 分ほど。無料・登録なし。音が出ます（ゲーム内でオフにできます）</p>
      </div>
      <p class="stage-msg" role="status" aria-live="polite">{error}</p>
    </section>
  );
}

const How = () => (
  <>
    <h2 class="panel-h">入社から 1 年</h2>
    <ol class="flow">
      <li><b>選ぶ</b>セリフを 1 つ選ぶと、すぐに結果が出て次の場面へ。答えるまでの時間に限りがある場面もあります（オフにできます）。</li>
      <li><b>返ってくる</b>前に選んだことが、何か月もあとに効いてきます。結末は {END_IDS.length} 通り。</li>
      <li><b>見えてくる</b>業界の裏側ノートが {NOTE_IDS.length} 枚。身を守る方法もいっしょに載っています。</li>
      <li><b>月末</b>給与明細。客先が払ったお金がどこへ行ったのかは、選び方しだいで見えてきます。</li>
    </ol>
    <h2 class="panel-h">1 日をじっくり遊ぶ</h2>
    <p>ゲーム中の「メニュー」から、出社してオフィスを歩き、チャットやチケットの仕事を 1 日ぶん進める遊び方にも切りかえられます。</p>
    <table class="keys"><tbody>
      <tr><th scope="row">PC</th><td>W A S D で歩く・マウスで見まわす・E で使う（矢印キーだけでも歩けます）</td></tr>
      <tr><th scope="row">スマホ</th><td>左のスティックで歩く・画面をなぞって見まわす・ボタンで使う</td></tr>
    </tbody></table>
    <h2 class="panel-h">行動の 5 つの軸</h2>
    <table class="keys"><tbody>{AXIS_ORDER.map((a) => <tr key={a}><th scope="row">{AXES[a].name}</th><td>{AXES[a].desc}</td></tr>)}</tbody></table>
  </>
);
const Levels = () => (
  <>
    <h2 class="panel-h">3 人の主人公</h2>
    <table class="keys"><tbody>{PERSON_ORDER.map((id) => <tr key={id} data-person={id}><th scope="row">{PEOPLE[id].name}<br />Lv.{PEOPLE[id].lv}</th><td>{PEOPLE[id].desc}</td></tr>)}</tbody></table>
    <h2 class="panel-h">レベルで変わること</h2>
    <table class="keys">
      <tbody>
        <tr><th scope="row">Lv.1〜 新人</th><td>1 日 2 件。期待する結果や手がかりが示され、聞ける先輩がいる。</td></tr>
        <tr><th scope="row">Lv.10〜 一人前</th><td>1 日 3 件。あいまいな依頼を自分で確かめ、次の判断まで答える。</td></tr>
        <tr><th scope="row">Lv.20〜 リーダー</th><td>再発防止、仕様書にない不具合、短縮の交渉、後輩のフォローまで。</td></tr>
      </tbody>
    </table>
  </>
);
const Jobs = () => (
  <>
    <h2 class="panel-h">3 つの現場</h2>
    <div class="table-wrap" tabIndex={0} role="group" aria-label="現場の表">
      <table class="keys">
        <thead><tr><th scope="col">現場</th><th scope="col">求めるレベル</th><th scope="col">働く場所</th><th scope="col">AI</th></tr></thead>
        <tbody>{PROJECT_ORDER.map((id) => { const p = PROJECTS[id]; return <tr key={id} data-project={id}><th scope="row">{p.name}</th><td>{p.needLabel}</td><td>{p.styleLabel}</td><td>{p.aiLabel}</td></tr>; })}</tbody>
      </table>
    </div>
    <h2 class="panel-h">5 種類の仕事</h2>
    <table class="keys">
      <tbody>
        <tr><th scope="row">調査</th><td>ログを読み、原因の行と次の判断を答える</td></tr>
        <tr><th scope="row">レビュー</th><td>コードや手順書から、問題の行と理由を挙げる</td></tr>
        <tr><th scope="row">テスト</th><td>画面を実際に動かし、OK / NG と証跡を残す</td></tr>
        <tr><th scope="row">データ抽出</th><td>条件を組み立てて SQL を作り、結果を確かめる</td></tr>
        <tr><th scope="row">見積もり</th><td>必要な作業を洗い出し、余裕と理由を示す</td></tr>
      </tbody>
    </table>
  </>
);
function RecordsView({ r, onClear }: { r: Records; onClear: () => void }) {
  const [ask, setAsk] = useState(false);
  return (
    <>
      <h2 class="panel-h">記録</h2>
      <table class="keys"><tbody>
        <tr><th scope="row">見た結末</th><td>{r.ends.length} / {END_IDS.length}{r.ends.length > 0 && `（${r.ends.map((e) => ENDS[e].title).join('・')}）`}</td></tr>
        <tr><th scope="row">裏側ノート</th><td>{r.notes.length} / {NOTE_IDS.length}{r.notes.length > 0 && `（${r.notes.map((n) => NOTES[n].title).join('・')}）`}</td></tr>
      </tbody></table>
      <h2 class="panel-h">1 日をじっくり</h2>
      {r.days ? (
        <table class="keys best"><tbody>
          <tr><th scope="row">働いた日</th><td>{r.days} 日</td></tr>
          <tr><th scope="row">最高点</th><td>{r.best} 点「{r.bestTitle}」</td></tr>
          <tr><th scope="row">最高レベル</th><td>Lv.{r.maxLv}</td></tr>
          <tr><th scope="row">いちばん長い勤続</th><td>{r.maxMonth} か月</td></tr>
        </tbody></table>
      ) : <p class="rec-empty">まだ記録がありません。1 日を終えると、ここに残ります。</p>}
      {(r.days > 0 || r.ends.length > 0 || loadStory() || loadSave()) && (ask
        ? <p role="alert">途中経過と記録をすべて消します。元にはもどせません。 <button type="button" class="btn btn-danger" onClick={() => { setAsk(false); onClear(); }}>消す</button> <button type="button" class="btn" onClick={() => setAsk(false)}>やめる</button></p>
        : <p><button type="button" class="btn" onClick={() => setAsk(true)}>途中経過と記録を消す</button></p>)}
      <p class="rec-note">この端末のブラウザにだけ保存しています。ほかの端末には引き継がれません。</p>
    </>
  );
}

const going = () => {
  const s = loadStory();
  return !!s && s.phase !== 'end' && s.log.length > 0;
};

export function App({ tab: tab0 }: { tab?: string }) {
  const [tab, setTab] = useState<Tab>(() => TABS.find((t) => t.id === tab0)?.id ?? 'how');
  const [rec, setRec] = useState(() => loadRecords());
  const [resume, setResume] = useState(going);
  const refresh = () => {
    setRec(loadRecords());
    setResume(going());
  };
  const onKey = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.id === tab);
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : -9;
    if (n === -9) return;
    e.preventDefault();
    const t = TABS[(n + TABS.length) % TABS.length];
    setTab(t.id);
    document.getElementById(`tab-${t.id}`)?.focus();
  };
  return (
    <>
      <Stage onClose={refresh} resume={resume} />
      <div class="tabs" role="tablist" aria-label="ゲームの説明" onKeyDown={onKey}>
        {TABS.map((t) => <button key={t.id} id={`tab-${t.id}`} type="button" role="tab" class="tab" aria-selected={tab === t.id} aria-controls="panel" tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>
      <div id="panel" class="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}>
        {tab === 'how' ? <How /> : tab === 'level' ? <Levels /> : tab === 'jobs' ? <Jobs /> : <RecordsView r={rec} onClear={() => { clearAll(); refresh(); }} />}
      </div>
    </>
  );
}
