import { emptyTerms, type TermsInput } from '../lib/freelanceTerms'

/** 第1弾の基準データ（PLAN.md §5 freelanceTerms.test.ts の valid） */
export const validTerms = (over: Partial<TermsInput> = {}): TermsInput => ({
  ...emptyTerms(),
  clientName: '株式会社サンプル',
  freelancerName: '山田デザイン',
  commissionDate: '2026-11-01',
  content: 'ロゴデザイン一式',
  deliveryDate: '2026-11-20',
  deliveryPlace: 'メール納品（design@example.com）',
  rewardAmount: '100,000',
  rewardTaxIncluded: 'excluded',
  paymentDueDate: '2026-12-25',
  paymentMethod: 'transfer',
  ...over,
})
