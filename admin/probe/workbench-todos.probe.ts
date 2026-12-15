// 工作台待办种子探针：超管「我负责」口径的待办条数、类型分布、时间分组覆盖，以及种子合规
//
// mock 全 @ts-nocheck，种子字段写错 tsc 零感知，只能实跑：
//   1) 待处理待办总量、超管「我负责」条数达到演示下限
//   2) 超管名下覆盖已逾期 / 今天 / 之后三种截止状态，超管默认视图（全部）下导航的每个小类都有数据
//   3') 合同归档不再出现在待办列表（档案归档提交即归档，不经审批，也不派待办）
//   3) 派发人为「系统提醒」(编号空) 或与编号同一档案人员；处理人编号与姓名同一人
//   4) id 唯一、截止时间格式统一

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

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

const pad = (n: number) => String(n).padStart(2, '0')
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

async function main() {
  reg = await boot()
  const org = (await import('@/mock/organization')) as any
  const all = call('GET', '/admin/crm/reminder/list', { params: { status: 1 } }) as any[]
  const mine = all.filter((r) => r.assigneeId === 1)
  const now = new Date()
  const today = dayKey(now)
  const bucket = (r: any) =>
    new Date(r.deadline.replace(' ', 'T')) < now
      ? 'overdue'
      : r.deadline.slice(0, 10) === today
        ? 'today'
        : 'later'
  const buckets = new Set(mine.map(bucket))

  out(`待处理 ${all.length} 条，超管我负责 ${mine.length} 条`)
  out(`超管时间分组：${[...buckets].join('/')}`)
  const dist: Record<string, number> = {}
  mine.forEach((r) => (dist[bucket(r)] = (dist[bucket(r)] || 0) + 1))
  out(`分组条数：${JSON.stringify(dist)}`)

  ok(mine.length >= 20, `超管我负责待办不足 20：${mine.length}`)
  ok(all.length >= 26, `待处理待办总量不足 26：${all.length}`)
  ;['overdue', 'today', 'later'].forEach((b) => ok(buckets.has(b), `超管缺少「${b}」分组`))
  // 导航每个小类都要有超管默认视图下的演示数据（到期预警按来源细分）。
  // 超管默认视图是「全部」（TodoPanel：currentUserId === 1 时 relation 默认 'all'）：
  // 质疑回复/改进措施的处理人已改为真实复核人/责任人（李娜、赵敏等），不再回落到超管，「我负责」里本就没有
  const wb = (await import('@/views/workbench/workbench')) as any
  const adminView = wb.filterByRelation(all, 'all', 1) as any[]
  const categories = new Set(adminView.map((r) => wb.getTodoCategory(r)))
  out(`超管默认视图小类：${[...categories].join('/')}`)
  wb.TODO_TYPE_ORDER.forEach((c: string) => ok(categories.has(c), `超管默认视图缺少小类「${c}」`))
  ok(new Set(all.map((r) => r.id)).size === all.length, '待办 id 重复')
  ok(
    all.every((r) => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(r.deadline)),
    '截止时间格式不统一'
  )
  ok(
    all.every((r) =>
      r.assigner === '系统提醒'
        ? r.assignerId == null
        : org.getUserNameByIdMock(r.assignerId) === r.assigner
    ),
    '派发人与编号不是同一档案人员'
  )
  ok(
    all.every((r) => !r.assigneeName || org.getUserNameByIdMock(r.assigneeId) === r.assigneeName),
    '处理人编号与姓名不是同一人'
  )

  // 档案归档提交即归档，不经审批、不派待办，待办列表不再出现归档类待办
  // （mock/reminder.ts getReminderListMock 过滤「合同归档」，workbench.test.ts 同口径断言）
  ok(
    !all.some((r) => r.type === '合同归档' || r.sourceType === 'contractArchive'),
    '待办列表不应再出现合同归档待办'
  )

  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  if (asserted < 12) out(`  ✗ 断言数 ${asserted} 低于阈值 12，探针疑似空跑`)
  process.exit(failures.length || asserted < 12 ? 1 : 0)
}
main()
