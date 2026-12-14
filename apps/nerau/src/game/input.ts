/**
 * 操作の入力。キーボード + マウス（ポインターロック）、ゲームパッド、タッチをまとめて、
 * シミュレーションが読む InputState にする。
 */
import { emptyInput, type InputState } from './sim/world.ts';
import { clamp } from './sim/math.ts';
import type { WeaponId } from './sim/weapons.ts';

const LOOK_RATE = 0.0022;
const PITCH_LIMIT = 1.5;
/** 1 回の通知でこれより大きく動いたら、機器の誤動作とみなす（ピクセル） */
const SPIKE = 600;
const WEAPON_KEYS: Record<string, WeaponId> = { Digit1: 'rifle', Digit2: 'scatter', Digit3: 'launcher', Digit4: 'rail' };

/** 画面のボタン・スティックから渡す値（タッチ操作） */
export type TouchState = { moveX: number; moveZ: number; fire: boolean; zoom: boolean };

export type InputOptions = { sensitivity: number; invertY: boolean };

export class Input {
  yaw = 0;
  pitch = 0;
  /** 視点の動く速さ（rad/秒。武器の揺れに使う） */
  lookVX = 0;
  lookVY = 0;
  locked = false;
  /** 最後に使った操作の種類（案内の表示を切り替える） */
  device: 'mouse' | 'gamepad' | 'touch' = 'mouse';
  readonly touch: TouchState = { moveX: 0, moveZ: 0, fire: false, zoom: false };
  onLockChange: (locked: boolean) => void = () => {};
  onPause: () => void = () => {};
  /** 強化カードの選択など、数字キーの入力を受け取る */
  onDigit: (n: number) => void = () => {};
  private readonly state: InputState = emptyInput();
  private readonly keys = new Set<string>();
  private fire = false;
  private zoom = false;
  private dx = 0;
  private dy = 0;
  private opts: InputOptions;
  private padPrev: boolean[] = [];
  private readonly el: HTMLElement;
  private readonly off: Array<() => void> = [];
  private enabled = false;
  private lockedAt = 0;

  constructor(el: HTMLElement, opts: InputOptions) {
    this.el = el;
    this.opts = opts;
    const on = <K extends keyof DocumentEventMap>(target: Document | HTMLElement | Window, type: K | string, fn: (e: never) => void, o?: AddEventListenerOptions) => {
      target.addEventListener(type, fn as EventListener, o);
      this.off.push(() => target.removeEventListener(type, fn as EventListener, o));
    };
    on(document, 'keydown', (e: KeyboardEvent) => this.keydown(e));
    on(document, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.code));
    on(document, 'mousemove', (e: MouseEvent) => {
      if (!this.locked || !this.enabled) return;
      // 固定した直後や、まれに届く異常に大きな動きは捨てる（視点が急に飛ぶのを防ぐ）
      if (performance.now() - this.lockedAt < 120) return;
      if (Math.abs(e.movementX) > SPIKE || Math.abs(e.movementY) > SPIKE) return;
      this.dx += e.movementX;
      this.dy += e.movementY;
      this.device = 'mouse';
    });
    on(el, 'mousedown', (e: MouseEvent) => {
      if (!this.locked || !this.enabled) return;
      if (e.button === 0) {
        this.fire = true;
      } else if (e.button === 2) this.zoom = true;
      e.preventDefault();
    });
    on(document, 'mouseup', (e: MouseEvent) => {
      if (e.button === 0) this.fire = false;
      else if (e.button === 2) this.zoom = false;
    });
    on(el, 'contextmenu', (e: Event) => e.preventDefault());
    on(
      el,
      'wheel',
      (e: WheelEvent) => {
        if (!this.locked || !this.enabled) return;
        this.state.weaponCycle = e.deltaY > 0 ? 1 : -1;
        e.preventDefault();
      },
      { passive: false },
    );
    on(document, 'pointerlockchange', () => {
      this.locked = document.pointerLockElement === el;
      if (this.locked) this.lockedAt = performance.now();
      else this.release();
      this.onLockChange(this.locked);
    });
    on(window, 'blur', () => this.release());
  }

  setOptions(o: InputOptions): void {
    this.opts = o;
  }

  /** 戦いのあいだだけ入力を受けつける */
  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.release();
    else this.syncPad();
  }

  /** メニューで押していたボタンが、戦いに戻った瞬間の入力にならないようにする */
  private syncPad(): void {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || !p.connected || p.mapping !== 'standard') continue;
      for (let i = 0; i < p.buttons.length; i++) this.padPrev[i] = p.buttons[i].pressed || p.buttons[i].value > 0.4;
      return;
    }
  }

  /** 押しっぱなしの状態を解く（ポーズ・ウィンドウの切り替えで押したままにならないように） */
  release(): void {
    this.keys.clear();
    this.fire = false;
    this.zoom = false;
    this.dx = 0;
    this.dy = 0;
    this.touch.moveX = 0;
    this.touch.moveZ = 0;
    this.touch.fire = false;
    this.touch.zoom = false;
  }

  reset(yaw = 0): void {
    this.yaw = yaw;
    this.pitch = 0;
    this.release();
  }

  /** マウスを画面に固定する（クリックやキー操作の中で呼ぶ） */
  async lock(): Promise<boolean> {
    if (this.locked) return true;
    if (!this.el.requestPointerLock) return false;
    try {
      // 加速なしの生の動きが使えるなら使う（使えない環境では通常の固定にする）
      await (this.el.requestPointerLock as (o?: { unadjustedMovement?: boolean }) => Promise<void> | void)({ unadjustedMovement: true });
    } catch {
      try {
        await this.el.requestPointerLock();
      } catch {
        return false;
      }
    }
    return true;
  }

  unlock(): void {
    if (document.pointerLockElement === this.el) document.exitPointerLock();
  }

  private keydown(e: KeyboardEvent): void {
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5));
      if (n >= 1 && n <= 9) this.onDigit(n);
    }
    if (!this.enabled) return;
    if (e.code === 'KeyP' || (e.code === 'Escape' && !this.locked)) {
      this.onPause();
      return;
    }
    if (e.repeat) {
      if (this.locked) e.preventDefault();
      return;
    }
    const s = this.state;
    this.keys.add(e.code);
    this.device = 'mouse';
    if (e.code === 'Space') s.jump = true;
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') s.dash = true;
    else if (e.code === 'KeyR') s.reload = true;
    else if (e.code === 'KeyF' || e.code === 'KeyQ') s.overdrive = true;
    else if (e.code === 'KeyE') s.weaponCycle = 1;
    else if (WEAPON_KEYS[e.code]) s.weapon = WEAPON_KEYS[e.code];
    // ゲーム中は、スペースや矢印でページが動かないようにする
    if (this.locked || ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  }

  /** 画面のボタンから（タッチ操作） */
  press(what: 'jump' | 'dash' | 'reload' | 'overdrive' | 'cycle'): void {
    if (!this.enabled) return;
    this.device = 'touch';
    if (what === 'cycle') this.state.weaponCycle = 1;
    else this.state[what] = true;
  }

  /** 画面をなぞって視点を動かす（ピクセル） */
  lookBy(dx: number, dy: number): void {
    if (!this.enabled) return;
    this.dx += dx * 1.6;
    this.dy += dy * 1.6;
    this.device = 'touch';
  }

  private pollPad(dt: number, zoomScale: number): void {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let pad: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected && p.mapping === 'standard') {
        pad = p;
        break;
      }
    }
    if (!pad) return;
    const s = this.state;
    const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
    const lx = dz(pad.axes[0] ?? 0);
    const ly = dz(pad.axes[1] ?? 0);
    const rx = dz(pad.axes[2] ?? 0);
    const ry = dz(pad.axes[3] ?? 0);
    const b = (i: number) => !!pad!.buttons[i] && (pad!.buttons[i].pressed || pad!.buttons[i].value > 0.4);
    const edge = (i: number) => b(i) && !this.padPrev[i];
    const any = lx || ly || rx || ry || pad.buttons.some((x) => x.pressed);
    if (any) this.device = 'gamepad';
    if (this.device !== 'gamepad') {
      for (let i = 0; i < pad.buttons.length; i++) this.padPrev[i] = b(i);
      return;
    }
    s.moveX += lx;
    s.moveZ += -ly;
    // スティックは、倒しはじめをゆるやかに
    const curve = (v: number) => v * Math.abs(v);
    const rate = 3.4 * this.opts.sensitivity * zoomScale;
    this.yaw -= curve(rx) * rate * dt;
    this.pitch -= curve(ry) * rate * 0.7 * dt * (this.opts.invertY ? -1 : 1);
    if (b(7)) s.fire = true;
    if (b(6)) s.zoom = true;
    if (edge(0)) s.jump = true;
    if (edge(1) || edge(10)) s.dash = true;
    if (edge(2)) s.reload = true;
    if (edge(3)) s.overdrive = true;
    if (edge(5)) s.weaponCycle = 1;
    if (edge(4)) s.weaponCycle = -1;
    if (edge(9)) this.onPause();
    for (let i = 0; i < pad.buttons.length; i++) this.padPrev[i] = b(i);
  }

  /**
   * 1 コマ分の入力をまとめて返す。押した瞬間のフラグは、返したあとに消える。
   * zoomScale: のぞきこみ中は視点の動きをゆっくりにする倍率。
   */
  sample(dt: number, zoomScale: number): InputState {
    const s = this.state;
    const k = this.keys;
    const yaw0 = this.yaw;
    const pitch0 = this.pitch;
    s.moveX = 0;
    s.moveZ = 0;
    s.fire = false;
    s.zoom = false;
    if (this.enabled) {
      if (k.has('KeyD') || k.has('ArrowRight')) s.moveX += 1;
      if (k.has('KeyA') || k.has('ArrowLeft')) s.moveX -= 1;
      if (k.has('KeyW') || k.has('ArrowUp')) s.moveZ += 1;
      if (k.has('KeyS') || k.has('ArrowDown')) s.moveZ -= 1;
      s.moveX += this.touch.moveX;
      s.moveZ += this.touch.moveZ;
      s.fire = this.fire || this.touch.fire;
      s.zoom = this.zoom || this.touch.zoom;
      const rate = LOOK_RATE * this.opts.sensitivity * zoomScale;
      this.yaw -= this.dx * rate;
      this.pitch -= this.dy * rate * (this.opts.invertY ? -1 : 1);
      this.pollPad(dt, zoomScale);
      s.moveX = clamp(s.moveX, -1, 1);
      s.moveZ = clamp(s.moveZ, -1, 1);
    }
    this.dx = 0;
    this.dy = 0;
    this.pitch = clamp(this.pitch, -PITCH_LIMIT, PITCH_LIMIT);
    s.yaw = this.yaw;
    s.pitch = this.pitch;
    if (dt > 0) {
      this.lookVX = (this.yaw - yaw0) / dt;
      this.lookVY = (this.pitch - pitch0) / dt;
    }
    return s;
  }

  /** sample で返した「押した瞬間」のフラグを消す（1 コマに何度も世界を進めるとき、2 回目の前に呼ぶ） */
  clearEdges(): void {
    const s = this.state;
    s.jump = false;
    s.dash = false;
    s.reload = false;
    s.overdrive = false;
    s.weapon = null;
    s.weaponCycle = 0;
  }

  dispose(): void {
    for (const f of this.off) f();
    this.off.length = 0;
  }
}
