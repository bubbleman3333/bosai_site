/**
 * サイト設定の一元化。名称を差し替えるときはここだけ変える。
 * 値は環境変数（VITE_*）から。Node（vite.config / スクリプト）からも読めるよう import.meta.env が無くても動く。
 */
type Env = Record<string, string | undefined>;
const env: Env = ((import.meta as unknown as { env?: Env }).env ?? {}) as Env;
export const SITE_NAME = '推し活いきもの診断';
export const SITE_CATCH = 'あなたの推し方、いきものに例えると？';
export const HASHTAG = '推し活いきもの診断';
export const SITE_META = '12 問・約 1 分・全 12 タイプ';

export const DEFAULT_SITE_URL = 'https://example.com';
export const PLACEHOLDER_OPERATOR = '【運営者名】';
export const PLACEHOLDER_CONTACT = '【お問い合わせ先】';

export interface SiteConfig {
  operatorName: string;
  contactUrl: string;
  gaId?: string;
  plausibleDomain?: string;
  adsenseClient?: string;
  adsenseSlotTop?: string;
  adsenseSlotResult?: string;
  amazonTag?: string;
  rakutenAffId?: string;
}

/** 環境変数の連想配列からサイト設定を作る（テスト・Node 用） */
export function siteConfigFrom(e: Env): SiteConfig {
  const g = (k: string) => (e[k] && e[k]!.trim() ? e[k]!.trim() : undefined);
  return {
    operatorName: g('VITE_OPERATOR_NAME') ?? PLACEHOLDER_OPERATOR,
    contactUrl: g('VITE_CONTACT_URL') ?? PLACEHOLDER_CONTACT,
    gaId: g('VITE_GA_ID'),
    plausibleDomain: g('VITE_PLAUSIBLE_DOMAIN'),
    adsenseClient: g('VITE_ADSENSE_CLIENT'),
    adsenseSlotTop: g('VITE_ADSENSE_SLOT_TOP'),
    adsenseSlotResult: g('VITE_ADSENSE_SLOT_RESULT'),
    amazonTag: g('VITE_AMAZON_TAG'),
    rakutenAffId: g('VITE_RAKUTEN_AFF_ID'),
  };
}

export const SITE: SiteConfig = siteConfigFrom(env);

/** 仮の文字が残っているか（規約ページの注意書き・ビルド時の警告に使う） */
export function hasPlaceholders(c: SiteConfig = SITE): boolean {
  return c.operatorName === PLACEHOLDER_OPERATOR || c.contactUrl === PLACEHOLDER_CONTACT;
}

/** 名称として使ってはいけない語（既存の他診断名・登録商標）。テストで画面・メタに無いことを確かめる */
export const FORBIDDEN_TERMS = ['推し活タイプ診断', '動物占い', '動物キャラ診断'];
