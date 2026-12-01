/** 画面の状態の型と、状態から作るもの（出力のページの並び・名前など） */
import { baseName } from './lib/filename.ts';
import type { OutPage, PageInfo } from './engine/types.ts';

export type SrcFile = {
  id: string;
  name: string;
  blob: Blob;
  size: number;
  kind: 'pdf' | 'image';
  color: number;
  status: 'loading' | 'ready' | 'locked' | 'error';
  error?: string;
  pageCount: number;
  /** PDF: ページの大きさ（pt）と元の回転。画像: 1 つだけ（px） */
  pages: PageInfo[];
  /** 暗号化された PDF（表示のみ。pdf-lib では組み立てられない） */
  encrypted?: boolean;
  /** パスワードを入れて開いた */
  unlocked?: boolean;
  mime?: 'image/jpeg' | 'image/png';
  url?: string;
  meta?: { title: string; author: string; subject: string; keywords: string };
  outline?: { title: string; index: number }[];
};

export type PageItem = { uid: string; src: string; index: number; rot: number; blank?: { w: number; h: number } };

let counter = 0;
export const uid = (p = 'p') => `${p}${Date.now().toString(36)}${(counter++).toString(36)}`;

export const COLORS = 8;

/** 見た目の幅・高さ（回転を反映） */
export function visualDims(item: PageItem, files: Map<string, SrcFile>): { w: number; h: number } {
  if (item.blank) return item.rot % 180 ? { w: item.blank.h, h: item.blank.w } : { w: item.blank.w, h: item.blank.h };
  const f = files.get(item.src);
  const info = f?.pages[item.index] ?? { w: 595, h: 842, rot: 0 };
  const r = (info.rot + item.rot) % 180;
  return r ? { w: info.h, h: info.w } : { w: info.w, h: info.h };
}

export function toOutPages(items: PageItem[], files: Map<string, SrcFile>): OutPage[] {
  return items.map((it) => {
    if (it.blank) return { kind: 'blank', w: it.blank.w, h: it.blank.h, rot: it.rot };
    const f = files.get(it.src)!;
    if (f.kind === 'image') return { kind: 'image', src: it.src, rot: it.rot };
    return { kind: 'pdf', src: it.src, index: it.index, rot: it.rot };
  });
}

/** 出力のファイル名（拡張子なし）の既定値 */
export function defaultBase(items: PageItem[], files: Map<string, SrcFile>): string {
  const ids: string[] = [];
  for (const it of items) if (it.src && !ids.includes(it.src)) ids.push(it.src);
  if (ids.length === 0) return 'document';
  const first = baseName(files.get(ids[0])?.name ?? 'document');
  if (ids.length === 1) return first;
  return `${first}_ほか${ids.length - 1}件`;
}

/** 保存に含められないページ（パスワード付き PDF） */
export const lockedItems = (items: PageItem[], files: Map<string, SrcFile>) => items.filter((it) => !it.blank && files.get(it.src)?.encrypted);
