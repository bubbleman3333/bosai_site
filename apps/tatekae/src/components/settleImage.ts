/** 精算結果をレシート風の PNG にする（LINE やアルバムに貼れる） */
import { formatMoney } from '../lib/money.ts';
import { nameOf, type Plan } from '../lib/settle.ts';
import type { Group } from '../lib/types.ts';

const FONT = "system-ui, -apple-system, 'Hiragino Sans', 'Noto Sans JP', 'Yu Gothic UI', Meiryo, IPAGothic, sans-serif";

export function drawSettleImage(g: Group, plan: Plan): HTMLCanvasElement {
  const W = 1080;
  const rows = Math.max(1, plan.transfers.length);
  const H = 360 + rows * 120 + 200;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f5f1e8';
  ctx.fillRect(0, 0, W, H);
  // レシート
  const x = 80;
  const w = W - 160;
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(x, 60, w, H - 120);
  ctx.fillStyle = '#f5f1e8';
  for (let i = x; i < x + w; i += 40) {
    ctx.beginPath();
    ctx.arc(i + 20, H - 60, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#0e5e57';
  ctx.fillRect(x, 60, w, 14);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#586274';
  ctx.font = `700 34px ${FONT}`;
  ctx.fillText('Tatekae ｜ 精算のしかた', x + 60, 150);
  ctx.fillStyle = '#1c2430';
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText(clip(ctx, g.name, w - 120), x + 60, 230);
  ctx.fillStyle = '#586274';
  ctx.font = `500 32px ${FONT}`;
  ctx.fillText(`合計 ${formatMoney(plan.total, g.base)}／${g.members.length}人`, x + 60, 290);

  let y = 380;
  ctx.strokeStyle = '#ddd5c4';
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  if (!plan.transfers.length) {
    ctx.fillStyle = '#1f6b35';
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText('精算はすべて終わっています', x + 60, y + 30);
  }
  for (const t of plan.transfers) {
    ctx.fillStyle = '#1c2430';
    ctx.font = `700 40px ${FONT}`;
    ctx.fillText(clip(ctx, `${nameOf(g.members, t.from)} → ${nameOf(g.members, t.to)}`, w - 460), x + 60, y + 30);
    ctx.font = `800 48px ${FONT}`;
    const amt = formatMoney(t.amount, g.base);
    ctx.fillText(amt, x + w - 60 - ctx.measureText(amt).width, y + 32);
    ctx.beginPath();
    ctx.moveTo(x + 60, y + 72);
    ctx.lineTo(x + w - 60, y + 72);
    ctx.stroke();
    y += 120;
  }
  ctx.setLineDash([]);
  ctx.fillStyle = '#0e5e57';
  ctx.font = `800 34px ${FONT}`;
  if (plan.transfers.length) ctx.fillText(`✓ 送金 ${plan.transfers.length} 回で精算が終わります`, x + 60, y + 30);
  return c;
}

function clip(ctx: CanvasRenderingContext2D, s: string, max: number): string {
  if (ctx.measureText(s).width <= max) return s;
  let t = s;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

export function canvasToBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('画像を作れませんでした'))), 'image/png'));
}
