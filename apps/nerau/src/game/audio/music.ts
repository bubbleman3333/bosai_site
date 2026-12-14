/**
 * 音楽。弦・金管・合唱・ハープ・太鼓を波形から合成し、ニ短調の自作の主題を、戦いの激しさに合わせて編成を変えながら鳴らす。
 *
 *  0: 静か（タイトル・強化カードを選ぶとき）: 弦の和音とハープ、遠くのホルン
 *  1: 進軍（ウェーブの始まり・敵が少ないとき）: 弦の刻み + 低音 + 太鼓、主題はチェロ
 *  2: 総力戦: 金管の主題 + 合唱 + 太鼓・小太鼓・シンバル
 *  3: ボス: テンポが上がり、不穏な和音（ニ短調と変ホ長調の行き来）と合唱の連呼
 *
 * 小節ごとに少し先の音をまとめて予約する（Web Audio の時計に合わせるので、こま落ちしてもリズムは崩れない）。
 */
import { mtof, type AudioEngine } from './engine.ts';

type ChordName = 'Dm' | 'Bb' | 'F' | 'C' | 'Gm' | 'A' | 'Eb';
type Chord = { bass: number; pad: number[] };
/** [8 分音符で数えた位置, 長さ, 音の高さ（MIDI 番号）] */
type Note = [number, number, number];

const CH: Record<ChordName, Chord> = {
  Dm: { bass: 38, pad: [50, 57, 62, 65] },
  Bb: { bass: 34, pad: [53, 58, 62, 65] },
  F: { bass: 41, pad: [53, 57, 60, 65] },
  C: { bass: 36, pad: [52, 55, 60, 64] },
  Gm: { bass: 31, pad: [55, 58, 62, 67] },
  A: { bass: 33, pad: [52, 57, 61, 64] },
  Eb: { bass: 39, pad: [51, 55, 58, 63] },
};

const SEC_A: ChordName[] = ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'F', 'Gm', 'A'];
const SEC_B: ChordName[] = ['Bb', 'C', 'Dm', 'Dm', 'Gm', 'A', 'Dm', 'A'];
const SEC_BOSS: ChordName[] = ['Dm', 'Dm', 'Eb', 'Eb', 'Dm', 'Dm', 'Bb', 'A'];
/** 静かな場面。前半は主題 A と同じ和音にして、遠くのホルンが主題を吹けるようにする */
const SEC_CALM: ChordName[] = ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Bb', 'Gm', 'A'];

/** 主題 A: 5 度の跳躍ではじまる、ゆったりした旋律 */
const THEME_A: Note[][] = [
  [[0, 3, 62], [3, 1, 69], [4, 4, 69]],
  [[0, 2, 67], [2, 2, 65], [4, 3, 64], [7, 1, 62]],
  [[0, 3, 65], [3, 1, 70], [4, 4, 70]],
  [[0, 2, 69], [2, 2, 67], [4, 4, 64]],
  [[0, 3, 62], [3, 1, 69], [4, 2, 74], [6, 2, 72]],
  [[0, 3, 72], [3, 1, 69], [4, 4, 65]],
  [[0, 2, 67], [2, 2, 70], [4, 2, 69], [6, 2, 67]],
  [[0, 6, 69], [6, 2, 73]],
];

/** 主題 B: 高い音域で上りつめる応答 */
const THEME_B: Note[][] = [
  [[0, 2, 70], [2, 2, 74], [4, 4, 77]],
  [[0, 2, 76], [2, 2, 72], [4, 4, 79]],
  [[0, 3, 81], [3, 1, 79], [4, 4, 77]],
  [[0, 2, 76], [2, 2, 74], [4, 4, 69]],
  [[0, 2, 70], [2, 2, 74], [4, 4, 79]],
  [[0, 2, 76], [2, 2, 73], [4, 4, 81]],
  [[0, 4, 77], [4, 2, 76], [6, 2, 74]],
  [[0, 8, 73]],
];

/** ボスの主題: 同じ音の連打と半音上の和音 */
const THEME_BOSS: Note[][] = [
  [[0, 1, 74], [1, 1, 74], [2, 2, 77], [4, 1, 76], [5, 1, 74], [6, 2, 69]],
  [[0, 3, 74], [3, 1, 72], [4, 4, 69]],
  [[0, 1, 75], [1, 1, 75], [2, 2, 79], [4, 1, 77], [5, 1, 75], [6, 2, 70]],
  [[0, 3, 75], [3, 1, 74], [4, 4, 70]],
  [[0, 2, 74], [2, 2, 77], [4, 2, 81], [6, 2, 77]],
  [[0, 6, 81], [6, 2, 79]],
  [[0, 2, 77], [2, 2, 74], [4, 2, 70], [6, 2, 74]],
  [[0, 4, 73], [4, 4, 76]],
];

/** 弦の刻み（16 分音符の位置, 和音の何番目の音か, 強さ）。0 = 根音, 1 = 5 度, 2 = 1 オクターブ上, 3 = 3 度 */
const OSTINATO: Array<[number, number, number]> = [
  [0, 0, 1], [2, 0, 0.6], [3, 0, 0.7], [4, 1, 0.9], [6, 0, 0.6], [7, 0, 0.7], [8, 2, 1], [10, 0, 0.6], [11, 0, 0.7], [12, 1, 0.9], [14, 0, 0.7], [15, 3, 0.8],
];
const OSTINATO_BOSS: Array<[number, number, number]> = [
  [0, 0, 1], [1, 0, 0.5], [2, 0, 0.7], [3, 0, 0.5], [4, 1, 0.9], [5, 0, 0.5], [6, 0, 0.7], [7, 0, 0.5], [8, 2, 1], [9, 0, 0.5], [10, 0, 0.7], [11, 0, 0.5], [12, 1, 0.9], [13, 0, 0.5], [14, 3, 0.8], [15, 0, 0.6],
];

export type Intensity = 0 | 1 | 2 | 3;
export type Stinger = 'start' | 'clear' | 'boss' | 'over' | 'select' | 'unlock';

export class Music {
  /** 画面の演出用: 拍に合わせた脈（0〜1）と、編成の厚さ（0〜1） */
  beat = 0;
  energy = 0.15;
  private readonly e: AudioEngine;
  private readonly ctx: AudioContext;
  private readonly strings: GainNode;
  private readonly brass: GainNode;
  private readonly choir: GainNode;
  private readonly perc: GainNode;
  private readonly pluck: GainNode;
  private readonly low: GainNode;
  private readonly vibrato: GainNode;
  private target: Intensity = 0;
  private level: Intensity = 0;
  private mode: 'calm' | 'march' | 'boss' = 'calm';
  private bar = 0;
  private section = 0;
  private nextBar = 0;
  private barStart = 0;
  private spb = 60 / 132;
  private running = false;

  constructor(engine: AudioEngine) {
    this.e = engine;
    this.ctx = engine.ctx;
    const ctx = this.ctx;
    const bus = (gain: number, send: number, lowpass = 0): GainNode => {
      const g = ctx.createGain();
      g.gain.value = gain;
      let out: AudioNode = g;
      if (lowpass) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = lowpass;
        f.Q.value = 0.3;
        g.connect(f);
        out = f;
      }
      out.connect(engine.musicIn);
      const s = ctx.createGain();
      s.gain.value = send;
      out.connect(s).connect(engine.hall);
      return g;
    };
    this.strings = bus(1, 0.5, 3200);
    this.brass = bus(1, 0.55);
    this.perc = bus(1, 0.3);
    this.pluck = bus(1, 0.7);
    this.low = bus(1, 0.12, 900);

    // 合唱: 声の響き（母音「ア」）を作る 3 つの帯域フィルターを、全員で共有する
    this.choir = ctx.createGain();
    const choirOut = bus(1, 0.8);
    for (const [f, q, g] of [
      [720, 5, 1],
      [1130, 7, 0.55],
      [2750, 8, 0.22],
    ] as const) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f;
      bp.Q.value = q;
      const gg = ctx.createGain();
      gg.gain.value = g;
      this.choir.connect(bp).connect(gg).connect(choirOut);
    }

    // 長い音にかける、ゆるやかな音の揺れ（ビブラート）
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.3;
    this.vibrato = ctx.createGain();
    this.vibrato.gain.value = 7;
    lfo.connect(this.vibrato);
    lfo.start();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.nextBar = this.ctx.currentTime + 0.12;
    this.bar = 0;
  }

  stop(): void {
    this.running = false;
  }

  setIntensity(n: Intensity): void {
    this.target = n;
  }

  get intensity(): Intensity {
    return this.level;
  }

  /** 毎コマ呼ぶ。次の小節が近づいたら、その小節の音をまとめて予約する */
  update(): void {
    const now = this.ctx.currentTime;
    if (this.running) {
      // タブを離れていたなどで大きく遅れたら、今から数えなおす
      if (this.nextBar < now - 0.2) this.nextBar = now + 0.1;
      while (this.nextBar < now + 0.16) {
        this.scheduleBar(this.nextBar);
        this.barStart = this.nextBar;
        this.nextBar += this.spb * 4;
      }
    }
    const phase = ((now - this.barStart) / this.spb) % 1;
    const pulse = now >= this.barStart ? Math.max(0, 1 - phase * 2.6) : 0;
    this.beat = pulse * (this.level === 0 ? 0.18 : this.level === 1 ? 0.6 : 1);
    const target = [0.15, 0.45, 0.8, 1][this.level];
    this.energy += (target - this.energy) * 0.04;
  }

  // ------------------------------------------------------------------ 楽器
  private osc(type: OscillatorType, freq: number, t: number, stop: number, detune = 0, vib = false): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    if (vib) this.vibrato.connect(o.detune);
    o.start(t);
    o.stop(stop);
    return o;
  }

  private noise(t: number, stop: number): AudioBufferSourceNode {
    const n = this.ctx.createBufferSource();
    n.buffer = this.e.noise;
    n.loop = true;
    n.start(t, Math.random() * 1.5);
    n.stop(stop);
    return n;
  }

  /** 音量の包絡（立ち上がり → 保持 → 余韻） */
  private env(t: number, attack: number, peak: number, hold: number, release: number, to: AudioNode): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + Math.max(attack, hold));
    g.gain.linearRampToValueAtTime(0, t + Math.max(attack, hold) + release);
    g.connect(to);
    return g;
  }

  /** 弦（長い音）。少しずらした 2 本のノコギリ波で、合奏の厚みを出す */
  private str(t: number, m: number, dur: number, vel: number, attack = 0.14, release = 0.4, vib = true): void {
    const f = mtof(m);
    const end = t + dur + release + 0.05;
    const g = this.env(t, attack, vel, dur, release, this.strings);
    this.osc('sawtooth', f, t, end, -8, vib).connect(g);
    this.osc('sawtooth', f, t, end, 7, vib).connect(g);
  }

  /** 弦の刻み（短く切る音） */
  private spicc(t: number, m: number, vel: number): void {
    const f = mtof(m);
    const end = t + 0.3;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.008);
    g.gain.exponentialRampToValueAtTime(vel * 0.25, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0004, t + 0.26);
    g.connect(this.strings);
    this.osc('sawtooth', f, t, end, -6).connect(g);
    this.osc('sawtooth', f, t, end, 6).connect(g);
  }

  /** 金管。吹きはじめに音色が開く（フィルターを動かす） */
  private horn(t: number, m: number, dur: number, vel: number, bright = 1): void {
    const f = mtof(m);
    const end = t + dur + 0.35;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.1;
    lp.frequency.setValueAtTime(260, t);
    lp.frequency.linearRampToValueAtTime((900 + 2600 * vel * 6) * bright, t + 0.06);
    lp.frequency.setTargetAtTime((700 + 1500 * vel * 6) * bright, t + 0.07, 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.045);
    g.gain.setTargetAtTime(vel * 0.8, t + 0.05, 0.18);
    g.gain.setValueAtTime(vel * 0.8, t + Math.max(0.06, dur - 0.02));
    g.gain.linearRampToValueAtTime(0, t + dur + 0.22);
    lp.connect(g).connect(this.brass);
    const vib = dur > 0.5;
    this.osc('sawtooth', f, t, end, -5, vib).connect(lp);
    this.osc('sawtooth', f, t, end, 5, vib).connect(lp);
    const sub = this.ctx.createGain();
    sub.gain.value = 0.5;
    this.osc('sawtooth', f / 2, t, end, 2).connect(sub).connect(lp);
  }

  /** 合唱の 1 声 */
  private voice(t: number, m: number, dur: number, vel: number, attack = 0.22, release = 0.5): void {
    const f = mtof(m);
    const end = t + dur + release + 0.05;
    const g = this.env(t, attack, vel, dur, release, this.choir);
    this.osc('sawtooth', f, t, end, -11, true).connect(g);
    this.osc('sawtooth', f, t, end, 9, true).connect(g);
  }

  private bassNote(t: number, m: number, dur: number, vel: number): void {
    const f = mtof(m);
    const end = t + dur + 0.12;
    const g = this.env(t, 0.012, vel, dur, 0.08, this.low);
    this.osc('sawtooth', f, t, end, 4).connect(g);
    this.osc('sine', f, t, end).connect(g);
    const s = this.ctx.createGain();
    s.gain.value = 0.9;
    this.osc('sine', f / 2, t, end).connect(s).connect(g);
  }

  /** 大太鼓: 高さが落ちていく低い音 + ばちの当たる音 */
  private taiko(t: number, vel: number, base = 58): void {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(base * 2.4, t);
    o.frequency.exponentialRampToValueAtTime(base, t + 0.08);
    o.frequency.exponentialRampToValueAtTime(base * 0.7, t + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    o.connect(g).connect(this.perc);
    o.start(t);
    o.stop(t + 0.8);
    const n = this.noise(t, t + 0.12);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(vel * 0.55, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    n.connect(lp).connect(ng).connect(this.perc);
  }

  private snare(t: number, vel: number): void {
    const ctx = this.ctx;
    const n = this.noise(t, t + 0.22);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2100;
    bp.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    n.connect(bp).connect(g).connect(this.perc);
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(210, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.07);
    const og = ctx.createGain();
    og.gain.setValueAtTime(vel * 0.5, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(og).connect(this.perc);
    o.start(t);
    o.stop(t + 0.1);
  }

  private hat(t: number, vel: number): void {
    const ctx = this.ctx;
    const n = this.noise(t, t + 0.07);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    n.connect(hp).connect(g).connect(this.perc);
  }

  private crash(t: number, vel: number, len = 1.9): void {
    const ctx = this.ctx;
    const n = this.noise(t, t + len + 0.1);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    n.connect(hp).connect(g).connect(this.perc);
  }

  /** 逆回しのシンバルのように、だんだん大きくなる雑音（次の小節への橋渡し） */
  private swell(t: number, dur: number, vel: number): void {
    const ctx = this.ctx;
    const n = this.noise(t, t + dur + 0.1);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1800, t);
    hp.frequency.exponentialRampToValueAtTime(5200, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, t);
    g.gain.exponentialRampToValueAtTime(vel, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
    n.connect(hp).connect(g).connect(this.perc);
  }

  private timp(t: number, m: number, vel: number): void {
    const ctx = this.ctx;
    const f = mtof(m);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f * 1.06, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    o.connect(g).connect(this.perc);
    o.start(t);
    o.stop(t + 1.4);
  }

  /** 金属を打つ音（ボス戦の拍の頭） */
  private anvil(t: number, vel: number): void {
    const ctx = this.ctx;
    for (const [f, k] of [
      [820, 1],
      [1370, 0.6],
      [2140, 0.4],
    ]) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vel * k * 0.3, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g).connect(this.perc);
      o.start(t);
      o.stop(t + 0.32);
    }
  }

  private harp(t: number, m: number, vel: number): void {
    const ctx = this.ctx;
    const f = mtof(m);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 1.5);
    g.connect(this.pluck);
    const o = this.osc('triangle', f, t, t + 1.6);
    o.connect(g);
    const h = ctx.createGain();
    h.gain.setValueAtTime(0.35, t);
    h.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    this.osc('sine', f * 2, t, t + 0.5).connect(h).connect(g);
  }

  private bell(t: number, m: number, vel: number): void {
    const f = mtof(m);
    for (const [r, k, d] of [
      [1, 1, 1.8],
      [2.76, 0.4, 1.1],
      [5.4, 0.18, 0.6],
    ]) {
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vel * k, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + d);
      g.connect(this.pluck);
      this.osc('sine', f * r, t, t + d + 0.05).connect(g);
    }
  }

  /** 低い金管のうなり（「ブラーム」）。場面の切り替わりに */
  private braam(t: number, notes: number[], dur: number, vel: number): void {
    const end = t + dur + 0.6;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.4;
    lp.frequency.setValueAtTime(180, t);
    lp.frequency.exponentialRampToValueAtTime(2200, t + 0.16);
    lp.frequency.exponentialRampToValueAtTime(420, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.05);
    g.gain.setValueAtTime(vel, t + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.5);
    lp.connect(g).connect(this.brass);
    for (const m of notes) {
      const f = mtof(m);
      this.osc('sawtooth', f, t, end, -9).connect(lp);
      this.osc('sawtooth', f, t, end, 8).connect(lp);
      this.osc('square', f / 2, t, end, 3).connect(lp);
    }
  }

  // ------------------------------------------------------------------ 場面の合図
  stinger(kind: Stinger): void {
    const t = this.ctx.currentTime + 0.03;
    switch (kind) {
      case 'start':
        this.braam(t, [38, 45], 1.1, 0.16);
        this.taiko(t, 1, 52);
        this.crash(t, 0.16, 1.4);
        break;
      case 'clear': {
        // ニ長調の明るい和音へ
        for (const m of [50, 57, 62, 66]) this.horn(t, m, 1.5, 0.075);
        [69, 74, 78, 81].forEach((m, i) => this.horn(t + 0.14 * i, m, i === 3 ? 1.3 : 0.14, 0.07, 1.3));
        for (const m of [62, 66, 69]) this.voice(t, m + 12, 1.6, 0.05, 0.1, 0.8);
        this.crash(t, 0.2, 2.2);
        this.timp(t, 38, 0.7);
        this.taiko(t, 0.9);
        [86, 90, 93].forEach((m, i) => this.bell(t + 0.42 + i * 0.09, m, 0.07));
        break;
      }
      case 'boss': {
        this.braam(t, [38, 39], 2.6, 0.2);
        this.braam(t + 0.02, [26], 2.6, 0.16);
        for (const m of [62, 63, 69, 70]) this.voice(t, m, 2.4, 0.06, 0.5, 1);
        this.swell(t, 1.4, 0.2);
        for (let i = 0; i < 12; i++) this.taiko(t + 1.4 + i * 0.09, 0.3 + i * 0.06, 50);
        this.crash(t + 2.5, 0.3, 3);
        this.taiko(t + 2.5, 1.1, 44);
        break;
      }
      case 'over': {
        const seq: ChordName[] = ['Dm', 'Bb', 'Gm', 'A'];
        seq.forEach((n, i) => {
          const c = CH[n];
          const at = t + i * 1.25;
          for (const m of c.pad) this.str(at, m, 1.4, 0.04, 0.3, 1.2);
          this.bassNote(at, c.bass, 1.2, 0.14);
          this.voice(at, c.pad[2] + 12, 1.3, 0.04, 0.4, 1);
        });
        this.taiko(t, 1, 46);
        this.timp(t + 3.75, 33, 0.6);
        break;
      }
      case 'select':
        [62, 69, 74, 77, 81, 86].forEach((m, i) => this.harp(t + i * 0.045, m, 0.11));
        this.bell(t + 0.3, 86, 0.06);
        break;
      case 'unlock':
        [74, 78, 81, 86].forEach((m, i) => this.bell(t + i * 0.1, m, 0.09));
        this.horn(t, 62, 0.7, 0.06, 1.2);
        this.horn(t, 69, 0.7, 0.05, 1.2);
        break;
    }
  }

  // ------------------------------------------------------------------ 1 小節ぶんの予約
  private scheduleBar(t0: number): void {
    // 編成の切り替えは、小節の頭で
    if (this.target !== this.level) {
      const prevMode = this.mode;
      const up = this.target > this.level;
      this.level = this.target;
      this.mode = this.level === 0 ? 'calm' : this.level === 3 ? 'boss' : 'march';
      if (this.mode !== prevMode) {
        this.bar = 0;
        this.section = 0;
        this.spb = 60 / (this.mode === 'boss' ? 146 : 132);
      }
      if (up && this.level >= 2) {
        this.crash(t0, 0.22);
        this.taiko(t0, 1, 50);
      }
    }
    const I = this.level;
    const spb = this.spb;
    const s8 = spb / 2;
    const s16 = spb / 4;
    const bar = this.bar;
    const i = bar % 8;

    if (this.mode === 'calm') {
      this.scheduleCalm(t0, bar);
    } else {
      const boss = this.mode === 'boss';
      const isB = !boss && this.section % 3 === 2;
      const chords = boss ? SEC_BOSS : isB ? SEC_B : SEC_A;
      const theme = boss ? THEME_BOSS : isB ? THEME_B : THEME_A;
      const ch = CH[chords[i]];
      const full = I >= 2;
      const barLen = spb * 4;

      // 弦の和音
      for (const m of ch.pad) this.str(t0, m, barLen - 0.1, full ? 0.03 : 0.024, 0.12, 0.3);
      if (full) this.str(t0, ch.pad[3] + 12, barLen - 0.1, 0.014, 0.4, 0.4);

      // 弦の刻み
      const tones = [ch.bass + 12, ch.bass + 19, ch.bass + 24, ch.pad[2]];
      for (const [step, deg, v] of boss ? OSTINATO_BOSS : OSTINATO) {
        const vel = (full ? 0.075 : 0.055) * v;
        this.spicc(t0 + step * s16, tones[deg], vel);
        if (full && step % 2 === 0) this.spicc(t0 + step * s16, tones[deg] + 12, vel * 0.5);
      }

      // 低音
      const bassSteps = boss ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 4, 6, 8, 12, 14];
      for (const st of bassSteps) this.bassNote(t0 + st * s16, ch.bass, s16 * (boss ? 1.6 : 2.6), st % 8 === 0 ? 0.2 : 0.14);

      // 主題
      for (const [st, len, m] of theme[i]) {
        const at = t0 + st * s8;
        const d = len * s8 - 0.04;
        if (boss) {
          this.horn(at, m, d, 0.085, 1.35);
          this.horn(at, m - 12, d, 0.06);
        } else if (full) {
          this.horn(at, m, d, 0.08);
          this.horn(at, m - 12, d, 0.05);
          if (isB) this.str(at, m + 12, d, 0.03, 0.05, 0.2);
        } else {
          // 進軍のうちは、チェロが静かに歌う
          this.str(at, m - 12, d, 0.06, 0.06, 0.25);
        }
      }

      // 合唱
      if (full) {
        for (const m of ch.pad.slice(1)) this.voice(t0, m + (boss ? 0 : 12), barLen - 0.15, boss ? 0.03 : 0.032);
        if (boss) {
          for (const st of [0, 3, 6]) for (const m of [ch.pad[1], ch.pad[2] + 12]) this.voice(t0 + st * s8, m, 0.16, 0.07, 0.02, 0.12);
          for (const st of [0, 3, 6]) this.horn(t0 + st * s8, ch.bass + 12, 0.2, 0.07, 0.8);
        }
      }

      // 打楽器
      const last = i === 7;
      if (I === 1) {
        this.taiko(t0, 0.75);
        this.taiko(t0 + 8 * s16, 0.5);
        if (bar % 2 === 1) this.taiko(t0 + 14 * s16, 0.35, 66);
        for (let st = 0; st < 16; st += 2) this.hat(t0 + st * s16, st % 4 === 0 ? 0.035 : 0.02);
      } else {
        const hits: Array<[number, number, number]> = boss
          ? [[0, 1, 52], [2, 0.5, 66], [3, 0.6, 62], [6, 0.7, 58], [8, 0.95, 52], [10, 0.5, 66], [11, 0.6, 62], [14, 0.75, 58]]
          : [[0, 1, 54], [3, 0.55, 64], [6, 0.65, 60], [8, 0.9, 54], [11, 0.55, 64], [14, 0.7, 60]];
        for (const [st, v, p] of hits) this.taiko(t0 + st * s16, v, p);
        this.snare(t0 + 4 * s16, 0.22);
        this.snare(t0 + 12 * s16, 0.24);
        if (bar % 2 === 1) this.snare(t0 + 15 * s16, 0.12);
        for (let st = 0; st < 16; st += boss ? 1 : 2) this.hat(t0 + st * s16, st % 4 === 0 ? 0.05 : 0.025);
        if (i === 0) {
          this.crash(t0, 0.2);
          this.timp(t0, ch.bass + 12, 0.5);
        } else if (i === 4) {
          this.crash(t0, 0.1, 1.2);
          this.timp(t0, ch.bass + 12, 0.35);
        }
        if (boss && (i % 2 === 0)) this.anvil(t0, 0.5);
      }
      if (last) {
        // 次の 8 小節へ: 太鼓の連打と、ふくらむシンバル
        this.swell(t0 + spb * 2, spb * 2, I >= 2 ? 0.16 : 0.08);
        for (let k = 0; k < 4; k++) {
          this.taiko(t0 + (12 + k) * s16, (I >= 2 ? 0.55 : 0.35) + k * 0.12, 62 - k * 3);
          if (I >= 2) this.snare(t0 + (12 + k) * s16, 0.1 + k * 0.05);
        }
      }
    }

    this.bar++;
    if (this.bar % 8 === 0) this.section++;
  }

  /** 静かな場面: 和音は 2 小節ごと、ハープの分散和音と、遠くのホルン */
  private scheduleCalm(t0: number, bar: number): void {
    const spb = this.spb;
    const s8 = spb / 2;
    const idx = Math.floor(bar / 2) % 8;
    const ch = CH[SEC_CALM[idx]];
    if (bar % 2 === 0) {
      const len = spb * 8;
      for (const m of ch.pad) this.str(t0, m, len - 0.3, 0.035, 0.9, 1.4);
      this.str(t0, ch.pad[1] + 12, len - 0.3, 0.017, 1.4, 1.6);
      this.bassNote(t0, ch.bass + 12, len * 0.8, 0.1);
      this.voice(t0, ch.pad[2] + 12, len - 0.5, 0.032, 1.2, 1.5);
      this.voice(t0, ch.pad[3], len - 0.5, 0.029, 1.2, 1.5);
      if (idx % 4 === 0) this.taiko(t0, 0.4, 46);
    }
    const p = ch.pad;
    const arp = [p[0], p[1], p[2], p[3], p[2] + 12, p[3], p[2], p[1]];
    for (let k = 0; k < 8; k++) {
      if (k % 2 === 1 && (bar + k) % 3 === 0) continue;
      this.harp(t0 + k * s8, arp[k] + (bar % 2 === 1 && k > 3 ? 12 : 0), k === 0 ? 0.12 : 0.072 + Math.random() * 0.028);
    }
    // 8 小節のうち前半に、主題の断片を倍の長さで
    const phrase = Math.floor(bar / 2) % 8;
    if (phrase < 4 && Math.floor(bar / 16) % 2 === 0) {
      const half = bar % 2;
      for (const [st, len, m] of THEME_A[phrase]) {
        const from = st * 2;
        if (from >= half * 8 && from < half * 8 + 8) this.horn(t0 + (from - half * 8) * s8, m, len * 2 * s8 - 0.1, 0.05, 0.7);
      }
    }
    if (bar % 8 === 7) this.bell(t0 + 6 * s8, ch.pad[3] + 24, 0.055);
  }
}
