/**
 * いまの状態から「いつ・何の音を鳴らすか」の一覧を作る（純粋な関数）。
 * 時刻はすべてエポック ms。開始時刻（run.at）と経過から決まるので、描画の間隔に左右されない。
 */
import { endsAt, isRunning, type Timer } from './clockwork.ts';
import { HORIZON_MS } from './constants.ts';
import { cues, segments } from './interval.ts';
import { presCues } from './present.ts';
import { CUE_NOTES, expand, repeatNotes, SOUNDS, type Note } from './sounds.ts';
import type { AppState, Settings } from './state.ts';
import { nextChime } from './zones.ts';

export type PlannedSound = { key: string; at: number; notes: Note[]; label: string };

export function plannedSounds(s: AppState, settings: Settings, now: number, tz?: string): PlannedSound[] {
  const out: PlannedSound[] = [];
  // タイマーの終了
  for (const t of s.timers) {
    const end = endsAt(t);
    if (end !== null) out.push({ key: `t:${t.id}:${end}`, at: end, notes: expand(t.sound, settings.alarmLen), label: t.name });
  }
  // インターバル
  if (isRunning(s.iv.run)) {
    const at0 = s.iv.run.at! - s.iv.run.acc;
    for (const c of cues(segments(s.iv.plan), s.iv.countdown)) {
      if (c.at < s.iv.run.acc) continue;
      out.push({ key: `iv:${at0}:${c.index}:${c.kind}:${c.at}`, at: at0 + c.at, notes: CUE_NOTES[c.kind], label: 'インターバル' });
    }
  }
  // プレゼン
  if (isRunning(s.pres.run)) {
    const at0 = s.pres.run.at! - s.pres.run.acc;
    for (const c of presCues(s.pres.dur, s.pres.yellow, s.pres)) {
      if (c.at < s.pres.run.acc) continue;
      const notes = c.kind === 'yellow' ? CUE_NOTES.presBell : c.kind === 'oneMin' ? SOUNDS.chime.notes : repeatNotes(CUE_NOTES.presBell, 2, 0.7);
      out.push({ key: `p:${at0}:${c.kind}`, at: at0 + c.at, notes, label: 'プレゼン' });
    }
  }
  // 時報（ポッ・ポッ・ポッ・ポーン）
  if (s.clock.chime > 0 && s.clock.chimeSound) {
    const step = s.clock.chime * 60_000;
    for (let at = nextChime(now - 4000, s.clock.chime, tz); at <= now + HORIZON_MS + 4000; at += step) {
      for (const k of [3, 2, 1]) out.push({ key: `j:${at}:${k}`, at: at - k * 1000, notes: CUE_NOTES.jihouPip, label: '時報' });
      out.push({ key: `j:${at}:0`, at, notes: CUE_NOTES.jihouLong, label: '時報' });
    }
  }
  return out;
}

/** 終わったことを知らせるもの（通知・振動・画面の表示）。key は一度だけ知らせるための印 */
export type Finished = { key: string; title: string; body: string };

export function finishedNow(s: AppState, now: number): Finished[] {
  const out: Finished[] = [];
  for (const t of s.timers as Timer[]) {
    const end = endsAt(t);
    if (end !== null && end <= now) out.push({ key: `t:${t.id}:${end}`, title: '時間です', body: `${t.name}が終わりました` });
  }
  if (isRunning(s.iv.run)) {
    const total = segments(s.iv.plan).reduce((a, x) => a + x.dur, 0);
    const end = s.iv.run.at! - s.iv.run.acc + total;
    if (end <= now) out.push({ key: `iv:${end}`, title: 'インターバル完了', body: 'おつかれさまでした' });
  }
  if (isRunning(s.pres.run)) {
    const end = s.pres.run.at! - s.pres.run.acc + s.pres.dur;
    if (end <= now) out.push({ key: `p:${end}`, title: '持ち時間が終わりました', body: 'プレゼン・授業の時間になりました' });
  }
  return out;
}
