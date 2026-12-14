/**
 * 効果音。どれも発振器と雑音から、その場で合成する。
 * 敵の攻撃の「予告」は音でも分かるようにしている（スナイパーの照準 = 高い 2 連の電子音、ボマー = 連続の警告音、など）。
 */
import type { EnemyKind } from '../sim/defs.ts';
import type { WeaponId } from '../sim/weapons.ts';
import type { Ev, World } from '../sim/world.ts';
import type { AudioEngine } from './engine.ts';

type FilterKind = 'lowpass' | 'highpass' | 'bandpass';

export class Sfx {
  private readonly e: AudioEngine;
  private readonly ctx: AudioContext;
  private lx = 0;
  private ly = 0;
  private lz = 0;
  private lyaw = 0;
  /** オーバードライブ中は、音の高さを下げる（セント） */
  private detune = 0;
  private readonly last: Record<string, number> = {};
  private heart = 0;

  constructor(engine: AudioEngine) {
    this.e = engine;
    this.ctx = engine.ctx;
  }

  setListener(x: number, y: number, z: number, yaw: number): void {
    this.lx = x;
    this.ly = y;
    this.lz = z;
    this.lyaw = yaw;
  }

  setSlow(on: boolean): void {
    this.detune = on ? -700 : 0;
  }

  /** 同じ種類の音が短い間に重なりすぎないようにする */
  private ok(key: string, gap: number): boolean {
    const t = this.ctx.currentTime;
    if ((this.last[key] ?? -1) + gap > t) return false;
    this.last[key] = t;
    return true;
  }

  /** 出力先。位置を渡すと、距離で小さく・左右に振り分ける */
  private out(vol = 1, x?: number, y?: number, z?: number, range = 70, wet = 0.25): GainNode {
    const ctx = this.ctx;
    const g = ctx.createGain();
    let v = vol;
    let pan = 0;
    let far = 0;
    if (x !== undefined && y !== undefined && z !== undefined) {
      const dx = x - this.lx;
      const dy = y - this.ly;
      const dz = z - this.lz;
      const d = Math.hypot(dx, dy, dz);
      far = Math.min(1, d / range);
      v *= Math.max(0, 1 - far) ** 1.6;
      // 視点の右方向への成分で、左右を決める
      const rx = Math.cos(this.lyaw);
      const rz = -Math.sin(this.lyaw);
      pan = d > 0.5 ? ((dx * rx + dz * rz) / d) * 0.85 : 0;
    }
    g.gain.value = v;
    let node: AudioNode = g;
    if (pan !== 0 && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      node = p;
    }
    node.connect(this.e.sfxIn);
    const send = ctx.createGain();
    send.gain.value = wet + far * 0.5;
    node.connect(send).connect(this.e.room);
    return g;
  }

  /** 高さが f0 から f1 へ動く音 */
  private tone(dest: AudioNode, type: OscillatorType, f0: number, f1: number, dur: number, gain: number, delay = 0, attack = 0.003): void {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.detune.value = this.detune;
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /** フィルターを通した雑音（破裂・風切り・金属音） */
  private burst(dest: AudioNode, kind: FilterKind, f0: number, f1: number, q: number, dur: number, gain: number, delay = 0, attack = 0.002): void {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const n = ctx.createBufferSource();
    n.buffer = this.e.noise;
    n.loop = true;
    n.playbackRate.value = this.detune ? 0.7 : 1;
    const f = ctx.createBiquadFilter();
    f.type = kind;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
    n.connect(f).connect(g).connect(dest);
    n.start(t, Math.random() * 1.5);
    n.stop(t + dur + 0.02);
  }

  // ------------------------------------------------------------------ 画面の操作音
  ui(kind: 'hover' | 'click' | 'back'): void {
    const o = this.out(0.5);
    if (kind === 'hover') {
      if (this.ok('hover', 0.04)) this.tone(o, 'sine', 980, 980, 0.03, 0.07);
    } else if (kind === 'click') {
      this.tone(o, 'triangle', 880, 1320, 0.09, 0.16);
      this.tone(o, 'sine', 1760, 1760, 0.12, 0.07, 0.03);
    } else this.tone(o, 'triangle', 660, 440, 0.1, 0.13);
  }

  // ------------------------------------------------------------------ 武器
  private fire(w: WeaponId): void {
    const r = 0.94 + Math.random() * 0.12;
    if (w === 'rifle') {
      const o = this.out(0.8, undefined, undefined, undefined, 70, 0.12);
      this.tone(o, 'sawtooth', 980 * r, 210 * r, 0.085, 0.2);
      this.tone(o, 'square', 1960 * r, 420 * r, 0.05, 0.06);
      this.burst(o, 'bandpass', 2600, 1200, 0.8, 0.06, 0.24);
      this.tone(o, 'sine', 170, 70, 0.07, 0.3);
    } else if (w === 'scatter') {
      const o = this.out(1, undefined, undefined, undefined, 70, 0.3);
      this.burst(o, 'lowpass', 3200, 380, 0.5, 0.34, 0.9);
      this.burst(o, 'highpass', 2800, 2800, 0.5, 0.07, 0.35);
      this.tone(o, 'sine', 130 * r, 42, 0.26, 0.85);
      this.tone(o, 'sawtooth', 320 * r, 80, 0.12, 0.25);
      // 次の弾を送りこむ音
      this.burst(o, 'bandpass', 1500, 1500, 3, 0.03, 0.22, 0.3);
      this.burst(o, 'bandpass', 1900, 1900, 3, 0.03, 0.22, 0.42);
    } else if (w === 'launcher') {
      const o = this.out(1, undefined, undefined, undefined, 70, 0.3);
      this.tone(o, 'sine', 260 * r, 62, 0.24, 0.75);
      this.tone(o, 'sawtooth', 520 * r, 130, 0.2, 0.16);
      this.burst(o, 'lowpass', 1400, 300, 0.7, 0.22, 0.5);
      this.burst(o, 'bandpass', 500, 2600, 2, 0.3, 0.14, 0.02);
    } else {
      const o = this.out(1, undefined, undefined, undefined, 70, 0.5);
      this.tone(o, 'sawtooth', 2600 * r, 80, 0.42, 0.3);
      this.tone(o, 'square', 5200 * r, 160, 0.3, 0.09);
      this.burst(o, 'highpass', 3200, 3200, 0.5, 0.09, 0.7);
      this.tone(o, 'sine', 95, 32, 0.6, 0.95);
      this.burst(o, 'bandpass', 700, 240, 1.6, 1.1, 0.3, 0.03);
    }
  }

  private enemyShot(kind: EnemyKind, x: number, y: number, z: number): void {
    if (!this.ok(`es-${kind}`, 0.05)) return;
    const r = 0.92 + Math.random() * 0.16;
    if (kind === 'tank') {
      const o = this.out(0.9, x, y, z, 80);
      this.burst(o, 'lowpass', 1800, 300, 0.6, 0.45, 0.6);
      this.tone(o, 'sine', 170, 60, 0.3, 0.6);
    } else if (kind === 'boss') {
      const o = this.out(0.8, x, y, z, 100);
      this.tone(o, 'sawtooth', 520 * r, 180, 0.16, 0.22);
      this.burst(o, 'bandpass', 1400, 700, 1, 0.12, 0.3);
    } else if (kind === 'gunner') {
      const o = this.out(0.75, x, y, z, 70);
      this.tone(o, 'square', 460 * r, 230, 0.1, 0.16);
      this.burst(o, 'bandpass', 1900, 900, 1, 0.08, 0.3);
    } else {
      const o = this.out(0.7, x, y, z, 70);
      this.tone(o, 'sawtooth', 760 * r, 330, 0.13, 0.17);
      this.tone(o, 'sine', 1520 * r, 660, 0.1, 0.08);
    }
  }

  private explosion(x: number, y: number, z: number, r: number, big: boolean): void {
    if (!this.ok('boom', 0.04)) return;
    const k = Math.min(1.6, r / 5);
    const o = this.out(1.1 * Math.min(1.2, 0.7 + k * 0.4), x, y, z, 110, 0.4);
    const len = 0.7 + k * 0.5 + (big ? 0.6 : 0);
    this.burst(o, 'lowpass', 1500, 70, 0.4, len, 1);
    this.tone(o, 'sine', 88, 26, 0.5 + k * 0.3, 1);
    this.tone(o, 'triangle', 150, 40, 0.3, 0.4);
    this.burst(o, 'highpass', 2600, 2600, 0.5, 0.08, 0.45);
    for (let i = 0; i < 4; i++) this.burst(o, 'bandpass', 1200 + Math.random() * 2400, 800, 2, 0.06, 0.2, 0.05 + Math.random() * 0.3);
  }

  private die(kind: EnemyKind, x: number, y: number, z: number): void {
    if (kind === 'boss') {
      // 連鎖する爆発のあと、大爆発（画面の演出と同じ間合い）
      for (let i = 0; i < 12; i++) {
        const o = this.out(0.8, x, y, z, 140, 0.5);
        this.burst(o, 'lowpass', 1300, 90, 0.4, 0.6, 0.8, i * 0.18);
        this.tone(o, 'sine', 100, 34, 0.4, 0.8, i * 0.18);
      }
      const o = this.out(1.3, x, y, z, 160, 0.7);
      this.burst(o, 'lowpass', 2200, 50, 0.3, 3.2, 1.2, 2.3);
      this.tone(o, 'sine', 70, 22, 2.2, 1.2, 2.3);
      this.tone(o, 'sawtooth', 220, 30, 1.6, 0.35, 2.3);
      this.burst(o, 'highpass', 2000, 6000, 0.5, 0.4, 0.6, 2.3);
      return;
    }
    if (kind === 'bomber') return;
    if (!this.ok('die', 0.03)) return;
    const big = kind === 'tank';
    const o = this.out(big ? 1 : 0.8, x, y, z, 90, 0.35);
    this.burst(o, 'bandpass', big ? 900 : 1900, big ? 200 : 500, 0.9, big ? 0.6 : 0.24, 0.6);
    this.tone(o, 'sawtooth', big ? 180 : 420, big ? 36 : 70, big ? 0.6 : 0.2, 0.35);
    this.tone(o, 'sine', big ? 90 : 160, 40, big ? 0.6 : 0.2, 0.6);
    this.burst(o, 'highpass', 3400, 3400, 0.5, 0.05, 0.3);
  }

  private hit(crit: boolean, kill: boolean): void {
    if (kill) {
      if (!this.ok('kill', 0.05)) return;
      const o = this.out(0.7);
      this.tone(o, 'triangle', 1320, 1320, 0.07, 0.2);
      this.tone(o, 'triangle', 1980, 1980, 0.16, 0.2, 0.055);
      this.tone(o, 'sine', 2640, 2640, 0.2, 0.08, 0.055);
    } else if (crit) {
      if (!this.ok('crit', 0.045)) return;
      const o = this.out(0.6);
      this.tone(o, 'triangle', 2100, 2100, 0.06, 0.17);
      this.tone(o, 'sine', 3150, 3150, 0.09, 0.09);
    } else {
      if (!this.ok('hit', 0.045)) return;
      const o = this.out(0.5);
      this.tone(o, 'triangle', 1500, 1300, 0.04, 0.13);
    }
  }

  // ------------------------------------------------------------------ 出来事
  handle(ev: Ev, world: World): void {
    switch (ev.t) {
      case 'fire':
        this.fire(ev.weapon);
        break;
      case 'hit':
        this.hit(ev.crit, ev.kill);
        break;
      case 'arc': {
        if (!this.ok('arc', 0.05)) break;
        const o = this.out(0.6, ev.x1, ev.y1, ev.z1);
        this.burst(o, 'bandpass', 3800, 1600, 2.5, 0.16, 0.5);
        this.tone(o, 'sawtooth', 1700, 300, 0.12, 0.12);
        break;
      }
      case 'die':
        this.die(ev.kind, ev.x, ev.y, ev.z);
        break;
      case 'spawn': {
        if (ev.kind === 'boss') {
          const o = this.out(1, ev.x, 8, ev.z, 200, 0.7);
          this.tone(o, 'sawtooth', 40, 110, 2.6, 0.4, 0, 1.2);
          this.burst(o, 'lowpass', 200, 1400, 0.6, 2.6, 0.5, 0, 1.4);
        } else if (this.ok('spawn', 0.08)) {
          const o = this.out(0.5, ev.x, ev.y, ev.z, 80, 0.5);
          this.tone(o, 'sine', 180, 720, 0.5, 0.2, 0, 0.2);
          this.burst(o, 'bandpass', 600, 3000, 3, 0.5, 0.16, 0, 0.25);
        }
        break;
      }
      case 'eshot':
        this.enemyShot(ev.kind, ev.x, ev.y, ev.z);
        break;
      case 'explosion':
        this.explosion(ev.x, ev.y, ev.z, ev.r, ev.big);
        break;
      case 'impact': {
        if (!this.ok('impact', 0.04)) break;
        const o = this.out(0.45, ev.x, ev.y, ev.z, 50);
        this.burst(o, 'bandpass', 2400, 900, 1.2, 0.09, 0.4);
        break;
      }
      case 'hurt': {
        const o = this.out(1);
        const k = Math.min(1, 0.5 + ev.dmg / 40);
        if (ev.shield) {
          this.burst(o, 'bandpass', 3400, 1500, 3, 0.16, 0.4 * k);
          this.tone(o, 'sine', 560, 240, 0.16, 0.3 * k);
          this.tone(o, 'square', 1120, 480, 0.08, 0.06 * k);
        } else {
          this.tone(o, 'square', 96, 48, 0.2, 0.4 * k);
          this.burst(o, 'lowpass', 900, 200, 0.7, 0.2, 0.55 * k);
          this.tone(o, 'sawtooth', 300, 110, 0.12, 0.14 * k);
        }
        break;
      }
      case 'laststand': {
        const o = this.out(0.9);
        for (let i = 0; i < 3; i++) this.tone(o, 'square', 990, 990, 0.09, 0.14, i * 0.14);
        break;
      }
      case 'death': {
        const o = this.out(1, undefined, undefined, undefined, 70, 0.6);
        this.tone(o, 'sawtooth', 320, 36, 1.8, 0.4);
        this.tone(o, 'sine', 120, 28, 1.6, 0.7);
        this.burst(o, 'lowpass', 2000, 100, 0.5, 1.8, 0.5);
        break;
      }
      case 'pickup': {
        const o = this.out(0.7);
        this.tone(o, 'sine', 1320, 1320, 0.12, 0.16);
        this.tone(o, 'sine', 1760, 1760, 0.2, 0.16, 0.07);
        this.tone(o, 'triangle', 2640, 2640, 0.22, 0.05, 0.07);
        break;
      }
      case 'jump': {
        const o = this.out(0.5);
        this.burst(o, 'bandpass', 500, 1700, 1.2, 0.14, 0.26);
        if (ev.air) {
          this.tone(o, 'sine', 420, 940, 0.16, 0.16);
          this.burst(o, 'bandpass', 1400, 3600, 2, 0.18, 0.2);
        }
        break;
      }
      case 'land': {
        if (ev.v < 4) break;
        const o = this.out(Math.min(1, ev.v / 16));
        this.tone(o, 'sine', 120, 46, 0.12, 0.6);
        this.burst(o, 'lowpass', 500, 160, 0.6, 0.12, 0.5);
        break;
      }
      case 'dash': {
        const o = this.out(0.8);
        this.burst(o, 'bandpass', 600, 3800, 1.4, 0.16, 0.5);
        this.burst(o, 'bandpass', 3600, 700, 1.4, 0.22, 0.3, 0.1);
        this.tone(o, 'sawtooth', 160, 520, 0.18, 0.08);
        break;
      }
      case 'pad': {
        const o = this.out(0.8);
        this.tone(o, 'sine', 170, 760, 0.3, 0.32);
        this.tone(o, 'triangle', 340, 1520, 0.3, 0.1);
        this.burst(o, 'bandpass', 700, 3200, 1.5, 0.3, 0.25);
        break;
      }
      case 'slam': {
        const o = this.out(1, undefined, undefined, undefined, 70, 0.5);
        this.tone(o, 'sine', 110, 30, 0.6, 1);
        this.burst(o, 'lowpass', 1800, 90, 0.5, 0.8, 0.9);
        this.tone(o, 'sawtooth', 900, 120, 0.3, 0.16);
        break;
      }
      case 'reload': {
        const o = this.out(0.6);
        this.burst(o, 'highpass', 3200, 3200, 0.7, 0.025, 0.3);
        this.burst(o, 'bandpass', 900, 1800, 2, 0.14, 0.2, 0.05);
        this.tone(o, 'sine', 300, 180, 0.1, 0.1, 0.05);
        break;
      }
      case 'reloaded': {
        const o = this.out(0.6);
        this.burst(o, 'highpass', 2600, 2600, 0.7, 0.03, 0.34);
        this.burst(o, 'bandpass', 1700, 1700, 3, 0.04, 0.3, 0.07);
        this.tone(o, 'sine', 620, 930, 0.12, 0.12, 0.07);
        break;
      }
      case 'switch': {
        const o = this.out(0.5);
        this.burst(o, 'bandpass', 1300, 2300, 2, 0.07, 0.3);
        this.tone(o, 'triangle', 520, 780, 0.08, 0.1, 0.03);
        break;
      }
      case 'countdown': {
        const o = this.out(0.7);
        this.tone(o, 'triangle', 660, 660, 0.14, 0.2);
        this.tone(o, 'sine', 1320, 1320, 0.1, 0.06);
        break;
      }
      case 'wave': {
        const o = this.out(0.8);
        this.tone(o, 'triangle', 880, 880, 0.3, 0.22);
        this.tone(o, 'sine', 1760, 1760, 0.3, 0.08);
        if (ev.boss) {
          // 警報
          for (let i = 0; i < 6; i++) this.tone(o, 'sawtooth', i % 2 ? 370 : 466, i % 2 ? 370 : 466, 0.2, 0.12, 0.2 + i * 0.22);
        }
        break;
      }
      case 'combo': {
        const o = this.out(0.5);
        const f = 660 * Math.pow(2, Math.min(ev.n, 26) / 12);
        this.tone(o, 'triangle', f, f, 0.09, 0.12);
        break;
      }
      case 'od': {
        const o = this.out(1, undefined, undefined, undefined, 70, 0.6);
        if (ev.on) {
          this.tone(o, 'sawtooth', 620, 46, 0.8, 0.3);
          this.tone(o, 'sine', 240, 40, 0.9, 0.7);
          this.burst(o, 'bandpass', 5000, 300, 1.2, 0.9, 0.4);
        } else {
          this.tone(o, 'sine', 70, 420, 0.4, 0.3, 0, 0.1);
          this.burst(o, 'bandpass', 400, 3000, 1.2, 0.4, 0.2, 0, 0.1);
        }
        break;
      }
      case 'tell': {
        if (ev.what === 'lock') {
          const o = this.out(1, ev.x, ev.y, ev.z, 140, 0.2);
          this.tone(o, 'square', 1900, 1900, 0.07, 0.2);
          this.tone(o, 'square', 1900, 1900, 0.07, 0.2, 0.12);
          this.tone(o, 'square', 2500, 2500, 0.12, 0.2, 0.24);
        } else if (ev.what === 'beep') {
          const o = this.out(1, ev.x, ev.y, ev.z, 60, 0.15);
          for (let i = 0; i < 6; i++) this.tone(o, 'square', 2300, 2300, 0.045, 0.2, i * 0.085);
        } else if (ev.what === 'stomp') {
          const o = this.out(1, ev.x, ev.y, ev.z, 90, 0.3);
          this.tone(o, 'sawtooth', 50, 130, 0.8, 0.4, 0, 0.3);
          this.burst(o, 'lowpass', 300, 1200, 0.8, 0.8, 0.3, 0, 0.5);
        } else if (ev.what === 'leap') {
          const o = this.out(0.8, ev.x, ev.y, ev.z, 60);
          this.tone(o, 'sawtooth', 480, 1400, 0.2, 0.17);
          this.burst(o, 'bandpass', 1500, 4000, 2, 0.2, 0.2);
        } else if (ev.kind === 'sniper') {
          const o = this.out(0.8, ev.x, ev.y, ev.z, 140, 0.2);
          this.tone(o, 'sawtooth', 260, 1500, 1.15, 0.08, 0, 0.6);
          this.tone(o, 'sine', 520, 3000, 1.15, 0.05, 0, 0.6);
        } else if (this.ok(`tell-${ev.kind}`, 0.08)) {
          const o = this.out(0.7, ev.x, ev.y, ev.z, 70);
          this.tone(o, 'sine', ev.kind === 'tank' ? 220 : 520, ev.kind === 'tank' ? 440 : 1040, ev.kind === 'tank' ? 0.6 : 0.3, 0.14, 0, 0.12);
        }
        break;
      }
      case 'sniper': {
        const o = this.out(1, ev.x0, ev.y0, ev.z0, 160, 0.6);
        this.burst(o, 'highpass', 2200, 2200, 0.5, 0.1, 0.7);
        this.tone(o, 'sawtooth', 1900, 150, 0.3, 0.3);
        this.tone(o, 'sine', 140, 44, 0.4, 0.6);
        break;
      }
      case 'stomp': {
        if (!this.ok('stomp', 0.1)) break;
        const o = this.out(1, ev.x, ev.y, ev.z, 110, 0.4);
        this.tone(o, 'sine', 100, 30, 0.6, 1);
        this.burst(o, 'lowpass', 1100, 100, 0.5, 0.7, 0.8);
        break;
      }
      case 'boss': {
        const b = world.boss;
        const x = b ? b.pos.x : 0;
        const z = b ? b.pos.z : 0;
        const o = this.out(1, x, 6, z, 200, 0.6);
        if (ev.what === 'laser') {
          this.tone(o, 'sawtooth', 90, 900, 1.3, 0.22, 0, 1.1);
          this.tone(o, 'square', 180, 1800, 1.3, 0.07, 0, 1.1);
          // 照射のあいだのうなり
          this.tone(o, 'sawtooth', 86, 80, 5, 0.2, 1.3, 0.1);
          this.burst(o, 'bandpass', 1600, 1300, 1.5, 5, 0.22, 1.3, 0.1);
        } else if (ev.what === 'rings') {
          this.tone(o, 'sine', 60, 150, 0.9, 0.5, 0, 0.6);
        } else if (ev.what === 'barrage') {
          this.tone(o, 'square', 300, 600, 0.7, 0.12, 0, 0.5);
        } else if (ev.what === 'summon') {
          for (const f of [220, 261, 311]) this.tone(o, 'sawtooth', f, f * 1.5, 1.1, 0.08, 0, 0.5);
        } else if (ev.what === 'phase2') {
          this.tone(o, 'sawtooth', 110, 38, 1.8, 0.45);
          this.tone(o, 'sawtooth', 117, 41, 1.8, 0.4);
          this.burst(o, 'lowpass', 2400, 200, 0.6, 1.8, 0.7);
        }
        break;
      }
      case 'melee': {
        const o = this.out(0.9);
        this.burst(o, 'highpass', 1400, 4200, 0.8, 0.1, 0.4);
        this.tone(o, 'sawtooth', 240, 90, 0.1, 0.2);
        break;
      }
      case 'blink': {
        const o = this.out(0.7, ev.x1, ev.y1, ev.z1, 120, 0.5);
        this.tone(o, 'sine', 1700, 300, 0.3, 0.2);
        this.tone(o, 'triangle', 300, 1700, 0.3, 0.1, 0.05);
        break;
      }
      case 'offer': {
        const o = this.out(0.6);
        this.burst(o, 'bandpass', 500, 4000, 1.5, 0.5, 0.2, 0, 0.3);
        break;
      }
      default:
        break;
    }
  }

  /** 体力が少ないあいだの鼓動 */
  update(dt: number, world: World | null): void {
    if (!world || !world.player.alive || world.phase === 'idle') return;
    const p = world.player;
    const low = p.hp / world.mods.maxHp;
    if (low > 0.32 || (world.phase !== 'fight' && world.phase !== 'countdown')) {
      this.heart = 0;
      return;
    }
    this.heart -= dt;
    if (this.heart <= 0) {
      this.heart = 0.55 + low * 1.2;
      const o = this.out(0.8);
      this.tone(o, 'sine', 64, 40, 0.14, 0.7);
      this.tone(o, 'sine', 58, 38, 0.16, 0.55, 0.17);
    }
  }
}
