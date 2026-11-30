/**
 * 制度の数値・規定の設定ファイル（制度値の唯一の修正箇所）。
 *
 * 税率や控除割合が変わったときは、このファイルだけを直せばアプリ全体に反映される。
 * すべての値に「出典」と「最終確認日」を付ける。数字まで一次情報で確かめられなかった
 * ものは `verified: false` にして、画面と README に未確認である旨を出す。
 * 本文を読めなかった出典には `unread: true` を付け、画面に「（未読）」と出す。
 */

export interface Source {
  /** 出典の名前（画面に表示する） */
  label: string
  url: string
  /** 作業環境から接続できず、本文を読めなかった出典 */
  unread?: boolean
}

export interface RuleMeta {
  sources: Source[]
  /** 一次情報で最後に確認した日（YYYY-MM-DD） */
  checkedOn: string
  /** 一次情報で数字・要件まで確かめられたか */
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
      label: '国税庁 タックスアンサー No.6625 適格請求書等の記載事項',
      url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6625.htm',
    },
    {
      label: '国税庁 消費税の軽減税率制度',
      url: 'https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/01.htm',
    },
  ],
  checkedOn: '2026-11-30',
  verified: true,
  note:
    'No.6625 に「令和9年4月1日から令和11年3月31日まで飲食料品の税率が引き下げられる」との注記がある。引下げ後の税率は未確認で、このツールは現行税率（10%・8%）のみ対応。',
}

/* ------------------------------------------------------------------ */
/* 免税事業者等からの仕入れに係る経過措置（令和8年度改正後）            */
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

/**
 * 国税庁資料では「令和8年4月に改正」（消費税法改正のお知らせ）。
 * 改正前は 2026-10-01〜2029-09-30 が 50% だった。
 */
export const TRANSITIONAL_PERIODS: TransitionalPeriod[] = [
  { from: '2023-10-01', to: '2026-09-30', percent: 80 },
  { from: '2026-10-01', to: '2028-09-30', percent: 70 },
  { from: '2028-10-01', to: '2030-09-30', percent: 50 },
  { from: '2030-10-01', to: '2031-09-30', percent: 30 },
]

/** 一の免税事業者等からの課税仕入れ（税込・年間）のうち経過措置を使える上限額（円） */
export const TRANSITIONAL_ANNUAL_CAP_YEN = 100_000_000
export const TRANSITIONAL_ANNUAL_CAP_NOTE =
  '同じ相手からの課税仕入れが年間1億円（税込）を超える部分には経過措置を使えません（2026年10月1日以後に開始する課税期間から。それ以前は10億円）。'
/** 経過措置の適用要件（問113） */
export const TRANSITIONAL_BOOKKEEPING_NOTE =
  '適用には、区分記載請求書等と同様の記載（作成者名・取引年月日・内容と軽減対象の旨・税率ごとの税込合計・宛名）がある請求書等の保存と、帳簿への「80%控除対象」「免」などの記載が必要です（70%期間の記載例の文言は未確認）。'
/** どの割合を使うかを決める日（問113-3） */
export const TRANSITIONAL_TIMING_NOTE =
  '割合は課税仕入れを行った日で決まります。役務の提供は全部が完了した日、商品は引渡しの日です。請求日や支払日ではありません。'

export const TRANSITIONAL_META: RuleMeta = {
  sources: [
    {
      label: '国税庁 インボイスQ&A 問113（令和8年4月改訂）',
      url: 'https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/pdf/qa/113.pdf',
    },
    {
      label: '国税庁 インボイスQ&A 問113-3',
      url: 'https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/pdf/qa/113-3.pdf',
    },
    {
      label: '国税庁 令和8年度税制改正（インボイス制度の見直し）特集',
      url: 'https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/invoice-review/index.htm',
    },
    {
      label: '国税庁 タックスアンサー No.6498 適格請求書等保存方式',
      url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6498.htm',
    },
    {
      label: '財務省 令和8年度税制改正の大綱（消費税）',
      url: 'https://www.mof.go.jp/tax_policy/tax_reform/outline/fy2026/08taikou_04.htm',
      unread: true,
    },
  ],
  checkedOn: '2026-11-30',
  verified: true,
  note: '改正法の法律番号・公布日は未確認（財務省サイトは未読）。',
}

/* ------------------------------------------------------------------ */
/* 適格請求書の記載事項（消費税法57条の4第1項）                          */
/* ------------------------------------------------------------------ */

export const INVOICE_META: RuleMeta = {
  sources: [
    {
      label: '国税庁 インボイスQ&A 問54（記載事項）',
      url: 'https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/pdf/qa/54.pdf',
    },
    {
      label: '国税庁 インボイスQ&A 問57（端数処理）',
      url: 'https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/pdf/qa/57.pdf',
    },
    {
      label: '国税庁 タックスアンサー No.6625 適格請求書等の記載事項',
      url: 'https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6625.htm',
    },
    {
      label: 'e-Gov法令検索 消費税法',
      url: 'https://laws.e-gov.go.jp/law/363AC0000000108',
      unread: true,
    },
  ],
  checkedOn: '2026-11-30',
  verified: true,
}

/* ------------------------------------------------------------------ */
/* 登録番号・法人番号                                                   */
/* ------------------------------------------------------------------ */

export const INVOICE_KOHYO_URL = 'https://www.invoice-kohyo.nta.go.jp/'

export const REGISTRATION_META: RuleMeta = {
  sources: [
    {
      label: '法人番号の指定等に関する省令 第2条（検査用数字）',
      url: 'https://www.houjin-bangou.nta.go.jp/documents/bangouhou_syorei.pdf',
    },
    {
      label: '国税庁 法人番号のチェックデジットの計算方法',
      url: 'https://www.houjin-bangou.nta.go.jp/documents/checkdigit.pdf',
    },
    {
      label: '国税庁 インボイスQ&A 問18（登録番号の構成）',
      url: 'https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/pdf/qa/18.pdf',
    },
    {
      label: '国税庁 適格請求書発行事業者公表サイト',
      url: INVOICE_KOHYO_URL,
    },
  ],
  checkedOn: '2026-11-30',
  verified: true,
  note:
    '法人番号の式は確認済み。個人事業者の登録番号に同じ式が使われるかは国税庁の資料で確認できていない（未確認）。実在・有効かは公表サイトで確認すること。',
}

/* ------------------------------------------------------------------ */
/* フリーランス法（特定受託事業者に係る取引の適正化等に関する法律）      */
/* ------------------------------------------------------------------ */

/** 給付受領日から支払期日までの上限（第4条第1項。受領日を算入して60日以内） */
export const FREELANCE_PAYMENT_LIMIT_DAYS = 60
/** 再委託の特例：元委託支払期日を算入して30日以内（第4条第3項） */
export const FREELANCE_RESUBCONTRACT_LIMIT_DAYS = 30

export const FREELANCE_META: RuleMeta = {
  sources: [
    {
      label: 'フリーランス法 条文（厚生労働省掲載）',
      url: 'https://www.mhlw.go.jp/content/001101537.pdf',
    },
    {
      label: '公正取引委員会規則（令和8年1月1日施行の改正後・厚生労働省掲載）',
      url: 'https://www.mhlw.go.jp/content/001259277.pdf',
    },
    {
      label: '解釈ガイドライン「法の考え方」（厚生労働省掲載）',
      url: 'https://www.mhlw.go.jp/content/001572556.pdf',
    },
    {
      label: 'フリーランス法 Q&A（令和8年10月23日時点・厚生労働省掲載）',
      url: 'https://www.mhlw.go.jp/content/001358289.pdf',
    },
    {
      label: '公正取引委員会 フリーランス法 Q&A',
      url: 'https://www.jftc.go.jp/fllaw_limited/fllaw_qa.html',
      unread: true,
    },
  ],
  checkedOn: '2026-11-30',
  verified: true,
  note:
    '中小受託取引適正化法（取適法）の明示事項は対象外。令和8年10月の解釈ガイドライン改正点は未確認。公正取引委員会サイトには接続できず、同じ文書を厚生労働省掲載のPDFで確認した。',
}

/** フッターに常時表示する出典一覧 */
export const ALL_SOURCES: { topic: string; meta: RuleMeta }[] = [
  { topic: 'フリーランス法（取引条件の明示・支払期日）', meta: FREELANCE_META },
  { topic: '適格請求書の記載事項・端数処理', meta: INVOICE_META },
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
