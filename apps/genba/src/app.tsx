/** ページ側の画面。ゲーム本体は「出勤する」を押したときに読みこむ */
import { useEffect, useRef, useState } from 'preact/hooks';
import { clearAll, loadRecords, loadSave, type Records } from './lib/storage.ts';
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
        <button ref={btn} type="button" class="play-btn" onClick={play} disabled={state !== 'idle'} data-testid="play">{state === 'loading' ? '読みこみ中…' : resume ? 'つづきから出勤する' : '出勤する'}</button>
        <p class="stage-note">一人称の 3D。無料・登録なし。1 日ぶん 10〜20 分ほど。音が出ます（ゲーム内でオフにできます）</p>
      </div>
      <p class="stage-msg" role="status" aria-live="polite">{error}</p>
    </section>
  );
}

const How = () => (
  <>
    <h2 class="panel-h">操作</h2>
    <table class="keys"><tbody>
      <tr><th scope="row">PC</th><td>W A S D で歩く・マウスで見まわす・Shift で早歩き・E で使う（矢印キーだけでも歩けます）</td></tr>
      <tr><th scope="row">スマホ</th><td>左のスティックで歩く・画面をなぞって見まわす・ボタンで使う</td></tr>
      <tr><th scope="row">近道</th><td>目印の前まで、歩かずに移る。3D を使わない表示も、はじめの画面で選べます</td></tr>
    </tbody></table>
    <h2 class="panel-h">1 日の流れ</h2>
    <ol class="flow">
      <li><b>朝</b>自宅で起き、アラームを止める。出社するなら、駅まで歩いて満員電車へ。家で働くなら、机へ。</li>
      <li><b>8:38 客先のビル</b>入館証をかざしてゲートを通り、エレベーターでオフィスの階へ。</li>
      <li><b>9:00 始業</b>自席に座って PC を開く。チャットに返事をしながら、チケットの仕事を進める。</li>
      <li><b>9:30 朝会</b>会議室へ歩く。遅れている仕事を、どう報告するか。</li>
      <li><b>12:00 昼休み</b>しっかり休むか、現場の人と話すか。</li>
      <li><b>午後</b>仕様変更、AI への期待、営業からの連絡。割り込みは毎回変わる。</li>
      <li><b>18:00 定時</b>帰るか、残るか。勤怠と日報を出して退勤。</li>
      <li><b>月末</b>給与明細と、3 か月ごとの契約更新・評価面談。来月の動きを 1 つ決める。</li>
    </ol>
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
      {r.days ? (
        <table class="keys best"><tbody>
          <tr><th scope="row">働いた日</th><td>{r.days} 日</td></tr>
          <tr><th scope="row">最高点</th><td>{r.best} 点「{r.bestTitle}」</td></tr>
          <tr><th scope="row">最高レベル</th><td>Lv.{r.maxLv}</td></tr>
          <tr><th scope="row">いちばん長い勤続</th><td>{r.maxMonth} か月</td></tr>
        </tbody></table>
      ) : <p class="rec-empty">まだ記録がありません。1 日を終えると、ここに残ります。</p>}
      {(r.days > 0 || loadSave()) && (ask
        ? <p role="alert">途中経過と記録をすべて消します。元にはもどせません。 <button type="button" class="btn btn-danger" onClick={() => { setAsk(false); onClear(); }}>消す</button> <button type="button" class="btn" onClick={() => setAsk(false)}>やめる</button></p>
        : <p><button type="button" class="btn" onClick={() => setAsk(true)}>途中経過と記録を消す</button></p>)}
      <p class="rec-note">この端末のブラウザにだけ保存しています。ほかの端末には引き継がれません。</p>
    </>
  );
}

export function App({ tab: tab0 }: { tab?: string }) {
  const [tab, setTab] = useState<Tab>(() => TABS.find((t) => t.id === tab0)?.id ?? 'how');
  const [rec, setRec] = useState(() => loadRecords());
  const [resume, setResume] = useState(() => !!loadSave());
  const refresh = () => {
    setRec(loadRecords());
    setResume(!!loadSave());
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
