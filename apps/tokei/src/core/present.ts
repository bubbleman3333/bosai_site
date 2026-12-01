/**
 * プレゼン・授業・試験用の表示（残り時間で色が変わる・時間超過・ベル）。
 */
import { MIN } from './duration.ts';

export type PresPhase = 'normal' | 'yellow' | 'red' | 'over';

/** 残り時間から色の段階を決める。yellow・red は「残りがこれ以下で」の ms（0 で使わない） */
export function presPhase(remaining: number, yellow: number, red: number): PresPhase {
  if (remaining <= 0) return 'over';
  if (red > 0 && remaining <= red) return 'red';
  if (yellow > 0 && remaining <= yellow) return 'yellow';
  return 'normal';
}

export type Scheme = 'standard' | 'board' | 'projector' | 'white';
export const SCHEMES: { id: Scheme; name: string }[] = [
  { id: 'standard', name: '標準' },
  { id: 'board', name: '黒板（緑地に白）' },
  { id: 'projector', name: 'プロジェクター（黒地）' },
  { id: 'white', name: 'ホワイトボード（白地）' },
];

export type PresBells = { yellowBell: boolean; oneMin: boolean; endBell: boolean };

export type PresCue = { at: number; kind: 'yellow' | 'oneMin' | 'end' };

/** 開始からの経過 ms で、いつ何を鳴らすか。予鈴（黄色になったとき 1 回）・残り 1 分・終了（2 回） */
export function presCues(dur: number, yellow: number, bells: PresBells): PresCue[] {
  const out: PresCue[] = [];
  if (bells.yellowBell && yellow > 0 && yellow < dur) out.push({ at: dur - yellow, kind: 'yellow' });
  // 残り 1 分（黄色の予鈴と同じ時刻なら重ねない）
  if (bells.oneMin && dur > MIN && !(bells.yellowBell && yellow === MIN)) out.push({ at: dur - MIN, kind: 'oneMin' });
  if (bells.endBell) out.push({ at: dur, kind: 'end' });
  return out.sort((a, b) => a.at - b.at);
}
