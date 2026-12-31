/** 通知音と環境音。音声ファイルは使わず、その場で合成する */
let ctx: AudioContext | null = null;
let bed: { gain: GainNode; stop: () => void } | null = null;
let on = true;

function audio(): AudioContext | null {
  if (!on) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}
export function setSound(v: boolean): void {
  on = v;
  if (!v) ambience(null);
}
function tone(freq: number, at: number, len: number, vol: number, type: OscillatorType = 'sine'): void {
  const c = audio();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = c.currentTime + at;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + len + 0.02);
}
export const ping = () => (tone(880, 0, 0.16, 0.06), tone(1320, 0.09, 0.22, 0.05));
export const chime = () => [659, 523, 587, 392].forEach((f, i) => tone(f, i * 0.42, 0.6, 0.05, 'triangle'));
export const done = () => (tone(660, 0, 0.14, 0.05), tone(990, 0.12, 0.3, 0.05));

/** エレベーターの到着音 */
export const ding = () => (tone(988, 0, 0.5, 0.05, 'triangle'), tone(784, 0.28, 0.8, 0.05, 'triangle'));
/** 足音 */
let foot = 0;
export const step = () => tone((foot = 1 - foot) ? 92 : 78, 0, 0.07, 0.05, 'triangle');

/** 電車の走行音・オフィスのざわめき（ノイズをこもらせたもの） */
export function ambience(kind: 'train' | 'office' | 'room' | null): void {
  if (bed) {
    const b = bed;
    bed = null;
    b.stop();
  }
  if (!kind) return;
  const c = audio();
  if (!c) return;
  const buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = last * 0.985 + (Math.random() * 2 - 1) * 0.08;
    // 電車はガタンゴトンと強弱をつける
    const beat = kind === 'train' ? 0.6 + 0.9 * Math.max(0, Math.sin((i / c.sampleRate) * Math.PI * 2 * 1.34)) ** 8 : 1;
    data[i] = last * beat;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = kind === 'train' ? 420 : kind === 'office' ? 700 : 260;
  const g = c.createGain();
  g.gain.value = kind === 'train' ? 0.16 : kind === 'office' ? 0.05 : 0.03;
  src.connect(f).connect(g).connect(c.destination);
  src.start();
  bed = { gain: g, stop: () => { try { src.stop(); } catch { /* すでに止まっている */ } } };
}
