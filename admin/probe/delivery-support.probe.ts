// 合同交付信息「支撑型/自营型」探针
//
// 被测对象：按 2026-10「支撑型」字段表（F:\临时文件\支撑型.xlsx，37 行 + 法审两个子项）重做的
// 支撑型 39 个字段，在三张表（字段定义 / 位置绑定 / 联动规则）之间的一致性、联动引擎显隐求值、
// 详情 schema 与编排对齐、种子数据落在新枚举内。mock 全 @ts-nocheck，绑定 id 错配只有实跑能发现。

import { boot } from './entry'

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
const LOC = { menu: 'contract', subPage: 'contract_draft', subModule: 'delivery_support' }
const fieldsByLoc = (p: any) =>
  (call('GET', '/admin/sys/dict/placement/fields-by-location', { params: p }) as any)?.list ?? []
const linkageList = (p: any) =>
  (call('GET', '/admin/sys/dict/linkage/list', { params: p }) as any)?.list ?? []
/** 选项已迁入枚举字典：按字段 enumCode 取启用项名称，组装成「数据键 → 选项名称数组」 */
const optionsFromDict = (list: any[]) => {
  const map: Record<string, string[]> = {}
  for (const f of list.filter((x) => x.enumCode)) {
    const items =
      (call('GET', '/admin/sys/dict/item/list', { params: { dictCode: f.enumCode } }) as any)
        ?.list ?? []
    map[f.dataKey || f.dictCode] = items
      .filter((it: any) => it.status === 1)
      .map((it: any) => it.itemName)
  }
  return map
}

// 字段表顺序（编码｜标签｜编排必填｜控件类型）；最后两项是「是否法务报审」是/否的两个分支
const EXPECTED: [string, string, number, string][] = [
  ['businessType', '业务类型', 1, 'select'],
  // 全站统一叫「开票税率」且可多选（见 src/mock/dict/fields/delivery.ts 注释）
  ['invoiceTaxRate', '开票税率', 1, 'multiSelect'],
  ['customerTaxRate', '向客户收取税率', 1, 'text'],
  ['taxStandard', '税金收取标准', 1, 'select'],
  ['taxStandardOther', '税金收取标准其他说明', 1, 'text'],
  ['invoiceContent', '开票内容', 1, 'select'],
  ['mgmtFeeStandard', '管理费收取标准', 1, 'text'],
  ['otherSettle', '其他结算内容', 0, 'textarea'],
  ['allowAdvance', '是否同意垫资', 1, 'select'],
  ['advanceForm', '垫资形式', 1, 'select'],
  ['advanceConfirmFile', '垫资确权方式', 1, 'file'],
  ['maxAdvanceAmount', '最高垫资金额（元）', 1, 'number'],
  ['advancePeriod', '垫资期限（月）', 1, 'number'],
  ['advanceInterest', '垫资利息结算标准', 1, 'text'],
  ['disabilityFund', '残保金是否收取', 1, 'select'],
  ['disabilityFundRule', '残保金收取规则', 1, 'text'],
  ['unionFee', '工会费是否收取', 1, 'select'],
  ['unionFeeRule', '工会费收取返还规则', 1, 'text'],
  ['recruitFee', '招聘费是否收取', 1, 'select'],
  ['recruitFeeRule', '招聘费收取规则', 1, 'text'],
  ['safetyAgreementMode', '安全管理责任约定方式', 1, 'select'],
  ['safetyHandling', '安全管理责任处理', 1, 'select'],
  ['safetyBearing', '安全管理责任承担', 1, 'select'],
  ['disputeAgreementMode', '劳动争议责任约定方式', 1, 'select'],
  ['disputeHandling', '劳动争议责任处理', 1, 'select'],
  ['disputeBearing', '劳动争议责任承担', 1, 'select'],
  ['tortAgreementMode', '职务侵权责任约定方式', 1, 'select'],
  ['tortHandling', '职务侵权责任处理', 1, 'select'],
  ['tortBearing', '职务侵权责任承担', 1, 'select'],
  ['riskFundAccrue', '项目风险金是否计提', 1, 'select'],
  ['riskFundMode', '项目风险金计提方式', 1, 'select'],
  ['riskFundStandard', '项目风险金计提标准', 1, 'number'],
  // 「预留」已更名「计提2」（字段定义/联动规则/schema/导入/种子同口径）
  ['hasReserve', '是否有计提2', 1, 'select'],
  ['reserveBase', '计提2基准', 0, 'text'],
  ['reserveRatio', '计提2比例', 0, 'text'],
  ['contractChanges', '合同修改之处', 1, 'textarea'],
  ['legalOpinion', '是否法务报审', 1, 'select'],
  ['legalOpinionFile', '法务报审意见', 1, 'file'],
  ['legalExemptReason', '免法审原因', 1, 'select']
]
// 字段表里的下拉选项原文（顺序照抄）
const OPTIONS: Record<string, string> = {
  businessType:
    '服务外包（支撑型）/服务外包（全风险）/服务外包（灵活用工）/服务外包（岗位外包）/' +
    '服务外包（业务外包）/派遣服务（人事派遣）/现代服务（人事服务）/进销类业务',
  taxStandard: '服务管理费/代收代付费/开票金额/其他',
  allowAdvance: '是/否',
  advanceForm: '协议垫资/非协议垫资',
  disabilityFund: '是/否',
  unionFee: '是/否',
  recruitFee: '是/否',
  safetyAgreementMode: '协议约定/会议纪要约定/口头约定',
  safetyHandling: '安全事故由客户介入处理/安全事故由我司处理',
  safetyBearing: '客户承担经济补偿/共同承担经济补偿/我司承担经济补偿/下游承担',
  disputeAgreementMode: '协议约定/会议纪要约定/口头约定',
  disputeHandling: '劳动争议由客户介入处理/劳动争议由我司处理',
  disputeBearing: '客户承担经济补偿/共同承担经济补偿/我司承担经济补偿/下游承担',
  // 按字段表原样（与安全/劳动争议同构字段相反，不调换）
  tortAgreementMode: '职务侵权由客户介入处理/职务侵权由我司处理',
  tortHandling: '协议约定/会议纪要约定/口头约定',
  tortBearing: '客户承担经济补偿/共同承担经济补偿/我司承担经济补偿/下游承担',
  riskFundAccrue: '是/否',
  riskFundMode: '人数/收入金额',
  hasReserve: '是/否',
  legalOpinion: '是/否',
  legalExemptReason: '我司标准模版/已报审过版本/已签订备忘录/框架协议下的子合同'
}
// ==================== 1. 位置绑定 + 字段定义 + 选项 ====================
async function probePlacement() {
  const list: any[] = fieldsByLoc(LOC)
  eq(list.length, EXPECTED.length, '绑定｜支撑型字段数')
  eq(list.filter((f) => f.nodeType !== 'field').length, 0, '绑定｜无分组节点')
  EXPECTED.forEach(([code, label, required, type], i) => {
    const f = list[i]
    eq(f?.dictCode, code, `绑定｜第${i + 1}位编码`)
    eq(f?.dictName, label, `绑定｜${code} 标签（命中本位置定义）`)
    eq(f?.required, required, `绑定｜${code} 编排必填`)
    eq(f?.fieldType, type, `定义｜${code} 控件类型`)
    ok(f?.defId != null, `绑定｜${code} 有字段定义`)
  })
  const ids = list.map((f) => f.id)
  eq(new Set(ids).size, ids.length, '绑定｜位置内绑定 id 不重复')
  // 原 26 项口径里、新表没有的字段必须全部移出
  const removed = [
    'residentService',
    'residentServiceDesc',
    'invoiceType',
    'settleCycle',
    'advanceAgreement',
    'socialInsurance',
    'housingFund',
    'commercialInsurance',
    'mgmtFeeRate',
    'settleMode'
  ]
  const left = list.filter((f) => removed.includes(f.dictCode)).map((f) => f.dictCode)
  eq(left.join(','), '', '绑定｜旧字段已移出')
  const byCode = new Map(list.map((f) => [f.dictCode, f]))
  // 字段表合并备注「默认是否」覆盖工会费/招聘费；残保金是否收取在合并区外
  eq(byCode.get('unionFee')?.defaultValue, '否', '定义｜工会费默认否')
  eq(byCode.get('recruitFee')?.defaultValue, '否', '定义｜招聘费默认否')
  ok(byCode.get('disabilityFund')?.defaultValue == null, '定义｜残保金不设默认')

  const SUPPORT_OPTIONS = optionsFromDict(list)
  for (const [code, text] of Object.entries(OPTIONS)) {
    eq((SUPPORT_OPTIONS[code] as string[] | undefined)?.join('/'), text, `选项｜${code}`)
  }
  ok((SUPPORT_OPTIONS.invoiceTaxRate as string[])?.length > 0, '选项｜开票税率有内置取值')
  ok((SUPPORT_OPTIONS.invoiceContent as string[])?.length > 0, '选项｜开票内容有内置取值')
  // 注入的选项必须都落在本位置字段上，否则是写错编码
  const extra = Object.keys(SUPPORT_OPTIONS).filter((c) => !byCode.has(c))
  eq(extra.join(','), '', '选项｜无本位置不存在的编码')
  return list
}
// ==================== 2. 全局唯一性 + 职务侵权释义 ====================
async function probeUniqueness() {
  const { mockDictDefinitions } = await import('@/mock/dictionary')
  for (const c of ['tortAgreementMode', 'tortHandling', 'tortBearing']) {
    const def = mockDictDefinitions.find(
      (d: any) => d.dictCode === c && d.subModule === LOC.subModule
    )
    ok(String(def?.remark).startsWith('职务侵权：'), `定义｜${c} 带职务侵权释义`)
  }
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
// 目标<-源:值（全部 hide + ne：源值不等于比较值时隐藏）
const EXPECTED_RULES = [
  'taxStandardOther<-taxStandard:其他',
  'advanceForm<-allowAdvance:是',
  'advanceConfirmFile<-advanceForm:协议垫资',
  'maxAdvanceAmount<-allowAdvance:是',
  'advancePeriod<-allowAdvance:是',
  'advanceInterest<-allowAdvance:是',
  'disabilityFundRule<-disabilityFund:是',
  'unionFeeRule<-unionFee:是',
  'recruitFeeRule<-recruitFee:是',
  'riskFundMode<-riskFundAccrue:是',
  'riskFundStandard<-riskFundAccrue:是',
  'reserveBase<-hasReserve:是',
  'reserveRatio<-hasReserve:是',
  'legalOpinionFile<-legalOpinion:是',
  'legalExemptReason<-legalOpinion:否'
]

async function probeLinkage(list: any[]) {
  const { applyLinkage } = await import('@/components/DynamicForm/linkageEngine')
  const rules: any[] = linkageList(LOC)
  eq(rules.length, EXPECTED_RULES.length, '联动｜支撑型规则数')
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
  const adv = visible({ allowAdvance: '是' })
  for (const c of ['advanceForm', 'maxAdvanceAmount', 'advancePeriod', 'advanceInterest']) {
    ok(!empty.includes(c), `引擎｜空表单 ${c} 隐藏`)
    ok(adv.includes(c), `引擎｜同意垫资时 ${c} 可见`)
  }
  ok(!adv.includes('advanceConfirmFile'), '引擎｜未选垫资形式时确权方式隐藏')
  ok(
    visible({ allowAdvance: '是', advanceForm: '协议垫资' }).includes('advanceConfirmFile'),
    '引擎｜协议垫资时确权方式可见'
  )
  ok(
    !visible({ allowAdvance: '是', advanceForm: '非协议垫资' }).includes('advanceConfirmFile'),
    '引擎｜非协议垫资时确权方式隐藏'
  )
  ok(visible({ taxStandard: '其他' }).includes('taxStandardOther'), '引擎｜税金其他出说明')
  ok(!visible({ taxStandard: '开票金额' }).includes('taxStandardOther'), '引擎｜非其他无说明')
  const fees = visible({ disabilityFund: '是', unionFee: '是', recruitFee: '是' })
  for (const c of ['disabilityFundRule', 'unionFeeRule', 'recruitFeeRule']) {
    ok(!empty.includes(c), `引擎｜空表单 ${c} 隐藏`)
    ok(fees.includes(c), `引擎｜收取时 ${c} 可见`)
  }
  const risk = visible({ riskFundAccrue: '是', hasReserve: '是' })
  for (const c of ['riskFundMode', 'riskFundStandard', 'reserveBase', 'reserveRatio']) {
    ok(risk.includes(c), `引擎｜选是时 ${c} 可见`)
  }
  const yes = visible({ legalOpinion: '是' })
  ok(
    yes.includes('legalOpinionFile') && !yes.includes('legalExemptReason'),
    '引擎｜是否法务报审=是 只出报审意见'
  )
  const no = visible({ legalOpinion: '否' })
  ok(
    no.includes('legalExemptReason') && !no.includes('legalOpinionFile'),
    '引擎｜是否法务报审=否 只出免法审原因'
  )
}
// ==================== 4. 详情 schema 与种子 ====================
async function probeSchemaAndSeed(list: any[]) {
  const { SUPPORT_SCHEMA, getDeliverySchema } =
    await import('@/views/contract/draft/components/deliveryInfoSchema')
  // 详情只读视图按 schema 取标签：编码集合必须与编排一致，否则新字段在详情里看不到
  eq(
    SUPPORT_SCHEMA.map((f: any) => f.prop).join(','),
    // schema 的 prop 是行上的数据键，编码可与数据键解耦，这里取 dataKey
    list.map((f) => f.dataKey || f.dictCode).join(','),
    'schema｜支撑型编码与编排顺序一致'
  )
  eq(getDeliverySchema('支撑型/自营型'), SUPPORT_SCHEMA, 'schema｜按类别取支撑型')
  eq(
    SUPPORT_SCHEMA.find((f: any) => f.prop === 'contractChanges')?.type,
    'richtext',
    'schema｜合同修改之处为富文本'
  )

  const SUPPORT_OPTIONS = optionsFromDict(list)
  const { mockContracts } = await import('@/mock/contract')
  const seeds = mockContracts.filter(
    (c: any) => c.deliveryCategory === '支撑型/自营型' && c.deliveryInfo
  )
  ok(seeds.length >= 20, `种子｜支撑型合同数 ${seeds.length}（过少则下方断言近乎空跑）`)
  // deliveryInfo 的键是数据键，与编排比对时取 dataKey
  const codes = new Set(list.map((f) => f.dataKey || f.dictCode))
  for (const c of seeds) {
    const info = c.deliveryInfo
    // 种子只能用新字段表里的编码
    const stray = Object.keys(info).filter((k) => !codes.has(k))
    eq(stray.join(','), '', `种子｜合同${c.id} 无字段表外的键`)
    // 有值的下拉字段必须落在注入的选项里
    for (const [k, v] of Object.entries(info)) {
      const opts = SUPPORT_OPTIONS[k] as string[] | undefined
      if (opts && v != null && v !== '') {
        ok(opts.includes(v as string), `种子｜合同${c.id} ${k}=${v}`)
      }
    }
  }
}

async function main() {
  reg = await boot()
  const list = await probePlacement()
  await probeUniqueness()
  await probeLinkage(list)
  await probeSchemaAndSeed(list)
  out(`断言执行数：${asserted}\n通过：${passed}\n失败：${failures.length}`)
  if (asserted < 250) out(`[空跑警告] 实际断言数 ${asserted} < 250，本次结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 250 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
