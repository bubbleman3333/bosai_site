import { AFFILIATE_OVERRIDES } from '../data/affiliate';

export interface AffiliateConfig {
  amazonTag?: string;
  rakutenAffId?: string;
}

export interface AffiliateLink {
  provider: 'amazon' | 'rakuten';
  href: string;
}

/**
 * カテゴリ名からアフィリエイトリンクを作る。設定が無ければ空配列（画面はプレースホルダを出す）。
 * URL の形式は公開前に各社の管理画面で確認すること（DEPLOY.md）。
 */
export function affiliateLinks(
  item: string,
  cfg: AffiliateConfig,
  overrides: Record<string, { amazon?: string; rakuten?: string }> = AFFILIATE_OVERRIDES,
): AffiliateLink[] {
  const o = overrides[item] ?? {};
  const out: AffiliateLink[] = [];
  if (cfg.amazonTag) {
    out.push({
      provider: 'amazon',
      href: o.amazon ?? `https://www.amazon.co.jp/s?k=${encodeURIComponent(item)}&tag=${encodeURIComponent(cfg.amazonTag)}`,
    });
  }
  if (cfg.rakutenAffId) {
    const search = `https://search.rakuten.co.jp/search/mall/${encodeURIComponent(item)}/`;
    out.push({
      provider: 'rakuten',
      href:
        o.rakuten ??
        `https://hb.afl.rakuten.co.jp/hgc/${encodeURIComponent(cfg.rakutenAffId)}/?pc=${encodeURIComponent(search)}&m=${encodeURIComponent(search)}`,
    });
  }
  return out;
}
