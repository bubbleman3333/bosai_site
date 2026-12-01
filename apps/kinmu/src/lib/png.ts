/**
 * シフト表の画像（PNG）。canvas に直接描く（外部の読み込みなし）。
 */
import { monthDays } from './calendar.ts';
import { summarizeDays, summarizeMembers } from './summary.ts';
import type { Sheet } from './types.ts';
import { WEEK_JA } from './types.ts';

const FONT = `"Hiragino Sans","Noto Sans JP","Yu Gothic","Meiryo",sans-serif`;

export function pngSize(s: Sheet) {
  const n = monthDays(s.year, s.month).length;
  const work = s.patterns.filter((p) => p.kind === 'work' || p.kind === 'night').length;
  const nameW = 120;
  const dayW = 34;
  const sumW = 52;
  const rowH = 30;
  const top = 64;
  const headH = 44;
  const width = nameW + dayW * n + sumW * 2 + 32;
  const height = top + headH + rowH * s.members.length + 24 * work + 56;
  return { width, height, nameW, dayW, sumW, rowH, top, headH };
}

export function drawSheet(ctx: CanvasRenderingContext2D, s: Sheet, o: { color: boolean } = { color: true }) {
  const L = pngSize(s);
  const days = monthDays(s.year, s.month);
  const pm = new Map(s.patterns.map((p) => [p.id, p]));
  const ms = summarizeMembers(s);
  const ds = summarizeDays(s);
  const x0 = 16;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, L.width, L.height);
  ctx.fillStyle = '#111827';
  ctx.font = `bold 22px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(`${s.title}（${s.year}年${s.month}月）`, x0, 32);
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const center = (t: string, x: number, y: number, w: number) => {
    ctx.textAlign = 'center';
    ctx.fillText(t, x + w / 2, y);
    ctx.textAlign = 'left';
  };
  let y = L.top;
  // 見出し
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = '#111827';
  ctx.fillText('氏名', x0 + 8, y + L.headH / 2);
  days.forEach((d, i) => {
    const x = x0 + L.nameW + i * L.dayW;
    if (d.weekend) {
      ctx.fillStyle = d.dow === 6 && !d.holiday ? '#e0ecff' : '#ffe4e6';
      ctx.fillRect(x, y, L.dayW, L.headH);
    }
    ctx.fillStyle = d.dow === 0 || d.holiday ? '#b91c1c' : d.dow === 6 ? '#1d4ed8' : '#111827';
    center(String(d.day), x, y + 14, L.dayW);
    ctx.font = `12px ${FONT}`;
    center(d.holiday ? '祝' : WEEK_JA[d.dow], x, y + 32, L.dayW);
    ctx.font = `bold 13px ${FONT}`;
  });
  ctx.fillStyle = '#111827';
  const sx = x0 + L.nameW + days.length * L.dayW;
  center('日数', sx, y + L.headH / 2, L.sumW);
  center('時間', sx + L.sumW, y + L.headH / 2, L.sumW);
  y += L.headH;
  // メンバー
  s.members.forEach((m, mi) => {
    ctx.fillStyle = '#111827';
    ctx.font = `14px ${FONT}`;
    ctx.fillText(m.name.length > 7 ? `${m.name.slice(0, 7)}…` : m.name, x0 + 8, y + L.rowH / 2);
    days.forEach((_, i) => {
      const p = pm.get(s.cells[m.id]?.[i]);
      const x = x0 + L.nameW + i * L.dayW;
      if (p && o.color) {
        ctx.fillStyle = p.color;
        ctx.fillRect(x + 1, y + 1, L.dayW - 2, L.rowH - 2);
      }
      if (p) {
        ctx.fillStyle = '#111827';
        ctx.font = `bold 14px ${FONT}`;
        center(p.short, x, y + L.rowH / 2, L.dayW);
      }
    });
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = '#111827';
    center(String(ms[mi].workDays), sx, y + L.rowH / 2, L.sumW);
    center(String(Math.round(ms[mi].hours * 10) / 10), sx + L.sumW, y + L.rowH / 2, L.sumW);
    y += L.rowH;
  });
  // 日ごとの人数
  const work = s.patterns.filter((p) => p.kind === 'work' || p.kind === 'night');
  ctx.font = `12px ${FONT}`;
  for (const p of work) {
    ctx.fillStyle = '#374151';
    ctx.fillText(`${p.name}の人数`, x0 + 8, y + 12);
    ds.forEach((d, i) => {
      const diff = d.diff[p.id] ?? 0;
      ctx.fillStyle = diff < 0 ? '#b91c1c' : diff > 0 ? '#1d4ed8' : '#374151';
      center(String(d.count[p.id] ?? 0), x0 + L.nameW + i * L.dayW, y + 12, L.dayW);
    });
    y += 24;
  }
  // 罫線
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 1;
  const yEnd = L.top + L.headH + L.rowH * s.members.length;
  for (let i = 0; i <= days.length; i++) line(x0 + L.nameW + i * L.dayW, L.top, x0 + L.nameW + i * L.dayW, yEnd);
  line(x0, L.top, x0, yEnd);
  line(sx + L.sumW, L.top, sx + L.sumW, yEnd);
  line(sx + L.sumW * 2, L.top, sx + L.sumW * 2, yEnd);
  for (let r = 0; r <= s.members.length; r++) line(x0, L.top + L.headH + r * L.rowH, sx + L.sumW * 2, L.top + L.headH + r * L.rowH);
  line(x0, L.top, sx + L.sumW * 2, L.top);
  // 凡例
  ctx.font = `12px ${FONT}`;
  let lx = x0;
  const ly = L.height - 22;
  for (const p of s.patterns) {
    const label = `${p.short} ${p.name}${p.start && p.end ? ` ${p.start}-${p.end}` : ''}`;
    if (o.color) {
      ctx.fillStyle = p.color;
      ctx.fillRect(lx, ly - 8, 16, 16);
    }
    ctx.strokeRect(lx, ly - 8, 16, 16);
    ctx.fillStyle = '#111827';
    ctx.fillText(label, lx + 22, ly);
    lx += 34 + ctx.measureText(label).width;
  }
}

/** PNG の Blob を作る（ブラウザのみ） */
export async function sheetPng(s: Sheet, color = true): Promise<Blob> {
  const L = pngSize(s);
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = L.width * scale;
  canvas.height = L.height * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  drawSheet(ctx, s, { color });
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'));
}
