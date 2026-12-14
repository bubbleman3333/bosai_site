/**
 * タッチ操作。左側をなぞると移動（指を置いた場所がスティックの中心）、右側をなぞると視点。
 * ボタンは右下に集め、撃つボタンは押したままなぞってねらえる。
 */
import type { Input } from '../input.ts';
import { el } from './hud.ts';

const STICK_R = 56;

export class TouchControls {
  readonly root: HTMLElement;
  onPause: () => void = () => {};
  private readonly input: Input;
  private readonly base = el('i', 'nr-stickbase');
  private readonly knob = el('i', 'nr-stickknob');
  private readonly zoomBtn: HTMLButtonElement;
  private readonly odBtn: HTMLButtonElement;
  private zoomShown = false;
  private odShown = false;

  constructor(parent: HTMLElement, input: Input) {
    this.input = input;
    const root = el('div', 'nr-touch');
    root.hidden = true;
    this.root = root;

    // 移動: 左側のどこでも
    const move = el('div', 'nr-tmove');
    move.append(this.base, this.knob);
    let moveId = -1;
    let ox = 0;
    let oy = 0;
    const place = (x: number, y: number, kx: number, ky: number, on: boolean) => {
      const r = move.getBoundingClientRect();
      this.base.style.transform = `translate(${(x - r.left).toFixed(0)}px, ${(y - r.top).toFixed(0)}px)`;
      this.knob.style.transform = `translate(${(x - r.left + kx).toFixed(0)}px, ${(y - r.top + ky).toFixed(0)}px)`;
      move.classList.toggle('on', on);
    };
    const moveEnd = (e: PointerEvent) => {
      if (e.pointerId !== moveId) return;
      moveId = -1;
      input.touch.moveX = 0;
      input.touch.moveZ = 0;
      move.classList.remove('on');
    };
    move.addEventListener('pointerdown', (e) => {
      if (moveId !== -1) return;
      moveId = e.pointerId;
      move.setPointerCapture(e.pointerId);
      ox = e.clientX;
      oy = e.clientY;
      place(ox, oy, 0, 0, true);
      e.preventDefault();
    });
    move.addEventListener('pointermove', (e) => {
      if (e.pointerId !== moveId) return;
      let dx = e.clientX - ox;
      let dy = e.clientY - oy;
      const d = Math.hypot(dx, dy);
      if (d > STICK_R) {
        // 指が離れすぎたら、中心が指についてくる
        const over = d - STICK_R;
        ox += (dx / d) * over;
        oy += (dy / d) * over;
        dx = (dx / d) * STICK_R;
        dy = (dy / d) * STICK_R;
      }
      const dead = 0.12;
      const nx = dx / STICK_R;
      const ny = dy / STICK_R;
      input.touch.moveX = Math.abs(nx) < dead ? 0 : nx;
      input.touch.moveZ = Math.abs(ny) < dead ? 0 : -ny;
      input.device = 'touch';
      place(ox, oy, dx, dy, true);
    });
    move.addEventListener('pointerup', moveEnd);
    move.addEventListener('pointercancel', moveEnd);

    // 視点: 右側のどこでも
    const look = el('div', 'nr-tlook');
    this.dragLook(look);

    const pad = el('div', 'nr-tpad');
    const fire = this.button('FIRE', 'nr-tfire', '撃つ');
    this.dragLook(fire, (on) => {
      input.touch.fire = on;
      fire.classList.toggle('on', on);
    });
    const tap = (b: HTMLButtonElement, fn: () => void) => {
      b.addEventListener('pointerdown', (e) => {
        fn();
        b.classList.add('on');
        e.preventDefault();
      });
      const up = () => b.classList.remove('on');
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
    };
    const jump = this.button('JUMP', 'nr-tjump', 'ジャンプ');
    tap(jump, () => input.press('jump'));
    const dash = this.button('DASH', 'nr-tdash', 'ダッシュ');
    tap(dash, () => input.press('dash'));
    const reload = this.button('R', 'nr-treload', 'リロード');
    tap(reload, () => input.press('reload'));
    const cycle = this.button('武器', 'nr-tcycle', '武器を切りかえる');
    tap(cycle, () => input.press('cycle'));
    this.odBtn = this.button('OD', 'nr-tod', 'オーバードライブ');
    tap(this.odBtn, () => input.press('overdrive'));
    this.zoomBtn = this.button('ZOOM', 'nr-tzoom', 'のぞきこむ');
    this.zoomBtn.addEventListener('pointerdown', (e) => {
      input.touch.zoom = !input.touch.zoom;
      input.device = 'touch';
      e.preventDefault();
    });
    pad.append(fire, jump, dash, reload, cycle, this.odBtn, this.zoomBtn);

    const pause = this.button('Ⅱ', 'nr-tpause', 'ポーズ');
    pause.addEventListener('click', () => this.onPause());

    root.append(move, look, pad, pause);
    // 長押しのメニューや拡大が出ないようにする
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    parent.append(root);
  }

  private button(text: string, cls: string, label: string): HTMLButtonElement {
    const b = el('button', `nr-tb ${cls}`, text);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    return b;
  }

  /** なぞった分だけ視点を動かす。hold があれば、押しているあいだ on にする */
  private dragLook(target: HTMLElement, hold?: (on: boolean) => void): void {
    let id = -1;
    let lx = 0;
    let ly = 0;
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      hold?.(false);
    };
    target.addEventListener('pointerdown', (e) => {
      if (id !== -1) return;
      id = e.pointerId;
      target.setPointerCapture(e.pointerId);
      lx = e.clientX;
      ly = e.clientY;
      this.input.device = 'touch';
      hold?.(true);
      e.preventDefault();
    });
    target.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      this.input.lookBy(e.clientX - lx, e.clientY - ly);
      lx = e.clientX;
      ly = e.clientY;
    });
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);
  }

  setVisible(on: boolean): void {
    this.root.hidden = !on;
  }

  /** ボタンの見た目を、いまの状態に合わせる */
  update(odReady: boolean): void {
    const z = this.input.touch.zoom;
    if (z !== this.zoomShown) {
      this.zoomShown = z;
      this.zoomBtn.classList.toggle('on', z);
    }
    if (odReady !== this.odShown) {
      this.odShown = odReady;
      this.odBtn.classList.toggle('ready', odReady);
    }
  }
}
