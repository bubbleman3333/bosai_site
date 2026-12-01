/** アナログ時計の針の角度（12 時の方向が 0 度、時計回り） */
export function handAngles(h: number, m: number): { hour: number; minute: number } {
  return { hour: ((h % 12) + m / 60) * 30, minute: (m % 60) * 6 };
}

/** 角度 → SVG の座標（中心 cx,cy、長さ r） */
export function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/** 分を足した時刻（12 時間制で 1〜12 時） */
export function addMinutes(h: number, m: number, add: number): { h: number; m: number } {
  const total = (((h % 12) * 60 + m + add) % 720 + 720) % 720;
  const hh = Math.floor(total / 60);
  return { h: hh === 0 ? 12 : hh, m: total % 60 };
}

export const formatTime = (h: number, m: number) => (m === 0 ? `${h}時` : `${h}時${m}分`);
