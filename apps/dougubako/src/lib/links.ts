/** URL の組み立て。ハブ自身（base）と、各アプリの置き場所（appsRoot）はビルド時に決まる */
import { categoryById } from '../data/categories.ts';
import type { Tool } from '../data/tools.ts';

export type LinkCtx = {
  /** ハブのパス（例: /bosai_site/tools/） */
  base: string;
  /** 各アプリが並ぶパス（例: /bosai_site/）。<appsRoot><id>/ が各アプリ */
  appsRoot: string;
};

export const RELEASES_URL = 'https://github.com/bubbleman3333/bosai_site/releases';
export const REPO_TREE_URL = 'https://github.com/bubbleman3333/bosai_site/tree/main/apps';

/** ツールの入口。公開前と、ブラウザで開けないもの（デスクトップ・拡張）はハブ内の紹介へ */
export function toolHref(t: Tool, ctx: LinkCtx): string {
  if (t.kind === 'desktop') return `${ctx.base}desktop/#${t.id}`;
  if (t.status !== 'live') return `${ctx.base}${categoryById(t.categories[0]).path}#${t.id}`;
  return `${ctx.appsRoot}${t.id}/`;
}

export const landingHref = (t: Tool, path: string, ctx: LinkCtx) => `${ctx.appsRoot}${t.id}/${path}`;

/** ブラウザで別サイト（別アプリ）として開くか。ハブ内リンクとの区別に使う */
export const isExternalTool = (t: Tool) => t.kind === 'web' && t.status === 'live';

export type DesktopAsset = { os: 'windows' | 'mac' | 'linux'; label: string; file: string; url: string; note: string };

/** デスクトップアプリの配布ファイル（GitHub Releases のタグ <tag>-v<版>） */
export function desktopAssets(t: Tool, version: string): DesktopAsset[] {
  const d = t.desktop!;
  const dl = (file: string) => `${RELEASES_URL}/download/${d.tag}-v${version}/${file}`;
  const files = {
    windows: `${d.file}-Setup-${version}.exe`,
    mac: `${d.file}-${version}-mac.dmg`,
    linux: `${d.file}-${version}.AppImage`,
  };
  return [
    { os: 'windows', label: 'Windows 版', file: files.windows, url: dl(files.windows), note: 'Windows 10 / 11（64 ビット）・インストーラー' },
    { os: 'mac', label: 'Mac 版', file: files.mac, url: dl(files.mac), note: 'macOS（Apple シリコン・Intel 両対応）' },
    { os: 'linux', label: 'Linux 版', file: files.linux, url: dl(files.linux), note: 'AppImage（x64）' },
  ];
}

export const releaseTagUrl = (t: Tool, version: string) => `${RELEASES_URL}/tag/${t.desktop!.tag}-v${version}`;
/** そのアプリのすべての版（リリース一覧をタグ名で絞り込み） */
export const releaseListUrl = (t: Tool) => `${RELEASES_URL}?q=${encodeURIComponent(t.desktop!.tag)}&expanded=true`;
