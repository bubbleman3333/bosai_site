import { URL_OK_MAX, URL_WARN_MAX } from '../config';
import { buildShareUrl, classifyUrlLength, type UrlLengthClass } from './shareUrl';
import { splitMenu } from './split';
import type { PartInfo } from './codec';
import type { Menu } from './menu';

export interface QrPart {
  url: string;
  part: PartInfo | null;
  label: string; // 「1/3 料理」など。単独なら空
  level: 'M' | 'L'; // 誤り訂正レベル（長い URL は L にして細かくなりすぎないようにする）
  cls: UrlLengthClass;
  menu: Menu;
}

export type QrPlan =
  | { ok: true; parts: QrPart[] }
  | { ok: false; reason: 'too-long'; length: number }
  | { ok: false; reason: 'too-many-parts'; partCount: number }
  | { ok: false; reason: 'item-too-long'; itemIndex: number; length: number };

function toPart(menu: Menu, url: string, part: PartInfo | null, firstCategory: string): QrPart {
  const cls = classifyUrlLength(url.length);
  const label = part ? `${part.index}/${part.count}${firstCategory ? ` ${firstCategory}` : ''}` : '';
  return { url, part, label, level: cls === 'ok' ? 'M' : 'L', cls, menu };
}

/**
 * QR の出し方を決める。
 * - 既定（single=false）: 1 枚 1,200 字以内を目標に自動分割（最大 MAX_PARTS 枚）
 * - single=true: 第1弾と同じく 1 つの QR（2,000 字まで。超えたら too-long）
 */
export function planQr(menu: Menu, baseUrl: string, single: boolean): QrPlan {
  if (single) {
    const url = buildShareUrl(menu, baseUrl);
    if (url.length > URL_WARN_MAX) return { ok: false, reason: 'too-long', length: url.length };
    return { ok: true, parts: [toPart(menu, url, null, '')] };
  }
  const r = splitMenu(menu, baseUrl, URL_OK_MAX);
  if (!r.ok) return r;
  return { ok: true, parts: r.parts.map((p) => toPart(p.menu, p.url, p.part, p.firstCategory)) };
}
