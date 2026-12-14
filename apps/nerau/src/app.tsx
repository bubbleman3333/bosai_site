/**
 * ページ側の画面。「プレイする」を押すまではゲーム本体（3D の描画と音）を読みこまず、
 * 遊び方・武器・敵・強化・記録の説明だけを出す。
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { DIFFICULTIES, DIFFICULTY_ORDER, ENEMIES, ENEMY_ORDER, type EnemyDef } from './game/sim/defs.ts';
import { UPGRADES, type Rarity } from './game/sim/upgrades.ts';
import { WEAPONS, WEAPON_ORDER, type WeaponDef } from './game/sim/weapons.ts';
import { clearRecords, formatTime, loadRecords, type Records } from './lib/storage.ts';
import type { Device, Tab } from './site.ts';

const BASE = import.meta.env.BASE_URL;

const TABS: { id: Tab; label: string }[] = [
  { id: 'how', label: '遊び方' },
  { id: 'weapons', label: '武器' },
  { id: 'enemies', label: '敵' },
  { id: 'upgrades', label: '強化' },
  { id: 'records', label: '記録' },
];

const DEVICES: { id: Device; label: string }[] = [
  { id: 'mouse', label: 'キーボードとマウス' },
  { id: 'gamepad', label: 'ゲームパッド' },
  { id: 'touch', label: 'タッチ（スマホ）' },
];

/** 操作の一覧（ゲーム本体の入力の割り当てと同じ） */
const CONTROLS: Record<Device, [string, string][]> = {
  mouse: [
    ['移動', 'W A S D（矢印キーでも）'],
    ['ねらう', 'マウスを動かす'],
    ['撃つ', '左クリック'],
    ['のぞきこむ', '右クリック（押しているあいだ）'],
    ['ジャンプ', 'Space（空中でもう 1 回）'],
    ['ダッシュ', 'Shift（そのあいだは無敵）'],
    ['リロード', 'R'],
    ['武器の切りかえ', '1〜4 ／ マウスホイール ／ E'],
    ['オーバードライブ', 'F（Q でも）'],
    ['ポーズ', 'Esc ／ P'],
  ],
  gamepad: [
    ['移動', '左スティック'],
    ['ねらう', '右スティック'],
    ['撃つ', 'RT（右トリガー）'],
    ['のぞきこむ', 'LT（左トリガー）'],
    ['ジャンプ', 'A（空中でもう 1 回）'],
    ['ダッシュ', 'B ／ 左スティックを押しこむ'],
    ['リロード', 'X'],
    ['武器の切りかえ', 'LB ／ RB'],
    ['オーバードライブ', 'Y'],
    ['ポーズ', 'スタートボタン'],
  ],
  touch: [
    ['移動', '画面の左側をなぞる'],
    ['ねらう', '画面の右側をなぞる'],
    ['撃つ', 'FIRE（押したままなぞると、撃ちながらねらえる）'],
    ['のぞきこむ', 'ZOOM（押すたびに切りかえ）'],
    ['ジャンプ', 'JUMP（空中でもう 1 回）'],
    ['ダッシュ', 'DASH（そのあいだは無敵）'],
    ['リロード', 'R'],
    ['武器の切りかえ', '「武器」ボタン'],
    ['オーバードライブ', 'OD（ゲージが満タンになると光る）'],
    ['ポーズ', 'Ⅱ ボタン'],
  ],
};

const SHOTS: { file: string; alt: string; cap: string }[] = [
  { file: 'shot-fight.jpg', alt: 'アリーナで機械の敵の群れと撃ち合っている画面', cap: '四方から押し寄せる敵を、動きながら撃つ' },
  { file: 'shot-boss.jpg', alt: '上空に浮かぶ巨大なボス「タイタン・コア」と戦っている画面', cap: '5 ウェーブごとに現れるボス「タイタン・コア」' },
  { file: 'shot-cards.jpg', alt: '3 枚の強化カードから 1 枚を選ぶ画面', cap: 'ウェーブの合間に、強化カードを 1 枚選ぶ' },
];

const RARITY: { id: Rarity; label: string; note: string }[] = [
  { id: 'common', label: 'ノーマル', note: 'いつ取っても役に立つ、基本の強化' },
  { id: 'rare', label: 'レア', note: '動き方や立ち回りが変わる強化' },
  { id: 'epic', label: 'エピック', note: '武器のはたらきそのものが変わる、めずらしい強化' },
];

/** 新しい武器が使えるようになるウェーブ（「1・2・4」） */
const UNLOCK_WAVES = WEAPON_ORDER.map((id) => WEAPONS[id].unlockAfterWave)
  .filter((n) => n > 0)
  .join('・');

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const num = (n: number) => n.toLocaleString('ja-JP');
/** 小数のいらない 0 を落とす（1.50 → 1.5） */
const trim = (n: number, digits = 2) => String(Number(n.toFixed(digits)));

type GameModule = typeof import('./game/index.ts');
let gameModule: Promise<GameModule> | null = null;
/** ゲーム本体を読みこむ（何度呼んでも 1 回だけ） */
function loadGame(): Promise<GameModule> {
  gameModule ??= import('./game/index.ts').catch((e: unknown) => {
    gameModule = null;
    throw e;
  });
  return gameModule;
}

/** 音は、ボタンを押したその場で使えるようにしておく（あとからでは鳴らせないブラウザがある） */
function unlockAudio(): AudioContext | null {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor({ latencyHint: 'interactive' });
    void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/** ゲームを開いているあいだ、うしろのページを操作できないようにする */
function setPageInert(on: boolean): void {
  for (const el of Array.from(document.body.children)) {
    if (el.classList.contains('nr-root') || el.tagName === 'SCRIPT') continue;
    if (on) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  }
}

const HISTORY_KEY = 'nerauGame';
const inGameState = () => !!(history.state && (history.state as Record<string, unknown>)[HISTORY_KEY]);

type StageState = 'idle' | 'loading' | 'playing';

function Stage({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<StageState>('idle');
  const [error, setError] = useState('');
  const btn = useRef<HTMLButtonElement>(null);
  const game = useRef<{ dispose: () => void } | null>(null);
  const busy = useRef(false);
  const leaving = useRef(false);
  // popstate に登録する関数は、描画のたびに変わらないようにする
  const closeRef = useRef<() => void>(() => {});
  const onPop = useRef(() => closeRef.current()).current;

  const close = () => {
    window.removeEventListener('popstate', onPop);
    game.current?.dispose();
    game.current = null;
    busy.current = false;
    leaving.current = false;
    setPageInert(false);
    setState('idle');
    onClose();
    requestAnimationFrame(() => btn.current?.focus({ preventScroll: true }));
  };
  closeRef.current = close;

  /** メニューの「ページにもどる」。ブラウザの「戻る」と同じ道を通す */
  const exit = () => {
    if (leaving.current) return;
    leaving.current = true;
    if (inGameState()) history.back();
    else close();
  };

  const play = () => {
    if (busy.current) return;
    busy.current = true;
    setError('');
    setState('loading');
    const audio = unlockAudio();
    loadGame()
      .then((m) => {
        try {
          game.current = m.mountGame(document.body, exit, audio);
        } catch {
          void audio?.close().catch(() => {});
          busy.current = false;
          setState('idle');
          setError('この端末・ブラウザでは 3D 表示が使えません。ブラウザを最新版にするか、設定でハードウェアアクセラレーションをオンにして、もう一度お試しください。');
          return;
        }
        setPageInert(true);
        // ブラウザの「戻る」で、ページを離れずにゲームだけを閉じられるようにする
        history.pushState({ [HISTORY_KEY]: true }, '');
        window.addEventListener('popstate', onPop);
        setState('playing');
      })
      .catch(() => {
        void audio?.close().catch(() => {});
        busy.current = false;
        setState('idle');
        setError('ゲームを読みこめませんでした。通信の状態を確かめて、もう一度お試しください。');
      });
  };

  useEffect(
    () => () => {
      window.removeEventListener('popstate', onPop);
      game.current?.dispose();
      game.current = null;
      setPageInert(false);
    },
    [],
  );

  return (
    <section class="stage" aria-label="ゲーム">
      <div class="stage-box">
        <img class="stage-img" src={`${BASE}poster.jpg`} width={1280} height={720} alt="Nerau のゲーム画面。光るアリーナで、武器をかまえて機械の敵と向き合っている" decoding="async" fetchpriority="high" />
        <div class="stage-ui">
          <button ref={btn} type="button" class="play-btn" onClick={play} onPointerEnter={() => void loadGame().catch(() => {})} onFocus={() => void loadGame().catch(() => {})} disabled={state !== 'idle'} data-testid="play">
            <span class="play-ico" aria-hidden="true">
              ▶
            </span>
            {state === 'loading' ? '読みこみ中…' : state === 'playing' ? 'プレイ中' : 'プレイする'}
          </button>
          <p class="stage-note">無料・登録なし・インストール不要 ／ 音が出ます</p>
        </div>
      </div>
      <p class="stage-msg" role="status" aria-live="polite">
        {error}
      </p>
    </section>
  );
}

function Gallery() {
  return (
    <ul class="shots" aria-label="画面の例">
      {SHOTS.map((s) => (
        <li key={s.file}>
          <figure>
            <img src={`${BASE}${s.file}`} width={800} height={450} alt={s.alt} loading="lazy" decoding="async" />
            <figcaption>{s.cap}</figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}

function How({ device: device0 }: { device: Device }) {
  const [device, setDevice] = useState<Device>(device0);
  return (
    <div class="how">
      <h2 class="panel-h">操作</h2>
      <div class="seg" role="group" aria-label="操作の種類">
        {DEVICES.map((d) => (
          <button key={d.id} type="button" class="seg-btn" aria-pressed={device === d.id} onClick={() => setDevice(d.id)}>
            {d.label}
          </button>
        ))}
      </div>
      <table class="keys" data-device={device}>
        <caption class="sr-only">{DEVICES.find((d) => d.id === device)!.label}の操作</caption>
        <thead>
          <tr>
            <th scope="col">すること</th>
            <th scope="col">操作</th>
          </tr>
        </thead>
        <tbody>
          {CONTROLS[device].map(([what, key]) => (
            <tr key={what}>
              <th scope="row">{what}</th>
              <td>{key}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 class="panel-h">ゲームの流れ</h2>
      <ol class="flow">
        <li>
          <b>ウェーブを戦う</b>
          <span>3 秒のカウントダウンのあと、四方から敵が現れる。すべて倒すとクリア。</span>
        </li>
        <li>
          <b>強化を選ぶ</b>
          <span>3 枚のカードから 1 枚。選ぶとシールドと弾が全回復する。</span>
        </li>
        <li>
          <b>武器が増える</b>
          <span>ウェーブ {UNLOCK_WAVES} をクリアすると、新しい武器が使えるようになる。</span>
        </li>
        <li>
          <b>ボスに挑む</b>
          <span>5 ウェーブごとに「タイタン・コア」。倒すと大きなスコア。</span>
        </li>
        <li>
          <b>記録を伸ばす</b>
          <span>体力が 0 になると終わり。到達ウェーブとスコアが自己ベストに残る。</span>
        </li>
      </ol>

      <h2 class="panel-h">知っておくと有利なこと</h2>
      <ul class="tips">
        <li>
          <b>弱点</b>敵の光っている部分に当てると、ダメージが 1.5〜2 倍になる。
        </li>
        <li>
          <b>シールド</b>青いバー。3.6 秒攻撃を受けなければ自動で回復する。緑の体力は、敵が落とすオーブで回復する。
        </li>
        <li>
          <b>コンボ</b>4.5 秒以内に続けて倒すと、スコアの倍率が最大 4 倍まで上がる。
        </li>
        <li>
          <b>オーバードライブ</b>ゲージが満タンになると使える。5 秒のあいだ、自分以外の時間がゆっくりになる。
        </li>
        <li>
          <b>無傷ボーナス</b>ダメージを受けずにウェーブをクリアすると、クリアのボーナスが 1.5 倍。
        </li>
      </ul>

      <h2 class="panel-h">難しさ</h2>
      <table class="keys diff">
        <caption class="sr-only">難しさの違い</caption>
        <thead>
          <tr>
            <th scope="col">難しさ</th>
            <th scope="col">内容</th>
            <th scope="col">スコア</th>
          </tr>
        </thead>
        <tbody>
          {DIFFICULTY_ORDER.map((id) => {
            const d = DIFFICULTIES[id];
            return (
              <tr key={id}>
                <th scope="row">{d.name}</th>
                <td>{d.desc}</td>
                <td>× {trim(d.score)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function weaponDamage(w: WeaponDef): string {
  if (w.projectile) return `${w.damage} ＋ 爆発 ${w.projectile.splashDamage}`;
  return w.pellets > 1 ? `${w.damage} × ${w.pellets} 発` : String(w.damage);
}

function Weapons() {
  return (
    <div class="cards">
      {WEAPON_ORDER.map((id) => {
        const w = WEAPONS[id];
        return (
          <article key={id} class="card" data-weapon={id}>
            <h2>
              <span class="dot" style={{ background: hex(w.color) }} aria-hidden="true" />
              {w.name}
              <kbd>{w.key}</kbd>
            </h2>
            <p class="card-when">{w.unlockAfterWave === 0 ? '最初から使える' : `ウェーブ ${w.unlockAfterWave} をクリアすると使える`}</p>
            <p>{w.desc}</p>
            <dl class="stats">
              <div>
                <dt>ダメージ</dt>
                <dd>{weaponDamage(w)}</dd>
              </div>
              <div>
                <dt>弱点の倍率</dt>
                <dd>{w.crit > 1 ? `× ${trim(w.crit)}` : 'なし'}</dd>
              </div>
              <div>
                <dt>弾数</dt>
                <dd>{w.mag} 発</dd>
              </div>
              <div>
                <dt>連射</dt>
                <dd>毎秒 {trim(1 / w.interval, 1)} 発</dd>
              </div>
              <div>
                <dt>リロード</dt>
                <dd>{trim(w.reload)} 秒</dd>
              </div>
              <div>
                <dt>特徴</dt>
                <dd>{w.pierce ? '敵を貫通する' : w.projectile ? '爆発に巻きこむ' : w.pellets > 1 ? '近いほど強い' : '遠くまで届く'}</dd>
              </div>
            </dl>
          </article>
        );
      })}
    </div>
  );
}

const enemyWhen = (e: EnemyDef) => (e.kind === 'boss' ? '5 ウェーブごとに登場' : e.fromWave <= 1 ? '最初から登場' : `ウェーブ ${e.fromWave} から登場`);

function Enemies() {
  return (
    <div class="cards">
      {ENEMY_ORDER.map((kind) => {
        const e = ENEMIES[kind];
        return (
          <article key={kind} class={`card${kind === 'boss' ? ' card-boss' : ''}`} data-enemy={kind}>
            <h2>
              <span class="dot" style={{ background: hex(e.color) }} aria-hidden="true" />
              {e.name}
              {kind === 'boss' && <span class="tag">ボス</span>}
            </h2>
            <p class="card-when">
              {enemyWhen(e)}・{e.flying ? '空を飛ぶ' : '地上を歩く'}
            </p>
            <p>{e.desc}</p>
            <p class="card-tip">
              <b>倒し方</b>
              {e.tip}
            </p>
            <dl class="stats">
              <div>
                <dt>体力</dt>
                <dd>{num(e.hp)}</dd>
              </div>
              <div>
                <dt>スコア</dt>
                <dd>{num(e.score)}</dd>
              </div>
            </dl>
          </article>
        );
      })}
      <p class="cards-note">体力とスコアは、難しさ「ふつう」・最初に登場したときの値です。ウェーブが進むと、敵の体力と攻撃は少しずつ強くなります。</p>
    </div>
  );
}

function Upgrades() {
  return (
    <div class="ups">
      {RARITY.map((r) => {
        const list = UPGRADES.filter((u) => u.rarity === r.id);
        return (
          <section key={r.id} class={`ups-sec ups-${r.id}`} aria-labelledby={`ups-${r.id}-h`}>
            <h2 id={`ups-${r.id}-h`}>
              {r.label}
              <small>
                {list.length} 種類・{r.note}
              </small>
            </h2>
            <ul>
              {list.map((u) => (
                <li key={u.id} data-upgrade={u.id}>
                  <b>{u.name}</b>
                  <span>{u.desc}</span>
                  <small>{u.max === 1 ? '1 回だけ' : `${u.max} 回まで`}</small>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function RecordsView({ records, onClear }: { records: Records; onClear: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const any = records.runs > 0;
  return (
    <div class="records">
      <h2 class="panel-h">自己ベスト</h2>
      {any ? (
        <>
          <div class="table-wrap" tabIndex={0} role="group" aria-label="自己ベストの表">
            <table class="keys best">
              <caption class="sr-only">難しさごとの自己ベスト</caption>
              <thead>
                <tr>
                  <th scope="col">難しさ</th>
                  <th scope="col">スコア</th>
                  <th scope="col">到達</th>
                  <th scope="col">倒した数</th>
                  <th scope="col">時間</th>
                  <th scope="col">日付</th>
                </tr>
              </thead>
              <tbody>
                {DIFFICULTY_ORDER.map((id) => {
                  const b = records.best[id];
                  return (
                    <tr key={id} data-difficulty={id}>
                      <th scope="row">{DIFFICULTIES[id].name}</th>
                      {b ? (
                        <>
                          <td class="n">{num(b.score)}</td>
                          <td class="n">ウェーブ {b.wave}</td>
                          <td class="n">{num(b.kills)} 体</td>
                          <td class="n">{formatTime(b.time)}</td>
                          <td class="n">{b.date || '—'}</td>
                        </>
                      ) : (
                        <td colSpan={5} class="none">
                          まだ記録がありません
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p class="rec-total">
            遊んだ回数 <b>{num(records.runs)}</b> 回 ／ 倒した敵の合計 <b>{num(records.kills)}</b> 体
          </p>
          {confirm ? (
            <p class="rec-confirm" role="alert">
              自己ベストと回数をすべて消します。元にはもどせません。
              <button
                type="button"
                class="btn btn-danger"
                onClick={() => {
                  setConfirm(false);
                  onClear();
                }}
              >
                消す
              </button>
              <button type="button" class="btn" onClick={() => setConfirm(false)}>
                やめる
              </button>
            </p>
          ) : (
            <p>
              <button type="button" class="btn" onClick={() => setConfirm(true)}>
                記録を消す
              </button>
            </p>
          )}
        </>
      ) : (
        <p class="rec-empty">まだ記録がありません。上の「プレイする」から最初の 1 戦をどうぞ。結果はこの端末にだけ保存されます。</p>
      )}
      <p class="rec-note">記録はこの端末のブラウザにだけ保存しています。ほかの端末やブラウザには引き継がれません。</p>
    </div>
  );
}

export function App({ tab: tab0, device: device0 }: { page?: string; tab?: string; device?: string }) {
  const [tab, setTab] = useState<Tab>(() => TABS.find((t) => t.id === tab0)?.id ?? 'how');
  const [records, setRecords] = useState<Records>(() => loadRecords());
  const [device] = useState<Device>(() => {
    const d = DEVICES.find((x) => x.id === device0)?.id;
    if (d) return d;
    return typeof matchMedia !== 'undefined' && matchMedia('(hover: none) and (pointer: coarse)').matches ? 'touch' : 'mouse';
  });
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  const onTabKey = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % TABS.length;
    if (e.key === 'ArrowLeft') j = (i - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') j = 0;
    if (e.key === 'End') j = TABS.length - 1;
    if (j < 0) return;
    e.preventDefault();
    setTab(TABS[j].id);
    tabRefs.current[TABS[j].id]?.focus();
  };

  return (
    <>
      <Stage onClose={() => setRecords(loadRecords())} />
      <Gallery />
      <div class="tabs" role="tablist" aria-label="ゲームの説明">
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
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onTabKey(e as unknown as KeyboardEvent, i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div class="panel" role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`} tabIndex={0}>
        {tab === 'how' && <How device={device} />}
        {tab === 'weapons' && <Weapons />}
        {tab === 'enemies' && <Enemies />}
        {tab === 'upgrades' && <Upgrades />}
        {tab === 'records' && (
          <RecordsView
            records={records}
            onClear={() => {
              clearRecords();
              setRecords(loadRecords());
            }}
          />
        )}
      </div>
    </>
  );
}
