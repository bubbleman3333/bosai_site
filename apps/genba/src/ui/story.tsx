/** ストーリーの画面。選ぶ → 結果 → 次、だけで進む */
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { ENDS, END_IDS, FLOW, NAME, NOTES, NOTE_IDS, beatNow, choose, newStory, limitOf, next, rateOf, takeHome, type NoteId, type Shot, type Story } from '../sim/story.ts';
import { order } from '../sim/engine.ts';
import type { Art as ArtId } from '../sim/types.ts';
import { loadRecords, loadSettings, loadStory, saveRecords, saveSettings, saveStory, type Settings } from '../lib/storage.ts';
import { World, has3D } from '../world/engine.ts';
import { shotOf } from '../world/shots.ts';
import { Art } from './art.tsx';
import { ambience, done, ping, setSound } from './sound.ts';

const yen = (n: number) => `${Math.round(n).toLocaleString('ja-JP')} 円`;
const man = (n: number) => `${Math.round(n / 10000).toLocaleString('ja-JP')} 万円`;
const signed = (n: number) => `${n > 0 ? '+' : '−'}${Math.abs(n).toLocaleString('ja-JP')}`;
const ART: Record<Shot, ArtId> = { hq: 'meeting', hqroom: 'meeting', lobby: 'gate', enter: 'gate', meeting: 'meeting', desk: 'desk', visit: 'desk', lounge: 'lunch', loungeSales: 'lunch', home: 'home', train: 'train', night: 'night' };
const bySeed = () => newStory((Math.random() * 2 ** 32) >>> 0);

/** 客先が払ったお金の行き先。まだ知らない部分は ？ */
function Flow({ s, all, months = 1 }: { s: Story; all?: boolean; months?: number }) {
  const total = all || s.notes.includes('tanka');
  const mid = all || s.notes.includes('shoryu');
  const net = all ? s.got : takeHome(s);
  const whole = all ? s.paid : rateOf(s.m);
  if (!total) return <p class="gs-flow-q">客先が払った額　<b>？？？ 円</b><small>自分の単価は、まだ知らされていない</small></p>;
  const inside = FLOW.slice(1, 4).reduce((a, x) => a + x.yen, 0) * months;
  const parts = [
    { name: mid ? '間の 3 社の取り分' : '？？？', yen: inside, c: 'mid' },
    { name: '自社の取り分・社会保険・税金など', yen: whole - inside - net, c: 'own' },
    { name: 'あなたの手取り', yen: net, c: 'me' },
  ];
  return (
    <div class="gs-flow">
      <p>客先が払った額 <b>{all ? man(whole) : yen(whole)}</b></p>
      <div class="gs-bar" aria-hidden="true">{parts.map((p) => <i key={p.c} data-c={p.c} style={{ width: `${(p.yen / whole) * 100}%` }} />)}</div>
      <ul>{parts.map((p) => <li key={p.c} data-c={p.c}><span>{p.name}</span><b>{all ? man(p.yen) : yen(p.yen)}</b></li>)}</ul>
    </div>
  );
}
const NoteCard = ({ id }: { id: NoteId }) => <div class="gs-note"><h3>{NOTES[id].title}</h3><p>{NOTES[id].what}</p><p><b>身を守るには</b>　{NOTES[id].guard}</p></div>;

export function StoryGame({ onExit, onLong }: { onExit: () => void; onLong: () => void }) {
  const [s, setS] = useState<Story>(() => loadStory() ?? bySeed());
  const [set, setSet] = useState<Settings>(() => loadSettings());
  const [menu, setMenu] = useState(false);
  const [left, setLeft] = useState(1);
  const can = has3D();
  const flat = set.flat || !can;
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const box = useRef<HTMLElement>(null);
  const beat = s.phase === 'beat' || s.phase === 'out' ? beatNow(s) : null;
  const key = `${s.m}-${s.at}-${s.phase}`;

  const change = (p: Partial<Settings>) => {
    const n = { ...set, ...p };
    setSet(n);
    saveSettings(n);
    setSound(n.sound);
  };
  const put = useCallback((n: Story) => {
    setS(n);
    saveStory(n);
    if (n.fresh || (n.phase === 'end' && n.end)) {
      const r = loadRecords();
      saveRecords({ ...r, notes: [...new Set([...r.notes, ...n.notes])], ends: n.end ? [...new Set([...r.ends, n.end])] : r.ends });
    }
  }, []);
  const pick = (i: number) => {
    const n = choose(s, i);
    if (n === s) return;
    if (n.fresh) done();
    put(n);
  };
  const go = () => put(next(s));

  useEffect(() => {
    setSound(set.sound);
    return () => ambience(null);
  }, []);
  const place = beat ? shotOf(beat.shot, beat.who, s.m).place : null;
  useEffect(() => ambience(set.sound && place ? (place === 'train' ? 'train' : place === 'office' ? 'office' : 'room') : null), [place, set.sound]);

  useEffect(() => {
    if (flat) return;
    const w = new World(canvas.current!, { onPrompt: () => {}, onUse: () => {}, onStep: () => {}, onLock: () => {}, onGuide: () => {} });
    world.current = w;
    w.talking(true);
    if (navigator.webdriver) (window as unknown as { __genba3d: unknown }).__genba3d = w;
    return () => {
      world.current = null;
      w.dispose();
    };
  }, [flat]);
  useEffect(() => {
    if (beat && s.phase === 'beat') ping();
    if (beat) world.current?.shoot(shotOf(beat.shot, beat.who, s.m));
  }, [flat, beat?.id, s.m]);

  // 新しい場面・結果に、読み上げとキー操作の位置を移す
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    box.current?.parentElement?.scrollTo(0, 0);
  }, [key, menu]);

  // 制限時間。メニューを開いているとき・ページが裏にあるときは止まる
  const rush = s.phase === 'beat' && set.rush && beat ? limitOf(beat) : 0;
  const latest = useRef(pick);
  latest.current = pick;
  const used = useRef(0);
  useEffect(() => {
    used.current = 0;
    setLeft(1);
  }, [key]);
  useEffect(() => {
    if (!rush || menu) return;
    const id = setInterval(() => {
      if (document.hidden) return;
      used.current += 0.1;
      setLeft(Math.max(0, 1 - used.current / rush));
      if (used.current >= rush) {
        clearInterval(id);
        latest.current(-1);
      }
    }, 100);
    return () => clearInterval(id);
  }, [key, rush, menu]);

  const shown = beat && !beat.job ? order(s.seed, beat.id, beat.picks.length) : [];
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (!menu && n >= 1 && n <= 9) (document.querySelectorAll('.gs-pick button')[n - 1] as HTMLElement | undefined)?.click();
      if (e.key === 'Escape' && menu) setMenu(false);
    };
    document.addEventListener('keydown', f);
    return () => document.removeEventListener('keydown', f);
  }, [menu]);
  useEffect(() => {
    if (navigator.webdriver) (window as unknown as { __genba: unknown }).__genba = { story: () => s };
  }, [s]);

  if (s.phase === 'end') return <End s={s} again={() => put(bySeed())} onExit={onExit} />;
  return (
    <div class="gs" data-beat={beat?.id ?? 'slip'} data-phase={s.phase}>
      {flat ? <div class="gs-art">{beat && <Art id={ART[beat.shot]} t={shotOf(beat.shot, beat.who, s.m).t} />}</div> : <canvas ref={canvas} class="gb-canvas" aria-hidden="true" />}
      <div class="gs-top" inert={menu}>
        <p class="gs-month"><b>{s.m}</b> か月目</p>
        <dl class="gs-stats">
          {([['心と体', s.hp], ['実力', s.sk], ['信頼', s.cl]] as const).map(([n, v]) => <div key={n} data-low={(n === '心と体' && v < 30) || undefined}><dt>{n}</dt><dd><span class="gs-m" aria-hidden="true"><i style={{ width: `${v}%` }} /></span>{v}</dd></div>)}
          <div><dt>貯金</dt><dd>{yen(s.save)}</dd></div>
        </dl>
        <button type="button" onClick={() => setMenu(true)}>メニュー</button>
      </div>
      <div class="gs-stage" inert={menu}>
        {beat && (
          <section class="gs-box" ref={box} tabIndex={-1} role="group" aria-label={NAME[beat.who] || '場面'} key={key}>
            {rush > 0 && <div class="gs-time" role="timer" aria-label={`答えるまでの時間 ${rush} 秒`}><i style={{ width: `${left * 100}%` }} data-low={left < 0.35 || undefined} /></div>}
            {s.phase === 'beat' ? (
              <>
                {NAME[beat.who] && <h2>{NAME[beat.who]}{(beat.shot === 'home' || (beat.shot === 'night' && beat.who === 'sales')) && '　電話'}</h2>}
                {beat.job && <h2>仕事: {beat.job.title}</h2>}
                {beat.text.map((t) => <p key={t}>{t}</p>)}
                {beat.job
                  ? <ol class="gs-pick gs-lines">{beat.job.lines.map((l, i) => <li key={l}><button type="button" data-i={i} onClick={() => pick(i)}><span aria-hidden="true">{i + 1}</span><code>{l}</code></button></li>)}</ol>
                  : <ul class="gs-pick">{shown.map((i) => <li key={i}><button type="button" data-i={i} onClick={() => pick(i)}>{beat.picks[i].label}</button></li>)}</ul>}
              </>
            ) : (
              <>
                <p class="gs-out">{s.out}</p>
                {s.diff.length > 0 && <ul class="gs-diff">{s.diff.map(([n, v]) => <li key={n} data-bad={(n.startsWith('消えた') ? v > 0 : v < 0) || undefined}>{n} <b>{signed(v)}{n === 'お金' || n === '月給' ? ' 円' : ''}</b></li>)}</ul>}
                {s.fresh && <><p class="gs-found">業界の裏側ノート {s.notes.length} / {NOTE_IDS.length}</p><NoteCard id={s.fresh} /></>}
                <button type="button" class="gb-primary gs-next" onClick={go}>次へ</button>
              </>
            )}
          </section>
        )}
        {s.phase === 'slip' && (
          <section class="gs-box gs-slip" ref={box} tabIndex={-1} role="group" aria-label="給与明細" key={key}>
            <h2>{s.m} か月目の給与明細</h2>
            <p class="gs-net">手取り <b>{yen(takeHome(s))}</b></p>
            <Flow s={s} />
            <p class="gb-small">家賃や食費を引いて、貯金は {yen(s.save)}。{s.hours > 0 && `ここまでに消えた残業は ${s.hours} 時間。`}</p>
            <button type="button" class="gb-primary gs-next" onClick={go}>{s.m < 12 ? `${s.m + 1} か月目へ` : '1 年の終わりへ'}</button>
          </section>
        )}
      </div>
      {menu && (
        <div class="gs-menu">
          <section class="gs-box" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="メニュー">
            <h2>メニュー</h2>
            <label class="gb-check"><input type="checkbox" checked={set.rush} onChange={(e) => change({ rush: e.currentTarget.checked })} /> 答えるまでの時間に制限をつける</label>
            <label class="gb-check"><input type="checkbox" checked={set.sound} onChange={(e) => change({ sound: e.currentTarget.checked })} /> 音を出す</label>
            {can && <label class="gb-check"><input type="checkbox" checked={set.flat} onChange={(e) => change({ flat: e.currentTarget.checked })} /> 3D を使わずに、絵で遊ぶ</label>}
            <button type="button" class="gb-primary" onClick={() => setMenu(false)}>つづける</button>
            <button type="button" onClick={() => { put(bySeed()); setMenu(false); }}>1 か月目からやり直す</button>
            <button type="button" onClick={onLong}>オフィスを歩いて、1 日をじっくり遊ぶ</button>
            <button type="button" onClick={onExit}>中断してページにもどる</button>
          </section>
        </div>
      )}
    </div>
  );
}

function End({ s, again, onExit }: { s: Story; again: () => void; onExit: () => void }) {
  const [msg, setMsg] = useState('');
  const e = ENDS[s.end!];
  const rec = loadRecords();
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => h.current?.focus(), []);
  const text = `Genba（げんば）SES の 1 年\n結末「${e.title}」\n客先が払った ${man(s.paid)} → わたしの手取り ${man(s.got)}\n見つけた業界の裏側 ${s.notes.length} / ${NOTE_IDS.length}\n${import.meta.env.VITE_SITE_URL}`;
  return (
    <div class="gb-page gs-end" data-end={s.end}>
      <p class="gb-small">{s.m} か月目</p>
      <h2 ref={h} tabIndex={-1}>{e.title}</h2>
      {e.text.map((t) => <p key={t}>{t}</p>)}
      {s.paid > 0 && <section><h3>あなたの仕事に払われたお金</h3><Flow s={s} all months={Math.floor(s.paid / FLOW[0].yen)} /><p class="gb-small">{s.hours > 0 && `記録に残らなかった残業は ${s.hours} 時間。`}金額はすべて架空の例です。会社の取り分には、社会保険の会社負担や待機の備えなどの費用も入ります。間に入る会社の数や割合は、会社によって大きく違います。</p></section>}
      <div class="gb-row"><button type="button" class="gb-primary gb-big" onClick={again}>別の選び方でもう 1 年</button><button type="button" onClick={() => navigator.clipboard?.writeText(text).then(() => setMsg('コピーしました'), () => setMsg('コピーできませんでした'))}>結果をコピー</button><button type="button" onClick={onExit}>ページにもどる</button><span role="status">{msg}</span></div>
      <p class="gb-small">これまでに見た結末 {rec.ends.length} / {END_IDS.length}・見つけた裏側 {rec.notes.length} / {NOTE_IDS.length}</p>
      <section><h3>見つけた、業界の裏側</h3>{s.notes.map((n) => <NoteCard key={n} id={n} />)}</section>
      <section><h3>この 1 年に選んだこと</h3><ol class="gs-log">{s.log.map((x, i) => <li key={i}><small>{x.m} か月目</small>{x.label}</li>)}</ol></section>
      <p class="gb-small">すべての SES の会社が、こうではありません。単価を公開し、教育や待機の備えに力を入れる会社もあります。法律の説明は、労働基準法・民法などにもとづく一般的な目安で、契約や事情によって変わります。実際に困ったときは、厚生労働省の総合労働相談コーナー（無料）などに相談してください。</p>
    </div>
  );
}
