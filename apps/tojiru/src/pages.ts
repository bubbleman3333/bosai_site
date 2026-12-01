/** ランディングページごとの初期状態（開くタブ・分け方など） */
import type { CompressLevel, Prefs } from './lib/settings.ts';
import type { SplitMode } from './lib/split.ts';

export type Tab = 'merge' | 'split' | 'images' | 'toimg' | 'stamp' | 'info';

export const TABS: { id: Tab; label: string }[] = [
  { id: 'merge', label: '結合・保存' },
  { id: 'split', label: '分割' },
  { id: 'images', label: '画像→PDF' },
  { id: 'toimg', label: 'PDF→画像' },
  { id: 'stamp', label: '番号・透かし' },
  { id: 'info', label: '情報・軽量化' },
];

export type PageInit = { tab: Tab; split?: SplitMode; numbersOn?: boolean; watermarkOn?: boolean; compress?: CompressLevel; drop: string };

export const PAGE_INIT: Record<string, PageInit> = {
  top: { tab: 'merge', drop: 'PDF や画像をここにドロップ' },
  ketsugou: { tab: 'merge', drop: 'つなげたい PDF をまとめてドロップ' },
  bunkatsu: { tab: 'split', drop: '分けたい PDF をドロップ' },
  'page-sakujo': { tab: 'merge', drop: 'ページを削除したい PDF をドロップ' },
  kaiten: { tab: 'merge', drop: '回転したい PDF をドロップ' },
  narabekae: { tab: 'merge', drop: '並べ替えたい PDF をドロップ' },
  chuushutsu: { tab: 'split', split: 'ranges', drop: 'ページを取り出したい PDF をドロップ' },
  'gazou-pdf': { tab: 'images', drop: 'JPEG・PNG の画像をドロップ' },
  'pdf-gazou': { tab: 'toimg', drop: '画像にしたい PDF をドロップ' },
  'page-bangou': { tab: 'stamp', numbersOn: true, drop: 'ページ番号を入れたい PDF をドロップ' },
  sukashi: { tab: 'stamp', watermarkOn: true, drop: '透かしを入れたい PDF をドロップ' },
  keiryouka: { tab: 'info', compress: 'medium', drop: '軽くしたい PDF をドロップ' },
};

/** ランディングページの用途に合わせる（保存済みの設定より優先） */
export function withLanding(p: Prefs, init: PageInit): Prefs {
  return {
    ...p,
    numbers: init.numbersOn ? { ...p.numbers, on: true } : p.numbers,
    watermark: init.watermarkOn ? { ...p.watermark, on: true } : p.watermark,
    compress: init.compress ?? p.compress,
    splitMode: init.split ?? p.splitMode,
  };
}

/** 保存するときは、ランディングページが変えたまま（利用者が触っていない）値を、保存されていた値に戻す */
export function withoutLanding(p: Prefs, stored: Prefs, init: PageInit): Prefs {
  return {
    ...p,
    numbers: init.numbersOn && p.numbers.on ? { ...p.numbers, on: stored.numbers.on } : p.numbers,
    watermark: init.watermarkOn && p.watermark.on ? { ...p.watermark, on: stored.watermark.on } : p.watermark,
    compress: init.compress && p.compress === init.compress ? stored.compress : p.compress,
    splitMode: init.split && p.splitMode === init.split ? stored.splitMode : p.splitMode,
  };
}

