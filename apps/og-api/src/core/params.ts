import { isHex, normalizeHex } from './color';
import { ApiError } from './errors';
import type { FontKey } from './fonts';
import { PALETTE_IDS } from './palettes';
import { graphemeLength, normalizeText } from './typeset/normalize';

export type Theme = 'dark' | 'light';
export type Align = 'left' | 'center';
export type SizeKey = 'og' | 'twitter' | 'square';

export const SIZES: Record<SizeKey, { width: number; height: number }> = {
  og: { width: 1200, height: 630 },
  twitter: { width: 1200, height: 600 },
  square: { width: 1200, height: 1200 },
};

export interface OgParams {
  template: string;
  title: string;
  subtitle?: string;
  site?: string;
  author?: string;
  date?: string;
  tags: string[];
  theme?: Theme;
  accent?: string;
  bg?: string;
  /** 文字色（コントラスト不足なら白/黒に自動補正） */
  fg?: string;
  /** 指定時は bg → bg2 の斜めグラデーション */
  bg2?: string;
  palette?: string;
  font?: FontKey;
  align?: Align;
  size: SizeKey;
  scale: 1 | 2;
  debug: boolean;
  /** LP の組版比較用（デモのみ有効） */
  naive: boolean;
}

/** パラメータ仕様（/api/templates とドキュメントで使う。二重管理しない） */
export const PARAM_SPEC = [
  { name: 'template', required: false, default: 'blog', desc: 'テンプレート ID（/api/templates を参照）' },
  { name: 'title', required: true, max: 200, desc: 'タイトル。1〜200 文字。改行（%0A または \\n）は最大 3 つ' },
  { name: 'subtitle', required: false, max: 120, desc: 'リード文' },
  { name: 'site', required: false, max: 40, desc: 'サイト名' },
  { name: 'author', required: false, max: 40, desc: '著者' },
  { name: 'date', required: false, max: 30, desc: '日付（自由文字列。整形しない）' },
  { name: 'tag', required: false, max: 20, desc: 'タグ。カンマ区切りで最大 3 個（各 20 文字まで）' },
  { name: 'theme', required: false, values: ['dark', 'light'], desc: 'テーマ（既定はテンプレごと）' },
  { name: 'accent', required: false, desc: 'アクセント色。# 無しの 3/6 桁 hex（例 39ff14）' },
  { name: 'bg', required: false, desc: '背景色の上書き（# 無し hex。対応テンプレのみ）' },
  { name: 'bg2', required: false, desc: '指定すると bg → bg2 の斜めグラデーション（bg 対応テンプレのみ）' },
  { name: 'fg', required: false, desc: '文字色（# 無し hex）。背景とのコントラストが 3:1 未満なら白/黒に自動補正し X-OG-Adjusted: fg を返す' },
  { name: 'palette', required: false, values: PALETTE_IDS, desc: '和色パレット。bg / fg / accent を一括指定（個別指定が優先）' },
  { name: 'font', required: false, values: ['sans', 'serif', 'rounded'], desc: 'フォント' },
  { name: 'align', required: false, values: ['left', 'center'], desc: '文字揃え' },
  { name: 'size', required: false, default: 'og', values: ['og', 'twitter', 'square'], desc: 'og=1200×630 / twitter=1200×600 / square=1200×1200' },
  { name: 'scale', required: false, default: '1', values: ['1', '2'], desc: '2 で 2 倍解像度（Hobby 以上）' },
  { name: 'key', required: false, desc: 'API キー（Authorization: Bearer でも可）。無しはデモ扱い' },
  { name: 'debug', required: false, values: ['1'], desc: '1 で PNG の代わりに組版結果 JSON を返す（カウント対象外）' },
  { name: 'exp', required: false, desc: '有効期限（UNIX 秒）。署名付き URL のときだけ有効' },
  { name: 'sig', required: false, desc: '署名（HMAC-SHA256 の base64url 先頭 32 文字）。docs の「署名付き URL」を参照' },
] as const;

const LIMITS: Record<string, number> = { title: 200, subtitle: 120, site: 40, author: 40, date: 30 };
const MAX_NEWLINES = 3;
const MAX_TAGS = 3;
const MAX_TAG_LEN = 20;

// 改行以外の制御文字
const CONTROL_RE = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/g;

/** パラメータ文字列の正規化（NFC・制御文字除去・連続空白を 1 つに）。title/subtitle は改行を残す */
export function normalizeParam(v: string, keepNewlines = false): string {
  let s = v.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\\n/g, '\n').replace(CONTROL_RE, '');
  s = s.replace(/[ \t 　 - ]+/g, ' ');
  if (keepNewlines) {
    s = s.split('\n').map((l) => l.trim()).join('\n').replace(/\n{2,}/g, '\n');
  } else {
    s = s.replace(/\s*\n\s*/g, ' ');
  }
  return s.trim();
}

type Query = Record<string, string | undefined>;

function enumParam<T extends string>(q: Query, name: string, values: readonly T[]): T | undefined {
  const v = q[name];
  if (v === undefined || v === '') return undefined;
  const s = v.trim().toLowerCase();
  if (!(values as readonly string[]).includes(s)) {
    throw new ApiError('invalid_param', `${name} は ${values.join(' / ')} のいずれかを指定してください。`, name);
  }
  return s as T;
}

function colorParam(q: Query, name: string): string | undefined {
  const v = q[name];
  if (v === undefined || v === '') return undefined;
  const s = v.trim().replace(/^#/, '');
  if (!isHex(s)) throw new ApiError('invalid_param', `${name} は # 無しの 3 桁または 6 桁の16進数で指定してください（例: 39ff14）。`, name);
  return normalizeHex(s);
}

function textParam(q: Query, name: string, keepNewlines = false): string | undefined {
  const v = q[name];
  if (v === undefined) return undefined;
  const s = normalizeParam(v, keepNewlines);
  if (s === '') return undefined;
  const max = LIMITS[name];
  if (max && graphemeLength(s) > max) {
    throw new ApiError('param_too_long', `${name} は ${max} 文字以内で指定してください。`, name);
  }
  return s;
}

/**
 * HTML からコピーした URL は `&amp;` のまま届くことがある（パラメータ名が `amp;title` になる）。
 * `amp;` を外して扱う（同名が既にあれば元の方を優先）。
 */
export function fixAmpKeys(q: Query): Query {
  const out: Query = {};
  for (const [k, v] of Object.entries(q)) if (!k.startsWith('amp;')) out[k] = v;
  for (const [k, v] of Object.entries(q)) {
    if (!k.startsWith('amp;')) continue;
    const name = k.replace(/^(amp;)+/, '');
    if (name && out[name] === undefined) out[name] = v;
  }
  return out;
}

/**
 * クエリを検証・正規化する。templateIds は存在するテンプレ ID の一覧。
 */
export function parseParams(raw: Query, templateIds: string[]): OgParams {
  const q = fixAmpKeys(raw);
  const template = (q.template ?? '').trim().toLowerCase() || 'blog';
  if (!templateIds.includes(template)) {
    throw new ApiError('unknown_template', `template "${template}" はありません。使えるテンプレ: ${templateIds.join(', ')}`, 'template');
  }
  const title = textParam(q, 'title', true);
  // 絵文字だけ・制御文字だけなど、描画できる文字が残らない場合も「無い」扱い
  if (!title || normalizeText(title) === '') throw new ApiError('title_required', 'title は必須です。', 'title');
  if ((title.match(/\n/g) ?? []).length > MAX_NEWLINES) {
    throw new ApiError('invalid_param', `title の改行は ${MAX_NEWLINES} つまでです。`, 'title');
  }

  let tags: string[] = [];
  if (q.tag !== undefined) {
    tags = normalizeParam(q.tag)
      .split(/[,、，]/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tags.length > MAX_TAGS) throw new ApiError('invalid_param', `tag は最大 ${MAX_TAGS} 個です。`, 'tag');
    if (tags.some((t) => graphemeLength(t) > MAX_TAG_LEN)) {
      throw new ApiError('param_too_long', `tag は 1 つあたり ${MAX_TAG_LEN} 文字以内で指定してください。`, 'tag');
    }
  }

  const scaleRaw = (q.scale ?? '').trim();
  if (scaleRaw !== '' && scaleRaw !== '1' && scaleRaw !== '2') {
    throw new ApiError('invalid_param', 'scale は 1 または 2 を指定してください。', 'scale');
  }

  return {
    template,
    title,
    subtitle: textParam(q, 'subtitle', true),
    site: textParam(q, 'site'),
    author: textParam(q, 'author'),
    date: textParam(q, 'date'),
    tags,
    theme: enumParam(q, 'theme', ['dark', 'light'] as const),
    accent: colorParam(q, 'accent'),
    bg: colorParam(q, 'bg'),
    fg: colorParam(q, 'fg'),
    bg2: colorParam(q, 'bg2'),
    palette: enumParam(q, 'palette', PALETTE_IDS),
    font: enumParam(q, 'font', ['sans', 'serif', 'rounded'] as const),
    align: enumParam(q, 'align', ['left', 'center'] as const),
    size: enumParam(q, 'size', ['og', 'twitter', 'square'] as const) ?? 'og',
    scale: scaleRaw === '2' ? 2 : 1,
    debug: q.debug !== undefined && q.debug !== '0' && q.debug !== 'false',
    naive: q._naive === '1',
  };
}

/** キャッシュキーの元になる正規化文字列（名前順） */
export function canonicalString(p: OgParams, extra: Record<string, string | number | boolean>): string {
  const entries: Array<[string, string]> = [];
  const add = (k: string, v: unknown) => {
    if (v === undefined || v === null || v === '' || v === false) return;
    entries.push([k, Array.isArray(v) ? v.join(',') : String(v)]);
  };
  add('template', p.template);
  add('title', p.title);
  add('subtitle', p.subtitle);
  add('site', p.site);
  add('author', p.author);
  add('date', p.date);
  add('tag', p.tags.length ? p.tags : undefined);
  add('theme', p.theme);
  add('accent', p.accent);
  add('bg', p.bg);
  add('fg', p.fg);
  add('bg2', p.bg2);
  add('palette', p.palette);
  add('font', p.font);
  add('align', p.align);
  add('size', p.size);
  add('scale', p.scale);
  add('_naive', p.naive);
  for (const [k, v] of Object.entries(extra)) add(`~${k}`, v);
  entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return entries.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
}

export async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** キャッシュキー = 正規化パラメータ＋テンプレバージョン＋透かし有無の SHA-256（key 自体は含めない） */
export function cacheKey(p: OgParams, templateVersion: number, watermark: boolean): Promise<string> {
  return sha256Hex(canonicalString(p, { v: templateVersion, wm: watermark }));
}

/** クエリ文字列の上限（バイト） */
export const MAX_QUERY_BYTES = 8192;

/**
 * 生のクエリ文字列を検査する（長さと % エンコード）。
 * Hono は壊れた % エンコードをそのまま文字列として渡すため、ここで 400 にする。
 */
export function checkRawQuery(url: string): void {
  const i = url.indexOf('?');
  if (i < 0) return;
  const raw = url.slice(i + 1).split('#')[0];
  if (raw.length > MAX_QUERY_BYTES) {
    throw new ApiError('uri_too_long', `クエリ文字列が長すぎます（${MAX_QUERY_BYTES} バイトまで）。`);
  }
  for (const part of raw.split('&')) {
    try {
      decodeURIComponent(part.replace(/\+/g, ' '));
    } catch {
      const name = part.split('=')[0];
      let shown = name;
      try {
        shown = decodeURIComponent(name);
      } catch {}
      throw new ApiError('invalid_param', 'クエリの % エンコードが正しくありません（UTF-8 でエンコードしてください）。', shown || undefined);
    }
  }
}
