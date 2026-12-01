import { SIGNS } from '../data/signs';
import type { ShopProfile } from './profile';
import type { TemplateBlock } from './signDoc';

/** 店舗情報から取れる差し込み値 */
export function profileValue(profile: ShopProfile, key: NonNullable<(typeof SIGNS)[number]['vars']>[number]['profileKey']): string {
  if (!key) return '';
  if (key === 'tableCharge') return profile.tableCharge === null ? '' : String(profile.tableCharge);
  return profile[key];
}

/**
 * 掲示物に実際に入れる値。掲示物側で入力した値（空でないもの）が優先、なければ店舗情報。
 */
export function effectiveVars(block: TemplateBlock, profile: ShopProfile): Record<string, string> {
  const sign = SIGNS.find((s) => s.id === block.templateId);
  const out: Record<string, string> = {};
  for (const v of sign?.vars ?? []) {
    const own = block.vars[v.name];
    out[v.name] = own && own.trim() !== '' ? own : profileValue(profile, v.profileKey);
  }
  return out;
}
