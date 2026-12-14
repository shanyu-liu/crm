// 线索转商机首条跟进探针
//
// 被测对象：线索负责人（非超管）提交转商机，指定审批人通过后，新商机的跟进记录里
// 有一条「线索转化」跟进、内容等于线索详情，且负责人、审批人、超管三方都能看到。
// 另外统计种子里已转化线索对应的商机是否带首条跟进（种子直接置已转化，不走审批流程）。
// mock 全 @ts-nocheck，跨模块的写入与可见性静态检查无感知，只能实跑。

import { boot } from './entry'

const out = (s: string) => process.stdout.write(s + '\n')

let asserted = 0
const failures: string[] = []
function ok(cond: boolean, label: string) {
  asserted++
  if (!cond) failures.push(label)
}

let reg: any
let audit: any
const asUser = (name: string, id: number | null) => audit.setAuditOperator(name, id)
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}): any {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
/** 读商机跟进记录；报错时返回错误文字 */
function followsOf(oppId: number): any[] | string {
  try {
    return call('GET', `/admin/crm/opportunity/follow/list/${oppId}`)
  } catch (e: any) {
    return String(e?.message ?? e)
  }
}

/** 1) 真实流程：负责人提交 → 指定审批人通过 → 三方查看首条跟进 */
function probeRealFlow(clue: any, org: any) {
  const c = clue.mockClues.find(
    (x: any) =>
      x.ownerId &&
      x.ownerId !== 1 &&
      // 已停用人员登录不了，也不能被指派为商机负责人，不是真实场景
      org.isUserActiveMock(x.ownerId) &&
      !x.converted &&
      x.validStatus !== 2 &&
      x.auditStatus !== 1 &&
      x.auditStatus !== 3 &&
      !x.convertApprovalStatus &&
      x.customerId != null &&
      String(x.detail || '').trim()
  )
  ok(!!c, '存在非超管负责人、带线索详情的可转线索样本')
  if (!c) return null
  const ownerName = org.getUserNameByIdMock(c.ownerId)
  asUser(ownerName, c.ownerId)
  call('POST', `/admin/crm/clue/convert/${c.id}`, { data: { customerId: c.customerId } })
  asUser('超级管理员', 1)
  const flow = (
    call('GET', '/admin/sys/approval-flow/list', {
      params: { entityType: 'clue', entityId: c.id }
    }) as any[]
  ).find((f: any) => f.status === '审批中')
  ok(!!flow, '提交后存在审批中的申请单')
  if (!flow) return null
  const approverId = flow.approverId ?? 1
  const approverName = org.getUserNameByIdMock(approverId) || '超级管理员'
  out(`线索 #${c.id}：负责人 ${ownerName}(${c.ownerId})，审批人 ${approverName}(${approverId})`)
  asUser(approverName, approverId)
  call('POST', '/admin/sys/approval-flow/handle', {
    data: { id: flow.id, result: '通过', comment: '同意', operatorId: approverId }
  })
  asUser('超级管理员', 1)
  const d = call('GET', `/admin/crm/clue/detail/${c.id}`)
  ok(d.converted === true, '审批通过后线索已转化')
  const oppId = d.convertedOpportunityId
  const opp = call('GET', `/admin/crm/opportunity/detail/${oppId}`)
  out(`生成商机 #${oppId}，阶段 ${opp.stage}，负责人 ${opp.ownerName}`)
  const viewers: any[] = [
    { label: '负责人', name: ownerName, id: c.ownerId },
    { label: '审批人', name: approverName, id: approverId },
    { label: '超管', name: '超级管理员', id: 1 }
  ]
  viewers.forEach((v) => {
    asUser(v.name, v.id)
    const r = followsOf(oppId)
    if (typeof r === 'string') {
      ok(false, `${v.label}读商机跟进报错：${r}`)
      return
    }
    const first = r.find((f: any) => f.followType === '线索转化')
    ok(!!first, `${v.label}看不到「线索转化」首条跟进（共 ${r.length} 条）`)
    ok(first?.content === c.detail, `${v.label}看到的首条跟进内容不等于线索详情`)
    if (v.label === '负责人' && first) {
      out(`首条跟进：跟进人 ${first.operator}，时间 ${first.createTime}`)
    }
  })
  asUser('超级管理员', 1)
  return c.id
}

/** 2) 种子：已转化线索的商机是否带首条跟进（只统计，不断言） */
function reportSeeds(clue: any, skipId: number | null) {
  asUser('超级管理员', 1)
  const seeded = clue.mockClues.filter(
    (c: any) => c.converted && c.convertedOpportunityId != null && c.id !== skipId
  )
  const missing: string[] = []
  seeded.forEach((c: any) => {
    const r = followsOf(c.convertedOpportunityId)
    const has = Array.isArray(r) && r.some((f: any) => f.followType === '线索转化')
    if (!has) missing.push(`#${c.id}→商机${c.convertedOpportunityId}`)
  })
  out(`种子已转化线索 ${seeded.length} 条，缺首条跟进 ${missing.length} 条：${missing.join(' ')}`)
}

async function main() {
  reg = await boot()
  audit = await import('@/mock/auditLog')
  const clue: any = await import('@/mock/clue')
  const org: any = await import('@/mock/organization')
  const convertedId = probeRealFlow(clue, org)
  reportSeeds(clue, convertedId)
  out(`断言 ${asserted} 条，失败 ${failures.length} 条`)
  failures.forEach((f) => out('  ✗ ' + f))
  process.exit(failures.length > 0 ? 1 : 0)
}

main().catch((e) => {
  process.stderr.write(String(e?.stack || e) + '\n')
  process.exit(2)
})
