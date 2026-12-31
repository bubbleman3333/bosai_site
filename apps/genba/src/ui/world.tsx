/** 3D の画面。場所の移りかわり・会話・PC を、1 日の状態とつなぐ */
import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { clock, order } from '../sim/engine.ts';
import { PROJECTS, whoName } from '../sim/people.ts';
import type { Action, Day } from '../sim/types.ts';
import { World } from '../world/engine.ts';
import type { Spot } from '../world/kit.ts';
import type { Cast } from '../world/places.ts';
import { PLACE_NAME, goalOf, needPlace, type Place } from '../world/route.ts';
import { ding, step } from './sound.ts';

type Talk = { k: 'scene' } | { k: 'msg'; id: number } | { k: 'line'; who: string; text: string } | null;
const SMALL: Record<string, string[]> = {
  leader: ['「お疲れさまです。何かあったら、早めに言ってくださいね」', '「そのまま進めてください。15 時に一度、様子を聞きます」', '「すみません、いま電話中で……。チャットに書いておいてください」'],
  member: ['「ここ、朝はいいんですけど、午後になると西日がまぶしいんですよね」', '「共有フォルダの 03_新、また増えてました。03_新_本当」', '「次の更新、どうなりました？ うちはまだ連絡がなくて」'],
  window: ['空が広い。ここで働いているのに、このビルの社員ではない。それを忘れそうになる景色だ。', '下の道を、荷物を抱えた人が走っていく。'],
  whiteboard: ['「今週のリリース: 金曜 → 月曜？」。赤い字で「仕様書は 03_新 を見る！」とある。'],
  printer: ['紙づまりの表示。だれかが置いていった紙に「直しておきます（先週）」と書いてある。'],
  vending: ['社員証で払うと 20 円引き。入館証では、割引にならない。'],
};

/** 席まで来たリーダーの顔の位置 */
const VISITOR = { x: 0.15, y: 1.45, z: -0.75 };

export function World3D({ d, send, talkable, pc, after, onAfter, onExit, hud }: {
  d: Day;
  send: (a: Action) => void;
  /** 場面の会話 */
  talkable: ComponentChildren;
  /** PC の画面。stand = 席を立つ */
  pc: ComponentChildren;
  after: boolean;
  onAfter: () => void;
  onExit: () => void;
  hud: ComponentChildren;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const [place, setPlace] = useState<Place>(() => needPlace(d));
  const [seated, setSeated] = useState(false);
  const [talk, setTalk] = useState<Talk>(null);
  const [fade, setFade] = useState('');
  const [prompt, setPrompt] = useState<Spot | null>(null);
  const [locked, setLocked] = useState(false);
  const [guide, setGuide] = useState<[number, number]>([0, 0]);
  const [seen, setSeen] = useState(false);
  const goal = goalOf(d, place);
  const office = place === 'office';
  const working = d.phase === 'work' && !d.scene;
  const ask = (who: 'leader' | 'member') => (office && working ? d.msgs.find((m) => m.who === who && m.choices) : undefined);
  const busy = !!fade || !!talk || seated;
  const still = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches).current;

  const cast: Cast = d.scene === 'asakai' ? 'meeting' : d.scene === 'lunch' ? 'lunch' : d.scene === 'mendan' ? 'sales' : d.scene === 'chotto' || d.scene === 'misete' ? 'visit' : d.t >= 1110 ? 'night' : 'normal';
  const visit = cast === 'visit' && place === 'office';

  const travel = useCallback((next: Place) => {
    const w = world.current!;
    const t = d.scene === 'platform' ? 468 : d.scene === 'train' ? 492 : d.scene === 'gate' ? 518 : d.t;
    setFade(`${d.phase === 'morning' && next !== 'office' ? `${clock(t)}　` : ''}${PLACE_NAME[next]}`);
    if (next === 'office' || next === 'lobby') ding();
    setTimeout(() => {
      w.load(next, d.project, d.phase === 'morning' ? t : d.t);
      setPlace(next);
    }, still ? 60 : 420);
    setTimeout(() => setFade(''), still ? 200 : 1300);
  }, [d]);

  const use = (id: string) => {
    const w = world.current!;
    setSeen(true);
    if (id === goal.spot && goal.kind !== 'desk') {
      if (goal.kind === 'exit') return travel(goal.next!);
      if (goal.kind === 'end') return onAfter();
      w.focus(id, visit ? VISITOR : undefined);
      return setTalk({ k: 'scene' });
    }
    if (id === 'desk') {
      w.focus('desk');
      return setSeated(true);
    }
    if (id === 'coffee') return send({ k: 'rest' });
    const m = id === 'leader' || id === 'member' ? ask(id) : undefined;
    w.focus(id);
    if (m) return setTalk({ k: 'msg', id: m.id });
    const lines = SMALL[id] ?? ['……'];
    setTalk({ k: 'line', who: id === 'leader' || id === 'member' ? whoName(id, d.project) : '', text: lines[Math.floor(Math.random() * lines.length)] });
  };
  const useRef_ = useRef(use);
  useRef_.current = use;

  useEffect(() => {
    const w = new World(canvas.current!, {
      onPrompt: setPrompt,
      onUse: (id) => useRef_.current(id),
      onStep: step,
      onLock: setLocked,
      onGuide: (a, b) => setGuide([a, b]),
    });
    world.current = w;
    w.load(place, d.project, d.t);
    if (d.phase !== 'morning' && place === 'office') w.moveTo('desk');
    if (place === 'platform' && d.scene === 'train') w.signal('train-now');
    if (navigator.webdriver) (window as unknown as { __genba3d: unknown }).__genba3d = w;
    return () => w.dispose();
  }, []);

  // 時刻（15 分ごとに空と日差しを合わせる）
  const quarter = Math.floor(d.t / 5);
  useEffect(() => {
    if (d.phase !== 'morning') world.current?.setTime(d.t);
  }, [quarter, place]);
  // まわりの人の配置
  useEffect(() => world.current?.cast(cast), [cast, place]);
  // 場所の出来事
  useEffect(() => {
    const w = world.current!;
    if (place === 'platform' && d.scene === 'train') w.signal('train');
    if (place === 'train' && d.scene === 'gate') w.signal('arrive');
    if (place === 'lobby' && d.scene === 'pc') w.signal('gate');
  }, [d.scene, place]);

  // 場面が変わったとき: 会話を閉じる・始める・席に着く
  const before = useRef({ scene: d.scene, phase: d.phase });
  useEffect(() => {
    const was = before.current;
    before.current = { scene: d.scene, phase: d.phase };
    const w = world.current!;
    if (after) {
      setSeated(false);
      setTalk(null);
      return w.focus(null);
    }
    const g = goalOf(d, place);
    if (d.scene && g.now) return setTalk({ k: 'scene' });
    if (d.scene && g.spot === 'desk' && seated) {
      // 席にいるときに、リーダーが来る・通話が鳴る
      if (visit) w.focus('desk', VISITOR);
      const id = setTimeout(() => setTalk({ k: 'scene' }), visit && !still ? 1700 : 300);
      return () => clearTimeout(id);
    }
    if (was.scene !== d.scene || was.phase !== d.phase) {
      setTalk(null);
      if (d.scene) {
        setSeated(false);
        w.focus(null);
        if (seated) w.moveTo('desk');
      } else if (d.phase === 'work' && was.phase === 'morning') {
        w.focus('desk');
        setSeated(true);
      } else if (seated) w.focus('desk');
      else {
        const spot = was.scene === 'asakai' ? 'meeting' : was.scene === 'lunch' ? (place === 'office' ? 'lunch' : 'kitchen') : was.scene === 'mendan' ? 'sales' : 'desk';
        w.focus(null);
        if (was.scene && !['wake', 'platform', 'train', 'gate', 'teiji', 'down'].includes(was.scene)) w.moveTo(place === 'office' || spot === 'kitchen' ? spot : 'desk');
      }
    }
    return undefined;
  }, [d.scene, d.phase, place, seated, after]);

  // 動ける・使えるもの
  useEffect(() => {
    const w = world.current!;
    w.setControl(!busy);
    const free = office && working ? ['desk', 'coffee', 'leader', 'member', 'window', 'whiteboard', 'printer', 'vending'] : ['window'];
    const calling = (['leader', 'member'] as const).filter((x) => ask(x));
    w.setTarget(goal.spot, [goal.spot, ...free.filter((x) => w.spot(x))], calling);
  }, [busy, goal.spot, place, working, d.msgs.length, d.msgs.filter((m) => m.choices).length]);

  // 数字キーで選ぶ
  useEffect(() => {
    if (!talk) return;
    const f = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 9) (document.querySelectorAll('.gb-talk .gb-choices button')[n - 1] as HTMLElement | undefined)?.click();
    };
    document.addEventListener('keydown', f);
    return () => document.removeEventListener('keydown', f);
  }, [talk]);

  const shortcut = () => {
    if (busy) return;
    world.current!.moveTo(goal.spot);
    setSeen(true);
  };
  const stand = () => {
    setSeated(false);
    world.current!.focus(null);
    world.current!.moveTo('desk');
  };
  const endTalk = () => {
    setTalk(null);
    world.current!.focus(null);
  };
  const msg = talk?.k === 'msg' ? d.msgs.find((m) => m.id === talk.id) : undefined;
  const waiting = d.msgs.filter((m) => m.choices).length;
  const showPc = seated && !talk && !d.scene;
  useEffect(() => world.current?.talking(!!talk), [!!talk]);

  // スティック
  const pad = useRef<{ id: number; x: number; y: number } | null>(null);
  const [nub, setNub] = useState<[number, number]>([0, 0]);
  const onPad = (e: PointerEvent) => {
    if (e.type === 'pointerdown') {
      const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
      pad.current = { id: e.pointerId, x: b.left + b.width / 2, y: b.top + b.height / 2 };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      setSeen(true);
    }
    const p = pad.current;
    if (!p || p.id !== e.pointerId) return;
    let x = 0;
    let y = 0;
    if (e.type === 'pointerup' || e.type === 'pointercancel') pad.current = null;
    else {
      x = (e.clientX - p.x) / 46;
      y = (e.clientY - p.y) / 46;
      const l = Math.hypot(x, y);
      if (l > 1) (x /= l, y /= l);
    }
    world.current!.stick.x = x;
    world.current!.stick.y = y;
    setNub([x, y]);
  };

  return (
    <div class="gb-3d" data-place={place} data-busy={busy || undefined}>
      <canvas ref={canvas} class="gb-canvas" aria-label="3D の画面。WASD か矢印キーで歩き、E キーで使います" role="img" />
      {!showPc && (
        <div class="gb-hud">
          <p class="gb-hud-clock"><time>{d.phase === 'morning' ? (place === 'home' ? '6:40' : place === 'platform' ? '7:48' : place === 'train' ? '8:12' : '8:38') : clock(d.t)}</time><small>{PLACE_NAME[place]}・{d.month} か月目</small></p>
          <p class="gb-goal" role="status" hidden={!goal.label}><i style={{ transform: `rotate(${guide[1]}rad)` }} aria-hidden="true">▲</i><span>{goal.label}</span>{!busy && <small>{guide[0].toFixed(0)} m</small>}</p>
          <div class="gb-hud-r">
            {waiting > 0 && d.phase === 'work' && <span class="gb-badge">チャット {waiting}</span>}
            <button type="button" onClick={shortcut} disabled={busy}>近道</button>
            <button type="button" onClick={onExit}>中断</button>
          </div>
          {hud}
        </div>
      )}
      {!busy && <span class="gb-dot" aria-hidden="true" />}
      {!busy && prompt && <button type="button" class="gb-use" onClick={() => world.current!.use()}><kbd>E</kbd>{prompt.id === goal.spot && goal.kind === 'exit' ? goal.label : ask(prompt.id as 'leader') ? '声をかけられている。返事をする' : prompt.label}</button>}
      {!busy && !seen && <p class="gb-how"><span class="gb-mouse">画面をクリックすると、マウスで見まわせます。<b>W A S D</b> で歩く、<b>Shift</b> で早歩き、<b>E</b> で使う（矢印キーだけでも歩けます）</span><span class="gb-touch">左のスティックで歩く。画面をなぞって見まわす。</span>▼の目印が、次の行き先です。</p>}
      {!busy && locked && <p class="gb-lockhint">Esc でマウスを放す</p>}
      {!busy && <div class="gb-pad" aria-hidden="true" onPointerDown={onPad} onPointerMove={onPad} onPointerUp={onPad} onPointerCancel={onPad}><i style={{ transform: `translate(${nub[0] * 34}px, ${nub[1] * 34}px)` }} /></div>}
      {talk?.k === 'scene' && d.scene && <div class="gb-talk">{talkable}</div>}
      {(talk?.k === 'line' || msg?.choices) && (
        <div class="gb-talk">
          <section class="gb-scene" role="dialog" aria-modal="true" aria-label={msg ? whoName(msg.who, d.project) : '会話'}>
            <div class="gb-scene-b">
              {talk!.k === 'line' ? <>{talk!.who && <h2>{talk!.who}</h2>}<p>{talk!.text}</p><ul class="gb-choices"><li><button type="button" onClick={endTalk}>離れる</button></li></ul></> : (
                <>
                  <h2>{whoName(msg!.who, d.project)}</h2>
                  <p>「{msg!.text}」</p>
                  <ul class="gb-choices">
                    {order(d.seed, msg!.ev!, msg!.choices!.length).map((i) => <li key={i}><button type="button" data-i={i} onClick={() => { send({ k: 'reply', id: msg!.id, i }); endTalk(); }}>{msg!.choices![i].label}</button></li>)}
                    <li><button type="button" class="gb-later" onClick={endTalk}>あとで返事をする</button></li>
                  </ul>
                </>
              )}
            </div>
          </section>
        </div>
      )}
      {showPc && (
        <div class="gb-pc">
          <div class="gb-pc-bar"><span>{PROJECTS[d.project].name}　貸与 PC</span>{d.phase === 'work' && <button type="button" onClick={stand}>席を立つ</button>}</div>
          <div class="gb-pc-in">{pc}</div>
        </div>
      )}
      <p class="gb-fade" data-on={!!fade || undefined} role="status">{fade}</p>
    </div>
  );
}
