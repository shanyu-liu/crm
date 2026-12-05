// 招投标状态机路径探针
//
// 被测对象：标书审核派生态（标书审核中/标书定稿）的读路径与写路径。
// 为什么必须实跑：mock 全 @ts-nocheck，vue-tsc / eslint / build 对这里的
// 数据错配零感知。且指纹式断言只覆盖读路径，写端点一条都跑不到——
// 本探针刻意按「端点路径」而非「函数」组织，保证每个写端点至少被走一次。
//
// 所有被测调用都经 matchMock 走注册表，顺带验证端点注册本身没漏。

import { boot } from './entry'

// ==================== 断言框架 ====================

let passed = 0
const failures: string[] = []
// 防空跑：提前 return 会让「错配=0」什么都没断言，故记录实际执行的断言数
let asserted = 0

function ok(cond: boolean, label: string) {
  asserted++
  if (cond) {
    passed++
  } else {
    failures.push(label)
  }
}

function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) {
    passed++
  } else {
    failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
  }
}

/** 断言调用会抛错，且错误信息含指定片段（用于服务端兜底校验） */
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

const out = (s: string) => process.stdout.write(s + '\n')

// ==================== 端点封装 ====================

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry

/** 经注册表调用端点；端点未注册时直接失败而不是静默跳过 */
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

// 列表走 params、详情 id 走路径、更新 id 走请求体——都按 mock/index.ts 实际注册形态回读确认过
const detail = (id: number) => call('GET', `/admin/crm/bidding/detail/${id}`)
const list = (params: any = {}) => call('GET', '/admin/crm/bidding/list', { params })
const update = (data: any) => call('PUT', '/admin/crm/bidding/update', { data })
const restore = (id: number) => call('POST', `/admin/crm/bidding/restore/${id}`)
const docReviewList = (params: any = {}) =>
  call('GET', '/admin/crm/bidding/doc/review/list', { params })
const withdrawReview = (data: any) => call('POST', '/admin/crm/bidding/doc/review/withdraw', { data })
// 通用删除接口已删（审核状态只由动作推进）：「审核中」轮次撤回会被拒，改由超管代审驳回收口
const rejectReview = (r: any) => {
  const node = (r.reviewFlow || []).find((n: any) => n.status === '待审核')
  return call('POST', '/admin/crm/bidding/doc/review/handle', {
    data: { id: r.id, nodeOrder: node?.nodeOrder, result: '驳回', rejectReason: '探针驳回' }
  })
}

/** 取列表里的某个项目（列表分页，一次取足） */
function fromList(id: number) {
  const res: any = list({ page: 1, pageSize: 500 })
  const rows = res?.list ?? res?.records ?? res ?? []
  return rows.find((r: any) => Number(r.id) === Number(id))
}

/** 找一个处于指定派生态的项目 id；找不到返回 0，调用方据此报「样本缺失」而不是静默跳过 */
function findByStatus(status: string): number {
  const res: any = list({ page: 1, pageSize: 500 })
  const rows = res?.list ?? res?.records ?? res ?? []
  const hit = rows.find((r: any) => r.status === status)
  return hit ? Number(hit.id) : 0
}

// ==================== 读路径：派生态一致性 ====================

const DERIVED = ['标书审核中', '标书定稿']
const DERIVE_BASE = ['已立项', '编标中', ...DERIVED]

function probeReadPath() {
  const res: any = list({ page: 1, pageSize: 500 })
  const rows: any[] = res?.list ?? res?.records ?? res ?? []
  ok(rows.length > 0, '读路径｜列表非空（为空则后续断言全是空跑）')

  // 1. 列表与详情各自派生，口径漂移会出现「列表显示标书定稿、点进详情变编标中」
  let compared = 0
  for (const row of rows) {
    const d: any = detail(Number(row.id))
    if (!d) continue
    compared++
    eq(d.status, row.status, `读路径｜列表↔详情状态一致 id=${row.id}`)
    if (compared >= 12) break
  }
  ok(compared >= 5, `读路径｜实际比对样本数=${compared}（<5 说明详情端点大面积取不到）`)

  // 2. 派生态必须真有审核数据支撑，否则就是过期快照
  for (const row of rows.filter((r) => DERIVED.includes(r.status)).slice(0, 8)) {
    const rounds: any = docReviewList({ biddingId: row.id, page: 1, pageSize: 200 })
    const all: any[] = rounds?.list ?? rounds?.records ?? rounds ?? []
    const mine = all.filter((r) => Number(r.biddingId) === Number(row.id))
    ok(mine.length > 0, `读路径｜派生态有审核轮次支撑 id=${row.id} status=${row.status}`)
    if (row.status === '标书审核中') {
      ok(
        mine.some((r) => r.reviewStatus === '待审核' || r.reviewStatus === '审核中'),
        `读路径｜「标书审核中」须有在途轮次 id=${row.id}`
      )
    }
    if (row.status === '标书定稿') {
      ok(
        mine.some((r) => r.reviewStatus === '已通过') &&
          !mine.some((r) => r.reviewStatus === '待审核' || r.reviewStatus === '审核中'),
        `读路径｜「标书定稿」须有通过轮次且无在途 id=${row.id}`
      )
    }
  }

  // 3. 派生区间外的状态不得被改写（待审核/已投标/已中标/项目作废等）
  const outside = rows.filter((r) => !DERIVE_BASE.includes(r.status))
  ok(outside.length > 0, '读路径｜存在派生区间外样本')
  for (const row of outside.slice(0, 8)) {
    ok(
      !DERIVED.includes(row.status),
      `读路径｜区间外状态未被派生改写 id=${row.id} status=${row.status}`
    )
  }

  // 4. 派生返回浅拷贝、不回写种子：连读两次必须一致，不产生累积漂移
  const sample = rows[0]
  const first: any = detail(Number(sample.id))
  const second: any = detail(Number(sample.id))
  eq(second.status, first.status, `读路径｜重复读取幂等 id=${sample.id}`)

  // 5. 按派生态筛选不得恒为空（过滤存储值会让这两个筛选项永久查不到数据）
  for (const st of DERIVED) {
    const inSeed = rows.some((r) => r.status === st)
    if (!inSeed) continue
    const filtered: any = list({ page: 1, pageSize: 500, status: st })
    const fRows: any[] = filtered?.list ?? filtered?.records ?? filtered ?? []
    ok(fRows.length > 0, `读路径｜按「${st}」筛选非空（种子中存在该派生态）`)
    ok(
      fRows.every((r) => r.status === st),
      `读路径｜按「${st}」筛选结果纯净`
    )
  }
}

// ==================== 写路径：派生态不可人工指定 ====================

function probeWritePath() {
  // 6. 强推派生态必须被兜底拦下（前端已摘掉选项，这里防旁路请求）
  const base = fromList(0) ? 0 : findByStatus('编标中')
  const editable = base || findByStatus('已立项')
  ok(editable > 0, '写路径｜存在可编辑样本（编标中/已立项）')
  if (editable > 0) {
    const cur: any = detail(editable)
    // 与当前派生值不同的派生态 → 报错
    const foreign = DERIVED.find((s) => s !== cur.status) as string
    throws(
      () => update({ id: editable, status: foreign }),
      '由标书审核进展自动决定',
      `写路径｜强推派生态「${foreign}」被拦 id=${editable}`
    )
    // 状态未被这次失败请求写坏
    const after: any = detail(editable)
    eq(after.status, cur.status, `写路径｜拦下后状态未被改动 id=${editable}`)
  }

  // 7. 编辑表单原样回传当前派生态 → 静默剔除，不报错也不落库
  const derivedId = findByStatus('标书定稿') || findByStatus('标书审核中')
  ok(derivedId > 0, '写路径｜存在派生态样本')
  if (derivedId > 0) {
    const before: any = detail(derivedId)
    let threw = false
    try {
      update({ id: derivedId, status: before.status, remark: '探针回传' })
    } catch {
      threw = true
    }
    ok(!threw, `写路径｜回传同值派生态不报错 id=${derivedId}`)
    const after: any = detail(derivedId)
    eq(after.status, before.status, `写路径｜回传同值后派生态不变 id=${derivedId}`)
  }

  // 8. 派生态经出口走到区间外后，派生逻辑不再介入（出口必须单向）
  const finalized = findByStatus('标书定稿')
  if (finalized > 0) {
    const rounds: any = docReviewList({ biddingId: finalized, page: 1, pageSize: 200 })
    const all: any[] = rounds?.list ?? rounds?.records ?? rounds ?? []
    const passedRound = all.find(
      (r) => Number(r.biddingId) === Number(finalized) && r.reviewStatus === '已通过'
    )
    update({ id: finalized, status: '已投标' })
    const afterExit: any = detail(finalized)
    eq(afterExit.status, '已投标', `写路径｜标书定稿→已投标 出口生效 id=${finalized}`)
    // 关键：出口之后即便审核数据仍在，也不得被重算回「标书定稿」
    ok(
      !DERIVED.includes(afterExit.status),
      `写路径｜出口后不被派生回拨 id=${finalized}（审核通过轮次仍存在=${!!passedRound}）`
    )
    // 已投标后关键字段冻结：标的性质与原合同不许再改
    update({ id: finalized, bidType: '续标', bidDeadline: '2099-01-01' })
    const frozen: any = detail(finalized)
    ok(
      frozen.bidType !== '续标' || afterExit.bidType === '续标',
      `写路径｜已投标后 bidType 冻结 id=${finalized}`
    )
    eq(frozen.bidDeadline, afterExit.bidDeadline, `写路径｜已投标后 bidDeadline 冻结 id=${finalized}`)
  }

  // 9. 作废 → 恢复：preVoidStatus 存的是存储值，恢复后重新派生而非还原成过期派生值
  const voidTarget = findByStatus('标书审核中') || findByStatus('编标中')
  if (voidTarget > 0) {
    const beforeVoid: any = detail(voidTarget)
    update({ id: voidTarget, status: '项目作废' })
    const voided: any = detail(voidTarget)
    eq(voided.status, '项目作废', `写路径｜作废生效 id=${voidTarget}`)
    // 已作废项目连状态都不许改，唯一出路是恢复
    throws(
      () => update({ id: voidTarget, status: '编标中' }),
      '不可编辑',
      `写路径｜作废后编辑被拒 id=${voidTarget}`
    )
    restore(voidTarget)
    const restored: any = detail(voidTarget)
    eq(
      restored.status,
      beforeVoid.status,
      `写路径｜恢复后回到作废前的可见状态 id=${voidTarget}`
    )
    // 恢复必须校验状态，非作废项目再恢复要报错
    throws(() => restore(voidTarget), '非作废状态', `写路径｜重复恢复被拒 id=${voidTarget}`)
  }

  // 10. 审核数据撤空后派生态回落「编标中」，不停在无数据支撑的派生态
  const pending = findByStatus('标书审核中')
  if (pending > 0) {
    const rounds: any = docReviewList({ biddingId: pending, page: 1, pageSize: 200 })
    const all: any[] = rounds?.list ?? rounds?.records ?? rounds ?? []
    const live = all.filter(
      (r) =>
        Number(r.biddingId) === Number(pending) &&
        (r.reviewStatus === '待审核' || r.reviewStatus === '审核中')
    )
    ok(live.length > 0, `写路径｜「标书审核中」有在途轮次可撤 id=${pending}`)
    for (const r of live) {
      try {
        withdrawReview({ id: r.id, reason: '探针撤回' })
      } catch {
        rejectReview(r)
      }
    }
    const afterWithdraw: any = detail(pending)
    ok(
      afterWithdraw.status !== '标书审核中',
      `写路径｜在途轮次清空后不再停在「标书审核中」id=${pending}（实际=${afterWithdraw.status}）`
    )
    ok(
      ['编标中', '标书定稿', '已立项'].includes(afterWithdraw.status),
      `写路径｜回落值合法 id=${pending}（实际=${afterWithdraw.status}）`
    )
  }

  // 11. 不存在的 id 必须报错，不能静默成功
  throws(() => update({ id: 99999999, status: '编标中' }), '不存在', '写路径｜更新不存在的项目被拒')
}

// ==================== 主流程 ====================

async function main() {
  reg = await boot()
  probeReadPath()
  probeWritePath()

  out('')
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  // 防空跑守卫：断言数过少说明大量分支因样本缺失被跳过，"0 失败"没有意义
  if (asserted < 30) {
    out('')
    out(`[空跑警告] 实际断言数 ${asserted} < 30，说明多数分支未被执行，本次结果不可采信`)
  }
  if (failures.length > 0) {
    out('')
    out('失败明细：')
    failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  }
  process.exit(failures.length > 0 || asserted < 30 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
