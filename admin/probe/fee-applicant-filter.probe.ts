// 投标费用列表「发起人」筛选探针（D83）
// fee-fields.probe.ts 已超 500 行，按人筛选的四类用例单独成文件。
// 被测：发起人按人员档案编号精确匹配——编号命中、字符串编号等价、非法编号按未选、
//       不存在的编号无结果、旧姓名参数不生效、同名另一人的编号查不到原发起人的费用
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
const feeList = (params: any = {}) =>
  (
    call('GET', '/admin/crm/bidding/fee/list', {
      params: { page: 1, pageSize: 9999, ...params }
    }) as any
  ).list as any[]

/** 同名另一人放在最后造：造出重名后按唯一姓名回填的口径会变，不能影响前面的断言 */
async function probeApplicantFilter() {
  const all = feeList()
  ok(all.length > 0, '发起人｜费用列表非空（防空跑）')
  const sample =
    all.find((f) => f.applicantId != null && f.applicantId !== 1) ||
    all.find((f) => f.applicantId != null)
  ok(!!sample, '发起人｜存在带人员档案编号的费用样本')
  if (!sample) return
  const id = Number(sample.applicantId)
  const hit = feeList({ applicantId: id })
  ok(
    hit.length > 0 && hit.every((f) => Number(f.applicantId) === id),
    '发起人｜按编号命中且结果全是该编号'
  )
  eq(
    hit.length,
    all.filter((f) => f.applicantId != null && Number(f.applicantId) === id).length,
    '发起人｜按编号召回数与手算一致'
  )
  ok(hit.length < all.length, '发起人｜按编号只命中部分记录（非全量）')
  eq(feeList({ applicantId: String(id) }).length, hit.length, '发起人｜字符串编号与数字编号等价')
  eq(feeList({ applicantId: 'abc' }).length, all.length, '发起人｜非法编号 abc 按未选处理')
  eq(feeList({ applicantId: 999999 }).length, 0, '发起人｜不存在的编号 999999 无结果')
  eq(
    feeList({ applicant: sample.applicant }).length,
    all.length,
    '发起人｜旧姓名参数 applicant 不再生效'
  )
  const org: any = await import('@/mock/organization')
  org.addUserMock({
    name: sample.applicant,
    username: 'fee_applicant_dup',
    departmentId: 41,
    positionId: 4
  })
  const dupId = org
    .getUserRowsForMockAudit()
    .find((u: any) => u.name === sample.applicant && u.id !== id)?.id
  ok(typeof dupId === 'number' && dupId !== id, '发起人｜已造出同名不同编号的人员')
  eq(
    feeList({ applicantId: dupId }).filter((f) => Number(f.applicantId) === id).length,
    0,
    '发起人｜同名另一人的编号查不到原发起人的费用'
  )
  eq(feeList({ applicantId: id }).length, hit.length, '发起人｜造出同名后原编号召回不变')
}

async function main() {
  reg = await boot()
  await probeApplicantFilter()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 全部分支执行时断言数为 12，低于 12 说明样本缺失提前返回
  if (asserted < 12) out(`  ✗ 断言数 ${asserted} 低于阈值 12，探针疑似空跑`)
  process.exit(failures.length || asserted < 12 ? 1 : 0)
}

main().catch((err) => {
  out(`CRASH ${err?.stack || err}`)
  process.exit(1)
})
