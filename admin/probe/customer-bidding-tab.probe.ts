// 客户详情「关联招投标」Tab 探针
//
// mock 全 @ts-nocheck，tsc/eslint 对以下运行时关系零感知，只能实跑：
//   1) 新增 customer → bidding 的 import 边没打乱求值顺序（mock 注册表能起、relations 端点可调）
//   2) relations.biddings 与招投标侧按 customerId 的全量口径逐客户一致（含作废、不含已合并）
//   3) 项目状态取立项审批状态 + 作废标记（与招投标列表同口径），行字段与列编排 7 列的 dataKey 一一对应
//   4) 列编排位置 rel_bidding 已登记且 7 列（编码带实体前缀，dataKey 指回记录属性名）

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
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
const pageList = (url: string, params: any = {}) =>
  (call('GET', url, { params: { page: 1, pageSize: 500, ...params } }) as any).list as any[]
const relations = (id: number) => call('GET', `/admin/crm/customer/relations/${id}`) as any

// 行字段（记录属性名 = 编排 dataKey）：relations 行与招投标列表逐字段比对
const COLS = ['code', 'name', 'ownerName', 'bidDeadline', 'approvalStatus', 'voided', 'createTime']
// 列编排 dictCode：字典「一码一名」改码后带实体前缀，经 dataKey 指回上面的记录属性名
// （以 src/mock/dict/fieldPlacements.ts 的 CUSTOMER_REL_BIDDING 编排为准，含新增的投标结果列）
const PLACEMENT_CODES = [
  'biddingCode',
  'biddingProjectName',
  'biddingStatus',
  'biddingOwnerName',
  'bidDeadline',
  'bidResult',
  'createTime'
]
// 编排列 → 记录属性名，bidResult 无 dataKey 映射，记录属性名即编码本身
const PLACEMENT_KEYS = [
  'code',
  'name',
  'approvalStatus',
  'ownerName',
  'bidDeadline',
  'bidResult',
  'createTime'
]

async function main() {
  reg = await boot()
  // 招投标侧全量（列表默认排除作废，作废 Tab 单独取；列表本身已排除已合并）
  const all = [
    ...pageList('/admin/crm/bidding/list'),
    ...pageList('/admin/crm/bidding/list', { voided: true })
  ]
  ok(all.length >= 40, `招投标总数 ${all.length} 应 ≥40（防空跑）`)
  const byCustomer = new Map<number, any[]>()
  all.forEach((b) => {
    if (!byCustomer.has(b.customerId)) byCustomer.set(b.customerId, [])
    byCustomer.get(b.customerId)!.push(b)
  })
  ok(byCustomer.size >= 5, `涉及客户 ${byCustomer.size} 个应 ≥5`)

  let rowsChecked = 0
  let hasVoid = false
  byCustomer.forEach((expected, cid) => {
    if (cid == null) return
    const rel = relations(cid)
    const got = rel.biddings as any[]
    ok(Array.isArray(got), `客户#${cid}｜relations 返回 biddings 数组`)
    eq(got.length, expected.length, `客户#${cid}｜关联项目数=招投标侧按客户计数`)
    const expMap = new Map(expected.map((b) => [b.id, b]))
    got.forEach((r) => {
      const e = expMap.get(r.id)
      ok(!!e, `客户#${cid}｜项目#${r.id} 应属于该客户`)
      if (!e) return
      ;[...COLS, 'bidResult'].forEach((k) =>
        eq(r[k] ?? '', e[k] ?? '', `客户#${cid}｜项目#${r.id}.${k} 与列表一致`)
      )
      ok(!!r.code && !!r.name && !!r.approvalStatus, `项目#${r.id}｜编号/名称/项目状态非空`)
      if (r.voided === true) hasVoid = true
      rowsChecked++
    })
  })
  ok(rowsChecked >= 40, `逐行核对 ${rowsChecked} 行应 ≥40`)
  ok(hasVoid, '作废项目照常列出（至少命中一条）')

  // 无招投标的客户返回空数组而非 undefined
  const custs = pageList('/admin/crm/customer/list')
  const none = custs.find((c) => !byCustomer.has(c.id))
  if (none) eq(relations(none.id).biddings.length, 0, `客户#${none.id}｜无项目返回空数组`)

  // 列编排位置
  // 与 DynamicTable 的取数口径一致
  const pl = (
    call('GET', '/admin/sys/dict/placement/fields-by-location', {
      params: { menu: 'customer', subPage: 'customer_detail', subModule: 'rel_bidding' }
    }) as { list: any[] }
  ).list
  eq(
    pl.map((p) => p.dictCode).join(','),
    PLACEMENT_CODES.join(','),
    'rel_bidding 列编排 7 列且顺序正确'
  )
  eq(
    pl.map((p) => p.dataKey).join(','),
    PLACEMENT_KEYS.join(','),
    'rel_bidding 列 dataKey 指回记录属性名'
  )
  // 每个编排列的数据键都要在 relations 行上真实存在，否则该列恒显示空
  const sampleRow = byCustomer.size
    ? relations([...byCustomer.keys()].find((k) => k != null) as number).biddings[0]
    : null
  ok(!!sampleRow, 'rel_bidding 有样本行可核对列数据键')
  if (sampleRow) {
    PLACEMENT_KEYS.forEach((k) => ok(k in sampleRow, `relations 行带编排列数据键 ${k}`))
  }

  out(`断言 ${passed}/${asserted} 通过`)
  failures.slice(0, 30).forEach((f) => out(`  ✗ ${f}`))
  if (asserted < 200) out(`  ✗ 断言数 ${asserted} 低于阈值 200，探针疑似空跑`)
  process.exit(failures.length || asserted < 200 ? 1 : 0)
}
main()
