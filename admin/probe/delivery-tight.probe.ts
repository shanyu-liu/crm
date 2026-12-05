// 合同交付信息「紧密型」探针
//
// 被测对象：按 2026-10「紧密型」字段表（紧密型.xlsx）重做的 42 个字段 + 非国企分组标题，
// 在三张表（字段定义 / 位置绑定 / 联动规则）之间的一致性、联动引擎显隐求值、
// 详情 schema 与编排清单对齐。mock 全 @ts-nocheck，绑定 id 错配只有实跑能发现。

import { boot, approveCustomerPending, PROBE_APPROVER } from './entry'

let passed = 0
const failures: string[] = []
let asserted = 0
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
const TIGHT_LOC = { menu: 'contract', subPage: 'contract_draft', subModule: 'delivery_tight' }
const fieldsByLoc = (p: any) =>
  (call('GET', '/admin/sys/dict/placement/fields-by-location', { params: p }) as any)?.list ?? []
const linkageList = (p: any) =>
  (call('GET', '/admin/sys/dict/linkage/list', { params: p }) as any)?.list ?? []

const GROUP = 'nonSoeGroup'
// 字段表顺序（编码｜标签｜编排必填）；分组标题节点单独断言
const EXPECTED: [string, string, number][] = [
  ['businessType', '业务类型', 1],
  ['invoiceType', '发票类型', 0],
  ['customerTaxRate', '向客户收取税率', 1],
  ['taxStandard', '税金收取标准', 1],
  ['taxStandardOther', '税金收取标准其他说明', 0],
  ['invoiceContent', '开票内容', 1],
  ['mgmtFeeStandard', '管理费收取标准', 1],
  ['mgmtFeeRate', '收取管理费率（%）', 1],
  ['otherSettle', '其他结算内容', 0],
  ['disabilityFund', '残保金是否收取', 1],
  ['disabilityFundRule', '残保金收取规则', 1],
  ['allowAdvance', '是否同意垫资', 1],
  ['maxAdvanceAmount', '最高垫资金额（元）', 1],
  ['advancePeriod', '垫资期限（月）', 1],
  ['advanceInterest', '垫资利息结算标准', 1],
  ['safetyAgreementMode', '安全管理责任约定方式', 0],
  ['safetyHandling', '安全管理责任处理', 0],
  ['safetyBearing', '安全管理责任承担', 0],
  ['disputeAgreementMode', '劳动争议责任约定方式', 0],
  // 与同编码其他页面统一为「劳动争议责任处理」（见 src/mock/dict/fields/delivery.ts 注释）
  ['disputeHandling', '劳动争议责任处理', 0],
  ['disputeBearing', '劳动争议责任承担', 0],
  ['tortAgreementMode', '职务侵权责任约定方式', 1],
  ['tortHandling', '职务侵权责任处理', 1],
  ['tortBearing', '职务侵权责任承担', 1],
  ['riskFundAccrue', '项目风险金是否计提', 1],
  ['riskFundMode', '项目风险金计提方式', 1],
  ['riskFundStandard', '项目风险金计提标准', 1],
  // 「预留」已更名「计提2」（字段定义/联动规则/schema/导入/种子同口径）
  ['hasReserve', '是否有计提2', 1],
  ['reserveBase', '计提2基准', 0],
  ['reserveRatio', '计提2比例', 0],
  ['contractChanges', '合同修改之处', 1],
  ['legalOpinion', '是否法务报审', 1],
  ['legalOpinionFile', '法务报审意见', 1],
  ['legalExemptReason', '免法审原因', 1],
  ['establishDate', '公司成立时间', 1],
  ['taxClearanceStatus', '无欠税证明', 1],
  ['taxClearanceFiles', '无欠税证明附件', 1],
  ['taxClearanceReason', '无证明原因', 1],
  ['soeProjectExperience', '是否承接过国企项目', 1],
  ['soeProjectExample', '国企项目举例', 1],
  ['clientPartyAName', '客户单位的甲方客户名称', 1],
  ['settleMode', '结算模式', 1]
]
// ==================== 1. 位置绑定 + 字段定义 ====================
async function probePlacement() {
  const all: any[] = fieldsByLoc(TIGHT_LOC)
  const group = all.filter((f) => f.nodeType === 'group')
  eq(group.length, 1, '绑定｜恰一个分组节点')
  eq(group[0]?.dictCode, GROUP, '绑定｜分组节点专属编码（供 hiddenCodes 过滤）')
  eq(group[0]?.title, '非国企单位信息', '绑定｜分组标题')
  const list = all.filter((f) => f.nodeType === 'field')
  eq(list.length, EXPECTED.length, '绑定｜紧密型字段数')
  EXPECTED.forEach(([code, label, required], i) => {
    const f = list[i]
    eq(f?.dictCode, code, `绑定｜第${i + 1}位编码`)
    eq(f?.dictName, label, `绑定｜${code} 标签（命中本位置定义）`)
    eq(f?.required, required, `绑定｜${code} 编排必填`)
    ok(f?.defId != null, `绑定｜${code} 有字段定义`)
  })
  // 分组标题紧挨在非国企首字段之前；结算模式按字段表排在最后
  const idxOf = (c: string) => all.findIndex((f) => f.dictCode === c)
  eq(idxOf(GROUP), idxOf('establishDate') - 1, '绑定｜分组位于非国企首字段前')
  eq(idxOf('settleMode'), all.length - 1, '绑定｜结算模式在末位')
  // 职务侵权选项按用户字段表原样（约定方式=由谁处理，处理=约定形式）
  // 选项已迁入枚举字典：按字段 enumCode 取启用项名称，组装成「数据键 → 选项名称数组」
  const TIGHT_OPTIONS: Record<string, string[]> = {}
  for (const f of list.filter((x) => x.enumCode)) {
    const items =
      (call('GET', '/admin/sys/dict/item/list', { params: { dictCode: f.enumCode } }) as any)
        ?.list ?? []
    TIGHT_OPTIONS[f.dataKey || f.dictCode] = items
      .filter((it: any) => it.status === 1)
      .map((it: any) => it.itemName)
  }
  eq(
    (TIGHT_OPTIONS.tortAgreementMode as string[]).join('/'),
    '职务侵权由客户介入处理/职务侵权由我司处理',
    '选项｜职务侵权约定方式=由谁处理'
  )
  eq(
    (TIGHT_OPTIONS.tortHandling as string[]).join('/'),
    '协议约定/会议纪要约定/口头约定',
    '选项｜职务侵权处理=约定形式'
  )
  const ids = all.map((f) => f.id)
  eq(new Set(ids).size, ids.length, '绑定｜位置内绑定 id 不重复')
  const removed = [
    'settleCycle',
    'advanceAgreement',
    'injuryAgreementMode',
    'injuryHandling',
    'injuryBearing',
    'residentService',
    'residentServiceDesc',
    'socialInsurance',
    'housingFund',
    'commercialInsurance',
    'constructionInjury',
    // 紧密型字段表无此 6 项
    'advanceForm',
    'advanceConfirmFile',
    'unionFee',
    'unionFeeRule',
    'recruitFee',
    'recruitFeeRule'
  ]
  const left = list.filter((f) => removed.includes(f.dictCode)).map((f) => f.dictCode)
  eq(left.join(','), '', '绑定｜旧字段已移出')
  const { mockDictDefinitions } = await import('@/mock/dictionary')
  const tightDefs = mockDictDefinitions.filter((d: any) => d.subModule === TIGHT_LOC.subModule)
  const leftDefs = tightDefs.filter((d: any) => removed.includes(d.dictCode))
  eq(leftDefs.map((d: any) => d.dictCode).join(','), '', '定义｜紧密型旧字段定义已删')
  const byCode = new Map(list.map((f) => [f.dictCode, f]))
  eq(byCode.get('legalOpinionFile')?.fieldType, 'file', '定义｜法务报审意见为附件')
  // 字段表未写默认值
  eq(byCode.get('disabilityFund')?.defaultValue ?? null, null, '定义｜残保金是否收取无默认')
  eq(
    (TIGHT_OPTIONS.businessType as string[]).join('/'),
    '业务分包（划小模式）/业务分包（分包模式）/硬转服（结算）',
    '选项｜紧密型业务类型 3 项'
  )
  for (const c of ['advanceForm', 'unionFee', 'recruitFee']) {
    ok(!(c in TIGHT_OPTIONS), `选项｜紧密型无 ${c}`)
  }
  eq(byCode.get('taxClearanceFiles')?.fieldType, 'file', '定义｜无欠税证明附件为附件')
  eq(byCode.get('establishDate')?.fieldType, 'date', '定义｜成立时间为日期')
  return list
}

// ==================== 2. 全局唯一性（定义 id / 绑定 id / 规则 id）====================
async function probeUniqueness() {
  const { mockDictDefinitions } = await import('@/mock/dictionary')
  // 位置接口不透出 remark，释义直接查本位置定义
  const tortDef = mockDictDefinitions.find(
    (d: any) => d.dictCode === 'tortBearing' && d.subModule === TIGHT_LOC.subModule
  )
  ok(String(tortDef?.remark).startsWith('职务侵权：'), '定义｜职务侵权释义')
  const defIds = mockDictDefinitions.map((d: any) => d.id)
  const dupDef = defIds.filter((id: number, i: number) => defIds.indexOf(id) !== i)
  eq(dupDef.join(','), '', '唯一｜字典定义 id 全局不重复')
  const { mockFieldPlacements } = await import('@/mock/dict/fieldPlacements')
  const plIds = mockFieldPlacements.map((p: any) => p.id)
  const dupPl = plIds.filter((id: number, i: number) => plIds.indexOf(id) !== i)
  eq(dupPl.join(','), '', '唯一｜位置绑定 id 全局不重复')
  const rules = (await import('@/mock/dictionaryLinkage')).mockLinkageRules
  const ruleIds = rules.map((r: any) => r.id)
  eq(new Set(ruleIds).size, ruleIds.length, '唯一｜规则 id 全局唯一')
}
// ==================== 3. 联动规则 + 引擎求值 ====================
// 期望映射：目标<-源:值（全部 hide + ne：源值不等于比较值时隐藏）
const EXPECTED_RULES = [
  'taxStandardOther<-taxStandard:其他',
  'maxAdvanceAmount<-allowAdvance:是',
  'advancePeriod<-allowAdvance:是',
  'advanceInterest<-allowAdvance:是',
  'riskFundMode<-riskFundAccrue:是',
  'riskFundStandard<-riskFundAccrue:是',
  'reserveBase<-hasReserve:是',
  'reserveRatio<-hasReserve:是',
  'legalOpinionFile<-legalOpinion:是',
  'legalExemptReason<-legalOpinion:否',
  'taxClearanceFiles<-taxClearanceStatus:有',
  'taxClearanceReason<-taxClearanceStatus:无',
  'soeProjectExample<-soeProjectExperience:是'
]

async function probeLinkage(list: any[]) {
  const { applyLinkage } = await import('@/components/DynamicForm/linkageEngine')
  const rules: any[] = linkageList(TIGHT_LOC)
  eq(rules.length, EXPECTED_RULES.length, '联动｜紧密型规则数')
  const codeById = new Map<number, string>(list.map((f) => [f.id, f.dictCode]))
  const mapping: string[] = []
  for (const r of rules) {
    ok(codeById.has(r.targetPlacementId), `联动｜规则${r.id} 目标在本位置`)
    ok(codeById.has(r.conditions?.[0]?.sourcePlacementId), `联动｜规则${r.id} 源在本位置`)
    eq(r.action, 'hide', `联动｜规则${r.id} 为 hide`)
    eq(r.conditions?.[0]?.operator, 'ne', `联动｜规则${r.id} 运算符 ne`)
    const c = r.conditions[0]
    mapping.push(
      `${codeById.get(r.targetPlacementId)}<-${codeById.get(c.sourcePlacementId)}:${c.value}`
    )
  }
  for (const m of EXPECTED_RULES) ok(mapping.includes(m), `联动｜缺规则 ${m}`)

  const visible = (model: Record<string, unknown>) =>
    applyLinkage(list, rules, model).map((f: any) => f.dictCode)
  const empty = visible({})
  eq(empty.length, EXPECTED.length - EXPECTED_RULES.length, '引擎｜空表单可见字段数')
  for (const c of ['maxAdvanceAmount', 'taxClearanceFiles', 'taxClearanceReason']) {
    ok(!empty.includes(c), `引擎｜空表单 ${c} 隐藏`)
  }
  const adv = visible({ allowAdvance: '是' })
  for (const c of ['maxAdvanceAmount', 'advancePeriod', 'advanceInterest']) {
    ok(adv.includes(c), `引擎｜同意垫资时 ${c} 可见`)
  }
  const has = visible({ taxClearanceStatus: '有' })
  ok(
    has.includes('taxClearanceFiles') && !has.includes('taxClearanceReason'),
    '引擎｜无欠税证明=有 只出附件'
  )
  const none = visible({ taxClearanceStatus: '无' })
  ok(
    none.includes('taxClearanceReason') && !none.includes('taxClearanceFiles'),
    '引擎｜无欠税证明=无 只出原因'
  )
  ok(
    visible({ soeProjectExperience: '是' }).includes('soeProjectExample'),
    '引擎｜承接过=是 出举例'
  )
  // 字段表未写出现条件的两项常显
  for (const c of ['disabilityFundRule', 'clientPartyAName']) {
    ok(empty.includes(c), `引擎｜空表单 ${c} 常显`)
    ok(
      visible({ disabilityFund: '否', soeProjectExperience: '否' }).includes(c),
      `引擎｜父字段为否时 ${c} 仍可见`
    )
  }
  const legal = visible({ legalOpinion: '否' })
  ok(
    legal.includes('legalExemptReason') && !legal.includes('legalOpinionFile'),
    '引擎｜法务报审=否 只出免法审原因'
  )
}
// ==================== 4. 详情 schema 与种子 ====================
async function probeSchemaAndSeed(list: any[]) {
  const { TIGHT_SCHEMA, getDeliverySchema } =
    await import('@/views/contract/draft/components/deliveryInfoSchema')
  // 详情只读视图按 schema 取标签：编码集合必须与编排一致，否则新字段在详情里看不到
  eq(
    TIGHT_SCHEMA.map((f: any) => f.prop).join(','),
    // schema 的 prop 是行上的数据键，编码可与数据键解耦，这里取 dataKey
    list.map((f) => f.dataKey || f.dictCode).join(','),
    'schema｜紧密型编码与编排顺序一致'
  )
  eq(getDeliverySchema('紧密型'), TIGHT_SCHEMA, 'schema｜按类别取紧密型')
  eq(
    TIGHT_SCHEMA.find((f: any) => f.prop === 'contractChanges')?.type,
    'richtext',
    'schema｜合同修改之处为富文本'
  )
  eq(
    TIGHT_SCHEMA.find((f: any) => f.prop === 'disputeHandling')?.label,
    '劳动争议责任处理',
    'schema｜劳动争议处理标签'
  )

  const { mockContracts } = await import('@/mock/contract')
  const tight = mockContracts.filter((c: any) => c.deliveryCategory === '紧密型' && c.deliveryInfo)
  ok(tight.length > 0, '种子｜存在紧密型合同（为 0 则下方断言空跑）')
  const FEE_BASE = [
    '回款金额（含税）',
    '回款金额（不含税）',
    '开票金额（含税）',
    '开票金额（不含税）',
    '其他'
  ]
  const BUSINESS = ['业务分包（划小模式）', '业务分包（分包模式）', '硬转服（结算）']
  // deliveryInfo 的键是数据键，与编排比对时取 dataKey
  const codes = new Set(list.map((f) => f.dataKey || f.dictCode))
  for (const c of tight) {
    const info = c.deliveryInfo
    ok(BUSINESS.includes(info.businessType), `种子｜合同${c.id} 业务类型在紧密型 3 项内`)
    const stray = Object.keys(info).filter((k) => !codes.has(k))
    eq(stray.join(','), '', `种子｜合同${c.id} 无编排外的字段`)
    if (info.mgmtFeeStandard) {
      ok(FEE_BASE.includes(info.mgmtFeeStandard), `种子｜合同${c.id} 管理费标准在新 5 项内`)
    }
  }
}

// ==================== 5. 非国企组取自客户档案（详情读取时实时派生）====================
const NON_SOE_KEYS = [
  'establishDate',
  'taxClearanceStatus',
  'taxClearanceFiles',
  'taxClearanceReason',
  'soeProjectExperience',
  'soeProjectExample',
  'clientPartyAName'
]
async function probeNonSoeDerive() {
  const { mockContracts } = await import('@/mock/contract')
  const custOf = (id: number) => call('GET', `/admin/crm/customer/detail/${id}`) as any
  const detailOf = (id: number) => call('GET', `/admin/crm/contract/detail/${id}`) as any
  const tight = mockContracts.filter((c: any) => c.deliveryCategory === '紧密型')
  let nonSoeHit = 0
  for (const c of tight) {
    const d = detailOf(c.id)
    const cust = custOf(c.customerId)
    const isNonSoe = !!cust?.category && cust.category !== '国企'
    if (isNonSoe) nonSoeHit++
    // 子字段按父字段条件取值（与表单 nonSoeFromCustomer 同口径）
    const cond: Record<string, boolean> = {
      taxClearanceFiles: cust?.taxClearanceStatus === '有',
      taxClearanceReason: cust?.taxClearanceStatus === '无',
      soeProjectExample: cust?.soeProjectExperience === '是'
    }
    for (const k of NON_SOE_KEYS) {
      const empty = k === 'taxClearanceFiles' ? [] : ''
      const want = isNonSoe && cond[k] !== false ? (cust[k] ?? empty) : empty
      eq(
        JSON.stringify(d?.deliveryInfo?.[k]),
        JSON.stringify(want),
        `派生｜合同${c.id}(${cust?.category}) ${k}`
      )
    }
  }
  ok(nonSoeHit > 0, '派生｜存在非国企客户的紧密型合同（为 0 则非国企分支空跑）')
  // 改源再读：改档案后合同详情同步，证明不是快照
  const sample = tight.find((c: any) => {
    const cust = custOf(c.customerId)
    return cust?.category && cust.category !== '国企'
  })
  if (sample) {
    // 走真实写路径改档案（establishDate 不受经验/证明联动清空影响）
    const cust = custOf(sample.customerId)
    // 客户编辑须审批：提交后代审通过才写入
    call('PUT', '/admin/crm/customer/update', {
      data: { ...cust, establishDate: '2001-02-03', ...PROBE_APPROVER }
    })
    approveCustomerPending(call, cust.id)
    const d = detailOf(sample.id)
    eq(d?.deliveryInfo?.establishDate, '2001-02-03', '派生｜改客户档案后合同详情同步')
    call('PUT', '/admin/crm/customer/update', { data: { ...cust, ...PROBE_APPROVER } })
    approveCustomerPending(call, cust.id)
    // 返回浅拷贝：详情对象改动不写回种子
    d.deliveryInfo.establishDate = 'X'
    ok(sample.deliveryInfo?.establishDate !== 'X', '派生｜不写回合同种子')
  }
  out(`[信息] 紧密型合同 ${tight.length} 份，其中非国企客户 ${nonSoeHit} 份`)
}

async function main() {
  reg = await boot()
  const list = await probePlacement()
  await probeUniqueness()
  await probeLinkage(list)
  await probeSchemaAndSeed(list)
  await probeNonSoeDerive()
  out(`断言执行数：${asserted}\n通过：${passed}\n失败：${failures.length}`)
  if (asserted < 200) out(`[空跑警告] 实际断言数 ${asserted} < 200，本次结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 200 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
