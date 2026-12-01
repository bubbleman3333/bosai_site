/**
 * 色見本（和色・JIS 慣用色名・CSS 色名）をひとつの一覧として扱う。名前から HEX を引く・近い色名を探す・色系統で分ける。
 */
import { CSS_COLORS, JIS_FOREIGN } from '../data/named.ts';
import { WAIRO } from '../data/wairo.ts';
import { deltaE, hexToRgb, rgbToOklch, type Rgb } from './color.ts';

export type Collection = 'wairo' | 'jis' | 'css';
export const COLLECTIONS: Collection[] = ['wairo', 'jis', 'css'];
export const COLLECTION_LABEL: Record<Collection, string> = { wairo: '和色（日本の伝統色）', jis: 'JIS 慣用色名', css: 'Web 標準色名（CSS）' };
export const COLLECTION_SOURCE: Record<Collection, string> = {
  wairo: '色名・読み: JIS Z 8102「物体色の色名」の慣用色名と一般的な伝統色名の資料。HEX はマンセル値などから換算した一般的な近似値で、資料により異なります。',
  jis: '色名: JIS Z 8102:2001「物体色の色名」の慣用色名（和名と外来語名）。JIS はマンセル値で定めており、HEX は一般に流通している sRGB の近似値です。',
  css: '色名と値: CSS Color Module Level 4（W3C）の named colors。値は規格で定められています。',
};

export type NamedColor = { id: string; name: string; kana?: string; hex: string; collection: Collection; slug?: string; note?: string };

export const ALL_NAMED: NamedColor[] = [
  ...WAIRO.map((w) => ({ id: `w-${w.slug}`, name: w.name, kana: w.kana, hex: w.hex, collection: 'wairo' as const, slug: w.slug, note: w.note })),
  ...WAIRO.filter((w) => w.jis).map((w) => ({ id: `j-${w.slug}`, name: w.name, kana: w.kana, hex: w.hex, collection: 'jis' as const, slug: w.slug, note: w.note })),
  ...JIS_FOREIGN.map(([name, hex], i) => ({ id: `jf-${i}`, name, hex, collection: 'jis' as const })),
  ...CSS_COLORS.map(([name, hex]) => ({ id: `c-${name}`, name, hex, collection: 'css' as const })),
];

const kataToHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
/** 検索用にそろえる（ひらがな・小文字・空白なし。「色」の有無は問わない） */
export const fold = (s: string) => kataToHira(s.normalize('NFKC').toLowerCase()).replace(/[\s・ー-]/g, '');

/** 名前から HEX（和色の名前・読み、JIS 外来語名、CSS 名）。見つからなければ null */
export function resolveName(input: string): string | null {
  const q = fold(input);
  if (!q) return null;
  const strip = (x: string) => x.replace(/いろ$|色$/, '');
  for (const c of ALL_NAMED) {
    const cands = [c.name, c.kana ?? ''].filter(Boolean).map(fold);
    if (cands.some((x) => x === q || strip(x) === strip(q))) return c.hex;
  }
  return null;
}

/** 近い色名（和色と CSS 名から、ΔE OK の小さい順） */
export function nearestNames(c: Rgb, n = 3, from: Collection[] = ['wairo', 'css']): (NamedColor & { d: number })[] {
  const seen = new Set<string>();
  return ALL_NAMED.filter((x) => from.includes(x.collection))
    .map((x) => ({ ...x, d: deltaE(c, hexToRgb(x.hex)!) }))
    .sort((a, b) => a.d - b.d)
    .filter((x) => {
      const k = `${x.collection}:${x.name}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, n);
}

export type Family = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'neutral';
export const FAMILIES: Family[] = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'neutral'];
export const FAMILY_LABEL: Record<Family, string> = { red: '赤', orange: '橙・茶', yellow: '黄', green: '緑', blue: '青', purple: '紫', pink: '桃', neutral: '白・灰・黒' };

/** 色系統（OKLCH の色相と彩度から自動で分ける） */
export function family(hex: string): Family {
  const o = rgbToOklch(hexToRgb(hex)!);
  if (o.C < 0.035) return 'neutral';
  const h = o.h;
  if (h >= 340) return o.L < 0.5 ? 'red' : 'pink';
  if (h < 35) return o.L > 0.72 ? 'pink' : 'red';
  if (h < 75) return 'orange';
  if (h < 115) return 'yellow';
  if (h < 200) return 'green';
  if (h < 275) return 'blue';
  if (h < 320) return 'purple';
  return o.L < 0.45 ? 'purple' : 'pink';
}

/** 色相環の順に並べるためのキー */
export function hueKey(hex: string): number {
  const o = rgbToOklch(hexToRgb(hex)!);
  return o.C < 0.035 ? 1000 - o.L : (o.h + 330) % 360;
}
