/**
 * 記事の中の特別なリンク（tool: と article:）の解決。
 * - `tool:sanyo/shohizei/` → `<アプリのルート>sanyo/shohizei/`（例: /bosai_site/sanyo/shohizei/）
 * - `tool:tools/desktop/` → ツールの入口（apps/dougubako、/bosai_site/tools/desktop/）
 * - `article:slug` → このサイトの記事
 */
import { TOOLS, toolById } from '../data/tools.ts';

export type ToolRef = { app: string; path: string };

export function parseToolRef(ref: string): ToolRef | null {
  const m = ref.trim().match(/^([a-z0-9-]+)\/((?:[a-z0-9][a-z0-9-]*\/)*)$/);
  return m ? { app: m[1], path: m[2] } : null;
}

/** ツールのページが実在するか（データ上で） */
export function toolRefExists(ref: string): boolean {
  const r = parseToolRef(ref);
  if (!r) return false;
  const t = toolById(r.app);
  if (!t) return false;
  return r.path === '' || t.pages.some((p) => p.path === r.path);
}

export function toolHref(ref: string, appsRoot: string): string {
  const r = parseToolRef(ref);
  if (!r) throw new Error(`tool: の書式が不正です: ${ref}`);
  return `${appsRoot}${r.app}/${r.path}`;
}

/** カードなどに出すツール名（例: 「Sanyo — 消費税の計算」） */
export function toolLabel(ref: string): { name: string; page: string } {
  const r = parseToolRef(ref);
  const t = r ? toolById(r.app) : undefined;
  if (!r || !t) return { name: ref, page: '' };
  const page = r.path ? (t.pages.find((p) => p.path === r.path)?.name ?? '') : t.label;
  return { name: t.name, page };
}

export const ALL_TOOL_IDS = TOOLS.map((t) => t.id);
