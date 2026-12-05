// 投标费用申请 ↔ 费用申请审批流 状态一致性探针（常驻）
//
// 背景：种子补齐「已驳回」10 条（费用 72~81，审批流 620072~620081）后，审批流派生缺已驳回分支，
// 落成「审批中」且可处理：超管审批中心看到待审批，撤回又报「仅审批中的费用申请可撤回」。
// 被测对象（mock @ts-nocheck，静态检查零感知，必须实跑）：
//   1) 全部非转化费用：applyStatus 映射出的审批流状态 / 可处理 / 业务单审核节点结果 与派生审批流一致
//   2) 未提交的费用不产生费用申请审批流
//   3) 已驳回的费用申请不出现在审批中心「待我审批」
import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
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

/** 费用申请状态 → 审批流状态 / 是否可处理 / 业务单审核节点结果（审批流侧词表） */
const EXPECT: Record<string, { status: string; handleable: boolean; result: string }> = {
  已提交: { status: '审批中', handleable: true, result: '审批中' },
  审批中: { status: '审批中', handleable: true, result: '审批中' },
  审批通过: { status: '审批通过', handleable: false, result: '通过' },
  已驳回: { status: '已退回', handleable: false, result: '退回' },
  已撤回: { status: '已撤回', handleable: false, result: '撤回' }
}

async function main() {
  reg = await boot()
  const feeMock: any = await import('@/mock/biddingFee')
  const voidStore: any = await import('@/mock/data/biddingVoid.store')
  const base = feeMock.FEE_APPLY_FLOW_ID_BASE
  const fees = (
    call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 9999 } }) as any
  ).list as any[]
  // 作废中的费用不可处理（另有作废审批口径），这里只核状态；可处理只核正常费用
  const voided = (f: any) => voidStore.deriveVoidState('fee', f.id).voidStatus !== '正常'
  let rejectedCount = 0
  for (const f of fees) {
    if (f.convertId) continue
    const flow = feeMock
      .getBiddingFeeApprovalFlows(f.id, { internal: true })
      .find((x: any) => x.id === base + f.id)
    const tag = `费用#${f.id}（${f.applyStatus}）`
    if (!f.applyStatus || f.applyStatus === '未提交') {
      eq(flow, undefined, `${tag} 未提交不应有费用申请审批流`)
      continue
    }
    const exp = EXPECT[f.applyStatus]
    eq(!!exp, true, `${tag} 费用申请状态不在枚举内`)
    if (!exp || !flow) {
      eq(!!flow, true, `${tag} 缺费用申请审批流`)
      continue
    }
    if (f.applyStatus === '已驳回') rejectedCount++
    eq(flow.status, exp.status, `${tag} 审批流状态`)
    eq(flow.nodes?.[1]?.result, exp.result, `${tag} 业务单审核节点结果`)
    if (!voided(f)) eq(!!flow.handleable, exp.handleable, `${tag} 审批流可处理`)
  }
  eq(rejectedCount >= 10, true, `已驳回样本数 ${rejectedCount} 不足 10，种子口径变了`)

  // 审批中心「待我审批」（默认超管）：已驳回的费用申请不得出现
  const pending = (
    call('GET', '/admin/crm/approval-center/list', {
      params: { view: 'pending', current: '1', size: '1000', sourceType: 'biddingFee' }
    }) as any
  ).records as any[]
  const pendingIds = new Set(pending.map((t) => Number(t.sourceId)))
  fees
    .filter((f) => !f.convertId && f.applyStatus === '已驳回')
    .forEach((f) => eq(pendingIds.has(base + f.id), false, `费用#${f.id} 已驳回仍在待我审批`))
  eq(pending.length > 0, true, '待我审批费用任务为空，探针可能空跑')

  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  const empty = asserted < 100
  if (empty) out(`[空跑警告] 断言数 ${asserted} < 100，本次结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length || empty ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
