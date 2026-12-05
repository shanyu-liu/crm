/**
 * 操作日志覆盖率守卫（运行时）
 *
 * 与 check-audit-entries.ts 的分工：
 *   - check-audit-entries.ts 是静态校验（读源码文本），管「实体登记 / 入口 / 基线是否登记」
 *   - 本脚本实跑 mock，管「每条业务记录点开操作日志到底有没有内容」
 *
 * 结果通过 process.exitCode 与 stdout 输出，由 run.mjs 转发。
 *
 * 为什么必须实跑：src/mock/** 全量 @ts-nocheck，vue-tsc 与 vite build 通过不代表数据对。
 * 归一化阶段会改写甚至 delete 种子字段（如 bidding.result），静态读种子字面量会得出错误结论。
 *
 * 校验项：
 *   1. 每个已登记基线的实体都能派生出日志（登记了但取数为空 = 静默失效）
 *   2. 每条业务记录点开日志非空（用户反馈的原始症状：抽屉显示「暂无操作记录」）
 *   3. 日志四要素齐全（时间 / 操作人 / 记录名 / 动作）
 *   4. 无内容完全重复的日志（基线与手写种子叠加）
 *   5. 界面真正调用的列表接口逐行核实（避免只用基线自己的取数自证）
 *   6. 幂等：连查两次条数一致（基线不得累积进存储）
 *   7. 新增日志排在末尾（抽屉按 id 倒序，创建在时间上最早）
 *
 * 用法：node scripts/audit-coverage/run.mjs
 * （不能直接 tsx 跑本文件，链路里有 import.meta.glob 等 vite 专有语义，须先由 vite 编译）
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
// mock 链路经 api/* → utils/http → useUserStore，无活动 pinia 实例会抛错
import { createPinia, setActivePinia } from 'pinia'
setActivePinia(createPinia())

import { getAuditLogsMock } from '@/mock/auditLog'
import { getBaselineEntityTypes, getBaselineSpec } from '@/mock/auditBaseline'
import { AUDIT_ENTITIES } from '@/config/auditEntities'
// 全量 import 触发各 mock 模块末尾的 registerAuditBaseline 副作用
import '@/mock/index'
import { mockClues, getClueListMock } from '@/mock/clue'
import { getCustomerListMock } from '@/mock/customer'
import { getOpportunityListMock } from '@/mock/opportunity'
import { getContractListMock } from '@/mock/contract'
import { getBiddingListMock } from '@/mock/bidding'
import { getVisitListMock } from '@/mock/visit'

const errors: string[] = []
const assert = (cond: boolean, msg: string) => {
  if (!cond) errors.push(msg)
}

const types = getBaselineEntityTypes()
// 隐藏但保留历史日志的实体也可能登记基线（如 opportunityCost），只要求所有可见实体均已加载。
const missingBaselines = Object.entries(AUDIT_ENTITIES)
  .filter(([, meta]) => meta.exposed)
  .map(([type]) => type)
  .filter((type) => !types.includes(type))
assert(
  missingBaselines.length === 0,
  `有界面入口的实体未加载基线：${missingBaselines.join('、')}，可能有模块未 import 进本脚本`
)

let totalRecords = 0
const detail: string[] = []

for (const t of types) {
  const spec = getBaselineSpec(t)!
  const records = spec.records() || []
  const logs = getAuditLogsMock({ entityType: t })
  // 空业务表是合法的初始状态（例如尚未配置枚举映射），此时不应把
  // “没有可派生的记录”误报成日志覆盖率故障；只对存在业务记录的实体要求日志。
  assert(
    logs.length > 0 || records.length === 0,
    `[${t}] 基线派生出 0 条日志（取数为空，登记已静默失效）`
  )

  // 四要素齐全
  const incomplete = logs.filter(
    (l) => !l.createTime || !l.operator || !l.entityName || !l.actionLabel
  )
  assert(
    incomplete.length === 0,
    `[${t}] ${incomplete.length} 条日志四要素不全（时间/操作人/名称/动作）`
  )

  // 无内容完全重复的日志。注意不能断言「每个 entityId 至多一条新增」：
  // 子记录挂父 id 的实体（如一个招投标项目下三份招标文件）本就该有三条新增
  const seen = new Set<string>()
  let dup = 0
  for (const l of logs) {
    const key = `${l.entityId}|${l.action}|${l.summary}|${l.createTime}`
    if (seen.has(key)) dup++
    seen.add(key)
  }
  assert(dup === 0, `[${t}] ${dup} 条完全重复的日志（基线与手写种子叠加）`)

  // 非聚合型实体（一条记录一条基线）额外断言每个 id 至多一条新增
  if (!spec.yieldOnAnyLog) {
    for (const id of new Set(logs.map((l) => String(l.entityId)))) {
      const creates = logs.filter((l) => String(l.entityId) === id && l.action === 'create')
      assert(creates.length <= 1, `[${t}] #${id} 有 ${creates.length} 条新增日志（重复）`)
    }
  }

  // 逐条业务记录核实无空抽屉
  const recIds = [...new Set(records.map((r) => String(spec.id(r))))]
  const empty = recIds.filter(
    (id) => getAuditLogsMock({ entityType: t, entityId: id }).length === 0
  )
  assert(
    empty.length === 0,
    `[${t}] ${empty.length}/${recIds.length} 条记录点开日志是空的（如 #${empty.slice(0, 5).join(', #')}）`
  )
  totalRecords += recIds.length
  detail.push(`  ${t}: ${logs.length} 条日志 / ${recIds.length} 条记录`)
}

// 交叉核对：上面遍历的是 spec 自己的 records()，属自证。这里改从界面真正调用的列表
// 接口取数，逐行核实点开日志非空 —— 这才是用户看到的口径。
// 列表行数少于记录总数是正常的（列表有默认过滤，如线索只收已分配、作废项目排除）
const LIST_CASES: Array<[string, () => any]> = [
  ['clue', () => getClueListMock({ page: 1, pageSize: 999 })],
  ['customer', () => getCustomerListMock({ page: 1, pageSize: 999 })],
  ['opportunity', () => getOpportunityListMock({ page: 1, pageSize: 999 })],
  ['contract', () => getContractListMock({ page: 1, pageSize: 999 })],
  ['bidding', () => getBiddingListMock({ page: 1, pageSize: 999 })],
  ['visit', () => getVisitListMock({ page: 1, pageSize: 999 })]
]
for (const [t, fetchList] of LIST_CASES) {
  const rows = fetchList()?.list || []
  assert(rows.length > 0, `[${t}] 列表接口取到 0 行，交叉核对空跑`)
  if (t === 'bidding') {
    const ids = rows.map((r: any) => String(r.id))
    const duplicates = ids.filter((id: string, index: number) => ids.indexOf(id) !== index)
    assert(
      duplicates.length === 0,
      `[bidding] 列表包含重复项目 ID：${[...new Set(duplicates)].join('、')}`
    )
  }
  const empty = rows.filter(
    (r: any) => getAuditLogsMock({ entityType: t, entityId: r.id }).length === 0
  )
  assert(empty.length === 0, `[${t}] 列表 ${rows.length} 行里 ${empty.length} 行点开日志是空的`)
}

// 幂等：基线是查询时派生，不得累积进存储
for (const t of ['clue', 'contract', 'opportunity']) {
  const first = getAuditLogsMock({ entityType: t }).length
  const second = getAuditLogsMock({ entityType: t }).length
  assert(first === second, `[${t}] 基线重复累积：连查两次 ${first} vs ${second}`)
}

// 排序：新增必须排在末尾（抽屉按 id 倒序，创建在时间上最早）
const oneClue = getAuditLogsMock({ entityType: 'clue', entityId: mockClues[0].id })
assert(
  oneClue[oneClue.length - 1]?.action === 'create',
  `新增日志未排在末尾（clue#${mockClues[0].id}）`
)

if (errors.length) {
  console.error('\n操作日志覆盖率校验未通过：\n')
  errors.forEach((e) => console.error('  ' + e))
  console.error(`\n共 ${errors.length} 项问题。请修正后重试。\n`)
  // 置 exitCode 而非 process.exit：本文件是被 run.mjs 动态 import 的，
  // 直接退出会跳过调用方的收尾
  process.exitCode = 1
} else {
  // CLI 校验脚本的成功输出：用 process.stdout.write 而非 console.log，遵守项目禁用 console.log 规范
  process.stdout.write(
    `操作日志覆盖率校验通过：${types.length} 个实体、${totalRecords} 条业务记录全部有日志\n` +
      detail.join('\n') +
      '\n'
  )
}
