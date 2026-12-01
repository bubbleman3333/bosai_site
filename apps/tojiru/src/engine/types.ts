/** 画面 ↔ 処理エンジン（Worker）でやりとりする型 */
import type { ImageLayout } from '../lib/paper.ts';
import type { NumberSettings } from '../lib/settings.ts';

export type Source = { id: string; blob: Blob; kind: 'pdf' | 'image'; mime?: 'image/jpeg' | 'image/png'; w?: number; h?: number };

export type OutPage =
  | { kind: 'pdf'; src: string; index: number; rot: number }
  | { kind: 'blank'; w: number; h: number; rot: number }
  | { kind: 'image'; src: string; rot: number };

export type MetaOut = { strip: boolean; title: string; author: string; subject: string; keywords: string };

export type Finish = {
  numbers?: NumberSettings;
  /** 透かし（画面側で日本語も描いた PNG。w,h は 1 つ分の大きさ pt） */
  watermark?: { png: Uint8Array; w: number; h: number; opacity: number; angle: number; tile: boolean };
  meta: MetaOut;
  compress?: { quality: number; maxSide: number };
};

export type BuildJob = { parts: { name: string; pages: OutPage[] }[]; layout: ImageLayout; finish: Finish; sources: Source[] };

export type CompressStats = { images: number; recompressed: number; before: number; after: number };
export type BuiltPart = { name: string; bytes: Uint8Array; pageCount: number };
export type BuildResult = { parts: BuiltPart[]; stats?: CompressStats };

export type PageInfo = { w: number; h: number; rot: number };
export type Inspect =
  | { ok: true; encrypted: false; pageCount: number; pages: PageInfo[]; meta: { title: string; author: string; subject: string; keywords: string } }
  | { ok: true; encrypted: true }
  | { ok: false; error: string };

export type Progress = { done: number; total: number; label: string };
