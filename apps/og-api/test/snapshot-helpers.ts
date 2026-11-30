import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { parseParams } from '../src/core/params';
import { renderSvg } from '../src/core/render';
import { templateIds } from '../src/core/templates';
import { fonts } from './helpers';

export const SNAP_DIR = new URL('./__snapshots__/', import.meta.url);
export const DIFF_DIR = new URL('./__diff__/', import.meta.url);
export const UPDATE = process.env.UPDATE_SNAPSHOTS === '1';
/** 差分ピクセルの許容率（0.5%） */
export const MAX_DIFF_RATIO = 0.005;

/** テスト専用: 半分の解像度（600 px 幅）で PNG を作る（基準画像の容量を抑えるため） */
export async function renderHalf(q: Record<string, string>, watermark = false): Promise<Buffer> {
  const p = parseParams(q, templateIds());
  const { svg, layout } = await renderSvg(p, fonts, watermark);
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: layout.ctx.canvas.width / 2 }, font: { loadSystemFonts: false } }).render().asPng();
  return Buffer.from(png);
}

export interface CompareResult {
  status: 'match' | 'updated' | 'missing' | 'size' | 'diff';
  ratio: number;
}

/** 基準画像と比較する。基準が無ければ失敗（更新は npm run test:update のみ） */
export function compareSnapshot(name: string, actual: Buffer): CompareResult {
  const file = new URL(`${name}.png`, SNAP_DIR);
  if (UPDATE) {
    mkdirSync(SNAP_DIR, { recursive: true });
    writeFileSync(file, actual);
    return { status: 'updated', ratio: 0 };
  }
  const dump = (diff?: PNG) => {
    mkdirSync(DIFF_DIR, { recursive: true });
    writeFileSync(new URL(`${name}.actual.png`, DIFF_DIR), actual);
    if (diff) writeFileSync(new URL(`${name}.diff.png`, DIFF_DIR), PNG.sync.write(diff));
  };
  if (!existsSync(file)) {
    dump();
    return { status: 'missing', ratio: 1 };
  }
  const a = PNG.sync.read(actual);
  const e = PNG.sync.read(readFileSync(file));
  if (a.width !== e.width || a.height !== e.height) {
    dump();
    return { status: 'size', ratio: 1 };
  }
  const diff = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, e.data, diff.data, a.width, a.height, { threshold: 0.1 });
  const ratio = n / (a.width * a.height);
  if (ratio > MAX_DIFF_RATIO) {
    dump(diff);
    return { status: 'diff', ratio };
  }
  return { status: 'match', ratio };
}
