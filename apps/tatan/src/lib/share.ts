/**
 * 結果の共有（X に貼る文面・共有リンク）と、結果の画像（canvas で描いて PNG に）。
 * 画像は端末の中で作り、どこにも送らない。共有は利用者が押したときだけ各サービスの画面を開く。
 */
import type { RecordItem } from './stats.ts';
import { rankOf } from './stats.ts';

export const HASHTAG = 'Tatanタイピング';

/** X などに貼る文面（URL は別に付ける） */
export function shareText(r: Pick<RecordItem, 'label' | 'kpm' | 'wpm' | 'acc' | 'score'>): string {
  const rank = rankOf(r.score);
  return `タイピング練習「${r.label}」で KPM ${Math.round(r.kpm)}・WPM ${Math.round(r.wpm)}・正確さ ${r.acc}%。段位は Lv.${rank.lv}「${rank.name}」（${rank.group}）でした。 #${HASHTAG}`;
}

/** X（旧 Twitter）の投稿画面の URL */
export function xIntentUrl(text: string, url: string): string {
  return `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
}

/** LINE で送る URL */
export function lineUrl(text: string): string {
  return `https://line.me/R/share?text=${encodeURIComponent(text)}`;
}

export type ImageInput = Pick<RecordItem, 'label' | 'kpm' | 'wpm' | 'acc' | 'score' | 'correct' | 'miss' | 'at'> & { dark?: boolean };

/** 結果の画像（1200×630）を canvas に描く */
export function drawResult(canvas: HTMLCanvasElement, r: ImageInput): void {
  const W = 1200;
  const H = 630;
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return;
  const rank = rankOf(r.score);
  const bg = r.dark ? '#12161c' : '#f6f4ee';
  const ink = r.dark ? '#eef2f6' : '#1d232b';
  const muted = r.dark ? '#a9b4c0' : '#55606c';
  const accent = r.dark ? '#5fd3b6' : '#0b7a62';
  const font = (w: number, s: number) => `${w} ${s}px system-ui, -apple-system, "Hiragino Sans", "Noto Sans JP", "Yu Gothic UI", Meiryo, sans-serif`;
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // キーキャップの模様
  g.fillStyle = r.dark ? '#1c222b' : '#ebe7dc';
  for (let i = 0; i < 14; i++) {
    const x = 40 + i * 82;
    g.beginPath();
    g.roundRect(x, H - 92, 70, 52, 10);
    g.fill();
  }
  g.fillStyle = accent;
  g.fillRect(0, 0, W, 14);
  g.fillStyle = ink;
  g.font = font(800, 44);
  g.fillText('Tatan', 64, 96);
  g.fillStyle = muted;
  g.font = font(600, 26);
  g.fillText('たたん｜タイピング練習', 200, 94);
  g.fillStyle = ink;
  g.font = font(700, 34);
  g.fillText(r.label, 64, 160);
  const stats: [string, string][] = [
    ['KPM', String(Math.round(r.kpm))],
    ['WPM', String(Math.round(r.wpm))],
    ['正確さ', `${r.acc}%`],
  ];
  stats.forEach(([k, v], i) => {
    const x = 64 + i * 270;
    g.fillStyle = muted;
    g.font = font(700, 26);
    g.fillText(k, x, 232);
    g.fillStyle = ink;
    g.font = font(800, 88);
    g.fillText(v, x, 324);
  });
  g.fillStyle = accent;
  g.font = font(800, 40);
  g.fillText(`Lv.${rank.lv} ${rank.name}`, 64, 412);
  g.fillStyle = muted;
  g.font = font(600, 26);
  g.fillText(`${rank.group}・スコア ${r.score}・正しい打鍵 ${r.correct}・ミス ${r.miss}`, 64, 460);
  const d = new Date(r.at);
  g.textAlign = 'right';
  g.fillText(`${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`, W - 64, 96);
  g.textAlign = 'left';
}
