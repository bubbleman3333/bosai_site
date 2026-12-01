/**
 * パレットの書き出し（CSS 変数・Tailwind 設定・SCSS 変数・JSON）。
 */
import { tailwindScale } from './harmony.ts';
import { hexToRgb } from './color.ts';

export type ExportFormat = 'css' | 'tailwind' | 'tailwind4' | 'scss' | 'json';
export const EXPORT_FORMATS: ExportFormat[] = ['css', 'tailwind', 'tailwind4', 'scss', 'json'];
export const EXPORT_LABEL: Record<ExportFormat, string> = {
  css: 'CSS 変数',
  tailwind: 'Tailwind（v3 の設定）',
  tailwind4: 'Tailwind（v4 の @theme）',
  scss: 'SCSS 変数',
  json: 'JSON',
};

export type Source = 'palette' | 'scale';

/** 変数名に使える形（英小文字・数字・ハイフン）。空なら既定 */
export function slug(name: string, fallback = 'color'): string {
  const s = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s && /^[a-z]/.test(s) ? s : s ? `${fallback}-${s}` : fallback;
}

/** 書き出す色の一覧 [キー, HEX]。パレットは 1, 2, 3…、スケールは 50〜950 */
export function entries(source: Source, colors: string[], base: string): [string, string][] {
  if (source === 'scale') {
    const rgb = hexToRgb(base);
    return rgb ? tailwindScale(rgb).map((s) => [String(s.step), s.hex]) : [];
  }
  return colors.map((c, i) => [String(i + 1), c]);
}

export function exportCode(fmt: ExportFormat, name: string, list: [string, string][]): string {
  const n = slug(name);
  switch (fmt) {
    case 'css':
      return `:root {\n${list.map(([k, v]) => `  --${n}-${k}: ${v};`).join('\n')}\n}\n`;
    case 'scss':
      return `${list.map(([k, v]) => `$${n}-${k}: ${v};`).join('\n')}\n\n$${n}: (\n${list.map(([k, v]) => `  '${k}': ${v},`).join('\n')}\n);\n`;
    case 'tailwind':
      return `// tailwind.config.js\nmodule.exports = {\n  theme: {\n    extend: {\n      colors: {\n        '${n}': {\n${list.map(([k, v]) => `          ${/^\d+$/.test(k) ? k : `'${k}'`}: '${v}',`).join('\n')}\n        },\n      },\n    },\n  },\n};\n`;
    case 'tailwind4':
      return `/* app.css（Tailwind CSS v4） */\n@theme {\n${list.map(([k, v]) => `  --color-${n}-${k}: ${v};`).join('\n')}\n}\n`;
    case 'json':
      return `${JSON.stringify({ [n]: Object.fromEntries(list) }, null, 2)}\n`;
  }
}

export const EXPORT_FILE: Record<ExportFormat, string> = { css: 'palette.css', tailwind: 'tailwind.config.js', tailwind4: 'theme.css', scss: '_palette.scss', json: 'palette.json' };
