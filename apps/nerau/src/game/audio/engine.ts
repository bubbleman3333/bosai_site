/**
 * 音の土台。音声ファイルは 1 つも使わず、Web Audio で波形から作る。
 * 経路: 楽器・効果音 → それぞれの音量 → まとめ（コンプレッサー）→ 出力。残響（ホールの響き）も計算で作る。
 */

export class AudioEngine {
  readonly ctx: AudioContext;
  /** 音楽・効果音がつなぐ先 */
  readonly musicIn: GainNode;
  readonly sfxIn: GainNode;
  /** 残響へ送る入口（大ホール = 音楽、短い響き = 効果音） */
  readonly hall: GainNode;
  readonly room: GainNode;
  readonly noise: AudioBuffer;
  /** 出力の直前（音量の測定用） */
  readonly output: AudioNode;
  private readonly master: GainNode;
  private readonly musicGain: GainNode;
  private readonly sfxGain: GainNode;
  private readonly musicFilter: BiquadFilterNode;
  private readonly sfxFilter: BiquadFilterNode;
  private muffle = 0;

  /** existing を渡すと、その AudioContext を使う（ボタンを押したその場で作っておいたもの） */
  constructor(existing: AudioContext | null = null) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = existing && existing.state !== 'closed' ? existing : new Ctor({ latencyHint: 'interactive' });
    const ctx = this.ctx;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -15;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    // 最後に、音が割れないようにする天井（リミッター）
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.12;
    this.master.connect(comp).connect(limiter).connect(ctx.destination);
    this.output = limiter;

    this.musicGain = ctx.createGain();
    this.sfxGain = ctx.createGain();
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 20000;
    this.musicFilter.Q.value = 0.5;
    this.sfxFilter = ctx.createBiquadFilter();
    this.sfxFilter.type = 'lowpass';
    this.sfxFilter.frequency.value = 20000;
    this.musicIn = ctx.createGain();
    this.sfxIn = ctx.createGain();
    this.musicIn.connect(this.musicFilter).connect(this.musicGain).connect(this.master);
    this.sfxIn.connect(this.sfxFilter).connect(this.sfxGain).connect(this.master);

    this.noise = this.makeNoise(2);
    this.hall = ctx.createGain();
    const hallConv = ctx.createConvolver();
    hallConv.buffer = this.makeImpulse(3.4, 0.022, 2.6);
    const hallOut = ctx.createGain();
    hallOut.gain.value = 0.9;
    this.hall.connect(hallConv).connect(hallOut).connect(this.musicFilter);
    this.room = ctx.createGain();
    const roomConv = ctx.createConvolver();
    roomConv.buffer = this.makeImpulse(1.1, 0.006, 3.4);
    const roomOut = ctx.createGain();
    roomOut.gain.value = 0.55;
    this.room.connect(roomConv).connect(roomOut).connect(this.sfxFilter);
    this.setVolumes(0.8, 0.7, 0.8);
  }

  private makeNoise(seconds: number): AudioBuffer {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** 残響のもと（インパルス応答）。雑音を、時間とともに小さく・こもらせていく */
  private makeImpulse(seconds: number, preDelay: number, decay: number): AudioBuffer {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const pre = Math.floor(sr * preDelay);
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = pre; i < len; i++) {
        const t = (i - pre) / (len - pre);
        const env = Math.pow(1 - t, decay);
        // 後ろほど高い音が減る
        const k = 0.75 - 0.6 * t;
        lp += ((Math.random() * 2 - 1) - lp) * k;
        d[i] = lp * env;
      }
      // 壁からの最初の反射をいくつか
      for (let r = 0; r < 7; r++) {
        const at = pre + Math.floor(sr * (0.011 + Math.random() * 0.07));
        if (at < len) d[at] += (Math.random() > 0.5 ? 1 : -1) * (0.5 - r * 0.05);
      }
      // 音量をそろえる（全体のエネルギーで割る）
      let sum = 0;
      for (let i = 0; i < len; i++) sum += d[i] * d[i];
      const norm = 1 / Math.sqrt(sum || 1);
      for (let i = 0; i < len; i++) d[i] *= norm;
    }
    return buf;
  }

  get now(): number {
    return this.ctx.currentTime;
  }

  setVolumes(master: number, music: number, sfx: number): void {
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(master * master * 1.1, t, 0.03);
    this.musicGain.gain.setTargetAtTime(music * music * 0.9, t, 0.03);
    this.sfxGain.gain.setTargetAtTime(sfx * sfx, t, 0.03);
  }

  /** 音をこもらせる（0 = ふつう、1 = 強くこもる）。オーバードライブやポーズで使う */
  setMuffle(amount: number, time = 0.12): void {
    if (Math.abs(amount - this.muffle) < 0.01) return;
    this.muffle = amount;
    const t = this.ctx.currentTime;
    const f = 20000 * Math.pow(0.03, amount);
    this.musicFilter.frequency.setTargetAtTime(Math.max(380, f), t, time);
    this.sfxFilter.frequency.setTargetAtTime(Math.max(900, 20000 * Math.pow(0.08, amount)), t, time);
  }

  resume(): Promise<void> {
    return this.ctx.state === 'suspended' ? this.ctx.resume() : Promise.resolve();
  }

  suspend(): Promise<void> {
    return this.ctx.state === 'running' ? this.ctx.suspend() : Promise.resolve();
  }

  dispose(): void {
    void this.ctx.close();
  }
}

export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
