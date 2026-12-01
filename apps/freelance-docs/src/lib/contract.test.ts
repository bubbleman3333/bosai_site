import { describe, expect, it } from 'vitest'
import { buildClauses, checkContract, closingText, emptyContract, normalizeContract, type ContractInput } from './contract'

const c = (p: Partial<ContractInput> = {}): ContractInput => ({
  ...emptyContract(),
  clientName: '株式会社甲',
  contractorName: '山田',
  workDescription: 'Webサイトの制作',
  rewardAmount: '300000',
  contractDate: '2026-12-01',
  periodStart: '2026-12-01',
  periodEnd: '2027-03-31',
  court: '東京地方裁判所',
  ...p,
})
const titles = (x: ContractInput) => buildClauses(x).map((k) => k.title)
const text = (x: ContractInput) => buildClauses(x).flatMap((k) => k.body).join('\n')

describe('業務委託契約書のひな形', () => {
  it('既定の条項', () => {
    expect(titles(c())).toEqual(['目的', '委託業務', '報酬及び支払', '費用', '検収', '権利の帰属', '再委託', '秘密保持', '契約期間', '解除', '損害賠償', '反社会的勢力の排除', '協議', '管轄'])
    expect(text(c())).toContain('金300,000円（消費税等別）')
    expect(text(c())).toContain('月末締め翌月末払いとする')
    expect(text(c())).toContain('2026年12月1日から2027年3月31日まで')
    expect(text(c())).toContain('東京地方裁判所')
  })
  it('選ばなかった条項は除き、番号を詰める', () => {
    const t = titles(c({ confidentiality: false, subcontract: 'free', antiSocial: false }))
    expect(t).not.toContain('秘密保持')
    expect(t).not.toContain('再委託')
    expect(t).not.toContain('反社会的勢力の排除')
    expect(t).toHaveLength(11)
  })
  it('報酬の種類・税・支払条件の手入力', () => {
    expect(text(c({ rewardType: 'monthly', rewardTax: 'included' }))).toContain('月額金300,000円（消費税等込み）')
    expect(text(c({ rewardType: 'hourly', rewardAmount: '5,000' }))).toContain('1時間あたり金5,000円')
    expect(text(c({ rewardAmount: '' }))).toContain('【金額】')
    expect(text(c({ paymentTermsText: '納品月の翌月15日までに支払う。' }))).toContain('納品月の翌月15日までに支払う。')
    expect(text(c({ paymentTerms: 'x' }))).toContain('【支払条件】')
  })
  it('権利の帰属・人格権・責任の上限・自動更新・費用・特約', () => {
    expect(text(c({ ip: 'retain' }))).toContain('乙に留保')
    expect(text(c({ ip: 'retain' }))).not.toContain('著作者人格権')
    expect(text(c({ ip: 'transferOnDelivery' }))).toContain('納品時に')
    expect(text(c({ moralRights: false }))).not.toContain('著作者人格権')
    expect(text(c({ liabilityCap: false }))).not.toContain('上限')
    expect(text(c({ autoRenew: false }))).not.toContain('更新')
    expect(text(c({ expenses: 'contractor' }))).toContain('乙の負担')
    expect(text(c({ subcontract: 'forbid' }))).toContain('再委託してはならない')
    expect(buildClauses(c({ extraClauses: '第一の特約\n\n第二の特約' })).find((k) => k.title === '特約')?.body).toEqual(['第一の特約', '第二の特約'])
    expect(text(c({ deliverables: 'ソースコード' }))).toContain('ソースコード')
    expect(text(c({ workDescription: '', court: '', periodStart: '' }))).toContain('【業務の内容】')
  })
  it('後文（紙・電子）', () => {
    expect(closingText(c({ copies: 'paper2' }))).toContain('本書2通')
    expect(closingText(c())).toContain('電磁的記録')
  })
  it('チェック', () => {
    const f = (x: ContractInput) => checkContract(x).map((i) => `${i.severity}:${i.field ?? ''}`)
    expect(f(c()).filter((x) => !x.startsWith('info'))).toEqual([])
    expect(f(c({ clientName: '', rewardAmount: ' ' }))).toEqual(expect.arrayContaining(['error:clientName', 'error:rewardAmount']))
    expect(f(c({ periodEnd: '2026-01-01' }))).toContain('error:periodEnd')
    expect(f(c({ periodEnd: '', contractDate: '', court: '' }))).toEqual(expect.arrayContaining(['warning:periodStart', 'warning:contractDate', 'warning:court']))
    expect(f(c({ copies: 'paper2' })).filter((x) => x === 'info:')).toHaveLength(2)
  })
  it('保存データの読み込み', () => {
    expect(normalizeContract({ clientName: 'X', ip: 'bad', autoRenew: 'yes' })).toMatchObject({ clientName: 'X', ip: 'transferOnPayment', autoRenew: true })
    expect(normalizeContract(null)).toEqual(emptyContract())
  })
})
