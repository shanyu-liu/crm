// 上下级客户 Tab 合并探针
//
// 被测对象：原「上级客户」「下级客户」两个位置合并为 rel_hierarchy 后的列编排，
// 以及客户详情聚合端点返回的上级链 / 下级集合（合并列表的数据源）。
//
// 为什么必须实跑：fieldPlacements.ts / customer.ts 全 @ts-nocheck，
// 位置改名写错、列漏搬、旧位置残留都不会被 vue-tsc / eslint 捕获。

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

/** 经注册表调用端点；未注册时直接失败而不是静默跳过 */
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

/** 按位置取列编排（与 DynamicTable 的取数口径一致） */
const fieldsAt = (subModule: string) =>
  call('GET', '/admin/sys/dict/placement/fields-by-location', {
    params: { menu: 'customer', subPage: 'customer_detail', subModule }
  }) as { list: any[] }

const customerRelations = (id: number) => call('GET', `/admin/crm/customer/relations/${id}`) as any

const customerList = () =>
  call('GET', '/admin/crm/customer/list', { params: { page: 1, pageSize: 999 } }) as any

/**
 * 被测的合并实现本体（组件 computed 直接调它），不在探针里复刻——
 * 复刻等于造第二份真相，改坏组件时探针会照样全过。
 * 必须 await import：静态 import 会把探针插进 ESM 求值顺序、伪造别处的 TDZ。
 */
let mergeHierarchyCustomers: <T>(p: readonly T[], s: readonly T[]) => any[]

function mergeHierarchy(rel: any) {
  return mergeHierarchyCustomers(rel?.parentCustomers || [], rel?.subCustomers || [])
}

// ==================== 1. rel_hierarchy 位置的列编排 ====================

function probeColumns() {
  const cols = (fieldsAt('rel_hierarchy').list || [])
    .filter((c) => c.nodeType === 'column' && c.status !== 0 && c.visible !== 0)
    .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))

  eq(cols.length, 7, 'rel_hierarchy 列数（关系 + 原下级客户 6 列）')
  eq(
    cols.map((c) => c.dictCode).join(','),
    // 字典一码一名：编码带实体前缀，记录属性名由 dataKey 指回（数据键另在第 2 段断言）
    'relation,customerCode,customerName,industryLine,customerStatus,customerOwnerName,customerGrade',
    'rel_hierarchy 列顺序'
  )
  eq(cols[0]?.columnLabel, '关系', '首列表头为「关系」')
  eq(cols[0]?.columnWidth, 90, '关系列宽 90')
  eq(cols[0]?.columnAlign, 'center', '关系列居中')
  eq(cols[0]?.columnFormat, 'text', '关系列为纯文本列')
  eq(
    cols.find((c) => c.dictCode === 'customerStatus')?.columnFormat,
    'tag',
    '客户状态仍是 tag 列（配色靠页面注入 tagMaps）'
  )
  // 位置三段名称必须与目录一致，否则字典页位置树显示旧名
  eq(cols[0]?.subModuleName, '上下级客户列表', '位置名称对齐目录')
  // id 不得与既有记录撞号（撞号会让字典页改到别的位置）
  ok(new Set(cols.map((c) => c.id)).size === cols.length, 'rel_hierarchy 内列 id 无重复')

  // 旧位置必须彻底消失：残留会在字典页留下编不到任何页面的僵尸位置
  eq((fieldsAt('rel_subcustomer').list || []).length, 0, '旧位置 rel_subcustomer 已无记录')
  eq((fieldsAt('rel_parentcustomer').list || []).length, 0, '旧位置 rel_parentcustomer 已无记录')
  return cols
}

// ==================== 2. 合并列表的数据与 relation 派生 ====================

function probeMerge(cols: any[]) {
  const customers: any[] = customerList()?.list ?? []
  ok(customers.length > 0, '客户列表非空（否则后续断言全空跑）')

  let withParent = 0
  let withSub = 0
  let multiLevelParent = 0
  // 记录按数据键存值：编码与属性名可由 dataKey 解耦，这里取数据键；relation 是合并时补的标记列，单独断言
  const colCodes = cols.map((c) => c.dataKey || c.dictCode).filter((c) => c !== 'relation')

  for (const c of customers) {
    const id = Number(c.id)
    const rel = customerRelations(id)
    const merged = mergeHierarchy(rel)
    const parents: any[] = rel?.parentCustomers || []
    const subs: any[] = rel?.subCustomers || []

    eq(merged.length, parents.length + subs.length, `客户${id} 合并条数=上级+下级`)

    if (parents.length) {
      withParent++
      eq(merged[0]?.relation, '直接上级', `客户${id} 首条为直接上级`)
      // 上级链在前：前 parents.length 条不得出现「下级」
      ok(
        merged.slice(0, parents.length).every((r) => r.relation !== '下级'),
        `客户${id} 上级链排在下级之前`
      )
      if (parents.length > 1) {
        multiLevelParent++
        ok(
          merged.slice(1, parents.length).every((r) => r.relation === '上级'),
          `客户${id} 更高层级统一标「上级」`
        )
      }
      // 直接上级必须与档案的 parentId 对得上，否则链路取错
      eq(Number(parents[0]?.id), Number(c.parentId), `客户${id} 直接上级与 parentId 一致`)
    }

    if (subs.length) {
      withSub++
      ok(
        merged.slice(parents.length).every((r) => r.relation === '下级'),
        `客户${id} 下级段全标「下级」`
      )
      // 下级只收直接下级（parentId 指向本客户）
      ok(
        subs.every((s) => {
          const archive = customers.find((x) => Number(x.id) === Number(s.id))
          return archive ? Number(archive.parentId) === id : true
        }),
        `客户${id} 下级均为直接下级`
      )
    }

    // 每条记录都得带齐编排列要读的键，缺键会静默显空
    for (const row of merged) {
      ok(
        colCodes.every((code) => code in row),
        `客户${id} 记录含全部编排列数据键`
      )
      ok(['直接上级', '上级', '下级'].includes(row.relation), `客户${id} relation 取值合法`)
    }
  }

  return { total: customers.length, withParent, withSub, multiLevelParent }
}

/**
 * 多级上级链：种子数据里的挂靠链最深只有一级，「更高层级标上级」这个分支拿真实数据
 * 一次也跑不到。用构造数据补上——不补的话该分支等于从未被验证过。
 */
function probeMultiLevel() {
  const parents = [{ id: 11 }, { id: 12 }, { id: 13 }]
  const subs = [{ id: 21 }, { id: 22 }]
  const merged = mergeHierarchyCustomers(parents, subs)

  eq(merged.length, 5, '构造样本：合并条数')
  eq(
    merged.map((r: any) => r.relation).join(','),
    '直接上级,上级,上级,下级,下级',
    '构造样本：三级上级链 + 两个下级的 relation 序列'
  )
  eq(merged.map((r: any) => r.id).join(','), '11,12,13,21,22', '构造样本：原顺序保持不变')
  // 返回新对象，不得把 relation 写回入参（写回会污染 reactive 源数据）
  ok(!('relation' in parents[0]) && !('relation' in subs[0]), '不污染入参对象')

  // 单侧为空的两个边界
  eq(mergeHierarchyCustomers(parents, []).length, 3, '只有上级时条数')
  eq(
    mergeHierarchyCustomers([], subs).every((r: any) => r.relation === '下级'),
    true,
    '只有下级时全标「下级」'
  )
  eq(mergeHierarchyCustomers([], []).length, 0, '两侧都空时为空表')
}

async function main() {
  reg = await boot()
  const constants: any = await import('@/views/customer/archive/constants')
  mergeHierarchyCustomers = constants.mergeHierarchyCustomers
  if (typeof mergeHierarchyCustomers !== 'function') {
    throw new Error('mergeHierarchyCustomers 未导出，被测实现取不到（接口改名？）')
  }
  const cols = probeColumns()
  probeMultiLevel()
  const stats = probeMerge(cols)

  out('')
  out(
    `客户数：${stats.total}｜有上级：${stats.withParent}｜有下级：${stats.withSub}｜多级上级链：${stats.multiLevelParent}`
  )
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  // 防空跑：客户取数为空会让第 2 段几乎全部跳过，此时「失败=0」毫无意义
  if (asserted < 60) {
    out('')
    out(`[空跑警告] 断言数 ${asserted} < 60，多数分支未执行，本次结果不可采信`)
  }
  // 合并的两个方向都必须真的有样本覆盖到，否则 relation 派生只验了一半
  if (!stats.withParent || !stats.withSub) {
    out('')
    out(`[覆盖不足] 有上级=${stats.withParent} 有下级=${stats.withSub}，两者都需 >0`)
  }
  if (failures.length) {
    out('')
    out('失败明细：')
    failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  }
  const bad = failures.length || asserted < 60 || !stats.withParent || !stats.withSub
  process.exit(bad ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
