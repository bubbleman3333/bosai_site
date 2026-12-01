/** 席次表・席札のデザイン（独自のテンプレート 10 種）。飾りは SVG の簡単な図形だけで描く */

export type Ornament = 'mizuhiki' | 'asanoha' | 'sakura' | 'leaf' | 'double' | 'dots' | 'line' | 'round' | 'none' | 'kikko';

export type Template = {
  id: string;
  name: string;
  style: '和' | '洋' | 'シンプル' | '白黒';
  font: 'mincho' | 'gothic' | 'maru';
  ink: string;
  accent: string;
  /** 紙の地の色（白黒は白のみ） */
  paper: string;
  line: string;
  ornament: Ornament;
  /** 表紙の見出しの既定 */
  heading: string;
};

export const TEMPLATES: Template[] = [
  { id: 'wa-shu', name: '和・朱の水引', style: '和', font: 'mincho', ink: '#2b1d16', accent: '#b8322a', paper: '#fffdf8', line: '#d9b8a6', ornament: 'mizuhiki', heading: '御席表' },
  { id: 'wa-ai', name: '和・藍の麻の葉', style: '和', font: 'mincho', ink: '#1b2433', accent: '#27466e', paper: '#fdfdfb', line: '#b7c2d3', ornament: 'asanoha', heading: '御席次' },
  { id: 'wa-sakura', name: '和・桜', style: '和', font: 'mincho', ink: '#3a2229', accent: '#c25a7c', paper: '#fffafb', line: '#ecc6d2', ornament: 'sakura', heading: '御席表' },
  { id: 'wa-kikko', name: '和・金茶の亀甲', style: '和', font: 'mincho', ink: '#2e2617', accent: '#8f6a1d', paper: '#fffdf5', line: '#d8c79a', ornament: 'kikko', heading: '御席表' },
  { id: 'yo-green', name: '洋・グリーンのリーフ', style: '洋', font: 'mincho', ink: '#1f2a22', accent: '#3d6b4f', paper: '#fcfdfa', line: '#c3d3c4', ornament: 'leaf', heading: 'Wedding Reception' },
  { id: 'yo-gold', name: '洋・ゴールドの二重枠', style: '洋', font: 'mincho', ink: '#2a2620', accent: '#9a7b2f', paper: '#fffef9', line: '#dccb9c', ornament: 'double', heading: 'Seating Chart' },
  { id: 'yo-navy', name: '洋・ネイビーのドット', style: '洋', font: 'gothic', ink: '#1a2030', accent: '#24365c', paper: '#ffffff', line: '#c1c8d6', ornament: 'dots', heading: 'Welcome to Our Wedding' },
  { id: 'simple', name: 'シンプル・細線', style: 'シンプル', font: 'gothic', ink: '#222222', accent: '#4a4a4a', paper: '#ffffff', line: '#cfcfcf', ornament: 'line', heading: '席次表' },
  { id: 'simple-maru', name: 'シンプル・やわらか', style: 'シンプル', font: 'maru', ink: '#2c2a28', accent: '#c07a3e', paper: '#ffffff', line: '#e3d3c3', ornament: 'round', heading: '席次表' },
  { id: 'mono', name: '白黒・印刷代を節約', style: '白黒', font: 'gothic', ink: '#000000', accent: '#000000', paper: '#ffffff', line: '#888888', ornament: 'none', heading: '席次表' },
  { id: 'mono-formal', name: '白黒・格式', style: '白黒', font: 'mincho', ink: '#000000', accent: '#000000', paper: '#ffffff', line: '#555555', ornament: 'double', heading: '御席表' },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];

export const FONT_STACK: Record<Template['font'], string> = {
  mincho: "'Yu Mincho', YuMincho, 'Hiragino Mincho ProN', 'Noto Serif JP', 'Noto Serif CJK JP', 'IPAexMincho', serif",
  gothic: "'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Noto Sans CJK JP', 'Yu Gothic', Meiryo, sans-serif",
  maru: "'Hiragino Maru Gothic ProN', 'Zen Maru Gothic', 'M PLUS Rounded 1c', 'Noto Sans JP', 'Noto Sans CJK JP', sans-serif",
};

/** 差し色の候補（自由に選べる色に加えて） */
export const ACCENT_PRESETS = ['#b8322a', '#c25a7c', '#27466e', '#3d6b4f', '#9a7b2f', '#6b4c8a', '#2f6f73', '#000000'];

/** #rrggbb として正しいか */
export const isHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);
