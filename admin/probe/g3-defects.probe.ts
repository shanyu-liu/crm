// G3 组疑似缺陷修复探针（用户 2026-12-09 确认修复）
//
// 3.5.8.6-1  系统操作日志按 3.5.1 通用规则：只看得到有权访问的记录的日志，超管看全部
// 3.5.8.8-2  字典项「是否被引用」与删除定义的业务数据检查对全部字典生效
// 3.5.8.8-4  编辑字段定义改所属位置：有编排在用或新位置有同编码定义时拒绝
// 3.5.8.8-7  删除位置绑定 / 画布移除字段：被联动规则引用时拒绝
// 3.5.8.8-8  联动规则启用开关同样检测循环依赖
// 3.5.8.8-9  字典项不再有独立「导出列」位置，导出跟随列表列
// 3.5.8.8-15 「是否必填」筛选不被列表列位置命中
// 3.5.8.8-16 字段定义停用后列表列（及由其派生的导出列）不再显示该列
// mock 全 @ts-nocheck，静态检查测不到，须实跑；被测模块一律 boot 之后动态导入

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
const out = (s: string) => process.stdout.write(s + '\n')
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
function throws(fn: () => unknown, label: string, includes?: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错但成功`)
  } catch (e: any) {
    const msg = String(e?.message || e)
    if (includes && !msg.includes(includes))
      failures.push(`${label}｜文案不含「${includes}」：${msg}`)
    else passed++
  }
}
// 打包为 ESM 后无 __dirname，与其他探针一致按 cwd（admin 根目录）定位源码
const src = (p: string) => readFileSync(path.resolve(process.cwd(), 'src', p), 'utf-8')

async function main() {
  const reg: any = await boot()
  const call = (method: string, url: string, ctx: any = {}) => {
    const h = reg.matchMock(method, url)
    if (!h) throw new Error(`端点未注册：${method} ${url}`)
    return h({ ...ctx, url })
  }
  const audit: any = await import('@/mock/auditLog')
  const org: any = await import('@/mock/organization')
  const scope: any = await import('@/mock/currentDataScope')
  const asSuper = () => audit.setAuditOperator('超级管理员', 1)

  await auditScope(call, audit, org, scope, asSuper)
  await dictUsage(call, asSuper)
  await dictLocationAndLinkage(call, asSuper)
  await dictExportAndFilter(call)

  out(`断言 ${asserted}，通过 ${passed}，失败 ${failures.length}`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  process.exit(failures.length ? 1 : 0)
}

/** 系统操作日志某模块的全部日志（不分页） */
function systemLogs(call, entityType) {
  return call('GET', '/admin/sys/audit-log/page', {
    params: { entityType, page: 1, pageSize: 100000 }
  }).list as any[]
}

// ---------- 3.5.8.6-1 ----------
async function auditScope(call, audit, org, scope, asSuper) {
  const contracts: any[] = (await import('@/mock/contract')).getContractRowsForMockAudit()
  const customers: any[] = (await import('@/mock/customer')).getCustomerRowsForMockAudit()
  const opps: any[] = (await import('@/mock/opportunity')).getOpportunityRowsForMockAudit()
  asSuper()
  const superCounts: Record<string, number> = {}
  const TYPES = ['customer', 'clue', 'opportunity', 'contract', 'bidding', 'biddingFee']
  const ALL = [...TYPES, 'customerKeyPerson', 'dictDefinition']
  ALL.forEach((t) => (superCounts[t] = systemLogs(call, t).length))
  TYPES.forEach((t) => ok(superCounts[t] > 0, `3.5.8.6-1 超管可见「${t}」模块日志`))
  // 删除留档：记录删除后读取守卫按删除前快照判定归属
  audit.recordAudit({
    entityType: 'customer',
    entityId: 999001,
    entityName: '探针已删客户',
    action: 'delete',
    data: { id: 999001, name: '探针已删客户', ownerId: 1, assignees: [] }
  })
  ok(
    audit.getDeletedAuditRecord('customer', 999001)?.ownerId === 1,
    '3.5.8.6-1 删除日志留存删除前快照'
  )

  // 选一个非超管、名下有合同的人员：他看不到别人合同的日志
  const ownerId = contracts.map((c) => c.ownerId).find((id) => id != null && Number(id) !== 1)
  ok(ownerId != null, '3.5.8.6-1 种子中有非超管经办的合同')
  audit.setAuditOperator(org.getUserNameByIdMock(ownerId), ownerId)
  const contractLogs = systemLogs(call, 'contract')
  ok(contractLogs.length > 0, '3.5.8.6-1 经办人能看到本人合同的日志')
  ok(contractLogs.length < superCounts.contract, '3.5.8.6-1 普通人员看不到范围外合同的日志')
  const contractById = new Map(contracts.map((c) => [Number(c.id), c]))
  ok(
    contractLogs.every((l) =>
      scope.currentUserCanAccessData(contractById.get(Number(l.entityId))?.ownerId)
    ),
    '3.5.8.6-1 系统日志中合同日志均属当前人数据范围'
  )
  const customerById = new Map(customers.map((c) => [Number(c.id), c]))
  const customerLogs = systemLogs(call, 'customer')
  ok(customerLogs.length < superCounts.customer, '3.5.8.6-1 普通人员看不到范围外客户的日志')
  ok(
    customerLogs.every((l) =>
      scope.currentUserCanAccessCustomer(customerById.get(Number(l.entityId)))
    ),
    '3.5.8.6-1 客户日志均属当前人可查看客户（含协同归属）'
  )
  ok(
    systemLogs(call, 'opportunity').length < superCounts.opportunity,
    '3.5.8.6-1 商机日志按范围过滤'
  )
  ok(
    systemLogs(call, 'biddingFee').length < superCounts.biddingFee,
    '3.5.8.6-1 投标费用日志按范围过滤'
  )
  // 单条记录的操作日志抽屉同口径：范围外合同的日志为空
  const outside = contracts.find((c) => !scope.currentUserCanAccessData(c.ownerId))
  ok(
    !!outside &&
      call('GET', '/admin/sys/audit-log/list', {
        params: { entityType: 'contract', entityId: outside.id }
      }).length === 0,
    '3.5.8.6-1 操作日志抽屉：范围外合同日志不可见'
  )
  // 关键人继承所属客户：看不到客户就看不到其关键人日志
  ok(
    systemLogs(call, 'customerKeyPerson').length < superCounts.customerKeyPerson,
    '3.5.8.6-1 关键人日志随所属客户过滤'
  )
  ok(
    !systemLogs(call, 'customer').some((l) => Number(l.entityId) === 999001),
    '3.5.8.6-1 已删除的范围外客户日志不可见'
  )
  // 系统配置类模块不按数据范围过滤（3.4 系统配置全部可见）
  ok(
    systemLogs(call, 'dictDefinition').length === superCounts.dictDefinition,
    '3.5.8.6-1 系统配置类日志不按数据范围过滤'
  )
  // 商机公海（无负责人）对所有人可见，日志同口径
  const sea = opps.find(
    (o) => !o.ownerId && o.stage === 1 && o.auditStatus !== 1 && o.auditStatus !== 3
  )
  if (sea) {
    audit.setAuditOperator(org.getUserNameByIdMock(ownerId), ownerId)
    ok(
      systemLogs(call, 'opportunity').some((l) => Number(l.entityId) === Number(sea.id)),
      '3.5.8.6-1 公海商机日志对普通人员可见'
    )
  }
  asSuper()
}

/** 某字典键的字典项列表 */
function itemList(call, dictCode) {
  return call('GET', '/admin/sys/dict/item/list', { params: { dictCode } }).list as any[]
}

// ---------- 3.5.8.8-2 ----------
async function dictUsage(call, asSuper) {
  asSuper()
  const { mockDictDefinitions } = (await import('@/mock/dictionary')) as any
  const customers: any[] = (await import('@/mock/customer')).getCustomerRowsForMockAudit()
  const contracts: any[] = (await import('@/mock/contract')).getContractRowsForMockAudit()

  // 非证照类字典：客户所属类别、合同类型、交付信息（嵌套）各自按业务数据统计
  const cases = [
    ['customer_category', '民营上市', customers.filter((c) => c.category === '民营上市').length],
    ['contract_type', '框架合同', contracts.filter((c) => c.contractType === '框架合同').length],
    [
      'delivery_support_tax_standard',
      '服务管理费',
      contracts.filter(
        (c) =>
          c.deliveryCategory === '支撑型/自营型' && c.deliveryInfo?.taxStandard === '服务管理费'
      ).length
    ]
  ] as const
  for (const [dictCode, itemCode, expected] of cases) {
    const item = itemList(call, dictCode).find((it) => it.itemCode === itemCode)
    ok(!!item, `3.5.8.8-2 ${dictCode} 有字典项「${itemCode}」`)
    ok(expected > 0, `3.5.8.8-2 ${dictCode}「${itemCode}」种子有业务数据`)
    ok(
      item?.referenced === 1 && item.referencedCount >= expected,
      `3.5.8.8-2 ${dictCode}「${itemCode}」是否被引用=是（实际 ${item?.referencedCount}，业务 ${expected}）`
    )
  }
  // 被引用：禁删、禁改编码（文案与证照类同口径，计量单位为「条业务数据」）
  const used = itemList(call, 'customer_category').find((it) => it.itemCode === '民营上市')
  throws(
    () => call('DELETE', `/admin/sys/dict/item/delete/${used.id}`),
    '3.5.8.8-2 被引用的普通字典项不可删除',
    '条业务数据使用，仅可停用'
  )
  throws(
    () => call('PUT', '/admin/sys/dict/item/update', { data: { id: used.id, itemCode: 'X1' } }),
    '3.5.8.8-2 被引用的普通字典项不可改编码',
    '已被业务数据引用，不可修改编码'
  )
  // 未被使用的字典项仍为「否」、可删除
  const fresh = call('POST', '/admin/sys/dict/item/add', {
    data: { dictCode: 'customer_category', itemCode: 'probe_unused', itemName: '探针未用项' }
  })
  const freshRow = itemList(call, 'customer_category').find((it) => it.id === fresh.id)
  ok(freshRow?.referenced === 0, '3.5.8.8-2 未被业务数据使用的字典项显示「否」')
  call('DELETE', `/admin/sys/dict/item/delete/${fresh.id}`)
  ok(
    !itemList(call, 'customer_category').some((it) => it.id === fresh.id),
    '3.5.8.8-2 未引用项可删除'
  )
  // 证照类型专用计数器不受影响
  const lic = itemList(call, 'licenseType').find((it) => it.referenced === 1)
  ok(!!lic, '3.5.8.8-2 证照类型字典项引用计数仍生效')

  // 删除字段定义的「已有业务数据」检查：构造一条独占编码、引用客户业务数据的定义
  const def = call('POST', '/admin/sys/dict/definition/add', {
    data: {
      dictCode: 'probeCategoryCopy',
      dictName: '探针类别',
      menu: 'customer',
      menuName: '客户管理',
      subPage: 'customer_detail',
      subPageName: '客户详情',
      subModule: 'basic_info',
      subModuleName: '基本信息',
      fieldType: 'select'
    }
  })
  const stored = mockDictDefinitions.find((d) => d.id === def.id)
  stored.enumCode = 'customer_category'
  stored.dataKey = 'category'
  throws(
    () => call('DELETE', `/admin/sys/dict/definition/delete/${def.id}`),
    '3.5.8.8-2 字段定义有业务数据时不可删除（非证照类）',
    '该字段已有业务数据，仅可停用'
  )
  stored.dataKey = 'probeNoSuchKey'
  call('DELETE', `/admin/sys/dict/definition/delete/${def.id}`)
  ok(!mockDictDefinitions.some((d) => d.id === def.id), '3.5.8.8-2 无业务数据的字段定义可删除')
}

// ---------- 3.5.8.8-4 / 3.5.8.8-7 / 3.5.8.8-8 ----------
async function dictLocationAndLinkage(call, asSuper) {
  asSuper()
  const { mockDictDefinitions } = (await import('@/mock/dictionary')) as any
  const { mockFieldPlacements } = (await import('@/mock/dict/fieldPlacements')) as any
  const { resolvePlacementDefinition } = (await import('@/mock/dict/resolveDefinition')) as any
  const { mockLinkageRules } = (await import('@/mock/dictionaryLinkage')) as any

  // 3.5.8.8-4 已编排的定义改所属位置被拒，改其他属性不受影响
  const placed = mockFieldPlacements.find(
    (p) =>
      p.nodeType === 'field' && resolvePlacementDefinition(p, mockDictDefinitions)?.menu === p.menu
  )
  const def = resolvePlacementDefinition(placed, mockDictDefinitions)
  throws(
    () =>
      call('PUT', '/admin/sys/dict/definition/update', {
        data: { id: def.id, menu: 'clue', subPage: 'clue_list', subModule: 'clue_basic' }
      }),
    '3.5.8.8-4 已编排的字段定义不可改所属位置',
    '不可修改所属位置'
  )
  ok(def.menu === placed.menu && def.subModule === placed.subModule, '3.5.8.8-4 被拒后定义位置不变')
  call('PUT', '/admin/sys/dict/definition/update', {
    data: {
      id: def.id,
      menu: def.menu,
      subPage: def.subPage,
      subModule: def.subModule,
      remark: '探针'
    }
  })
  // 编辑接口以新对象替换数组元素，须按 id 重新取当前定义
  ok(
    mockDictDefinitions.find((d) => d.id === def.id)?.remark === '探针',
    '3.5.8.8-4 位置不变时其他属性照常保存'
  )
  // 新位置已有同编码定义被拒：拿一个未编排、且同编码另有定义的位置
  const fresh = call('POST', '/admin/sys/dict/definition/add', {
    data: {
      dictCode: 'probeLocDup',
      dictName: '探针位置',
      menu: 'clue',
      subPage: 'clue_list',
      subModule: 'clue_basic',
      fieldType: 'text'
    }
  })
  const other = call('POST', '/admin/sys/dict/definition/add', {
    data: {
      dictCode: 'probeLocDup2',
      dictName: '探针位置二',
      menu: 'clue',
      subPage: 'clue_list',
      subModule: 'clue_detail',
      fieldType: 'text'
    }
  })
  mockDictDefinitions.find((d) => d.id === other.id).dictCode = 'probeLocDup'
  throws(
    () =>
      call('PUT', '/admin/sys/dict/definition/update', {
        data: { id: fresh.id, menu: 'clue', subPage: 'clue_list', subModule: 'clue_detail' }
      }),
    '3.5.8.8-4 新位置已有同编码定义时不可改',
    '所选位置已有同编码的字段定义'
  )
  call('PUT', '/admin/sys/dict/definition/update', {
    data: { id: fresh.id, menu: 'clue', subPage: 'clue_list', subModule: 'clue_void' }
  })
  ok(
    mockDictDefinitions.find((d) => d.id === fresh.id)?.subModule === 'clue_void',
    '3.5.8.8-4 未编排且新位置无同编码定义时可改位置'
  )
  ok(
    src('views/system-config/dictionary/components/CategoryFormDialog.vue').includes(
      ':disabled="locationLocked"'
    ),
    '3.5.8.8-4 编辑表单已编排时锁定所属位置'
  )

  // 3.5.8.8-7 被联动规则引用的绑定不可删除（目标、条件两侧）
  const rule = mockLinkageRules.find((r) => r.enabled)
  throws(
    () => call('DELETE', `/admin/sys/dict/placement/delete/${rule.targetPlacementId}`),
    '3.5.8.8-7 联动目标字段的绑定不可删除',
    '条联动规则引用'
  )
  throws(
    () =>
      call('DELETE', `/admin/sys/dict/placement/delete/${rule.conditions[0].sourcePlacementId}`),
    '3.5.8.8-7 联动条件字段的绑定不可删除',
    '条联动规则引用'
  )
  ok(
    mockFieldPlacements.some((p) => p.id === rule.targetPlacementId),
    '3.5.8.8-7 被拒后绑定仍在'
  )
  const free = call('POST', '/admin/sys/dict/placement/add', {
    data: {
      dictCode: 'probeLocDup',
      menu: 'clue',
      menuName: '线索管理',
      subPage: 'clue_list',
      subPageName: '线索列表',
      subModule: 'clue_void',
      subModuleName: '作废'
    }
  })
  call('DELETE', `/admin/sys/dict/placement/delete/${free.id}`)
  ok(!mockFieldPlacements.some((p) => p.id === free.id), '3.5.8.8-7 未被引用的绑定可删除')

  // 3.5.8.8-8 启用开关检测循环：A 依赖 B 已启用，停用的 B 依赖 A 启用时被拒
  const loc = { menu: rule.menu, subPage: rule.subPage, subModule: rule.subModule }
  const [x, y] = [rule.targetPlacementId, rule.conditions[0].sourcePlacementId]
  const back = call('POST', '/admin/sys/dict/linkage/add', {
    data: {
      ...loc,
      name: '探针反向规则',
      targetPlacementId: y,
      action: 'show',
      conditions: [{ sourcePlacementId: x, operator: 'notEmpty' }],
      enabled: false
    }
  })
  throws(
    () => call('PUT', '/admin/sys/dict/linkage/update', { data: { ...back, enabled: true } }),
    '3.5.8.8-8 启用开关启用出循环规则被拒',
    '检测到循环依赖'
  )
  ok(
    mockLinkageRules.find((r) => r.id === back.id)?.enabled === false,
    '3.5.8.8-8 被拒后规则仍停用'
  )
  throws(
    () =>
      call('POST', '/admin/sys/dict/linkage/add', {
        data: {
          ...loc,
          name: '探针成环新增',
          targetPlacementId: y,
          conditions: [{ sourcePlacementId: x, operator: 'notEmpty' }],
          enabled: true
        }
      }),
    '3.5.8.8-8 新增成环规则服务端同样拦截',
    '检测到循环依赖'
  )
  call('PUT', '/admin/sys/dict/linkage/update', { data: { id: back.id, name: '探针反向规则改名' } })
  ok(
    mockLinkageRules.find((r) => r.id === back.id)?.name === '探针反向规则改名',
    '3.5.8.8-8 停用规则编辑不触发循环检测'
  )
  call('DELETE', `/admin/sys/dict/linkage/delete/${back.id}`)
  const drawer = src('views/system-config/dictionary/components/LinkageRuleDrawer.vue')
  // SRS 3.5.8.8 字段联动规则：启用开关只规定失败提示「切换状态失败」，不加成功提示
  ok(
    !drawer.includes("ElMessage.success(enabled ? '已启用' : '已停用')"),
    '3.5.8.8-8 开关切换成功不额外提示'
  )
  ok(
    /if \(enabled\) \{[\s\S]{0,300}hasCircularDependency/.test(drawer),
    '3.5.8.8-8 开关启用前前端检测循环'
  )
}

// ---------- 3.5.8.8-9 / 3.5.8.8-15 / 3.5.8.8-16 ----------
async function dictExportAndFilter(call) {
  const catalog = call('GET', '/admin/sys/dict/placement/catalog') as any[]
  const sysDict = catalog
    .find((m) => m.value === 'system_config')
    ?.children.find((s) => s.value === 'sys_dict')
  ok(
    !!sysDict && !sysDict.children.some((c) => c.value === 'dict_item_basic'),
    '3.5.8.8-9 位置目录不再有字典项「导出列」位置'
  )
  const { mockFieldPlacements } = (await import('@/mock/dict/fieldPlacements')) as any
  const { mockDictDefinitions } = (await import('@/mock/dictionary')) as any
  ok(
    !mockFieldPlacements.some((p) => p.subModule === 'dict_item_basic') &&
      !mockDictDefinitions.some((d) => d.subModule === 'dict_item_basic'),
    '3.5.8.8-9 导出列位置的定义与编排已清理'
  )
  const listCols = call('GET', '/admin/sys/dict/placement/fields-by-location', {
    params: { menu: 'system_config', subPage: 'sys_dict', subModule: 'dict_item_list' }
  }).list
  ok(
    listCols.find((c) => c.dictCode === 'referenced')?.enumCode === 'dict_item_referenced',
    '3.5.8.8-9 列表列「是否被引用」挂是否被引用字典'
  )
  ok(
    src('views/system-config/dictionary/exportConfig.ts').includes(
      'listToExportColumns(listColumns.value'
    ),
    '3.5.8.8-9 字典项导出由列表列派生'
  )

  // 3.5.8.8-15 必填筛选：命中的字段都必须有一处表单位置满足必填条件
  for (const required of [1, 0]) {
    const res = call('GET', '/admin/sys/dict/definition/groups', {
      params: { required, page: 1, pageSize: 100000 }
    })
    ok(
      res.list.every((g) =>
        g.positions.some((p) => p.nodeKind === 'form' && Number(p.required) === required)
      ),
      `3.5.8.8-15 是否必填=${required} 只按表单录入位置命中`
    )
    ok(
      !res.list.some((g) => g.positions.every((p) => p.nodeKind === 'list')),
      `3.5.8.8-15 是否必填=${required} 不命中只有列表列位置的字段`
    )
  }

  // 3.5.8.8-16 列表列与表单同口径：停用字段定义即不显示（导出由列表已加载列派生）
  const table = src('components/DynamicForm/DynamicTable.vue')
  ok(
    /nodeType === 'column' && isPlacementUsable\(c\)/.test(table),
    '3.5.8.8-16 列表列过滤复用 isPlacementUsable'
  )
  ok(table.includes('item.dictStatus === 0'), '3.5.8.8-16 候选列同样排除停用定义')
  const { isPlacementUsable } = (await import('@/components/DynamicForm/linkageEngine')) as any
  const col = listCols.find((c) => c.dictCode === 'itemCode')
  const def = mockDictDefinitions.find((d) => d.id === col.defId)
  def.status = 0
  const after = call('GET', '/admin/sys/dict/placement/fields-by-location', {
    params: { menu: 'system_config', subPage: 'sys_dict', subModule: 'dict_item_list' }
  }).list.find((c) => c.id === col.id)
  ok(after?.dictStatus === 0 && !isPlacementUsable(after), '3.5.8.8-16 停用定义后列表列判为不可用')
  def.status = 1
  const { placementToExportColumns } =
    (await import('@/components/DynamicForm/exportColumns')) as any
  ok(
    !placementToExportColumns([{ ...after, nodeType: 'column' }]).length,
    '3.5.8.8-16 配置驱动导出列同样排除停用定义'
  )
}

main().catch((e) => {
  out(`探针异常：${e?.stack || e}`)
  process.exit(1)
})
