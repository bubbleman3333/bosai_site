/**
 * 制度の数値・規定の設定ファイル。
 *
 * 税率や控除割合が変わったときは、このファイルだけを直せばアプリ全体に反映される。
 * すべての値に「根拠URL」と「最終確認日」を付ける。確認できなかった値は
 * `verified: false` にして、画面と README に未確認である旨を出す。
 */

/** 作業環境から国税庁・公取委サイトに直接接続できず、本文を読めなかった項目の注記 */
const UNREAD_NOTE =
  '一次情報（国税庁・公正取引委員会）の検索結果の抜粋で内容を確認。ページ本文は未読のため、使う前に出典で確認すること。'

export interface Source {
  /** 出典の名前（画面に表示する） */
  label: string
  url: string
}

export interface RuleMeta {
  sources: Source[]
  /** 一次情報で最後に確認した日（YYYY-MM-DD） */
  checkedOn: string
  /** 一次情報で数字まで確かめられたか */
  verified: boolean
  note?: string
}

/* ------------------------------------------------------------------ */
/* 消費税率                                                             */
/* ------------------------------------------------------------------ */

export type TaxRateKey = 'standard' | 'reduced'

export interface TaxRate {
  key: TaxRateKey
  label: string
  /** 税率（%） */
  percent: number
  /** うち国税（消費税）分（%）。残りは地方消費税 */
  nationalPercent: number
}

export const TAX_RATES: Record<TaxRateKey, TaxRate> = {
  standard: { key: 'standard', label: '標準税率', percent: 10, nationalPercent: 7.8 },
  reduced: { key: 'reduced', label: '軽減税率', percent: 8, nationalPercent: 6.24 },
}

export const TAX_RATES_META: RuleMeta = {
  sources: [
    {
      label: '国税庁 消費税の軽減税率制度',
      url: 'https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/01.htm',
    },
  ],
  checkedOn: '2026-11-30',
  verified: false,
  note: UNREAD_NOTE,
}

/* ------------------------------------------------------------------ */
/* 免税事業者等からの仕入れに係る経過措置                               */
/* ------------------------------------------------------------------ */

export interface TransitionalPeriod {
  /** 適用開始日（この日を含む, YYYY-MM-DD） */
  from: string
  /** 適用終了日（この日を含む, YYYY-MM-DD） */
  to: string
  /** 仕入税額相当額のうち控除できる割合（%） */
  percent: number
}

/** インボイス制度の開始日。これより前の取引は区分記載請求書等保存方式 */
export const INVOICE_START = '2023-10-01'

export const TRANSITIONAL_PERIODS: TransitionalPeriod[] = [
  { from: '2023-10-01', to: '2026-09-30', percent: 80 },
  // 令和8年度税制改正（所得税法等の一部を改正する法律, 令和8年3月31日公布）後のスケジュール。
  // 改正前は 2026-10-01〜2029-09-30 が 50% だった。
  { from: '2026-10-01', to: '2028-09-30', percent: 70 },
  { from: '2028-10-01', to: '2030-09-30', percent: 50 },
  { from: '2030-10-01', to: '2031-09-30', percent: 30 },
]

/** 一の免税事業者等からの課税仕入れ（税込・年間）のうち経過措置を使える上限額（円） */
export const TRANSITIONAL_ANNUAL_CAP_YEN = 100_000_000
export const TRANSITIONAL_ANNUAL_CAP_NOTE =
  '同じ相手からの課税仕入れが年間1億円（税込）を超える部分には経過措置を使えません（2026年10月1日以後に開始する課税期間から。それ以前は10億円）。'

export const TRANSITIONAL_META: RuleMeta = {
  sources: [
    {
      label: '国税庁 令和8年度改正 インボイス制度の見直し',
      url: 'https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/invoice-review/index.htm',
    },
    {
      label: '財務省 令和8年度税制改正の大綱（消費税）',
      url: 'https://www.mof.go.jp/tax_policy/tax_reform/outline/fy2026/08taikou_04.htm',
    },
    {
      label: '財務省 所得税法等の一部を改正する法律案（第221回国会）',
      url: 'https://www.mof.go.jp/about_mof/bills/221diet/st080220g.html',
    },
  ],
  checkedOn: '2026-11-30',
  verified: false,
  note:
    '80%→70%→50%→30% の段階と年1億円の上限は、国税庁・財務省ページの検索結果の抜粋で確認しただけで、本文は未読（作業環境から国税庁サイトに接続できなかった）。使う前に必ず国税庁ページで確認すること。',
}

/* ------------------------------------------------------------------ */
/* 適格請求書の記載事項（消費税法57条の4第1項）                          */
/* ------------------------------------------------------------------ */

export const INVOICE_META: RuleMeta = {
  sources: [
    {
      label: '国税庁 タックスアンサー No.6498 適格請求書等保存方式（インボイス制度）',
      url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6498.htm',
    },
    {
      label: '国税庁 消費税法基本通達 第8節（適格請求書の端数処理など）',
      url: 'https://www.nta.go.jp/law/tsutatsu/kihon/shohi/01/08.htm',
    },
    {
      label: 'e-Gov法令検索 消費税法 第57条の4',
      url: 'https://laws.e-gov.go.jp/law/363AC0000000108',
    },
  ],
  checkedOn: '2026-11-30',
  verified: false,
  note: UNREAD_NOTE,
}

/* ------------------------------------------------------------------ */
/* 登録番号・法人番号                                                   */
/* ------------------------------------------------------------------ */

export const REGISTRATION_META: RuleMeta = {
  sources: [
    {
      label: '国税庁 法人番号公表サイト（チェックデジットの計算方法）',
      url: 'https://www.houjin-bangou.nta.go.jp/documents/checkdigit.pdf',
    },
    {
      label: '国税庁 適格請求書発行事業者公表サイト（登録番号の構成）',
      url: 'https://www.invoice-kohyo.nta.go.jp/about-toroku/index.html',
    },
  ],
  checkedOn: '2026-11-30',
  verified: false,
  note: UNREAD_NOTE + ' このツールは形式とチェックデジットだけを確かめる。実在・有効かは公表サイトで確認すること。',
}

/* ------------------------------------------------------------------ */
/* フリーランス法（特定受託事業者に係る取引の適正化等に関する法律）      */
/* ------------------------------------------------------------------ */

/** 給付受領日から支払期日までの上限日数（第4条第1項） */
export const FREELANCE_PAYMENT_LIMIT_DAYS = 60
/** 再委託の場合：元委託の支払期日から起算した上限日数（第4条第3項） */
export const FREELANCE_RESUBCONTRACT_LIMIT_DAYS = 30

export const FREELANCE_META: RuleMeta = {
  sources: [
    {
      label: '公正取引委員会 フリーランス法 Q&A',
      url: 'https://www.jftc.go.jp/fllaw_limited/fllaw_qa.html',
    },
    {
      label: '公正取引委員会 フリーランス法パンフレット',
      url: 'https://www.jftc.go.jp/file/flpamph.pdf',
    },
    {
      label: 'e-Gov法令検索 特定受託事業者に係る取引の適正化等に関する法律',
      url: 'https://laws.e-gov.go.jp/law/505AC0000000025',
    },
  ],
  checkedOn: '2026-11-30',
  verified: false,
  note: UNREAD_NOTE,
}

/** フッターに常時表示する出典一覧 */
export const ALL_SOURCES: { topic: string; meta: RuleMeta }[] = [
  { topic: 'フリーランス法（取引条件の明示・支払期日）', meta: FREELANCE_META },
  { topic: '適格請求書の記載事項', meta: INVOICE_META },
  { topic: '消費税率', meta: TAX_RATES_META },
  { topic: '経過措置（免税事業者等からの仕入れ）', meta: TRANSITIONAL_META },
  { topic: '登録番号・法人番号', meta: REGISTRATION_META },
]

/** 事前登録ボタンに表示する予定価格（決済はしない） */
export const PLANNED_PRICING = {
  free: '基本機能は無料',
  pro: '有料プラン 年額3,000円（税込・予定）',
  proFeatures: ['書類テンプレートの保存数無制限', '取引先台帳', '制度改正時のメール通知'],
}
