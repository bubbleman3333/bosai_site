import { SIGNS, type SignKind } from '../data/signs';
import { FOREIGN_LANGS, isLang, LANGS, type Lang } from '../i18n/langs';
import type { Orientation, Paper } from './paper';
import { isObj, str } from './menu';

export const MAX_BLOCKS = 4;
export const MAX_SIGN_DOCS = 30;
export const MAX_SIGN_LANGS = 5; // 日本語に加えて表示できる言語数
export const CUSTOM_MAX = 80;
const KINDS: SignKind[] = ['prohibit', 'caution', 'info', 'ok'];

export interface TemplateBlock {
  type: 'template';
  templateId: string;
  vars: Record<string, string>;
  wifiQr?: boolean; // wifi テンプレートで接続用 QR を入れる
}

/** 自由記入。翻訳しない。入力された言語だけを表示する */
export interface CustomBlock {
  type: 'custom';
  kind: SignKind;
  text: Partial<Record<Lang, string>>;
}

export type SignBlock = TemplateBlock | CustomBlock;

export interface SignDoc {
  id: string;
  name: string; // 保存一覧での表示名（任意）
  blocks: SignBlock[];
  langs: Lang[]; // 日本語以外で表示する言語
  paper: Paper;
  orientation: Orientation;
  showShopName: boolean;
}

let seq = 0;
export function newId(): string {
  seq += 1;
  return `s${Date.now().toString(36)}${seq.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

export function templateBlock(templateId: string, vars: Record<string, string> = {}): TemplateBlock {
  return { type: 'template', templateId, vars };
}

export function defaultSignDoc(templateId = 'no-shoes'): SignDoc {
  return {
    id: newId(),
    name: '',
    blocks: [templateBlock(templateId)],
    langs: [...FOREIGN_LANGS],
    paper: 'A4',
    orientation: 'portrait',
    showShopName: false,
  };
}

function normalizeVars(v: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isObj(v)) return out;
  for (const [k, val] of Object.entries(v)) {
    if (/^\w{1,20}$/.test(k) && typeof val === 'string') out[k] = Array.from(val).slice(0, 40).join('');
  }
  return out;
}

function normalizeBlock(v: unknown): SignBlock | null {
  if (!isObj(v)) return null;
  if (v.type === 'template') {
    if (typeof v.templateId !== 'string' || !SIGNS.some((s) => s.id === v.templateId)) return null;
    const b = templateBlock(v.templateId, normalizeVars(v.vars));
    if (v.templateId === 'wifi' && v.wifiQr === true) b.wifiQr = true;
    return b;
  }
  if (v.type === 'custom') {
    const text: Partial<Record<Lang, string>> = {};
    if (isObj(v.text)) {
      for (const l of LANGS) {
        const s = str(v.text[l], CUSTOM_MAX);
        if (s) text[l] = s;
      }
    }
    if (!text.ja) return null; // 日本語は必須
    return { type: 'custom', kind: KINDS.includes(v.kind as SignKind) ? (v.kind as SignKind) : 'info', text };
  }
  return null;
}

/** 保存データの掲示物を整える。ブロックが 1 つも残らなければ null */
export function normalizeSignDoc(input: unknown): SignDoc | null {
  if (!isObj(input) || !Array.isArray(input.blocks)) return null;
  const blocks = input.blocks.map(normalizeBlock).filter((b): b is SignBlock => b !== null).slice(0, MAX_BLOCKS);
  if (blocks.length === 0) return null;
  const langs = Array.isArray(input.langs)
    ? LANGS.filter((l) => l !== 'ja' && (input.langs as unknown[]).some((x) => isLang(x) && x === l)).slice(0, MAX_SIGN_LANGS)
    : [...FOREIGN_LANGS];
  return {
    id: typeof input.id === 'string' && /^[\w-]{1,40}$/.test(input.id) ? input.id : newId(),
    name: str(input.name, 40),
    blocks,
    langs,
    paper: input.paper === 'A5' ? 'A5' : 'A4',
    orientation: input.orientation === 'landscape' ? 'landscape' : 'portrait',
    showShopName: input.showShopName === true,
  };
}
