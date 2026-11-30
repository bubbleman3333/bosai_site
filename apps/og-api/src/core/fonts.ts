import opentype, { type Font } from 'opentype.js';
import { Measurer } from './typeset/measure';

export type FontKey = 'sans' | 'serif' | 'rounded' | 'mono';

export const FAMILIES: Record<FontKey, string> = {
  sans: 'Noto Sans JP',
  serif: 'Noto Serif JP',
  rounded: 'M PLUS Rounded 1c',
  mono: 'JetBrains Mono',
};

/** 各フォントの代替チェーン（最初に字形を持つものを使う。satori の fontFamily と同順） */
export const CHAINS: Record<FontKey, FontKey[]> = {
  sans: ['sans'],
  serif: ['serif', 'sans'],
  rounded: ['rounded', 'sans'],
  mono: ['mono', 'sans'],
};

export interface FontFaceData {
  key: FontKey;
  weight: number;
  data: ArrayBuffer;
}

/** satori に渡す形式 */
export interface SatoriFont {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 700 | 900;
  style: 'normal';
}

/**
 * フォントの保持と計測器の生成。Node 非依存（ArrayBuffer は外から注入する）。
 */
export class FontRegistry {
  private parsed = new Map<string, Font>();
  private measurers = new Map<string, Measurer>();
  readonly satoriFonts: SatoriFont[];

  constructor(private readonly faces: FontFaceData[]) {
    this.satoriFonts = faces.map((f) => ({
      name: FAMILIES[f.key],
      data: f.data,
      weight: f.weight as 400 | 700 | 900,
      style: 'normal',
    }));
  }

  private nearest(key: FontKey, weight: number): FontFaceData | undefined {
    const cands = this.faces.filter((f) => f.key === key);
    if (!cands.length) return undefined;
    return cands.reduce((a, b) => (Math.abs(b.weight - weight) < Math.abs(a.weight - weight) ? b : a));
  }

  /** 実際に使われるウェイト（そのファミリで最も近いもの） */
  resolvedWeight(key: FontKey, weight: number): number {
    return this.nearest(key, weight)?.weight ?? weight;
  }

  private font(face: FontFaceData): Font {
    const id = `${face.key}:${face.weight}`;
    let f = this.parsed.get(id);
    if (!f) {
      f = opentype.parse(face.data);
      this.parsed.set(id, f);
    }
    return f;
  }

  measurer(key: FontKey, weight: number): Measurer {
    const id = `${key}:${weight}`;
    let m = this.measurers.get(id);
    if (!m) {
      const fonts = CHAINS[key]
        .map((k) => this.nearest(k, weight))
        .filter((f): f is FontFaceData => !!f)
        .map((f) => this.font(f));
      m = new Measurer(fonts);
      this.measurers.set(id, m);
    }
    return m;
  }

  /** CSS の font-family 文字列 */
  cssFamily(key: FontKey): string {
    return CHAINS[key].map((k) => FAMILIES[k]).join(', ');
  }
}
