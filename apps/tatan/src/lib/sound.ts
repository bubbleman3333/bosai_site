/**
 * 効果音。音声ファイルは使わず、Web Audio の発振器でその場で作る（通信なし）。
 */
let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return null;
  try {
    ctx ??= new C();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, at = 0) {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sound = {
  /** 正しく打てた: 小さく短い「た」 */
  key() {
    tone(1800 + Math.random() * 200, 0.025, 'triangle', 0.035);
  },
  /** ミス: 低い「ぶ」 */
  miss() {
    tone(170, 0.09, 'square', 0.05);
  },
  /** 1 行打ち終えた: 「たたん」 */
  line() {
    tone(880, 0.06, 'triangle', 0.06);
    tone(1320, 0.09, 'triangle', 0.06, 0.07);
  },
  /** 終了 */
  finish() {
    [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.16, 'sine', 0.08, i * 0.09));
  },
};
