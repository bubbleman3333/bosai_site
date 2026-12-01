/**
 * ページごとのアプリの初期状態（用途別ランディングページでどのタブ・プリセット・目標を開くか）。
 * アプリ本体（ブラウザ）が読むので、ここには説明文などの長い文言を置かない。
 */

import type { TabId } from './lib/storage.ts';
import type { Target } from './lib/target.ts';

export type PageInit = { id: string; tab?: TabId; preset?: string; target?: Target; genkou?: boolean };

export const PAGE_INITS: PageInit[] = [
  { id: 'top' },
  { id: 'x', tab: 'target', preset: 'x' },
  { id: 'genkou', tab: 'genkou' },
  { id: 'es', tab: 'target', preset: 'es-400', target: { mode: 'max', a: 400 } },
  { id: 'report', tab: 'check', target: { mode: 'range', a: 1600, b: 2000 } },
  { id: 'instagram', tab: 'target', preset: 'instagram-caption' },
  { id: 'youtube', tab: 'target', preset: 'youtube-title' },
  { id: 'meta', tab: 'target', preset: 'meta-desc' },
  { id: 'check', tab: 'check' },
  { id: 'byte', tab: 'count' },
];

export const findPageInit = (id: string | undefined) => PAGE_INITS.find((p) => p.id === id) ?? PAGE_INITS[0];
