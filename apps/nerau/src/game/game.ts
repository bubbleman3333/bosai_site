/**
 * ゲーム本体。シミュレーション・描画・音・画面表示・入力をつなぎ、
 * 場面（タイトル → 戦い → 強化の選択 → …→ 結果）を進める。
 */
import { raycastWorld } from './sim/collide.ts';
import type { Difficulty } from './sim/defs.ts';
import { lookDir, v3 } from './sim/math.ts';
import { isBossWave } from './sim/waves.ts';
import { EYE, World, emptyInput, type Enemy, type Ev, type InputState } from './sim/world.ts';
import { AudioEngine } from './audio/engine.ts';
import { Music, type Intensity } from './audio/music.ts';
import { Sfx } from './audio/sfx.ts';
import { Input } from './input.ts';
import { Hud, el } from './ui/hud.ts';
import { Menus, type ResultInfo } from './ui/menus.ts';
import { TouchControls } from './ui/touch.ts';
import { View, ZOOM, type Quality } from './view/renderer.ts';
import { loadRecords, loadSettings, recordRun, saveSettings, type Records, type Settings } from '../lib/storage.ts';

type Scene = 'title' | 'play' | 'pause' | 'choose' | 'over';
type Device = 'mouse' | 'gamepad' | 'touch';

const MAX_STEP = 1 / 90;
const OD_MUFFLE = 0.55;
const IDLE = emptyInput();

const HINTS: Record<Device, string[]> = {
  mouse: [
    'W A S D で移動、マウスでねらって左クリックで撃つ',
    'Shift でダッシュ。そのあいだは攻撃を受けない',
    'Space でジャンプ。空中でもう 1 回跳べる',
    '光っている部分が弱点。当てると大きなダメージ',
    '続けて倒すとコンボ。スコアの倍率が上がる',
  ],
  gamepad: [
    '左スティックで移動、右スティックでねらって RT で撃つ',
    'B でダッシュ。そのあいだは攻撃を受けない',
    'A でジャンプ。空中でもう 1 回跳べる',
    '光っている部分が弱点。当てると大きなダメージ',
    '続けて倒すとコンボ。スコアの倍率が上がる',
  ],
  touch: [
    '左側をなぞって移動、右側をなぞってねらう',
    'FIRE を押したままなぞると、撃ちながらねらえる',
    'DASH のあいだは攻撃を受けない',
    '光っている部分が弱点。当てると大きなダメージ',
    '続けて倒すとコンボ。スコアの倍率が上がる',
  ],
};

export type GameOptions = { onExit: () => void; audioContext?: AudioContext | null };

type DebugWindow = Window & { __nerau?: unknown };

function clearEdges(i: InputState): void {
  i.jump = false;
  i.dash = false;
  i.reload = false;
  i.overdrive = false;
  i.weapon = null;
  i.weaponCycle = 0;
}

const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export class Game {
  readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly view: View;
  private readonly input: Input;
  private readonly hud: Hud;
  private readonly menus: Menus;
  private readonly touch: TouchControls;
  private readonly opts: GameOptions;
  private audio: { engine: AudioEngine; music: Music; sfx: Sfx } | null = null;
  private readonly settings: Settings;
  private records: Records;
  private world: World | null = null;
  private scene: Scene = 'title';
  private touchMode: boolean;
  private device: Device | null = null;
  private raf = 0;
  private last = 0;
  private clock = 0;
  private width = 1;
  private height = 1;
  private dpr = 1;
  /** 時間の流れを一時的に変える（手ごたえの演出） */
  private warpT = 0;
  private warpK = 1;
  private overT = 0;
  private lockWait = 0;
  private chooseGuard = 0;
  private pausedAt = 0;
  private wantChoice = false;
  private wantOver = false;
  private result: ResultInfo | null = null;
  private target: Enemy | null = null;
  private override: InputState | null = null;
  private readonly off: Array<() => void> = [];
  private readonly ro: ResizeObserver;
  private readonly debug: boolean;
  /** 自動テストでは、マウスを固定できなくても止めない */
  private readonly lockFree: boolean;
  private readonly padPrev: Record<string, boolean> = {};
  private padRepeat = 0;
  private disposed = false;
  private readonly eye = v3();
  private readonly dir = v3();
  private readonly project = (x: number, y: number, z: number, out: { x: number; y: number }): boolean => this.view.project(x, y, z, out);

  constructor(host: HTMLElement, opts: GameOptions) {
    this.opts = opts;
    this.settings = loadSettings();
    this.records = loadRecords();
    const s = this.settings;
    const params = new URLSearchParams(location.search);
    this.debug = params.has('debug');
    this.lockFree = navigator.webdriver === true;
    this.touchMode = matchMedia('(pointer: coarse)').matches;

    const root = el('div', 'nr-root');
    root.setAttribute('role', 'region');
    root.setAttribute('aria-label', 'ゲーム画面');
    root.tabIndex = -1;
    this.root = root;
    this.canvas = el('canvas', 'nr-canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    root.append(this.canvas);
    host.append(root);
    try {
      this.view = new View(this.canvas, { quality: this.quality(), fov: s.fov, reduceFlash: s.reduceFlash });
    } catch (e) {
      root.remove();
      throw e;
    }
    // 画面の写真を撮るとき（?debug=shot）は、解像度を自動で下げない
    if (params.get('debug') === 'shot') this.view.adaptive = false;
    document.documentElement.classList.add('nr-playing');

    this.input = new Input(this.canvas, { sensitivity: s.sensitivity, invertY: s.invertY });
    this.hud = new Hud(root);
    this.hud.showNumbers = s.damageNumbers;
    // 画面の写真を撮るとき（?debug=shot）は、こま数などの表示を出さない
    this.hud.setDebug(this.debug && params.get('debug') !== 'shot');
    this.touch = new TouchControls(root, this.input);
    this.menus = new Menus(root, s, this.records, {
      onStart: (d) => this.start(d),
      onResume: () => this.resume(),
      onRestart: () => this.start(this.world?.diff.id ?? s.difficulty),
      onTitle: () => this.showTitle(),
      onChoose: (i) => this.choose(i),
      onSettings: () => this.applySettings(),
      onFullscreen: () => this.toggleFullscreen(),
      onExit: () => this.opts.onExit(),
      onSound: (kind) => {
        this.resumeAudio();
        this.audio?.sfx.ui(kind);
      },
    });
    this.initAudio();

    this.input.onPause = () => this.pause();
    this.input.onDigit = (n) => {
      if (this.scene === 'choose') this.choose(n - 1);
    };
    this.input.onLockChange = (locked) => {
      if (!locked && this.scene === 'play' && !this.touchMode && this.input.device === 'mouse') this.pause();
    };
    this.touch.onPause = () => this.pause();

    this.on(document, 'visibilitychange', () => {
      if (document.hidden) {
        if (this.scene === 'play') this.pause();
        void this.audio?.engine.suspend().catch(() => {});
      } else {
        this.resumeAudio();
        this.last = performance.now();
      }
    });
    this.on(document, 'pointerlockerror', () => this.lockFailed());
    this.on(document, 'keydown', (e: KeyboardEvent) => {
      if (this.scene === 'play') return;
      if (e.code === 'Escape') {
        if (this.menus.back()) e.preventDefault();
      } else if (e.code === 'KeyP' && this.scene === 'pause' && !e.repeat && performance.now() - this.pausedAt > 250) {
        // ポーズに入ったのと同じキー入力では、もどさない
        this.resume();
      }
    });
    // マウスとタッチのどちらで操作しているかに合わせて、画面のボタンを出し入れする
    this.on(
      root,
      'pointerdown',
      (e: PointerEvent) => {
        if (e.pointerType === 'touch' && !this.touchMode) this.setTouchMode(true);
        else if (e.pointerType === 'mouse' && this.touchMode) this.setTouchMode(false);
      },
      true,
    );
    this.on(this.canvas, 'mousedown', () => {
      if (this.scene === 'play' && !this.touchMode && !this.input.locked) this.requestLock();
    });
    // 音は、画面にふれた・キーを押した、その場でしか鳴らしはじめられないブラウザがある
    for (const type of ['pointerup', 'touchend', 'click', 'keydown']) this.on(root, type, () => this.resumeAudio(), true);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(root);
    this.resize();
    root.classList.toggle('nr-tm', this.touchMode);

    if (this.lockFree || this.debug) this.installDebug();
    this.showTitle();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private on(target: EventTarget, type: string, fn: (e: never) => void, capture = false): void {
    target.addEventListener(type, fn as EventListener, capture);
    this.off.push(() => target.removeEventListener(type, fn as EventListener, capture));
  }

  // ------------------------------------------------------------------ 設定
  private quality(): Quality {
    const q = this.settings.quality;
    if (q !== 'auto') return q;
    if (navigator.webdriver) return 'low';
    return matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
  }

  private applySettings(): void {
    const s = this.settings;
    saveSettings(s);
    this.input.setOptions({ sensitivity: s.sensitivity, invertY: s.invertY });
    this.view.setFov(s.fov);
    this.view.setQuality(this.quality());
    this.view.setReduceFlash(s.reduceFlash);
    this.hud.showNumbers = s.damageNumbers;
    this.audio?.engine.setVolumes(s.master, s.music, s.sfx);
  }

  private resize(): void {
    this.width = Math.max(1, this.root.clientWidth);
    this.height = Math.max(1, this.root.clientHeight);
    this.dpr = window.devicePixelRatio || 1;
    this.view.resize(this.width, this.height, this.dpr);
  }

  private toggleFullscreen(): void {
    const root = this.root as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
      return;
    }
    if (!root.requestFullscreen) {
      root.webkitRequestFullscreen?.();
      return;
    }
    const orientation = screen.orientation as (ScreenOrientation & { lock?: (o: string) => Promise<void> }) | undefined;
    void root
      .requestFullscreen()
      // スマートフォンでは横向きに（できない端末では何もしない）
      .then(() => (this.touchMode ? orientation?.lock?.('landscape') : undefined))
      .catch(() => {});
  }

  private setTouchMode(on: boolean): void {
    this.touchMode = on;
    this.root.classList.toggle('nr-tm', on);
    this.menus.setTouch(on);
    if (this.scene !== 'play') return;
    this.touch.setVisible(on);
    if (on) this.input.unlock();
    else this.requestLock();
  }

  // ------------------------------------------------------------------ 音
  private initAudio(): void {
    try {
      const engine = new AudioEngine(this.opts.audioContext ?? null);
      const s = this.settings;
      engine.setVolumes(s.master, s.music, s.sfx);
      this.audio = { engine, music: new Music(engine), sfx: new Sfx(engine) };
      this.audio.music.start();
      this.resumeAudio();
    } catch {
      // 音が使えない環境でも、無音で遊べるようにする
      this.audio = null;
    }
  }

  private resumeAudio(): void {
    if (document.hidden) return;
    void this.audio?.engine.resume().catch(() => {});
  }

  private intensity(): Intensity {
    const w = this.world;
    if (!w || this.scene === 'title' || this.scene === 'over' || this.scene === 'choose') return 0;
    if (w.phase === 'fight') {
      if (isBossWave(w.waveN)) return 3;
      return w.waveN === 1 && w.aliveCount <= 3 ? 1 : 2;
    }
    return 1;
  }

  // ------------------------------------------------------------------ 場面
  private showTitle(): void {
    this.scene = 'title';
    this.world = null;
    this.result = null;
    this.target = null;
    this.overT = 0;
    this.view.reset();
    this.hud.reset();
    this.hud.setVisible(false);
    this.touch.setVisible(false);
    this.input.setEnabled(false);
    this.input.unlock();
    this.audio?.engine.setMuffle(0);
    this.audio?.sfx.setSlow(false);
    this.menus.setTouch(this.touchMode);
    this.menus.title();
  }

  private start(difficulty: Difficulty): void {
    this.resumeAudio();
    const world = new World({ difficulty, seed: (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0 });
    this.world = world;
    world.start();
    this.view.reset();
    this.hud.reset();
    this.input.reset(0);
    this.result = null;
    this.target = null;
    this.overT = 0;
    this.warpT = 0;
    this.wantChoice = false;
    this.wantOver = false;
    this.audio?.sfx.setSlow(false);
    if (this.records.runs === 0) this.hud.showHints(HINTS[this.touchMode ? 'touch' : this.input.device]);
    this.enterPlay();
  }

  private enterPlay(): void {
    const w = this.world;
    if (!w) return;
    this.scene = 'play';
    this.menus.hide();
    this.hud.setVisible(true);
    this.touch.setVisible(this.touchMode);
    this.input.setEnabled(true);
    this.audio?.engine.setMuffle(w.player.odT > 0 ? OD_MUFFLE : 0, 0.2);
    this.root.focus({ preventScroll: true });
    if (!this.touchMode) this.requestLock();
  }

  private requestLock(): void {
    this.lockWait = 1.5;
    void this.input.lock().then((ok) => {
      if (!ok) this.lockFailed();
    });
  }

  private lockFailed(): void {
    if (this.scene !== 'play' || this.touchMode || this.input.locked || this.lockFree || this.input.device === 'gamepad') return;
    this.pause('マウスを画面に固定できませんでした。「つづける」をもう一度押してください。');
  }

  private pause(reason = ''): void {
    if (this.scene !== 'play') return;
    this.scene = 'pause';
    this.pausedAt = performance.now();
    this.input.setEnabled(false);
    this.input.unlock();
    this.touch.setVisible(false);
    this.audio?.engine.setMuffle(0.85, 0.2);
    this.menus.pause(reason);
  }

  private resume(): void {
    if (this.scene !== 'pause') return;
    this.resumeAudio();
    this.enterPlay();
  }

  private openChoice(): void {
    const w = this.world;
    if (!w || w.phase !== 'choose') return;
    this.scene = 'choose';
    this.chooseGuard = 0.45;
    this.hud.hush();
    this.input.setEnabled(false);
    this.input.unlock();
    this.touch.setVisible(false);
    this.menus.choose(w.offer, w.taken, w.waveN + 1);
  }

  private choose(index: number): void {
    const w = this.world;
    // 撃ちつづけていた流れで、まちがって選ばないように少し待つ
    if (!w || this.scene !== 'choose' || this.chooseGuard > 0) return;
    if (!w.chooseUpgrade(index)) return;
    this.audio?.music.stinger('select');
    this.enterPlay();
  }

  private openOver(): void {
    const w = this.world;
    if (!w) return;
    const st = w.stats;
    const score = Math.round(w.score);
    const { records, isBest } = recordRun(w.diff.id, { score, wave: w.waveN, kills: st.kills, time: st.time }, today());
    this.records = records;
    this.menus.setRecords(records);
    this.result = { wave: w.waveN, score, stats: { ...st }, difficulty: w.diff.id, isBest, best: records.best[w.diff.id]?.score ?? score };
    this.scene = 'over';
    this.overT = 2.6;
    this.input.setEnabled(false);
    this.input.unlock();
    this.touch.setVisible(false);
    this.hud.setVisible(false);
    this.audio?.engine.setMuffle(0.5, 0.6);
    this.audio?.sfx.setSlow(false);
  }

  // ------------------------------------------------------------------ 出来事
  private warp(k: number, t: number): void {
    if (this.settings.reduceFlash) t *= 0.5;
    if (this.warpT > 0 && this.warpK < k) return;
    this.warpK = k;
    this.warpT = t;
  }

  private onEvent(ev: Ev, world: World): void {
    const a = this.audio;
    switch (ev.t) {
      case 'wave':
        a?.music.stinger(ev.boss ? 'boss' : 'start');
        break;
      case 'clear':
        a?.music.stinger('clear');
        break;
      case 'unlock':
        a?.music.stinger('unlock');
        break;
      case 'offer':
        this.wantChoice = true;
        break;
      case 'death':
        a?.music.stinger('over');
        this.wantOver = true;
        break;
      case 'od':
        a?.engine.setMuffle(ev.on ? OD_MUFFLE : 0, ev.on ? 0.08 : 0.3);
        a?.sfx.setSlow(ev.on);
        break;
      case 'hit':
        // 重い一撃で倒した瞬間に、ほんの少し時間を止める
        if (ev.kill && (world.player.weapon === 'rail' || (ev.crit && world.player.weapon === 'scatter'))) this.warp(0.06, 0.045);
        break;
      case 'die':
        if (ev.kind === 'tank') this.warp(0.08, 0.08);
        else if (ev.kind === 'boss') this.warp(0.22, 1.3);
        break;
      default:
        break;
    }
  }

  private findTarget(world: World): Enemy | null {
    const p = world.player;
    const eye = this.eye;
    eye.x = p.pos.x;
    eye.y = p.pos.y + EYE;
    eye.z = p.pos.z;
    const dir = lookDir(p.yaw, p.pitch, this.dir);
    let best: Enemy | null = null;
    let bt = 90;
    for (const e of world.enemies) {
      if (!e.alive || e.spawnT > 0) continue;
      const t = world.hitTest(e, eye, dir).t;
      if (t < bt) {
        bt = t;
        best = e;
      }
    }
    if (best && raycastWorld(eye, dir, bt, world.boxes) < bt) return null;
    return best;
  }

  /** メニューをゲームパッドで操作する */
  private menuPad(dt: number): void {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let pad: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected && p.mapping === 'standard') {
        pad = p;
        break;
      }
    }
    if (!pad) return;
    const b = (i: number) => !!pad.buttons[i] && pad.buttons[i].pressed;
    const ax = pad.axes[0] ?? 0;
    const ay = pad.axes[1] ?? 0;
    const now: Record<string, boolean> = {
      up: b(12) || ay < -0.6,
      down: b(13) || ay > 0.6,
      left: b(14) || ax < -0.6,
      right: b(15) || ax > 0.6,
      ok: b(0),
      back: b(1),
      start: b(9),
    };
    const prev = this.padPrev;
    const edge = (k: string) => now[k] && !prev[k];
    // 左右は、倒したままで値を変えつづけられる
    let hold = 0;
    if (now.left || now.right) {
      this.padRepeat -= dt;
      if (edge('left') || edge('right')) this.padRepeat = 0.35;
      else if (this.padRepeat <= 0) {
        this.padRepeat = 0.07;
        hold = now.right ? 1 : -1;
      }
    }
    if (edge('up')) this.menus.moveFocus(-1);
    if (edge('down')) this.menus.moveFocus(1);
    if (edge('left')) this.menus.adjust(-1);
    else if (edge('right')) this.menus.adjust(1);
    else if (hold && document.activeElement instanceof HTMLInputElement) this.menus.adjust(hold);
    if (edge('ok')) {
      this.input.device = 'gamepad';
      this.menus.activate();
    } else if (edge('back')) {
      if (!this.menus.back() && this.scene === 'pause') this.resume();
    } else if (edge('start') && this.scene === 'pause') {
      this.input.device = 'gamepad';
      this.resume();
    }
    for (const k of Object.keys(now)) prev[k] = now[k];
  }

  // ------------------------------------------------------------------ 1 コマ
  private readonly tick = (now: number): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (dt <= 0) return;
    this.clock += dt;
    if ((window.devicePixelRatio || 1) !== this.dpr) this.resize();
    const { view, input, hud, audio } = this;
    const world = this.world;
    let events: Ev[] | null = null;
    let worldDt = 0;
    let strafe = 0;

    if (world && this.scene === 'play') {
      const p = world.player;
      // のぞきこむほど視点はゆっくり。スティックとタッチは、敵に重なったときも少しゆっくり
      let look = 1 / (1 + (ZOOM[p.weapon] - 1) * p.zoom);
      if (this.target && input.device !== 'mouse') look *= 0.62;
      const live = input.sample(dt, look);
      const inp = this.override ?? live;
      strafe = inp.moveX;
      let simDt = dt;
      if (this.warpT > 0) {
        this.warpT -= dt;
        simDt *= this.warpK;
      }
      const n = Math.max(1, Math.ceil(simDt / MAX_STEP));
      const h = simDt / n;
      for (let i = 0; i < n; i++) {
        world.step(h, inp);
        if (i === 0) {
          clearEdges(inp);
          input.clearEdges();
        }
      }
      worldDt = simDt * world.timeScale;
      events = world.drain();
      for (const ev of events) {
        audio?.sfx.handle(ev, world);
        hud.handle(ev, world);
        this.onEvent(ev, world);
      }
      this.target = p.alive ? this.findTarget(world) : null;
      if (!this.touchMode && !input.locked && input.device === 'mouse') {
        this.lockWait -= dt;
        if (this.lockWait <= 0) this.lockFailed();
      }
      if (this.wantOver) {
        this.wantOver = false;
        this.wantChoice = false;
        this.openOver();
      } else if (this.wantChoice) {
        this.wantChoice = false;
        this.openChoice();
      }
    } else {
      input.sample(dt, 1);
      input.clearEdges();
      this.menuPad(dt);
      if (this.chooseGuard > 0) this.chooseGuard -= dt;
      if (world && this.scene === 'over') {
        // 倒れたあとも、世界はゆっくり動きつづける
        world.step(dt, IDLE);
        worldDt = dt * 0.25;
        events = world.drain();
        for (const ev of events) audio?.sfx.handle(ev, world);
        if (this.overT > 0 && this.result) {
          this.overT -= dt;
          if (this.overT <= 0) this.menus.over(this.result);
        }
      }
    }

    const dev: Device = this.touchMode ? 'touch' : input.device;
    if (dev !== this.device) {
      this.device = dev;
      hud.setDevice(dev);
    }

    if (audio) {
      audio.music.setIntensity(this.intensity());
      audio.music.update();
      if (world) {
        const p = world.player;
        audio.sfx.setListener(p.pos.x, p.pos.y + EYE, p.pos.z, p.yaw);
      }
      audio.sfx.update(dt, this.scene === 'play' ? world : null);
    }

    const hue = !world ? 0 : world.boss ? 0.9 : Math.min(0.6, Math.max(0, world.waveN - 1) * 0.05);
    const beat = audio ? audio.music.beat : Math.max(0, 1 - ((this.clock * 2.2) % 1) * 3);
    const energy = audio ? audio.music.energy : 0.4;
    view.frame(world, { dt, worldDt, mode: world ? 'play' : 'attract', beat, energy, hue, lookX: input.lookVX, lookY: input.lookVY, strafe }, events);

    if (world && this.scene !== 'title') {
      const info = view.info;
      const line = this.debug ? `${info.quality} ×${info.scale.toFixed(1)} ${info.calls} 回 ${Math.round(info.triangles / 1000)}k ${this.width}×${this.height}` : '';
      hud.update(world, this.scene === 'play' ? dt : 0, this.project, this.target, view.pixelsPerRadian, info.fps, line);
      if (this.touchMode) this.touch.update(world.player.od >= 100 && world.player.odT <= 0);
    }
  };

  // ------------------------------------------------------------------ テスト用
  private installDebug(): void {
    (window as DebugWindow).__nerau = {
      state: () => {
        const w = this.world;
        const info = this.view.info;
        return {
          scene: this.scene,
          menu: this.menus.current,
          phase: w?.phase ?? 'idle',
          wave: w?.waveN ?? 0,
          score: w ? Math.round(w.score) : 0,
          hp: w?.player.hp ?? 0,
          shield: w?.player.shield ?? 0,
          alive: w?.aliveCount ?? 0,
          remaining: w?.remaining ?? 0,
          weapon: w?.player.weapon ?? '',
          yaw: w?.player.yaw ?? 0,
          x: w?.player.pos.x ?? 0,
          z: w?.player.pos.z ?? 0,
          shots: w?.stats.shots ?? 0,
          kills: w?.stats.kills ?? 0,
          locked: this.input.locked,
          touch: this.touchMode,
          quality: info.quality,
          fps: info.fps,
          calls: info.calls,
          audio: this.audio?.engine.ctx.state ?? 'none',
          intensity: this.audio?.music.intensity ?? -1,
        };
      },
      /** 入力を上書きする（null で元にもどす） */
      setInput: (o: Partial<InputState> | null) => {
        this.override = o ? { ...emptyInput(), ...o } : null;
      },
      /** いま出ている敵と、これから出る敵をすべて倒す */
      clearWave: () => {
        const w = this.world;
        if (!w) return;
        w.queue.length = 0;
        for (const e of [...w.enemies]) if (e.alive) w.killEnemy(e, 0, 1, true);
      },
      hurt: (n: number) => this.world?.damagePlayer(n, null, false),
      world: () => this.world,
      audio: () => this.audio,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    for (const f of this.off) f();
    this.off.length = 0;
    this.input.unlock();
    this.input.dispose();
    this.audio?.music.stop();
    this.audio?.engine.dispose();
    this.audio = null;
    this.view.dispose();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    this.root.remove();
    document.documentElement.classList.remove('nr-playing');
    delete (window as DebugWindow).__nerau;
  }
}
