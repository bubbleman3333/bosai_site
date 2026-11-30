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

/** 未定のまま明示できる項目（規則第1条第5項：正当な理由がある場合） */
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
/** 規則第1条第1項第8号以降で追加の明示が必要になる「現金以外の方法」 */
export const NON_CASH_METHODS: PaymentMethod[] = ['note', 'erecord', 'factoring', 'digital']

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
 * 明示すべき事項の漏れと、支払期日の上限（第4条）を判定する。
 * - error: 法定の明示事項が欠けている
 * - warning: 法の上限を超える・日付の前後関係がおかしいなど、確認が必要
 */
export function checkTerms(t: TermsInput): Issue[] {
  const issues: Issue[] = []
  const unfixed = new Set(t.unfixed)
  const req = (field: string, ok: boolean, label: string, hint = '') => {
    if (!ok) issues.push({ field, severity: 'error', message: `「${label}」が未記入です。${hint}`.trim() })
  }
  /** 未定扱いにできる項目：未定にチェックがあれば漏れとしない */
  const reqU = (key: UnfixableKey, field: string, ok: boolean, label: string, hint = '') => {
    if (unfixed.has(key)) return
    req(field, ok, label, hint + ' 正当な理由で決められない場合は「未定」にチェックし、理由と予定期日を書いてください。')
  }

  // 1号 当事者の名称
  req('clientName', !blank(t.clientName), '委託事業者（発注者）の名称')
  req('freelancerName', !blank(t.freelancerName), 'フリーランス（受託者）の名称', '氏名のほか、屋号・ペンネーム等の識別できる名称でも可。')
  // 2号 業務委託をした日
  req('commissionDate', !blank(t.commissionDate), '業務委託をした日')
  // 3号 給付の内容
  reqU('content', 'content', !blank(t.content), '給付の内容', '品目・数量・仕様・作業内容などを具体的に。')
  // 4号 給付を受領する期日（役務は提供期日または期間）
  reqU('deliveryDate', 'deliveryDate', !blank(t.deliveryDate), '給付の期日（納期・役務の提供日）')
  // 5号 給付を受領する場所
  reqU('deliveryPlace', 'deliveryPlace', !blank(t.deliveryPlace), '給付の場所', '電子データの納品ならメールアドレスや共有フォルダなど。')
  // 6号 検査をする場合の検査完了期日
  if (t.hasInspection) {
    reqU('inspectionDate', 'inspectionDate', !blank(t.inspectionDate), '検査完了期日', '検査をする場合は必須です。')
  }
  // 7号 報酬の額及び支払期日
  reqU('reward', 'rewardAmount', !blank(t.rewardAmount) || !blank(t.rewardFormula), '報酬の額', '具体的な金額か、算定方法を書いてください。')
  reqU('paymentDueDate', 'paymentDueDate', !blank(t.paymentDueDate), '支払期日', '「〇日まで」「〇日以内」ではなく具体的な日付で。')
  // 8号以降 現金以外の方法で支払う場合
  if (NON_CASH_METHODS.includes(t.paymentMethod)) {
    req('paymentMethodDetail', !blank(t.paymentMethodDetail), `${PAYMENT_METHODS[t.paymentMethod]}に関する事項`, '手形の満期、電子記録債権の額・支払期日、資金移動業者名など。')
  }

  // 未定事項（規則第1条第5項）
  if (unfixed.size > 0) {
    req('unfixedReason', !blank(t.unfixedReason), '未定事項を定められない理由')
    req('unfixedPlannedDate', !blank(t.unfixedPlannedDate), '未定事項を定める予定期日')
    issues.push({
      severity: 'info',
      message: '未定事項は、内容が決まったら直ちに補充して明示し、当初の明示との関連が分かるようにしてください。',
    })
  }

  // 再委託（第4条第3項）
  if (t.isResubcontract) {
    req('originalClientName', !blank(t.originalClientName), '元委託者の名称')
    req('originalPaymentDueDate', !blank(t.originalPaymentDueDate), '元委託の支払期日')
  }

  // 支払期日の上限（第4条）
  const receipt = isIsoDate(t.receivedDate) ? t.receivedDate : isIsoDate(t.deliveryDateEnd) ? t.deliveryDateEnd : t.deliveryDate
  const receiptLabel = isIsoDate(t.receivedDate) ? '受領日' : '給付の期日'
  if (isIsoDate(t.paymentDueDate) && isIsoDate(receipt)) {
    const d = daysBetween(receipt, t.paymentDueDate)
    if (t.isResubcontract && isIsoDate(t.originalPaymentDueDate)) {
      const d2 = daysBetween(t.originalPaymentDueDate, t.paymentDueDate)
      if (d2 > FREELANCE_RESUBCONTRACT_LIMIT_DAYS) {
        issues.push({
          field: 'paymentDueDate',
          severity: 'warning',
          message: `再委託の支払期日が元委託の支払期日から${d2}日後です。${FREELANCE_RESUBCONTRACT_LIMIT_DAYS}日以内のできる限り短い期間で定める必要があります。`,
        })
      }
    } else if (d > FREELANCE_PAYMENT_LIMIT_DAYS) {
      issues.push({
        field: 'paymentDueDate',
        severity: 'warning',
        message: `支払期日が${receiptLabel}から${d}日後です。受領日から${FREELANCE_PAYMENT_LIMIT_DAYS}日以内のできる限り短い期間で定める必要があります（超えた場合は60日を経過する日が支払期日とみなされます）。`,
      })
    }
    if (d < 0) {
      issues.push({ field: 'paymentDueDate', severity: 'warning', message: `支払期日が${receiptLabel}より前になっています。前払いでなければ日付を確認してください。` })
    }
  }
  if (isIsoDate(t.commissionDate) && isIsoDate(t.deliveryDate) && t.deliveryDate < t.commissionDate) {
    issues.push({ field: 'deliveryDate', severity: 'warning', message: '給付の期日が業務委託をした日より前です。' })
  }
  if (isIsoDate(t.deliveryDate) && isIsoDate(t.deliveryDateEnd) && t.deliveryDateEnd < t.deliveryDate) {
    issues.push({ field: 'deliveryDateEnd', severity: 'warning', message: '期間の終わりが始まりより前です。' })
  }
  if (t.hasInspection && isIsoDate(t.inspectionDate) && isIsoDate(receipt) && t.inspectionDate < receipt) {
    issues.push({ field: 'inspectionDate', severity: 'warning', message: '検査完了期日が給付の期日より前です。' })
  }
  return issues
}
