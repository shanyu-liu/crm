// 甲方经营单元探针
//
// 被测对象：单元业务量聚合（仅本级 / 含下级）、合同顶层盖印、交付项目归属口径。
// 为什么必须实跑：mock 全 @ts-nocheck，vue-tsc / eslint 对这里的数据错配零感知。
//
// 本轮重点：serviceHeadcount 由「全量求和」改为「只算进行中」，
// 该改动属纯数据层，静态检查完全查不出，只能实跑比对。
//
// 所有被测调用都经 matchMock 走注册表，顺带验证端点注册本身没漏。

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []

function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}

/** 断言调用必须抛错且错误信息含指定片段（用于服务端兜底校验） */
function throws(fn: () => unknown, msgPart: string, label: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错但正常返回`)
  } catch (e: any) {
    const msg = String(e?.message ?? e)
    if (msg.includes(msgPart)) passed++
    else failures.push(`${label}｜错误信息不含「${msgPart}」，实际：${msg}`)
  }
}

function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}

const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry

/** 经注册表调用端点；未注册时直接失败而不是静默跳过 */
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

// tree 的 customerId 经 params 传、detail 的 id 走路径且 includeChildren 经 query——
// 都按 src/mock/index.ts:195-212 实际注册形态回读确认
const unitTree = (customerId: number) =>
  call('GET', '/admin/crm/customer/business-unit/tree', { params: { customerId } }) as any[]
const unitDetail = (id: number, includeChildren: boolean) =>
  call('GET', `/admin/crm/customer/business-unit/detail/${id}`, {
    params: { includeChildren }
  }) as any
const unitTreeFiltered = (customerId: number, extra: any) =>
  call('GET', '/admin/crm/customer/business-unit/tree', {
    params: { customerId, ...extra }
  }) as any[]
// 新增已改为须选审批人：探针默认带上，本组断言测的是单元字段校验而非审批人必选
const unitAdd = (data: any) =>
  call('POST', '/admin/crm/customer/business-unit/add', {
    data: { approverId: 1, approverName: '超级管理员', ...data }
  })
const unitUpdate = (data: any) => call('PUT', '/admin/crm/customer/business-unit/update', { data })
const customerList = () =>
  call('GET', '/admin/crm/customer/list', { params: { page: 1, pageSize: 999 } }) as any
const contractList = () =>
  call('GET', '/admin/crm/contract/list', { params: { page: 1, pageSize: 999 } }) as any

function flatten(nodes: any[]): any[] {
  return (nodes || []).reduce((acc, n) => [...acc, n, ...flatten(n.children || [])], [] as any[])
}

/** 全部客户下的单元树（tree 端点按客户取数，必须逐客户枚举） */
function allTrees() {
  const customers: any[] = customerList()?.list ?? []
  return customers
    .map((c) => ({ customerId: Number(c.id), roots: unitTree(Number(c.id)) || [] }))
    .filter((t) => t.roots.length > 0)
}

// ==================== 1. serviceHeadcount 只算进行中 ====================

function probeHeadcount(units: any[]) {
  let withInactive = 0
  let assertedUnits = 0
  const statusSeen = new Set<string>()

  units.forEach((u: any) => {
    const d = unitDetail(Number(u.id), false)
    const projects: any[] = d?.deliveryProjects ?? []
    if (!projects.length) return
    assertedUnits++
    projects.forEach((p) => statusSeen.add(String(p.status)))
    const expected = projects
      .filter((p) => p.status === '进行中')
      .reduce((s, p) => s + (p.serviceHeadcount ?? 0), 0)
    const total = projects.reduce((s, p) => s + (p.serviceHeadcount ?? 0), 0)
    if (total !== expected) withInactive++
    eq(d?.stats?.serviceHeadcount, expected, `在岗人数｜单元${u.id} 仅本级只算进行中`)
  })

  ok(assertedUnits >= 5, `在岗人数｜带交付项目的单元数（实际 ${assertedUnits}，需≥5）`)
  // 没有「含已完成/已暂停」的样本时，上面的断言与改动前等价，等于没验到本轮改动
  ok(withInactive >= 2, `在岗人数｜含已完成/已暂停的样本数（实际 ${withInactive}，需≥2）`)
  ok(
    statusSeen.has('已完成') || statusSeen.has('已暂停'),
    `在岗人数｜种子覆盖非在建状态（实际状态集合：${[...statusSeen].join('/')}）`
  )

  // 含下级口径同样只算进行中，且必须等于子树各级仅本级之和
  let treeChecked = 0
  units.forEach((u: any) => {
    if (!u.children?.length) return
    treeChecked++
    const withKids = unitDetail(Number(u.id), true)
    const projects: any[] = withKids?.deliveryProjects ?? []
    const expected = projects
      .filter((p) => p.status === '进行中')
      .reduce((s, p) => s + (p.serviceHeadcount ?? 0), 0)
    eq(withKids?.stats?.serviceHeadcount, expected, `在岗人数｜单元${u.id} 含下级只算进行中`)
  })
  ok(treeChecked >= 3, `在岗人数｜有下级的单元数（实际 ${treeChecked}，需≥3）`)
}

// ==================== 2. 含下级聚合按链路可达 ====================

function probeAggregate(trees: { roots: any[] }[]) {
  /** 从树结构递归推导期望值，不写死节点，结构变了断言自动跟着变 */
  function expectSum(node: any, key: string): number {
    const self = Number(unitDetail(Number(node.id), false)?.stats?.[key] ?? 0)
    return (node.children || []).reduce((s: number, c: any) => s + expectSum(c, key), self)
  }

  let checked = 0
  flatten(trees.flatMap((t) => t.roots)).forEach((u: any) => {
    if (!u.children?.length) return
    checked++
    const stats = unitDetail(Number(u.id), true)?.stats
    eq(
      stats?.contractCount,
      expectSum(u, 'contractCount'),
      `含下级｜单元${u.id} 合同数按链路可达累加`
    )
    eq(
      Math.round(Number(stats?.totalAmount ?? 0) * 100),
      Math.round(expectSum(u, 'totalAmount') * 100),
      `含下级｜单元${u.id} 签约额按链路可达累加`
    )
    eq(
      Math.round(Number(stats?.invoicedAmount ?? 0) * 100),
      Math.round(expectSum(u, 'invoicedAmount') * 100),
      `含下级｜单元${u.id} 已开票按链路可达累加`
    )
    eq(
      stats?.deliveryProjectCount,
      expectSum(u, 'deliveryProjectCount'),
      `含下级｜单元${u.id} 交付项目数按链路可达累加`
    )
  })
  ok(checked >= 3, `含下级｜参与累加校验的单元数（实际 ${checked}，需≥3）`)
}

// ==================== 3. 树派生列与详情含下级口径一致 ====================

function probeTreeColumns(units: any[]) {
  // 列表三列按 calcStats(id, true) 派生，表头已标「含下级」；
  // 若与详情的含下级口径不等，就是两处口径打架
  units.forEach((u: any) => {
    const stats = unitDetail(Number(u.id), true)?.stats
    eq(u.contractCount, stats?.contractCount, `树派生列｜单元${u.id} 合同数=详情含下级`)
    eq(
      Math.round(Number(u.totalAmount ?? 0) * 100),
      Math.round(Number(stats?.totalAmount ?? 0) * 100),
      `树派生列｜单元${u.id} 签约额=详情含下级`
    )
    eq(
      u.deliveryProjectCount,
      stats?.deliveryProjectCount,
      `树派生列｜单元${u.id} 交付项目数=详情含下级`
    )
  })
  ok(units.length >= 10, `树派生列｜参与校验的单元数（实际 ${units.length}，需≥10）`)
}

// ==================== 4. 合同顶层盖印真的执行了 ====================

function probeStamp(units: any[]) {
  const rows: any[] = contractList()?.list ?? []
  ok(rows.length > 0, '盖印｜合同列表非空')

  const stamped = rows.filter((c) => c.businessUnitId)
  ok(stamped.length >= 5, `盖印｜已打标合同数（实际 ${stamped.length}，需≥5；为 0 说明顶层没跑）`)

  const unitCustomer = new Map(units.map((u: any) => [Number(u.id), Number(u.customerId)]))
  const cross = stamped.filter(
    (c) => unitCustomer.get(Number(c.businessUnitId)) !== Number(c.customerId)
  )
  eq(cross.length, 0, '盖印｜不存在跨客户错配（合同客户须等于单元所属客户）')

  // 名称载体必须与 id 同步：导出 formatter 与详情插槽读的是 businessUnitName
  const noName = stamped.filter((c) => !c.businessUnitName)
  eq(noName.length, 0, '盖印｜已打标合同都带 businessUnitName')

  const nameDrift = stamped.filter(
    (c) =>
      units.find((u: any) => Number(u.id) === Number(c.businessUnitId))?.name !== c.businessUnitName
  )
  eq(nameDrift.length, 0, '盖印｜businessUnitName 与单元当前名称一致')
}

// ==================== 5. 交付项目按自身归属统计 ====================

function probeDelivery(units: any[]) {
  const rows: any[] = contractList()?.list ?? []
  const contractUnit = new Map(rows.map((c) => [Number(c.id), Number(c.businessUnitId)]))

  let seen = 0
  let mismatch = 0
  units.forEach((u: any) => {
    const projects: any[] = unitDetail(Number(u.id), false)?.deliveryProjects ?? []
    projects.forEach((p) => {
      seen++
      eq(
        Number(p.businessUnitId),
        Number(u.id),
        `交付归属｜项目${p.id} 只出现在自身归属单元的仅本级明细里`
      )
      const cu = contractUnit.get(Number(p.contractId))
      if (cu != null && cu !== Number(p.businessUnitId)) mismatch++
    })
  })

  ok(seen >= 15, `交付归属｜取到的交付项目数（实际 ${seen}，需≥15）`)
  // 刻意造的错配样本：合同由分公司统签、交付落到下属科室，证明两条链路彼此独立
  ok(mismatch >= 3, `交付归属｜交付单元≠合同单元的样本数（实际 ${mismatch}，需≥3）`)
}

// ==================== 6. 写端点服务端兜底校验 ====================

function probeWriteGuards(trees: { customerId: number; roots: any[] }[]) {
  const a = trees[0]
  const b = trees[1]
  ok(!!a && !!b, '写校验｜至少两个客户有单元（跨客户断言需要两个样本）')
  if (!a || !b) return

  const aUnit = a.roots[0]
  const bUnit = b.roots[0]

  // 跨客户父子链：不拦的话 collectUnitIds 只按 parentId 递归，会把另一客户整棵子树累加进来
  throws(
    () => unitUpdate({ id: aUnit.id, parentId: bUnit.id }),
    '同一客户',
    '写校验｜update 拒绝跨客户上级'
  )
  throws(
    () =>
      unitAdd({ customerId: a.customerId, name: '探针单元', unitType: '部门', parentId: bUnit.id }),
    '同一客户',
    '写校验｜add 拒绝跨客户上级'
  )
  throws(
    () => unitUpdate({ id: aUnit.id, parentId: 999999 }),
    '不存在',
    '写校验｜update 拒绝不存在的上级'
  )

  // 必填兜底：name 为空时同层同名校验的等值比较查不出重复，会写进无名记录
  throws(
    () => unitAdd({ customerId: a.customerId, unitType: '部门' }),
    '名称不能为空',
    '写校验｜add 拒绝空名称'
  )
  throws(
    () => unitAdd({ customerId: a.customerId, name: '   ', unitType: '部门' }),
    '名称不能为空',
    '写校验｜add 拒绝纯空白名称'
  )
  throws(() => unitAdd({ name: '探针单元', unitType: '部门' }), '客户', '写校验｜add 拒绝空客户')
  throws(
    () => unitAdd({ customerId: a.customerId, name: '探针单元' }),
    '类型',
    '写校验｜add 拒绝空单元类型'
  )

  // 环路守卫（既有）：设为自身或自身后代
  throws(
    () => unitUpdate({ id: aUnit.id, parentId: aUnit.id }),
    '自身',
    '写校验｜update 拒绝把自身设为上级'
  )

  // 空串名不得覆盖：?? 只兜 null/undefined
  const before = aUnit.name
  unitUpdate({ id: aUnit.id, name: '' })
  const after = unitTree(a.customerId).find((n: any) => n.id === aUnit.id)?.name
  eq(after, before, '写校验｜update 传空串名不覆盖原名')

  // 单元总数未因上面的失败调用而变化（证明拦截发生在写入之前）
  const total = flatten(trees.flatMap((t) => t.roots)).length
  const nowTotal = trees.reduce((s, t) => s + flatten(unitTree(t.customerId)).length, 0)
  eq(nowTotal, total, '写校验｜被拒的新增没有落库')
}

// ==================== 7. 筛选补位祖先标记 disabled ====================

function probeDisabledAncestor(trees: { customerId: number; roots: any[] }[]) {
  // 种子里停用单元都是无下级的根节点，补位路径一条都不触发。
  // 与其为探针去改演示数据，不如自己把一个有下级的单元改成停用，造出该形态后再改回。
  const target = trees
    .flatMap((t) => t.roots.map((r: any) => ({ customerId: t.customerId, node: r })))
    .find((x) => x.node.children?.length && x.node.status === 1)
  ok(!!target, '补位标记｜找到一个有下级的启用单元作为样本')
  if (!target) return

  const { customerId, node } = target
  // 传整个记录而非局部载荷：update 会无条件用 data.parentId ?? null 覆盖，
  // 只传 {id,status} 会把该节点静默升为根节点，连带毁掉后续断言
  const full = { ...node }
  delete full.children
  try {
    unitUpdate({ ...full, status: 0 })

    let disabledSeen = 0
    const nodes = flatten(unitTreeFiltered(customerId, { status: 1 }))
    nodes.forEach((n: any) => {
      if (n.status === 1) {
        ok(!n.disabled, `补位标记｜启用单元${n.id} 不应被标 disabled`)
      } else {
        disabledSeen++
        ok(n.disabled === true, `补位标记｜补位的停用祖先${n.id} 必须标 disabled`)
      }
    })
    // 造出来的形态必须真的出现，否则这组断言依旧是空跑
    ok(disabledSeen >= 1, `补位标记｜停用补位祖先实际出现数（${disabledSeen}，需≥1）`)
    // 停用的祖先仍在候选树里（只是不可选），不能连带把启用的子节点一起筛掉
    const kids = nodes.filter((n: any) => n.parentId === node.id)
    ok(kids.length >= 1, `补位标记｜停用祖先的启用子节点仍在候选树里（${kids.length} 个）`)
  } finally {
    // 还原内存态，避免污染同一次运行里后面的断言
    unitUpdate({ ...full, status: 1 })
  }
  const restored = flatten(unitTree(customerId)).find((n: any) => n.id === node.id)
  eq(restored?.status, 1, '补位标记｜样本单元状态已还原')
}

// ==================== 主流程 ====================

async function main() {
  reg = await boot()
  const trees = allTrees()
  const units = flatten(trees.flatMap((t) => t.roots))
  ok(trees.length >= 6, `前置｜有单元的客户数（实际 ${trees.length}，需≥6）`)
  ok(units.length >= 10, `前置｜单元总数（实际 ${units.length}，需≥10）`)

  probeHeadcount(units)
  probeAggregate(trees)
  probeTreeColumns(units)
  probeStamp(units)
  probeDelivery(units)
  probeDisabledAncestor(trees)
  // 写校验放最后：它会真的改内存态（空串名那条要实改一次），别影响前面的读断言
  probeWriteGuards(trees)

  out('')
  out(`客户数：${trees.length}｜单元数：${units.length}`)
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  // 防空跑：端点取数为空会让绝大多数断言跳过，此时「失败=0」毫无意义
  if (asserted < 80) {
    out('')
    out(`[空跑警告] 断言数 ${asserted} < 80，多数分支未执行，本次结果不可采信`)
  }
  if (failures.length) {
    out('')
    out('失败明细：')
    failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  }
  process.exit(failures.length || asserted < 80 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
