/** 色ユーティリティ（hex 検証・明度・コントラスト・色相回転） */

export function isHex(s: string): boolean {
  return /^([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s);
}

/** '#' 無し 3/6 桁 → 小文字 6 桁 */
export function normalizeHex(s: string): string {
  const v = s.toLowerCase();
  return v.length === 3 ? [...v].map((c) => c + c).join('') : v;
}

export function rgb(hex: string): [number, number, number] {
  const v = normalizeHex(hex.replace(/^#/, ''));
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}

export function toHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
}

/** WCAG 相対輝度 */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export const WHITE = '#ffffff';
export const BLACK = '#0b0b0f';

/** 背景色の上に載せる文字色（白/黒のうちコントラストが高い方） */
export function textOn(bg: string): string {
  return contrast(WHITE, bg) >= contrast(BLACK, bg) ? WHITE : BLACK;
}

export function isDark(bg: string): boolean {
  return textOn(bg) === WHITE;
}

/** fg が bg 上で 4.5:1 に満たなければ fallback を返す */
export function ensureContrast(fg: string, bg: string, fallback: string, min = 4.5): string {
  return contrast(fg, bg) >= min ? fg : fallback;
}

export function alpha(hex: string, a: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function mix(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return toHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb([h, s, l]: [number, number, number]): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r1, g1, b1] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return [(r1 + m) * 255, (g1 + m) * 255, (b1 + m) * 255];
}

export function rotateHue(hex: string, deg: number): string {
  const [h, s, l] = rgbToHsl(rgb(hex));
  return toHex(hslToRgb([h + deg, s, l]));
}
