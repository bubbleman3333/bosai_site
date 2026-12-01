/**
 * 業務委託契約書のひな形。入力から条文（第N条）を組み立てる。
 * あくまで一般的なひな形で、個別の取引に適法・適切かは利用者が確認する。
 */
import { z } from 'zod'
import type { Issue } from './issues'
import { findTerm } from './paymentTerms'
import { formatDateJa } from './text'
import { isIsoDate } from './text'

const optionalDate = z.string().refine((s) => s === '' || isIsoDate(s))

export const IP_OPTIONS = {
  transferOnPayment: '報酬の支払い完了時に委託者へ移転',
  transferOnDelivery: '納品時に委託者へ移転',
  retain: '受託者に留保（委託者は利用を許諾される）',
} as const
export const SUBCONTRACT_OPTIONS = { consent: '委託者の事前の書面承諾があれば可', forbid: '禁止', free: '自由' } as const
export const REWARD_TYPES = { fixed: '固定額（一式）', monthly: '月額', hourly: '時間単価' } as const

export const contractSchema = z.object({
  clientName: z.string(),
  clientAddress: z.string(),
  contractorName: z.string(),
  contractorAddress: z.string(),
  contractDate: optionalDate,
  workDescription: z.string(),
  deliverables: z.string(),
  rewardType: z.enum(['fixed', 'monthly', 'hourly']),
  rewardAmount: z.string(),
  rewardTax: z.enum(['excluded', 'included']),
  paymentTerms: z.string(),
  paymentTermsText: z.string(),
  expenses: z.enum(['client', 'contractor']),
  periodStart: optionalDate,
  periodEnd: optionalDate,
  autoRenew: z.boolean(),
  ip: z.enum(['transferOnPayment', 'transferOnDelivery', 'retain']),
  moralRights: z.boolean(),
  confidentiality: z.boolean(),
  subcontract: z.enum(['consent', 'forbid', 'free']),
  liabilityCap: z.boolean(),
  antiSocial: z.boolean(),
  court: z.string(),
  extraClauses: z.string(),
  copies: z.enum(['paper2', 'electronic']),
  showSeal: z.boolean(),
})
export type ContractInput = z.infer<typeof contractSchema>

export const emptyContract = (): ContractInput => ({
  clientName: '',
  clientAddress: '',
  contractorName: '',
  contractorAddress: '',
  contractDate: '',
  workDescription: '',
  deliverables: '',
  rewardType: 'fixed',
  rewardAmount: '',
  rewardTax: 'excluded',
  paymentTerms: 'end-1-end',
  paymentTermsText: '',
  expenses: 'client',
  periodStart: '',
  periodEnd: '',
  autoRenew: true,
  ip: 'transferOnPayment',
  moralRights: true,
  confidentiality: true,
  subcontract: 'consent',
  liabilityCap: true,
  antiSocial: true,
  court: '',
  extraClauses: '',
  copies: 'electronic',
  showSeal: true,
})

export function normalizeContract(raw: unknown): ContractInput {
  const base = emptyContract()
  if (!raw || typeof raw !== 'object') return base
  const out: Record<string, unknown> = { ...base }
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const f = (contractSchema.shape as Record<string, z.ZodType>)[k]
    if (f && f.safeParse(v).success) out[k] = v
  }
  return out as ContractInput
}

export interface Clause {
  title: string
  body: string[]
}

const yen = (s: string) => {
  const n = Number(s.replace(/[,，\s円]/g, ''))
  return Number.isFinite(n) && s.trim() ? `${n.toLocaleString('ja-JP')}円` : '【金額】'
}
const or = (s: string, ph: string) => (s.trim() ? s.trim() : ph)

/** 条文を組み立てる。選ばなかった条項は含めず、条番号は詰めて振る */
export function buildClauses(c: ContractInput): Clause[] {
  const A = '委託者（以下「甲」という。）'
  const B = '受託者（以下「乙」という。）'
  const tax = c.rewardTax === 'excluded' ? '（消費税等別）' : '（消費税等込み）'
  const reward =
    c.rewardType === 'fixed'
      ? `本業務の報酬は、金${yen(c.rewardAmount)}${tax}とする。`
      : c.rewardType === 'monthly'
        ? `本業務の報酬は、月額金${yen(c.rewardAmount)}${tax}とする。`
        : `本業務の報酬は、1時間あたり金${yen(c.rewardAmount)}${tax}に、乙が本業務に従事した時間を乗じた額とする。`
  const term = findTerm(c.paymentTerms)
  const pay = c.paymentTermsText.trim() || (term ? `${term.label}とする` : '【支払条件】とする')
  const clauses: Clause[] = [
    { title: '目的', body: [`${A}と${B}は、甲が乙に次条に定める業務を委託し、乙がこれを受託することについて、以下のとおり契約（以下「本契約」という。）を締結する。`] },
    {
      title: '委託業務',
      body: [`甲は乙に対し、次の業務（以下「本業務」という。）を委託する。\n${or(c.workDescription, '【業務の内容】')}`, ...(c.deliverables.trim() ? [`乙は、本業務の成果物として次のものを甲に納品する。\n${c.deliverables.trim()}`] : [])],
    },
    {
      title: '報酬及び支払',
      body: [
        reward,
        `甲は、報酬を、乙の請求に基づき、${pay.replace(/。$/, '')}。支払は乙の指定する銀行口座への振込によるものとし、振込手数料は甲の負担とする。`,
        '甲は、乙が適格請求書発行事業者である場合、乙の発行する適格請求書を受領する。報酬から法令に基づく源泉徴収税額を控除する場合は、その旨を明示する。',
      ],
    },
    {
      title: '費用',
      body: [c.expenses === 'client' ? '本業務の遂行に必要な費用のうち、甲が事前に承認したものは甲の負担とする。' : '本業務の遂行に必要な費用は、別段の合意がない限り報酬に含まれるものとし、乙の負担とする。'],
    },
    {
      title: '検収',
      body: ['甲は、成果物の納品を受けた日から10日以内に検査を行い、合格又は不合格を乙に通知する。期間内に通知がないときは、検査に合格したものとみなす。'],
    },
    {
      title: '権利の帰属',
      body: [
        c.ip === 'retain'
          ? '成果物に関する著作権その他の知的財産権は乙に留保される。乙は甲に対し、本契約の目的の範囲内で成果物を利用することを許諾する。'
          : `成果物に関する著作権（著作権法第27条及び第28条の権利を含む。）その他の知的財産権は、${c.ip === 'transferOnDelivery' ? '納品時' : '報酬の支払いが完了した時'}に、乙から甲に移転する。`,
        ...(c.ip !== 'retain' && c.moralRights ? ['乙は、甲及び甲の指定する者に対し、成果物について著作者人格権を行使しない。'] : []),
        '乙は、成果物を自己の実績として紹介することができる。ただし、甲が秘密とすることを求めたものを除く。',
      ],
    },
  ]
  if (c.subcontract !== 'free') {
    clauses.push({ title: '再委託', body: [c.subcontract === 'forbid' ? '乙は、本業務の全部又は一部を第三者に再委託してはならない。' : '乙は、甲の事前の書面（電磁的方法を含む。）による承諾を得た場合に限り、本業務の一部を第三者に再委託することができる。'] })
  }
  if (c.confidentiality) {
    clauses.push({
      title: '秘密保持',
      body: ['甲及び乙は、本契約に関して知り得た相手方の技術上又は営業上の情報を、相手方の事前の承諾なく第三者に開示し、又は本契約の目的以外に使用してはならない。ただし、公知の情報、既に保有していた情報及び正当な権限を有する第三者から取得した情報を除く。', '前項の義務は、本契約の終了後も3年間存続する。'],
    })
  }
  clauses.push({
    title: '契約期間',
    body: [
      `本契約の有効期間は、${isIsoDate(c.periodStart) ? formatDateJa(c.periodStart) : '【開始日】'}から${isIsoDate(c.periodEnd) ? formatDateJa(c.periodEnd) : '【終了日】'}までとする。`,
      ...(c.autoRenew ? ['期間満了の1か月前までに甲乙いずれからも書面による申出がないときは、本契約は同一条件で1年間更新され、以後も同様とする。'] : []),
    ],
  })
  clauses.push({
    title: '解除',
    body: ['甲又は乙は、相手方が本契約に違反し、相当の期間を定めて催告したにもかかわらず是正されないときは、本契約を解除することができる。', '甲又は乙は、相手方が支払停止、破産手続開始の申立て等を受けたときは、催告なく直ちに本契約を解除することができる。'],
  })
  clauses.push({
    title: '損害賠償',
    body: [`甲又は乙は、本契約に違反して相手方に損害を与えたときは、その損害を賠償する。${c.liabilityCap ? 'ただし、乙の賠償額は、故意又は重大な過失がある場合を除き、本契約に基づき甲が乙に支払った報酬の総額を上限とする。' : ''}`],
  })
  if (c.antiSocial) {
    clauses.push({ title: '反社会的勢力の排除', body: ['甲及び乙は、自己が暴力団、暴力団員その他の反社会的勢力に該当しないこと、及び将来にわたっても該当しないことを表明し、保証する。相手方がこれに違反したときは、催告なく本契約を解除することができる。'] })
  }
  if (c.extraClauses.trim()) clauses.push({ title: '特約', body: c.extraClauses.trim().split(/\n{2,}/) })
  clauses.push({ title: '協議', body: ['本契約に定めのない事項又は本契約の解釈について疑義が生じた事項は、甲乙誠実に協議して解決する。'] })
  clauses.push({ title: '管轄', body: [`本契約に関する紛争については、${or(c.court, '【裁判所名】')}を第一審の専属的合意管轄裁判所とする。`] })
  return clauses
}

/** 後文（署名の前の文） */
export const closingText = (c: ContractInput) =>
  c.copies === 'paper2'
    ? '本契約の成立を証するため、本書2通を作成し、甲乙記名押印のうえ、各1通を保有する。'
    : '本契約の成立を証するため、本契約書の電磁的記録を作成し、甲乙合意の後電子署名を施し、各自その電磁的記録を保管する。'

export function checkContract(c: ContractInput): Issue[] {
  const issues: Issue[] = []
  const req = (field: keyof ContractInput, label: string) => {
    if (!String(c[field]).trim()) issues.push({ field, severity: 'error', message: `「${label}」が未記入です。` })
  }
  req('clientName', '委託者（甲）の名称')
  req('contractorName', '受託者（乙）の名称')
  req('workDescription', '業務の内容')
  req('rewardAmount', '報酬の額')
  if (!c.contractDate) issues.push({ field: 'contractDate', severity: 'warning', message: '契約日が未記入です。' })
  if (!c.periodStart || !c.periodEnd) issues.push({ field: 'periodStart', severity: 'warning', message: '契約期間が未記入です。' })
  else if (c.periodEnd < c.periodStart) issues.push({ field: 'periodEnd', severity: 'error', message: '契約期間の終わりが始まりより前です。' })
  if (!c.court.trim()) issues.push({ field: 'court', severity: 'warning', message: '管轄裁判所が未記入です（例: 東京地方裁判所）。' })
  if (c.copies === 'paper2') issues.push({ severity: 'info', message: '紙の業務委託契約書は、内容によって印紙税の課税文書（第2号文書・第7号文書）になることがあります。電子契約なら印紙は不要です。' })
  issues.push({ severity: 'info', message: 'フリーランスに委託する場合、この契約書とは別に（または契約書の中で）取引条件の明示が必要です。「取引条件明示書」で漏れを確認できます。' })
  return issues
}
