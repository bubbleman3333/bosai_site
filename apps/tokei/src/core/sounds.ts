/**
 * 終了音などの「楽譜」。音そのものは Web Audio で生成する（音声ファイルを読み込まない＝通信しない）。
 * ここは純粋なデータと関数だけ。鳴らすのは src/audio.ts。
 */
import type { SoundId } from './clockwork.ts';

/** 1 つの音: t = 始まり（秒）、d = 長さ（秒）、f = 周波数（Hz） */
export type Note = { t: number; d: number; f: number; wave: OscillatorType; g: number };

type Pattern = { name: string; len: number; notes: Note[] };

const n = (t: number, d: number, f: number, wave: OscillatorType = 'sine', g = 1): Note => ({ t, d, f, wave, g });

export const SOUNDS: Record<SoundId, Pattern> = {
  beep: { name: '電子音（ピピピ）', len: 1, notes: [n(0, 0.09, 2000, 'square', 0.35), n(0.15, 0.09, 2000, 'square', 0.35), n(0.3, 0.09, 2000, 'square', 0.35), n(0.45, 0.09, 2000, 'square', 0.35)] },
  bell: { name: 'ベル（チーン）', len: 2, notes: [n(0, 1.8, 1318.5, 'sine', 0.8), n(0, 1.8, 2637, 'sine', 0.25), n(0, 1.2, 3951, 'sine', 0.1)] },
  chime: { name: 'チャイム（キンコン）', len: 1.6, notes: [n(0, 0.7, 784, 'triangle', 0.9), n(0.5, 1.0, 622.3, 'triangle', 0.9)] },
  alarm: { name: '目覚まし（ジリジリ）', len: 0.8, notes: Array.from({ length: 6 }, (_, i) => n(i * 0.1, 0.06, i % 2 ? 1600 : 1800, 'square', 0.3)) },
  soft: { name: 'やさしい音（ポロン）', len: 1.6, notes: [n(0, 0.5, 523.3, 'sine', 0.8), n(0.18, 0.5, 659.3, 'sine', 0.8), n(0.36, 0.9, 784, 'sine', 0.8)] },
  pip: { name: '時報（ポッ）', len: 0.3, notes: [n(0, 0.12, 440, 'sine', 0.9)] },
};

export const SOUND_CHOICES: SoundId[] = ['beep', 'bell', 'chime', 'alarm', 'soft'];

/** 合図の音（インターバルの切り替え・時報の最後の音など） */
export const CUE_NOTES = {
  pip: [n(0, 0.12, 880, 'sine', 0.9)],
  work: [n(0, 0.35, 1320, 'square', 0.35), n(0.4, 0.35, 1320, 'square', 0.35)],
  rest: [n(0, 0.6, 660, 'triangle', 0.9)],
  finish: [n(0, 0.25, 784, 'triangle', 0.9), n(0.25, 0.25, 988, 'triangle', 0.9), n(0.5, 0.8, 1175, 'triangle', 0.9)],
  jihouPip: [n(0, 0.1, 440, 'sine', 0.9)],
  jihouLong: [n(0, 2.2, 880, 'sine', 0.9)],
  presBell: [n(0, 1.6, 1567.98, 'sine', 0.8), n(0, 1.4, 3135.96, 'sine', 0.2)],
} satisfies Record<string, Note[]>;

/** 鳴らす長さ（秒）の選択肢。0 は 1 回だけ */
export const ALARM_LENGTHS = [0, 5, 15, 30, 60] as const;

/** パターンを seconds 秒ぶんくり返した音の並び（0 なら 1 回）。間に少し休みを入れる */
export function expand(id: SoundId, seconds: number): Note[] {
  const p = SOUNDS[id] ?? SOUNDS.beep;
  const gap = 0.35;
  const period = p.len + gap;
  const times = seconds > 0 ? Math.max(1, Math.floor((seconds + gap) / period)) : 1;
  const out: Note[] = [];
  for (let i = 0; i < times; i++) for (const x of p.notes) out.push({ ...x, t: x.t + i * period });
  return out;
}

/** 同じ音を間隔をあけて count 回（プレゼンのベル 2 回など） */
export function repeatNotes(notes: Note[], count: number, every: number): Note[] {
  const out: Note[] = [];
  for (let i = 0; i < count; i++) for (const x of notes) out.push({ ...x, t: x.t + i * every });
  return out;
}

export const notesLength = (notes: Note[]) => notes.reduce((a, x) => Math.max(a, x.t + x.d), 0);
