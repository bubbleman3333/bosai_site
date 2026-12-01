/**
 * 効果音（Web Audio で生成。音声ファイルを読み込まないので外部通信なし）。
 * ブラウザの決まりで、最初の操作（クリック・キー）の後でないと鳴らせない。
 */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSound(on: boolean) {
  enabled = on;
}
export const soundOn = () => enabled;

function ac(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!ctx) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'square', vol = 0.08) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** ルーレットの「カチッ」 */
export const tick = () => tone(1400, 0, 0.035, 'square', 0.05);

/** 当選のファンファーレ（ド・ミ・ソ・ド） */
export function fanfare() {
  [523.25, 659.25, 783.99].forEach((f, i) => tone(f, i * 0.11, 0.16, 'triangle', 0.12));
  tone(1046.5, 0.33, 0.5, 'triangle', 0.14);
  tone(783.99, 0.33, 0.5, 'sine', 0.06);
}

/** 小さな決定音 */
export const blip = () => tone(880, 0, 0.09, 'sine', 0.1);

/** ドラムロール（duration 秒） */
export function drumroll(duration = 1.2) {
  const a = ac();
  if (!a) return;
  const n = Math.floor(duration / 0.05);
  for (let i = 0; i < n; i++) tone(110 + (i % 2) * 20, i * 0.05, 0.04, 'triangle', 0.05 + (i / n) * 0.05);
}

/** サイコロ・コインの「コロコロ」 */
export function rattle() {
  for (let i = 0; i < 6; i++) tone(500 + i * 80, i * 0.06, 0.04, 'square', 0.04);
}
