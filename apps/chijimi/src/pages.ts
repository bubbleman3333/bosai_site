/**
 * ページごとのアプリの初期状態（用途別ランディングページでどのタブ・プリセット・設定で開くか）。
 * アプリ本体（ブラウザ）が読むので、説明文などの長い文言は置かない。
 */
import type { Settings, TabId } from './lib/settings.ts';

export type PageInit = { id: string; tab?: TabId; preset?: string; patch?: Partial<Settings> };

export const PAGE_INITS: PageInit[] = [
  { id: 'top' },
  { id: 'asshuku', tab: 'compress', patch: { targetOn: false, presetId: '' } },
  { id: 'resize', tab: 'resize' },
  { id: 'jpg-png', tab: 'format', patch: { format: 'png' } },
  { id: 'webp', tab: 'format', patch: { format: 'webp' } },
  { id: 'heic', tab: 'format', patch: { format: 'jpeg', quality: 90 } },
  { id: 'kb200', tab: 'compress', preset: 'kb-200' },
  { id: 'mercari', tab: 'crop', preset: 'mercari' },
  { id: 'shomei', tab: 'crop', preset: 'id-3x4' },
  { id: 'exif', tab: 'more', patch: { meta: 'all' } },
  { id: 'sns', tab: 'resize', preset: 'insta-square' },
  { id: 'blog', tab: 'resize', preset: 'ogp' },
];

export const findPageInit = (id: string | undefined) => PAGE_INITS.find((p) => p.id === id) ?? PAGE_INITS[0];
