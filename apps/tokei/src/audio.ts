/**
 * Web Audio で音を作って鳴らす（音声ファイルは読み込まない）。
 * 鳴らす時刻が決まっている音（タイマーの終了・インターバルの合図・時報）は、
 * 少し先（HORIZON）までを AudioContext の時計で予約しておく。タブが裏に回って画面の更新が
 * 間引かれても（Chrome は最大 1 分おき）、音は正しい時刻に鳴る。
 */
import { HORIZON_MS as HORIZON } from './core/constants.ts';
import type { Note } from './core/sounds.ts';

export type SoundEvent = { key: string; at: number; notes: Note[] };

type Scheduled = { at: number; end: number; nodes: AudioScheduledSourceNode[] };

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let volume = 0.7;
const scheduled = new Map<string, Scheduled>();

declare global {
  interface Window {
    /** 自動テスト用: 予約した音の記録 */
    __tokeiSounds?: { key: string; at: number }[];
    webkitAudioContext?: typeof AudioContext;
  }
}

function log(key: string, at: number) {
  const l = (window.__tokeiSounds ??= []);
  l.push({ key, at });
  if (l.length > 300) l.splice(0, l.length - 300);
}

/** ユーザーの操作（クリックなど）の中で呼ぶ。ブラウザは操作なしでは音を出させない */
export function unlockAudio(): void {
  try {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      ctx = new C();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  } catch {
    /* 音が使えない環境でも画面は動かす */
  }
}

export const audioReady = () => !!ctx && ctx.state === 'running';

export function setVolume(v: number): void {
  volume = Math.min(1, Math.max(0, v));
  if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.02);
}

function play(notes: Note[], when: number): AudioScheduledSourceNode[] {
  if (!ctx || !master) return [];
  const nodes: AudioScheduledSourceNode[] = [];
  for (const n of notes) {
    const t = Math.max(ctx.currentTime, when + n.t);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = n.wave;
    osc.frequency.value = n.f;
    // 立ち上がりと減衰をつけて「プツッ」という音を防ぐ
    const peak = 0.4 * n.g;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.03, n.d));
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + n.d + 0.05);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    nodes.push(osc);
  }
  return nodes;
}

/** すぐ鳴らす（音のテスト） */
export function playNow(notes: Note[], key = 'test'): void {
  unlockAudio();
  if (!ctx) return;
  log(key, Date.now());
  play(notes, ctx.currentTime + 0.02);
}

const lengthOf = (notes: Note[]) => notes.reduce((a, n) => Math.max(a, n.t + n.d), 0) * 1000;

/**
 * 鳴らすべき音の一覧に合わせて予約を更新する（毎回の描画で呼ぶ）。
 * - 新しく HORIZON 内に入った音を予約（1 秒以上前に過ぎた音は鳴らさない）
 * - 一覧から消えた音（一時停止・リセット・止めるボタン）は、鳴っている途中でも止める
 */
export function syncSounds(events: SoundEvent[], now = Date.now()): void {
  const want = new Set<string>();
  for (const e of events) {
    const len = lengthOf(e.notes);
    if (scheduled.has(e.key)) {
      if (e.at + len >= now) want.add(e.key);
      continue;
    }
    if (e.at < now - 1000 || e.at > now + HORIZON) continue;
    want.add(e.key);
    if (!ctx || ctx.state !== 'running') {
      // 音が使えない（まだ画面に触れていない）ときも記録だけ残す
      log(`${e.key}#muted`, e.at);
      scheduled.set(e.key, { at: e.at, end: e.at + len, nodes: [] });
      continue;
    }
    const when = ctx.currentTime + (e.at - now) / 1000;
    scheduled.set(e.key, { at: e.at, end: e.at + len, nodes: play(e.notes, when) });
    log(e.key, e.at);
  }
  for (const [k, s] of scheduled) {
    if (want.has(k)) continue;
    if (s.end > now) for (const n of s.nodes) stopNode(n);
    scheduled.delete(k);
  }
}

function stopNode(n: AudioScheduledSourceNode) {
  try {
    n.stop();
  } catch {
    /* まだ始まっていない・止まっている */
  }
}

/** 鳴っている・予約している音をすべて止める */
export function stopAllSounds(): void {
  for (const s of scheduled.values()) for (const n of s.nodes) stopNode(n);
  scheduled.clear();
}
