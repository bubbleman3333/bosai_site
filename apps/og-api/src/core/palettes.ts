/** 和色パレット（PLAN-phase2 §D4）。bg / fg / accent を一括で上書きする（個別指定があればそちらを優先） */
export interface Palette {
  id: string;
  name: string;
  bg: string;
  fg: string;
  accent: string;
}

export const PALETTES: Palette[] = [
  { id: 'neon', name: 'ネオン（黒 × ネオングリーン）', bg: '#070b14', fg: '#f3f6fc', accent: '#39ff14' },
  { id: 'sumi', name: '墨（墨 × 生成り）', bg: '#1c1b19', fg: '#f6f1e7', accent: '#e8b04b' },
  { id: 'ai', name: '藍（藍 × 白 × 浅葱）', bg: '#1f3a5f', fg: '#ffffff', accent: '#3fc1c9' },
  { id: 'sakura', name: '桜（桜 × 蘇芳）', bg: '#fdeff2', fg: '#9e3d3f', accent: '#c94f6d' },
  { id: 'matcha', name: '抹茶（抹茶 × 深緑）', bg: '#c5d6a0', fg: '#2f4f2f', accent: '#4a6b2a' },
  { id: 'akane', name: '茜（茜 × 白）', bg: '#b7282e', fg: '#ffffff', accent: '#ffd9a0' },
  { id: 'yoru', name: '夜（濃紺 × 山吹）', bg: '#0b1e3f', fg: '#f4f1e8', accent: '#f8b500' },
  { id: 'paper', name: '紙（白 × 黒 × 朱）', bg: '#ffffff', fg: '#111111', accent: '#c8372d' },
];

export const PALETTE_IDS = PALETTES.map((p) => p.id);

export function getPalette(id: string | undefined): Palette | undefined {
  return id ? PALETTES.find((p) => p.id === id) : undefined;
}
