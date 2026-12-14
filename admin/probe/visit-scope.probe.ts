// 拜访列表数据范围探针（用户 2026-12-08 口径）
//
// PC 端「客户拜访」列表与移动端同一接口，默认只显示当前账号有权看的拜访：
//   - 申请人本人的拜访：始终可见
//   - 可见范围为「本人及上级可见」(superiors)：申请人的各级上级可见
//   - 可见范围为「仅自己可见」(private)：只有申请人本人和超级管理员可见
//   - 超级管理员看全部
// 期望集合用 organization 的上下级判定独立算出，再与各身份调用列表接口的结果逐条比对；
// 导出复用同一列表接口（fetchAllPages），口径自然一致。

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (cond) passed++
  else failures.push(label)
}
const out = (s: string) => console.log(s)

async function main() {
  const reg = await boot()
  const audit = (await import('@/mock/auditLog')) as any
  const org = (await import('@/mock/organization')) as any
  const call = (method: string, url: string, ctx: any = {}) => {
    const handler = reg.matchMock(method, url)
    if (!handler) throw new Error(`端点未注册：${method} ${url}`)
    return handler({ ...ctx, url })
  }
  const list = () =>
    ((call('GET', '/admin/crm/visit/list', { params: { page: '1', pageSize: '10000' } }) as any)
      .list || []) as any[]

  // 超管视角：全量
  audit.setAuditOperator('超级管理员', 1)
  const visits = list()
  ok(visits.length > 0, '超管可见全部拜访（种子非空）')
  // 种子没有「仅自己可见」样本：以第一个非超管申请人身份现场新增一条，再纳入全量
  const firstApplicant = visits
    .map((v) => org.uniqueUserIdByName(v.applicant))
    .find((n: any) => n != null && Number(n) !== 1)
  if (firstApplicant != null && !visits.some((v) => v.visibility === 'private')) {
    audit.setAuditOperator(org.getUserNameByIdMock(firstApplicant), firstApplicant)
    try {
      call('POST', '/admin/crm/visit/add', {
        data: {
          visibility: 'private',
          visitDate: '2026-12-08',
          customerName: '探针私有拜访客户',
          visitMethod: '电话',
          communication: '探针：仅自己可见样本',
          todoList: []
        }
      })
    } finally {
      audit.setAuditOperator('超级管理员', 1)
    }
    visits.splice(0, visits.length, ...list())
  }
  ok(
    visits.some((v) => v.visibility === 'private'),
    '数据含「仅自己可见」样本'
  )
  ok(
    visits.some((v) => (v.visibility ?? 'superiors') === 'superiors'),
    '种子含「本人及上级可见」样本'
  )

  // 申请人按姓名唯一反查人员编号（认人只按档案编号）；同名的跳过
  const applicantOf = (v: any) => org.uniqueUserIdByName(v.applicant)
  const applicantIds = [
    ...new Set(visits.map(applicantOf).filter((n: any) => n != null && Number(n) !== 1))
  ].slice(0, 8) as number[]

  // 被测身份：申请人本人 + 申请人所在部门链上的负责人（上级）
  const candidates = new Set<number>(applicantIds)
  for (const aid of applicantIds) {
    const dept = org.getUserDepartmentMock(aid)
    const leaderId = dept ? org.uniqueUserIdByName(dept.leader) : null
    if (leaderId != null && Number(leaderId) !== 1) candidates.add(Number(leaderId))
  }

  let checkedUsers = 0
  for (const uid of candidates) {
    const name = org.getUserNameByIdMock(uid)
    if (!name) continue
    audit.setAuditOperator(name, uid)
    try {
      const got = new Set(list().map((v) => Number(v.id)))
      const expected = new Set(
        visits
          .filter((v) => {
            const aid = applicantOf(v)
            if (aid != null && Number(aid) === uid) return true
            if (v.visibility === 'private') return false
            return aid != null && org.isUserSubordinateMock(uid, aid)
          })
          .map((v) => Number(v.id))
      )
      const extra = [...got].filter((id) => !expected.has(id))
      const missing = [...expected].filter((id) => !got.has(id))
      ok(extra.length === 0, `用户#${uid} 多看到了拜访：${extra.slice(0, 5).join(',')}`)
      ok(missing.length === 0, `用户#${uid} 缺少应看到的拜访：${missing.slice(0, 5).join(',')}`)
      const leak = visits.filter(
        (v) => v.visibility === 'private' && Number(applicantOf(v)) !== uid && got.has(Number(v.id))
      )
      ok(leak.length === 0, `用户#${uid} 看到了他人「仅自己可见」的拜访`)
      checkedUsers++
    } finally {
      audit.setAuditOperator('超级管理员', 1)
    }
  }
  ok(checkedUsers >= 2, `至少核对 2 个非超管身份（实际 ${checkedUsers}）`)

  // 操作权限 + 导入导出校验场景；中途抛错记为失败，不让一处崩溃吞掉已有断言的结论
  const { probeVisitPermissions } = await import('./visit-permission.part')
  let sub = '未完成'
  try {
    sub = await probeVisitPermissions({ call, audit, org, ok })
  } catch (e: any) {
    ok(false, `权限场景中途抛错：${e?.message}`)
  } finally {
    audit.setAuditOperator('超级管理员', 1)
  }

  out(`核对身份：${checkedUsers}｜拜访总数：${visits.length}｜权限场景：${sub}`)
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  if (asserted < 6) out(`  ✗ 断言数 ${asserted} 低于阈值 6，探针疑似空跑`)
  process.exit(failures.length || asserted < 6 ? 1 : 0)
}
main()
