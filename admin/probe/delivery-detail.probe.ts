// 合同详情「交付信息」完整性探针
//
// 被测对象：合同详情只读视图（ContractBasicView）改为与新增表单同一编排位置 + 联动规则后，
// 每份种子合同在详情里实际会出现的字段（编排字段 → applyLinkage 剔除隐藏 → 非国企组按客户类别隐藏），
// 其中「编排必填（含联动覆盖）」的字段不得为空——否则详情一片「-」，与表单「提交时必填」口径矛盾。
// 同时校验：有值下拉落在注入选项内、无编排外的键、被联动隐藏的字段不残留值。

import { boot } from './entry'

let passed = 0
const failures: string[] = []
let asserted = 0
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
const isEmpty = (v: unknown) =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

// 非国企组（与 ContractBasicView / DeliveryInfoForm 的 hiddenCodes 同口径）
const NON_SOE = [
  'nonSoeGroup',
  'establishDate',
  'taxClearanceStatus',
  'taxClearanceFiles',
  'taxClearanceReason',
  'soeProjectExperience',
  'soeProjectExample',
  'clientPartyAName'
]
const SUB = { 紧密型: 'delivery_tight', '支撑型/自营型': 'delivery_support' } as Record<
  string,
  string
>

async function main() {
  reg = await boot()
  const { applyLinkage } = await import('@/components/DynamicForm/linkageEngine')
  const { isNonSoeCategory } = await import('@/views/customer/archive/constants')
  const { mockContracts } = await import('@/mock/contract')

  // 选项已迁入枚举字典：按字段 enumCode 取启用项名称，组装成「数据键 → 选项名称」（与表单引擎同口径）
  const optionsOf = (fields: any[]) => {
    const map: Record<string, string[]> = {}
    for (const f of fields.filter((x: any) => x.enumCode)) {
      const items =
        (call('GET', '/admin/sys/dict/item/list', { params: { dictCode: f.enumCode } }) as any)
          ?.list ?? []
      map[f.dataKey || f.dictCode] = items
        .filter((it: any) => it.status === 1)
        .map((it: any) => it.itemName)
    }
    return map
  }

  const cache: Record<string, { fields: any[]; rules: any[]; opts: Record<string, string[]> }> = {}
  const locOf = (sub: string) => {
    if (cache[sub]) return cache[sub]
    const p = { menu: 'contract', subPage: 'contract_draft', subModule: sub }
    const fields = (
      (call('GET', '/admin/sys/dict/placement/fields-by-location', { params: p }) as any)?.list ??
      []
    ).filter((f: any) => f.nodeType === 'field' && f.status !== 0 && f.visible !== 0)
    const rules = (call('GET', '/admin/sys/dict/linkage/list', { params: p }) as any)?.list ?? []
    return (cache[sub] = { fields, rules, opts: optionsOf(fields) })
  }

  // 紧密型分组标题节点须随接口返回（DynamicDetail groups 模式据此出「非国企单位信息」标题）
  const tightRaw =
    (
      call('GET', '/admin/sys/dict/placement/fields-by-location', {
        params: { menu: 'contract', subPage: 'contract_draft', subModule: 'delivery_tight' }
      }) as any
    )?.list ?? []
  const group = tightRaw.find((f: any) => f.dictCode === 'nonSoeGroup')
  ok(
    group?.nodeType === 'group' && group?.title === '非国企单位信息',
    `分组｜紧密型非国企组标题节点 nodeType=${group?.nodeType} title=${group?.title}`
  )

  const withDelivery = mockContracts.filter((c: any) => SUB[c.deliveryCategory])
  ok(withDelivery.length >= 30, `种子｜有交付类别的合同数 ${withDelivery.length}`)
  const gaps: string[] = []
  const customerGaps: string[] = []
  for (const seed of withDelivery) {
    const d = call('GET', `/admin/crm/contract/detail/${seed.id}`) as any
    const sub = SUB[d.deliveryCategory]
    const { fields, rules, opts } = locOf(sub)
    const info = d.deliveryInfo || {}
    const hidden = sub === 'delivery_tight' && !isNonSoeCategory(d.customerCategory) ? NON_SOE : []
    const visible = applyLinkage(fields, rules, info).filter(
      (f: any) => !hidden.includes(f.dictCode)
    )
    const visibleCodes = new Set(visible.map((f: any) => f.dictCode))
    const allCodes = new Set(fields.map((f: any) => f.dictCode))
    const tag = `合同${seed.id}(${d.code})`

    // 1) 可见必填字段不为空
    const missingAll = visible
      .filter((f: any) => Number(f.required) === 1 && isEmpty(info[f.dictCode]))
      .map((f: any) => f.dictCode)
    // 非国企组取自客户档案（读取时派生），档案未完善属客户侧演示形态，表单同样显示「-」+补档案提示，单列不判失败
    const fromCustomer = missingAll.filter((k: string) => NON_SOE.includes(k))
    const missing = missingAll.filter((k: string) => !NON_SOE.includes(k))
    ok(!missing.length, `${tag} 可见必填为空：${missing.join(',')}`)
    if (missing.length) gaps.push(`${seed.id}:${missing.join(',')}`)
    if (fromCustomer.length) customerGaps.push(`${tag}:${fromCustomer.join(',')}`)
    // 2) 无编排外的键
    const stray = Object.keys(info).filter((k) => !allCodes.has(k))
    ok(!stray.length, `${tag} 编排外的键：${stray.join(',')}`)
    // 3) 被联动隐藏的字段不残留值（非国企组由档案派生，按 hidden 豁免）
    const residue = Object.keys(info).filter(
      (k) => allCodes.has(k) && !visibleCodes.has(k) && !hidden.includes(k) && !isEmpty(info[k])
    )
    ok(!residue.length, `${tag} 隐藏字段残留值：${residue.join(',')}`)
    // 4) 有值下拉落在选项内
    for (const [k, v] of Object.entries(info)) {
      const o = opts[k] as string[] | undefined
      if (o && !isEmpty(v)) ok(o.includes(v as string), `${tag} ${k}=${String(v)} 不在选项内`)
    }
  }
  // ===== 基本信息：我方主体必填有值、条件字段口径共用 =====
  const { conditionalHiddenCodes } = await import('@/config/contractRules')
  for (const c of mockContracts as any[]) {
    ok(c.signSubjectId != null && !!c.signSubjectName, `合同${c.id} 我方合同主体为空`)
  }
  ok(
    conditionalHiddenCodes('单项合同', '无').join(',') === 'parentId,renewMonths',
    '条件字段｜单项+不顺延 应隐藏 parentId,renewMonths'
  )
  ok(conditionalHiddenCodes('子合同', '自动顺延一次').length === 0, '条件字段｜子合同+顺延 全显示')

  // ===== 变更审批回显：改后关联 id 的派生名称随之重算 =====
  const { getContractChangePreviewMock, getContractDetailMock } = await import('@/mock/contract')
  const sample = (mockContracts as any[]).find((c) => c.marketUserId && c.handlerDeptIds?.length)
  const otherMarket = (mockContracts as any[]).find(
    (c) => c.marketUserId && c.marketUserId !== sample.marketUserId
  )
  const before = getContractDetailMock(sample.id)
  const preview = getContractChangePreviewMock(sample.id, {
    marketUserId: otherMarket.marketUserId
  })
  const ref = getContractDetailMock(otherMarket.id)
  ok(
    preview.marketUserName === ref.marketUserName &&
      preview.marketUserName !== before.marketUserName,
    `变更回显｜市场人员名称未随 id 重算：${before.marketUserName} → ${preview.marketUserName}`
  )
  ok(preview.marketDeptName === ref.marketDeptName, '变更回显｜市场人员部门未随 id 重算')
  ok(
    getContractDetailMock(sample.id).marketUserId === sample.marketUserId,
    '变更回显｜不得写回种子'
  )

  // ===== 作废/终止审批单：原因定格在任务快照 =====
  const { listContractApprovalTasksMock } = await import('@/mock/contractFlow')
  const reasonTasks = listContractApprovalTasksMock().filter((t: any) =>
    ['合同作废', '合同终止'].includes(t.flowType)
  )
  ok(reasonTasks.length > 0, `作废/终止审批单样本数 ${reasonTasks.length}`)
  for (const t of reasonTasks as any[]) {
    const snap = t.reasonSnapshot || {}
    const has = t.flowType === '合同作废' ? snap.voidReason != null : !!snap.terminateReason
    ok(has, `审批单${t.id}(${t.flowType}) 原因快照为空`)
  }

  out(`待补合同数：${gaps.length}`)
  out(`客户档案未完善（非国企组显示「-」+提示）：${customerGaps.length}`)
  customerGaps.forEach((g) => out(`  - ${g}`))
  out(`断言执行数：${asserted}\n通过：${passed}\n失败：${failures.length}`)
  if (asserted < 100) out(`[空跑警告] 实际断言数 ${asserted} < 100，本次结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 100 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
