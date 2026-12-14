// 演示登录账号绑定人员档案探针
//
// 被测对象：auth.ts 每个账号的 personId 指向 organization.ts 人员档案，登录时操作人记档案姓名 + 档案编号
//   1) 每个账号：personId 指向存在且启用的档案，档案姓名 = 账号昵称；有在职上级，且上级认得出这名下属
//   2) 逐个账号登录：currentUser().id = personId（不为空、不是账号编号）
//   3) 以该账号新建并提交一张合同审批：发起人编号 = 本人档案编号
//   4) 审批中心「我发起的」：含本人这张单，且只含本人的单（看不到别人发起的）
//   5) 别的账号撤回不了这张单；本人撤回成功，合同回到「未提交」
//   6) 账号绑定的档案被删除后，用正确密码登录按「账号已停用」拦下（3.5.8.6-3）
//
// mock 全 @ts-nocheck，以上全是运行时数据关系，静态检查查不出

import { boot, completeContractBase } from './entry'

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
/** 执行 fn，抛错时记失败并返回 undefined，让后续账号继续跑 */
function attempt<T>(fn: () => T, label: string): T | undefined {
  try {
    return fn()
  } catch (e: any) {
    asserted++
    failures.push(`${label}｜抛错：${String(e?.message || e)}`)
    return undefined
  }
}
const login = (username: string) =>
  call('POST', '/admin/open/login', { data: { username, password: '123456' } })
const initiated = () =>
  (
    call('GET', '/admin/crm/approval-center/list', {
      params: { view: 'initiated', current: '1', size: '1000' }
    }) as any
  ).records as any[]
const withdraw = (sourceId: number) =>
  call('POST', '/admin/crm/approval-center/handle', {
    data: { sourceType: 'contract', sourceId, action: 'withdraw' }
  })

/** 校验账号绑定的档案：存在、启用、姓名 = 昵称、有在职上级且上级认得出这名下属 */
function checkBinding(org: any, account: any) {
  const { username, personId, userInfo } = account
  ok(typeof personId === 'number', `${username} 有 personId`)
  if (username !== 'admin') ok(personId !== userInfo.id, `${username} personId 不复用账号编号`)
  eq(org.getUserNameByIdMock(personId), userInfo.nickname, `${username} 档案姓名 = 账号昵称`)
  ok(org.isUserActiveMock(personId), `${username} 档案启用`)
  if (username === 'admin') return
  const sup = org.resolveActiveSuperiorMock(personId)
  ok(sup?.ownerId != null, `${username} 有在职上级`)
  if (sup?.ownerId != null) {
    ok(
      org.isUserSubordinateMock(sup.ownerId, personId),
      `${username} 是上级 ${sup.ownerName} 的下属`
    )
  }
}

/** 以该账号登录、提交一张合同审批，返回审批单编号与合同编号 */
function submitAs(account: any, base: Record<string, unknown>, cu: () => any) {
  const { username, personId } = account
  login(username)
  const me = cu()
  ok(me.id != null, `${username} 登录后 currentUser().id 不为空`)
  eq(me.id, personId, `${username} currentUser().id = 档案编号`)
  const res = attempt(
    () =>
      call('POST', '/admin/crm/contract/add', {
        data: {
          ...base,
          contractType: '单项合同',
          name: `演示账号探针合同-${username}`,
          renewFlag: '新签',
          amount: 1000000,
          grossProfit: 123456,
          renewMode: '无',
          effectiveDate: '2026-01-01',
          expiryDate: '2026-12-31',
          deliveryCategory: '支撑型/自营型',
          terms: '服务内容：探针'
        }
      }),
    `${username} 新建合同`
  ) as any
  const contractId = typeof res === 'number' ? res : res?.id
  if (contractId == null) return null
  const task = attempt(
    () => call('POST', `/admin/crm/contract/submit-approval/${contractId}`),
    `${username} 提交合同审批`
  ) as any
  if (!task) return null
  eq(task.initiatorId, personId, `${username} 审批单发起人编号 = 档案编号`)
  return { username, personId, contractId, taskId: task.id }
}

async function main() {
  reg = await boot()
  const auth: any = await import('@/mock/auth')
  const org: any = await import('@/mock/organization')
  const { currentUser } = await import('@/mock/currentUser')
  const audit: any = await import('@/mock/auditLog')

  // 基线负载以超管身份取（种子合同可能不在演示账号的数据范围内）
  audit.setAuditOperator('超级管理员', 1)
  const base = await completeContractBase(call)
  const accounts = auth.MOCK_USERS as any[]
  eq(accounts.length, 8, '账号数（admin/user + 6 个演示账号）')

  // 1) 绑定关系
  accounts.forEach((a) => checkBinding(org, a))

  // 2)~3) 逐个账号登录并提交
  const subs = accounts.map((a) => submitAs(a, base, currentUser)).filter(Boolean) as any[]
  eq(subs.length, accounts.length, '每个账号都提交成功')

  // 4)~5) 「我发起的」只含本人的单；别人撤不了，本人撤得了
  subs.forEach((s, i) => {
    login(s.username)
    const mine = initiated()
    const contractRows = mine.filter((t) => t.sourceType === 'contract')
    ok(
      contractRows.some((t) => Number(t.sourceId) === s.taskId),
      `${s.username}「我发起的」含本人提交的单`
    )
    // 各来源的 applicantId 均为人员档案编号（含无合同报备），统一按编号核
    const foreign = mine.filter(
      (t) => t.applicantId == null || Number(t.applicantId) !== s.personId
    )
    eq(
      foreign.length,
      0,
      `${s.username}「我发起的」不含别人的单（${foreign.map((t) => t.key).join(',')}）`
    )
    subs
      .filter((o) => o.taskId !== s.taskId)
      .forEach((o) =>
        ok(
          !mine.some((t) => t.sourceType === 'contract' && Number(t.sourceId) === o.taskId),
          `${s.username}「我发起的」看不到 ${o.username} 的单`
        )
      )
    // 由下一个账号尝试撤回本单，应被拒
    const other = subs[(i + 1) % subs.length]
    if (other.username !== s.username) {
      login(other.username)
      let msg = ''
      try {
        withdraw(s.taskId)
      } catch (e: any) {
        msg = String(e?.message || e)
      }
      ok(
        msg.includes('申请人本人') || msg.includes('不存在'),
        `${other.username} 撤不了 ${s.username} 的单（${msg}）`
      )
    }
  })
  subs.forEach((s) => {
    login(s.username)
    attempt(() => withdraw(s.taskId), `${s.username} 撤回本人的单`)
    const d = call('GET', `/admin/crm/contract/detail/${s.contractId}`) as any
    eq(d?.status, '未提交', `${s.username} 撤回后合同回到未提交`)
  })

  auth.mockLogout()
  audit.setAuditOperator('超级管理员', 1)

  // 6) 删除 user 绑定的档案后，正确密码登录应提示账号已停用；放在最后，不影响前面的用例
  const userAccount = accounts.find((a) => a.username === 'user')
  attempt(() => org.deleteUserMock(userAccount.personId), '删除 user 绑定的档案')
  let deletedMsg = ''
  try {
    login('user')
  } catch (e: any) {
    deletedMsg = String(e?.message || e)
  }
  ok(deletedMsg.includes('账号已停用'), `绑定档案已删除时登录提示账号已停用（${deletedMsg}）`)

  out(`断言 ${passed}/${asserted}`)
  if (asserted < 100) failures.push(`断言数 ${asserted} 过少，探针不可采信`)
  if (failures.length) {
    failures.forEach((f) => out('FAIL ' + f))
    process.exit(1)
  }
  out('ALL PASS')
}

main().catch((e) => {
  out('CRASH ' + (e?.stack || e))
  process.exit(1)
})
