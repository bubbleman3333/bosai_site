import { z } from 'zod'
import {
  FREELANCE_PAYMENT_LIMIT_DAYS,
  FREELANCE_RESUBCONTRACT_LIMIT_DAYS,
} from '../config/rules'
import type { Issue } from './issues'
import { daysBetween, isIsoDate } from './text'

/**
 * 取引条件明示書（フリーランス法 第3条・公正取引委員会規則 第1条）の入力。
 * フォームの値はすべて文字列で持ち、空欄を許す（漏れは checkTerms で警告する）。
 */

/** 未定のまま明示できる項目（法3条1項ただし書・規則1条1項12号：正当な理由がある場合） */
export const UNFIXABLE_FIELDS = {
  content: '給付の内容',
  deliveryDate: '給付の期日',
  deliveryPlace: '給付の場所',
  inspectionDate: '検査完了期日',
  reward: '報酬の額',
  paymentDueDate: '支払期日',
} as const
export type UnfixableKey = keyof typeof UNFIXABLE_FIELDS

export const PAYMENT_METHODS = {
  transfer: '銀行振込',
  cash: '現金',
  note: '手形',
  erecord: '電子記録債権',
  factoring: '一括決済方式',
  digital: '資金移動業者の口座への支払（デジタル払い）',
} as const
export type PaymentMethod = keyof typeof PAYMENT_METHODS
/** 規則1条1項8〜11号で追加の明示が必要になる「現金以外の方法」と、その必要事項 */
export const NON_CASH_REQUIREMENTS: Partial<Record<PaymentMethod, string>> = {
  note: '手形の金額と満期（規則1条1項8号）',
  factoring: '金融機関の名称、貸付け・支払を受けられる額、発注者が金融機関に支払う期日（同9号）',
  erecord: '電子記録債権の額と支払期日（同10号）',
  digital: '資金移動業者の名称と資金移動の額（同11号）',
}
export const NON_CASH_METHODS = Object.keys(NON_CASH_REQUIREMENTS) as PaymentMethod[]

const optionalDate = z
  .string()
  .refine((s) => s === '' || isIsoDate(s), { message: '日付の形式が正しくありません' })

const optionalAmount = z
  .string()
  .refine((s) => s === '' || /^\d+$/.test(s.replace(/,/g, '')), {
    message: '金額は半角数字で入力してください（カンマ可）',
  })

export const termsSchema = z.object({
  clientName: z.string(),
  freelancerName: z.string(),
  commissionDate: optionalDate,
  content: z.string(),
  deliveryDate: optionalDate,
  deliveryDateEnd: optionalDate,
  receivedDate: optionalDate,
  deliveryPlace: z.string(),
  hasInspection: z.boolean(),
  inspectionDate: optionalDate,
  rewardAmount: optionalAmount,
  rewardFormula: z.string(),
  rewardTaxIncluded: z.enum(['included', 'excluded']),
  expenses: z.string(),
  paymentDueDate: optionalDate,
  paymentMethod: z.enum(Object.keys(PAYMENT_METHODS) as [PaymentMethod, ...PaymentMethod[]]),
  paymentMethodDetail: z.string(),
  /** 再委託の30日特例（法4条3項）を使う。オンなら再委託である旨・元委託者名・元委託支払期日を明示する */
  isResubcontract: z.boolean(),
  originalClientName: z.string(),
  originalPaymentDueDate: optionalDate,
  unfixed: z.array(z.enum(Object.keys(UNFIXABLE_FIELDS) as [UnfixableKey, ...UnfixableKey[]])),
  unfixedReason: z.string(),
  unfixedPlannedDate: optionalDate,
  notes: z.string(),
})

export type TermsInput = z.infer<typeof termsSchema>

export const emptyTerms = (): TermsInput => ({
  clientName: '',
  freelancerName: '',
  commissionDate: '',
  content: '',
  deliveryDate: '',
  deliveryDateEnd: '',
  receivedDate: '',
  deliveryPlace: '',
  hasInspection: false,
  inspectionDate: '',
  rewardAmount: '',
  rewardFormula: '',
  rewardTaxIncluded: 'excluded',
  expenses: '',
  paymentDueDate: '',
  paymentMethod: 'transfer',
  paymentMethodDetail: '',
  isResubcontract: false,
  originalClientName: '',
  originalPaymentDueDate: '',
  unfixed: [],
  unfixedReason: '',
  unfixedPlannedDate: '',
  notes: '',
})

const blank = (s: string | undefined) => !s || s.trim() === ''

/**
 * 明示すべき事項の漏れと、支払期日の上限（法4条）を判定する。
 * - error: 法定の明示事項が欠けている
 * - warning: 法の上限を超える・日付の前後関係がおかしいなど、確認が必要
 * - info: 書き方の注意
 */
export function checkTerms(t: TermsInput): Issue[] {
  const issues: Issue[] = []
  const unfixed = new Set(t.unfixed)
  const UNFIXED_HINT = '正当な理由で決められない場合は「未定」にチェックし、理由と予定期日を書いてください。'
  const push = (severity: Issue['severity'], field: string | undefined, message: string) =>
    issues.push({ field, severity, message })
  const req = (field: string, ok: boolean, label: string, hint = '') => {
    if (!ok) push('error', field, `「${label}」が未記入です。${hint}`.trim())
  }
  /** 未定扱いにできる項目：未定にチェックがあれば漏れとしない */
  const reqU = (key: UnfixableKey, field: string, ok: boolean, label: string, hint = '') => {
    if (unfixed.has(key)) return
    req(field, ok, label, `${hint} ${UNFIXED_HINT}`.trim())
  }

  // 規則1条1項1号 当事者の名称
  req('clientName', !blank(t.clientName), '委託事業者（発注者）の名称')
  req('freelancerName', !blank(t.freelancerName), 'フリーランス（受託者）の名称', '氏名のほか、屋号・ペンネーム等の識別できる名称でも可。')
  // 2号 業務委託をした日
  req('commissionDate', !blank(t.commissionDate), '業務委託をした日')
  // 3号 給付の内容
  reqU('content', 'content', !blank(t.content), '給付の内容', '品目・数量・仕様・作業内容などを具体的に。')
  // 4号 給付を受領する期日（役務は提供期日または期間）
  reqU('deliveryDate', 'deliveryDate', !blank(t.deliveryDate), '給付の期日（納期・役務の提供日）')
  // 5号 給付を受領する場所（委託内容に示されている・特定不可能な場合は不要なので警告どまり）
  if (!unfixed.has('deliveryPlace') && blank(t.deliveryPlace)) {
    push('warning', 'deliveryPlace', '「給付の場所」が未記入です。原則として明示が必要です（委託内容から明らかな場合や特定できない場合は不要）。電子データの納品ならメールアドレス等で足ります。')
  }
  // 6号 検査をする場合の検査完了期日
  if (t.hasInspection) {
    reqU('inspectionDate', 'inspectionDate', !blank(t.inspectionDate), '検査完了期日', '検査をする場合は必須です。')
  }
  // 7号 報酬の額及び支払期日
  reqU('reward', 'rewardAmount', !blank(t.rewardAmount) || !blank(t.rewardFormula), '報酬の額', '具体的な金額か、算定方法を書いてください。')
  reqU('paymentDueDate', 'paymentDueDate', !blank(t.paymentDueDate), '支払期日', '「〇日まで」「〇日以内」ではなく具体的な日付で。')
  // 8〜11号 現金以外の方法で支払う場合
  const nonCash = NON_CASH_REQUIREMENTS[t.paymentMethod]
  if (nonCash) {
    req('paymentMethodDetail', !blank(t.paymentMethodDetail), `${PAYMENT_METHODS[t.paymentMethod]}に関する事項`, `${nonCash}を書いてください。`)
  }

  // 12号 未定事項（補充明示の関連性は規則1条5項）
  if (unfixed.size > 0) {
    req('unfixedReason', !blank(t.unfixedReason), '未定事項を定められない理由')
    req('unfixedPlannedDate', !blank(t.unfixedPlannedDate), '未定事項を定める予定期日')
    push('info', undefined, '未定事項は、内容が決まったら直ちに補充して明示し、当初の明示との関連が分かるようにしてください。')
  }

  // 再委託の30日特例（法4条3項。3事項の明示は規則1条2項・4条により任意）
  if (t.isResubcontract) {
    req('originalClientName', !blank(t.originalClientName), '元委託者の名称', '30日特例を使うには明示が必要です。')
    req('originalPaymentDueDate', !blank(t.originalPaymentDueDate), '元委託の支払期日', '30日特例を使うには明示が必要です。')
  }

  // 支払期日の上限（法4条。起算日を算入するので、差が上限日数以上なら超過）
  const receipt = isIsoDate(t.receivedDate) ? t.receivedDate : isIsoDate(t.deliveryDateEnd) ? t.deliveryDateEnd : t.deliveryDate
  const receiptLabel = isIsoDate(t.receivedDate) ? '受領日' : isIsoDate(t.deliveryDateEnd) ? '給付の期間の終了日' : '給付の期日'
  if (isIsoDate(t.paymentDueDate)) {
    if (t.isResubcontract && isIsoDate(t.originalPaymentDueDate)) {
      const d2 = daysBetween(t.originalPaymentDueDate, t.paymentDueDate)
      if (d2 >= FREELANCE_RESUBCONTRACT_LIMIT_DAYS) {
        push('warning', 'paymentDueDate', `支払期日が元委託の支払期日から数えて${d2 + 1}日目です。再委託の特例では、元委託支払期日を算入して${FREELANCE_RESUBCONTRACT_LIMIT_DAYS}日以内のできる限り短い期間で定める必要があります。`)
      }
    } else if (isIsoDate(receipt)) {
      const d = daysBetween(receipt, t.paymentDueDate)
      if (d >= FREELANCE_PAYMENT_LIMIT_DAYS) {
        push('warning', 'paymentDueDate', `支払期日が${receiptLabel}から数えて${d + 1}日目です。給付を受領した日を算入して${FREELANCE_PAYMENT_LIMIT_DAYS}日以内のできる限り短い期間で定める必要があります（超えた場合は60日目が支払期日とみなされます）。`)
      }
    }
    if (isIsoDate(receipt) && t.paymentDueDate < receipt) {
      push('warning', 'paymentDueDate', `支払期日が${receiptLabel}より前になっています。前払いでなければ日付を確認してください。`)
    }
  }
  if (isIsoDate(t.commissionDate) && isIsoDate(t.deliveryDate) && t.deliveryDate < t.commissionDate) {
    push('warning', 'deliveryDate', '給付の期日が業務委託をした日より前です。')
  }
  if (isIsoDate(t.deliveryDate) && isIsoDate(t.deliveryDateEnd) && t.deliveryDateEnd < t.deliveryDate) {
    push('warning', 'deliveryDateEnd', '期間の終わりが始まりより前です。')
  }
  if (t.hasInspection && isIsoDate(t.inspectionDate) && isIsoDate(receipt) && t.inspectionDate < receipt) {
    push('warning', 'inspectionDate', '検査完了期日が給付の期日より前です。')
  }

  // 書き方の注意（解釈ガイドライン）
  if (!blank(t.expenses)) {
    push('info', 'expenses', '費用を発注者が負担する場合は、費用を含めた総額が分かるように明示してください。')
  }
  if (t.rewardTaxIncluded === 'included' && (!blank(t.rewardAmount) || !blank(t.rewardFormula))) {
    push('info', 'rewardAmount', '報酬を内税で定める場合は、内税である旨を明記してください（明示書には自動で記載します）。')
  }
  return issues
}
