// 字典项归属键探针：字段配了 enumCode 后，字典页的选项数、选项管理、枚举映射都必须按 enumCode 取项
//
// 为什么必须实跑：字典项从「按字段 dictCode 挂」迁到「按枚举字典 enumCode 挂」后，
// 字典页仍按 dictCode 查，列表显示 0 项、抽屉空白、映射下拉无可选字典；mock 全 @ts-nocheck，静态检查零感知。

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
const out = (s: string) => process.stdout.write(s + '\n')

const reg: any = await boot()
const call = (url: string, params: any = {}) => {
  const handler = reg.matchMock('GET', url)
  if (!handler) throw new Error(`端点未注册：GET ${url}`)
  return handler({ params, url })
}
const items = (key: string) => call('/admin/sys/dict/item/list', { dictCode: key }).list || []

// 1) 字典页聚合列表：配了 enumCode 的选项型字段，选项数 = 该 enumCode 下启用项数
const groups = call('/admin/sys/dict/definition/groups', { page: 1, pageSize: 10000 }).list
const { mockDictDefinitions } = await import('@/mock/dictionary')
const defById = new Map(mockDictDefinitions.map((d: any) => [d.id, d]))
let enumGroups = 0
for (const g of groups) {
  const primary: any = defById.get(g.primaryId)
  if (!primary?.enumCode) continue
  enumGroups++
  const expected = items(primary.enumCode).filter((it: any) => it.status === 1).length
  ok(
    g.itemCount === expected,
    `列表选项数 ${g.dictName}(${g.dictCode}) 期望 ${expected} 实得 ${g.itemCount}`
  )
}
ok(enumGroups > 0, '至少有一个配了 enumCode 的字段组')

// 2) 截图里的字段：客户等级 / 客户来源 / 客户类型 / 商机状态 必须有项
for (const code of ['customerGrade', 'customerSource', 'customerType']) {
  const g = groups.find((x: any) => x.dictCode === code && x.menu === 'customer')
  ok(!!g && g.itemCount > 0, `${code} 列表选项数 > 0（实得 ${g?.itemCount}）`)
}
const stageGroup = groups.find((x: any) => x.primaryId === 1130)
ok(stageGroup?.itemCount === 8, `商机状态选项数 8（实得 ${stageGroup?.itemCount}）`)
const stageEntry = call('/admin/sys/dict/item/list', { dictCode: 'opportunity_stage' })
ok(stageEntry.valueType === 'number', '商机状态字典值类型为 number（与业务 stage 数字一致）')
ok(
  stageEntry.list.every((it: any) => it.preset === 1),
  '商机状态字典项全部为系统预置（状态机值不可删、停、改编码）'
)

// 3) 定义详情（抽屉/编辑弹窗消费）：itemCount 同口径
for (const d of mockDictDefinitions.filter((x: any) => x.enumCode).slice(0, 30)) {
  const detail = call(`/admin/sys/dict/definition/detail/${d.id}`)
  const expected = items(d.enumCode).filter((it: any) => it.status === 1).length
  ok(
    detail.itemCount === expected,
    `详情选项数 ${d.dictName}#${d.id} 期望 ${expected} 实得 ${detail.itemCount}`
  )
}

// 4) 映射可选字典：全量模式包含全部枚举字典，默认模式至少含客户等级
const allOpts = call('/admin/sys/dict/enum/options', { all: 1 })
ok(
  allOpts.some((o: any) => o.dictCode === 'customer_grade'),
  '映射全量选项含 customer_grade'
)
const selectable = call('/admin/sys/dict/enum/options', {})
ok(
  selectable.length > 0 && selectable.every((o: any) => o.itemCount > 0),
  '映射可选字典非空且均有启用项'
)

// 5) 业务编辑表单链路：客户档案表单位置的选项型字段，按 enumCode || dictCode 取到的启用项必须非空
const formFields =
  call('/admin/sys/dict/placement/fields-by-location', {
    menu: 'customer',
    subPage: 'customer_detail',
    subModule: 'basic_info'
  }).list || []
const optionFields = formFields.filter(
  (f: any) => f.enumCode && ['select', 'multiSelect', 'radio', 'checkbox'].includes(f.fieldType)
)
ok(
  optionFields.length > 0,
  `客户基本信息位置有配 enumCode 的选项型字段（${optionFields.length} 个）`
)
for (const f of optionFields) {
  const n = items(f.enumCode).filter((it: any) => it.status === 1).length
  ok(n > 0, `编辑表单 ${f.dictName}(${f.enumCode}) 启用项 ${n}`)
}

// 6) 共用枚举字典提示：客户档案的「行业线」详情必须列出商机侧共用字段，且不含自身
const industry: any = mockDictDefinitions.find(
  (d: any) => d.enumCode === 'industry_line' && d.menu === 'customer'
)
const industryDetail = industry && call(`/admin/sys/dict/definition/detail/${industry.id}`)
ok(
  !!industryDetail?.sharedFields?.some((s: string) => s.includes('商机')),
  `行业线共用字段含商机侧（实得 ${industryDetail?.sharedFields?.join('、')}）`
)
ok(
  !industryDetail?.sharedFields?.includes(`${industry?.menuName}·${industry?.dictName}`),
  '行业线共用字段不含自身'
)
ok(industryDetail?.enumName === '行业线', `行业线 enumName（实得 ${industryDetail?.enumName}）`)

// 7) 选项型字段不再有「0 项」：要么有字典项，要么标为业务数据来源
const OPTION_TYPES_ALL = ['select', 'multiSelect', 'radio', 'checkbox', 'cascader']
const zeroLeft = groups.filter(
  (g: any) =>
    OPTION_TYPES_ALL.includes(g.fieldType) && !g.itemCount && g.optionSource !== 'business'
)
// 标书章节没有状态值：章节「状态」字段及其编排列已删除，不得回流
ok(!groups.some((g: any) => g.dictCode === 'bidDocSectionStatus'), '标书章节状态字段已删除')
ok(
  zeroLeft.length === 0,
  `仍为 0 项的选项型字段：${zeroLeft.map((g: any) => `${g.primaryId}${g.dictName}`).join('、')}`
)
const businessCount = groups.filter((g: any) => g.optionSource === 'business').length
// 24 个基线 + 资信证照负责人 83009 + 地域人员配置页接收人/线索查看人/商机查看人 86301/86341/86361
ok(businessCount === 28, `业务数据来源字段 28 个（实得 ${businessCount}）`)
// 登记的 enumCode 必须真实存在于枚举字典，且值类型与业务值一致的抽样
const enumAll = call('/admin/sys/dict/enum/options', { all: 1 })
const enumKeys = new Set(enumAll.map((o: any) => o.dictCode))
for (const d of mockDictDefinitions.filter((x: any) => x.enumCode)) {
  ok(enumKeys.has(d.enumCode), `定义 ${d.id} 引用的枚举字典 ${d.enumCode} 不存在`)
}
ok(
  call('/admin/sys/dict/item/list', { dictCode: 'user_status' }).valueType === 'number',
  '用户状态字典值类型为 number'
)

// 8) 状态常量名称跟随字典：把商机状态「谈判中」改名后同步，常量与标签映射都要变，颜色不动
{
  const { syncDictLabels } = await import('@/composables/dictLabelSync')
  const opp: any = await import('@/api/opportunity')
  const clue: any = await import('@/api/clue')
  const { invalidateDictOptions } = await import('@/composables/useDictOptions')
  const { mockDictItems } = await import('@/mock/dict/itemMappingCrud')
  const item: any = mockDictItems.find(
    (it: any) => it.dictCode === 'opportunity_stage' && it.itemCode === '3'
  )
  const colorBefore = opp.stageTagMap[3].color
  item.itemName = '谈判阶段'
  invalidateDictOptions()
  await syncDictLabels()
  ok(
    opp.STAGE_OPTIONS.find((o: any) => o.value === 3)?.label === '谈判阶段',
    `STAGE_OPTIONS 跟随改名（实得 ${opp.STAGE_OPTIONS.find((o: any) => o.value === 3)?.label}）`
  )
  ok(opp.stageTagMap[3].label === '谈判阶段', 'stageTagMap 跟随改名')
  ok(opp.stageTagMap[3].color === colorBefore, 'stageTagMap 颜色不变')
  ok(opp.STAGE_OPTIONS.length === 7, 'STAGE_OPTIONS 项数不变（不含作废）')
  ok(clue.sourceTypeMap[1] === '爬虫线索', '未改名的常量保持原文')
  item.itemName = '谈判中'
  invalidateDictOptions()
  await syncDictLabels()
  ok(opp.stageTagMap[3].label === '谈判中', '改回后同步恢复')

  // 按名称取色的标签（无 color 字段）：改名后颜色仍按原名称取，不变色
  const { businessStatusTagColor } = await import('@/utils/businessStatusTag')
  const assigned: any = mockDictItems.find(
    (it: any) => it.dictCode === 'clue_assign_status' && it.itemCode === '2'
  )
  const colorOfAssigned = businessStatusTagColor(clue.clueAssignStatusMap[2].label)
  assigned.itemName = '已指派'
  invalidateDictOptions()
  await syncDictLabels()
  ok(clue.clueAssignStatusMap[2].label === '已指派', '线索分配状态跟随改名')
  ok(
    businessStatusTagColor(clue.clueAssignStatusMap[2].label) === colorOfAssigned,
    '改名后标签颜色不变'
  )
  // 详情的转化状态与筛选下拉同口径
  const convertedItem: any = mockDictItems.find(
    (it: any) => it.dictCode === 'clue_convert_status' && it.itemCode === 'converted'
  )
  convertedItem.itemName = '已转为商机'
  invalidateDictOptions()
  await syncDictLabels()
  ok(
    clue.clueConvertStateOf({ converted: true })?.label === '已转为商机',
    '线索详情转化状态跟随字典'
  )
  assigned.itemName = '已分配'
  convertedItem.itemName = '已转商机'
  invalidateDictOptions()
  await syncDictLabels()

  // 改名再改回不留残留：曾临时改成别的状态原文（「已驳回」），改回后「已驳回」仍按自己的原文取色
  const { originalLabelOf } = await import('@/composables/dictLabelOriginal')
  assigned.itemName = '已驳回'
  invalidateDictOptions()
  await syncDictLabels()
  ok(originalLabelOf('已驳回') === '已分配', '临时改名期间按原文取色')
  assigned.itemName = '已分配'
  invalidateDictOptions()
  await syncDictLabels()
  ok(originalLabelOf('已驳回') === '已驳回', '改回原文后不残留旧登记')
}

// 9) 停用项兜底：存量值是已停用项时，表单选项补回该项（标「已停用」），新选仍只有启用项
{
  const { effectScope, nextTick } = await import('vue')
  const { useDictOptions, invalidateDictOptions } = await import('@/composables/useDictOptions')
  const { mockDictItems } = await import('@/mock/dict/itemMappingCrud')
  const stop: any = mockDictItems.find(
    (it: any) => it.dictCode === 'crawler_status' && it.itemCode === '0'
  )
  stop.status = 0
  invalidateDictOptions()
  const scope = effectScope()
  const api: any = scope.run(() => useDictOptions('crawler_status'))
  await api.reload()
  await nextTick()
  ok(api.options.value.length === 1, `停用后启用项只剩 1 个（实得 ${api.options.value.length}）`)
  const withStopped = api.optionsWithCurrent(0)
  ok(
    withStopped.some((o: any) => o.value === 0 && o.label.includes('已停用')),
    `当前值为停用项时补回并标注（实得 ${JSON.stringify(withStopped)}）`
  )
  ok(api.optionsWithCurrent(1).length === 1, '当前值为启用项时不额外补项')
  ok(api.optionsWithCurrent(undefined).length === 1, '无当前值时只有启用项')
  scope.stop()

  // 配置驱动表单：buildFieldContext 把停用项放进 disabledOptionsMap，不进候选 optionsMap
  const { buildFieldContext } = await import('@/components/DynamicForm/dataSources')
  const statusField: any = {
    dictCode: 'crawlerStatus',
    dataKey: 'status',
    enumCode: 'crawler_status',
    fieldType: 'select'
  }
  const ctx: any = await buildFieldContext([statusField])
  ok(
    (ctx.optionsMap.status || []).length === 1,
    `动态表单候选只含启用项（实得 ${JSON.stringify(ctx.optionsMap.status)}）`
  )
  ok(
    (ctx.disabledOptionsMap?.status || []).some((o: any) => o.value === 0),
    '动态表单停用项进 disabledOptionsMap 供回显'
  )
  const pageOptions = { status: [{ label: '页面注入', value: 9 }] }
  const ctxPage: any = await buildFieldContext([statusField], {}, pageOptions)
  ok(!ctxPage.disabledOptionsMap?.status, '页面注入选项的字段不补字典停用项')
  stop.status = 1
  invalidateDictOptions()
}

// DUMP=1：列出全部 0 项的选项型字段组（只输出、不断言），供排查「字段要选项但没有字典项」
if (process.env.DUMP === '1') {
  const OPTION_TYPES = ['select', 'multiSelect', 'radio', 'checkbox', 'cascader']
  for (const g of groups) {
    if (!OPTION_TYPES.includes(g.fieldType) || g.itemCount > 0) continue
    const primary: any = defById.get(g.primaryId)
    const where = g.positions.map((p: any) => `${p.menu}/${p.subPage}/${p.subModule}`).join(',')
    out(
      `ZERO ${g.primaryId} ${g.dictName} ${g.dictCode} type=${g.fieldType} enum=${primary?.enumCode || '-'} ${where}`
    )
  }
}

out(failures.slice(0, 20).join('\n'))
out(`断言 ${asserted}，通过 ${passed}，失败 ${failures.length}`)
process.exit(failures.length ? 1 : 0)
