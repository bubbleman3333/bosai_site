import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { FontRegistry, type FontFaceData, type FontKey } from '../core/fonts';

const require = createRequire(import.meta.url);

/** 同梱するフォント（fontsource の japanese サブセット woff。ASCII も収録されている） */
export const FONT_FILES: Array<{ key: FontKey; weight: number; pkg: string; file: string }> = [
  { key: 'sans', weight: 400, pkg: '@fontsource/noto-sans-jp', file: 'noto-sans-jp-japanese-400-normal.woff' },
  { key: 'sans', weight: 700, pkg: '@fontsource/noto-sans-jp', file: 'noto-sans-jp-japanese-700-normal.woff' },
  { key: 'sans', weight: 900, pkg: '@fontsource/noto-sans-jp', file: 'noto-sans-jp-japanese-900-normal.woff' },
  { key: 'serif', weight: 400, pkg: '@fontsource/noto-serif-jp', file: 'noto-serif-jp-japanese-400-normal.woff' },
  { key: 'serif', weight: 700, pkg: '@fontsource/noto-serif-jp', file: 'noto-serif-jp-japanese-700-normal.woff' },
  { key: 'rounded', weight: 400, pkg: '@fontsource/m-plus-rounded-1c', file: 'm-plus-rounded-1c-japanese-400-normal.woff' },
  { key: 'rounded', weight: 700, pkg: '@fontsource/m-plus-rounded-1c', file: 'm-plus-rounded-1c-japanese-700-normal.woff' },
  { key: 'mono', weight: 400, pkg: '@fontsource/jetbrains-mono', file: 'jetbrains-mono-latin-400-normal.woff' },
  { key: 'mono', weight: 700, pkg: '@fontsource/jetbrains-mono', file: 'jetbrains-mono-latin-700-normal.woff' },
];

export function fontPath(pkg: string, file: string): string {
  return join(dirname(require.resolve(`${pkg}/package.json`)), 'files', file);
}

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

let cached: FontRegistry | null = null;

/** node_modules から .woff を読み込む（起動時に 1 回） */
export function loadFonts(): FontRegistry {
  if (cached) return cached;
  const faces: FontFaceData[] = FONT_FILES.map((f) => ({
    key: f.key,
    weight: f.weight,
    data: toArrayBuffer(readFileSync(fontPath(f.pkg, f.file))),
  }));
  cached = new FontRegistry(faces);
  return cached;
}
