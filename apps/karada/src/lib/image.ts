/**
 * 結果の画像（PNG）を端末の中で作って保存する。外部には送らない。
 */
export type ImageLine = { label: string; value: string };

export function drawResultImage(o: { title: string; big: string; bigLabel: string; tag?: string; lines: ImageLine[]; date: string; dark?: boolean }): HTMLCanvasElement {
  const W = 1080;
  const H = 720 + Math.max(0, o.lines.length - 4) * 64;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  if (!g) return c;
  const bg = o.dark ? '#15181b' : '#f8f5f0';
  const ink = o.dark ? '#f1ede7' : '#22201d';
  const muted = o.dark ? '#b9b2a8' : '#5f5850';
  const accent = o.dark ? '#ff9f7f' : '#b4432a';
  const font = (w: number, s: number) => `${w} ${s}px system-ui, -apple-system, 'Hiragino Sans', 'Noto Sans JP', 'Yu Gothic', Meiryo, sans-serif`;
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = accent;
  g.fillRect(0, 0, W, 14);
  g.fillStyle = ink;
  g.font = font(800, 40);
  g.fillText(o.title, 64, 104);
  g.fillStyle = muted;
  g.font = font(600, 26);
  g.fillText(o.bigLabel, 64, 176);
  g.fillStyle = accent;
  g.font = font(800, 120);
  g.fillText(o.big, 60, 296);
  if (o.tag) {
    const bw = g.measureText(o.big).width;
    g.font = font(800, 36);
    g.fillStyle = ink;
    g.fillText(o.tag, 60 + bw + 32, 286);
  }
  g.font = font(600, 30);
  let y = 380;
  for (const l of o.lines) {
    g.fillStyle = muted;
    g.fillText(l.label, 64, y);
    g.fillStyle = ink;
    g.fillText(l.value, 420, y);
    y += 64;
  }
  g.fillStyle = muted;
  g.font = font(500, 22);
  g.fillText(`${o.date}　目安であり診断ではありません`, 64, H - 48);
  g.textAlign = 'right';
  g.font = font(800, 26);
  g.fillStyle = ink;
  g.fillText('Karada（からだ）', W - 64, H - 48);
  return c;
}

export function downloadCanvas(c: HTMLCanvasElement, filename: string) {
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function downloadText(text: string, filename: string, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const isDark = () => {
  const t = document.documentElement.dataset.theme;
  if (t === 'dark') return true;
  if (t === 'light') return false;
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
};
