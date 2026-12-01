/**
 * 公的な情報の出典（画面・説明・印刷に出す）。リストの量や時期はこれらの記載にもとづく目安で、
 * 最新の情報・細かい条件は出典先とお住まいの自治体で確認する。
 */
import type { Source } from '../core/types.ts';

export const SRC = {
  kanteiBichiku: { label: '首相官邸「災害に対するご家庭での備え」（食料・飲料水は最低 3 日分、大規模災害に備えて 1 週間分が望ましい）', url: 'https://www.kantei.go.jp/jp/headline/bousai/sonae.html' },
  govFoodStock: { label: '政府広報オンライン「何をどれだけ? 食べながら備える食品の家庭備蓄」', url: 'https://www.gov-online.go.jp/article/202607/radio-3664.html' },
  maffStock: { label: '農林水産省「災害時に備えた食品ストックガイド」（水は 1 人 1 日 3 リットル程度が目安＝飲料水と調理用水）', url: 'https://www.maff.go.jp/j/zyukyu/foodstock/' },
  bousaiToilet: { label: '内閣府 防災情報「ぼうさい」トイレの備蓄（成人の 1 日の排泄は約 5 回。1 週間分＝1 人 35 回分が目安）', url: 'https://www.bousai.go.jp/kohou/kouhoubousai/r06/111/news_08.html' },
  soumuIdou: { label: '総務省「住所の異動届は正しく行われていますか?」（転入届・転居届は住み始めてから 14 日以内）', url: 'https://www.soumu.go.jp/menu_kyotsuu/important/topics081127.html' },
  postTenkyo: { label: '日本郵便「転居・転送サービス」（届け出から 1 年間、旧住所あての郵便を新住所へ転送）', url: 'https://www.post.japanpost.jp/service/tenkyo/' },
  cfa: { label: 'こども家庭庁（母子健康手帳・妊娠出産の支援）', url: 'https://www.cfa.go.jp/' },
  mhlwShussan: { label: '厚生労働省「出産育児一時金の支給額・支払方法について」', url: 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iryouhoken/shussan/index.html' },
  mofaPassport: { label: '外務省「パスポート（旅券）」', url: 'https://www.mofa.go.jp/mofaj/toko/passport/' },
  mofaTabireg: { label: '外務省 海外安全ホームページ「たびレジ」', url: 'https://www.ezairyu.mofa.go.jp/tabireg/' },
  mlitBattery: { label: '国土交通省 報道発表（モバイルバッテリーは預け入れ禁止。機内持ち込みの個数・容量にも制限）', url: 'https://www.mlit.go.jp/report/press/kouku10_hh_000310.html' },
} satisfies Record<string, Source>;
