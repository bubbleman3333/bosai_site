import type { TermsInput } from './freelanceTerms'
import { emptyInvoice, emptyItem, type InvoiceInput } from './invoice'
import type { Profile } from './store'
import { isIsoDate } from './text'

/** 明細の内容に使う最大文字数 */
export const DESCRIPTION_MAX = 60

/**
 * 取引条件明示書の内容から請求書の下書きを作る（フリーランス本人が発行する想定）。
 * 経費は自動では明細にしない。登録番号・住所・振込先は台帳の「自分の情報」から補う。
 */
export function termsToInvoice(t: TermsInput, profile?: Profile): InvoiceInput {
  const firstLine = (t.content ?? '').split(/\r?\n/)[0].trim()
  const description = Array.from(firstLine).slice(0, DESCRIPTION_MAX).join('')
  return {
    ...emptyInvoice(),
    issuerName: t.freelancerName,
    buyerName: t.clientName,
    transactionDate: isIsoDate(t.receivedDate) ? t.receivedDate : t.deliveryDate,
    transactionDateEnd: isIsoDate(t.receivedDate) ? '' : t.deliveryDateEnd,
    paymentDueDate: t.paymentDueDate,
    priceMode: t.rewardTaxIncluded === 'included' ? 'included' : 'excluded',
    items: [{ ...emptyItem(), description, quantity: '1', unitPrice: (t.rewardAmount ?? '').replace(/[,，\s]/g, ''), rate: 'standard' }],
    registrationNumber: profile?.registrationNumber ?? '',
    issuerAddress: profile?.address ?? '',
    bankInfo: profile?.bankInfo ?? '',
  }
}
