// 招投标项目状态基线探针（删除投标状态 status 的回归对照）
//
// 逐条记录每个未合并项目的下游可观测行为，首跑写基线，之后每批与基线逐键比对：
//   voided        是否作废（详情接口 voided 字段；基线由删除 status 前的旧口径采得）
//   bidResult     投标结果（详情接口返回值）
//   linkContract  能否关联收入合同（借合同新增接口的校验顺序判定，不落库）
//   openRemind    开标提醒是否命中（待处理的开标待办）
//   opp           来源商机对齐结果（stage|立项分配状态|关联项目）
//   deadline      投标截止时间能否修改（裁决 1：冻结规则删除，只允许 frozen→editable 的变化）
// 另记每条费用的结转/转化前置判定（费用行 → 结转接口首个报错）。
// 用法：PROBE_MODE=record 写基线；默认比对。基线落 probe/dc-out（已被 .gitignore 忽略）

import fs from 'node:fs'
import { boot } from './entry'

const BASELINE = 'probe/dc-out/bidding-project-state.baseline.json'
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
/** 调用并返回报错文案；成功返回 'ok' */
function errOf(fn: () => unknown) {
  try {
    fn()
    return 'ok'
  } catch (e: any) {
    return String(e?.message || e)
  }
}

/** 合同关联判定：只看招投标校验，经营单元故意传不存在的 id，校验通过后必然在下一步被拦，不落库 */
function linkContractOf(id: number) {
  const msg = errOf(() =>
    call('POST', '/admin/crm/contract/add', {
      data: { contractType: '单项合同', name: '探针', biddingId: id, businessUnitId: 99999999 }
    })
  )
  if (msg.includes('甲方经营单元')) return 'yes'
  if (msg.includes('只能关联')) return 'no'
  return `other:${msg}`
}

/** 待处理开标待办的项目 id 集合 */
function openRemindIds() {
  const list = call('GET', '/admin/crm/reminder/list') as any[]
  return new Set(
    list.filter((r) => r.sourceType === 'biddingOpen' && r.status === 1).map((r) => r.sourceId)
  )
}

function oppOf(oppId: number | null) {
  if (oppId == null) return ''
  try {
    const o = call('GET', `/admin/crm/opportunity/detail/${oppId}`) as any
    return `${o.stage}|${o.biddingAssignStatus || ''}|${o.biddingId ?? ''}`
  } catch (e: any) {
    return `err:${e?.message}`
  }
}

/** 截止时间可改性：写一个新值读回比对（放在只读采样之后执行，写入只影响本进程） */
function deadlineOf(id: number) {
  const target = '2099-01-01 10:00:00'
  const msg = errOf(() =>
    call('PUT', '/admin/crm/bidding/update', { data: { id, bidDeadline: target } })
  )
  if (msg !== 'ok') return `err:${msg}`
  const d = call('GET', `/admin/crm/bidding/detail/${id}`) as any
  return d.bidDeadline === target ? 'editable' : 'frozen'
}

/** 费用结转前置：转项目成本接口的首个报错（项目类型故意留空，全部前置通过时报「请选择项目类型」） */
function feeGateOf(feeId: number) {
  return errOf(() => call('POST', '/admin/crm/bidding/fee/transfer/add', { data: { feeId } }))
}
/** 全部未合并项目：默认列表 + 作废分区 */
function allProjects() {
  const page = (params: any) =>
    (
      call('GET', '/admin/crm/bidding/list', {
        params: { page: 1, pageSize: 9999, ...params }
      }) as any
    ).list as any[]
  const map = new Map<number, any>()
  ;[...page({}), ...page({ voided: true })].forEach((b) => map.set(b.id, b))
  return [...map.values()].sort((a, b) => a.id - b.id)
}

function snapshot() {
  const projects = allProjects()
  const reminds = openRemindIds()
  const rows: Record<string, Record<string, string>> = {}
  projects.forEach((b) => {
    const d = call('GET', `/admin/crm/bidding/detail/${b.id}`) as any
    rows[`bidding#${b.id}`] = {
      voided: String(d.voided === true),
      bidResult: d.bidResult || '',
      approvalStatus: d.approvalStatus || '',
      linkContract: linkContractOf(b.id),
      openRemind: String(reminds.has(b.id)),
      opp: oppOf(d.opportunityId ?? null)
    }
  })
  const fees = (
    call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 9999 } }) as any
  ).list as any[]
  fees.forEach((f) => {
    rows[`fee#${f.id}`] = { transferGate: feeGateOf(f.id) }
  })
  // 写入类采样放最后：只影响本进程内存
  projects.forEach((b) => {
    rows[`bidding#${b.id}`].deadline = deadlineOf(b.id)
  })
  return rows
}

/** 允许的预期变化：裁决 1 删除冻结规则，截止时间只能从 frozen 变 editable */
function expectedChange(key: string, field: string, before: string, after: string) {
  return (
    key.startsWith('bidding#') &&
    field === 'deadline' &&
    before === 'frozen' &&
    after === 'editable'
  )
}

/** 作废/恢复接口断言（在快照之后执行，只影响本进程内存）；返回失败项 */
function voidChecks(rows: Record<string, Record<string, string>>) {
  const fails: string[] = []
  const eq = (a: unknown, b: unknown, label: string) => {
    if (a !== b) fails.push(`${label}｜期望=${String(b)} 实际=${String(a)}`)
  }
  const voidOf = (id: number) => errOf(() => call('POST', `/admin/crm/bidding/void/${id}`))
  // 字面路径不被动态段抢走：空请求体打到 apply 应报 apply 自己的错，而不是「项目不存在」
  const applyMsg = errOf(() => call('POST', '/admin/crm/bidding/void/apply', { data: {} }))
  if (applyMsg.includes('招投标项目不存在')) fails.push(`void/apply 被 void/:id 抢占：${applyMsg}`)
  const pick = (pred: (r: Record<string, string>) => boolean) =>
    Number(
      Object.keys(rows)
        .find((k) => k.startsWith('bidding#') && pred(rows[k]))
        ?.slice(8)
    )
  const rejected = pick((r) => r.approvalStatus === '已驳回' && r.voided === 'false')
  const inFlight = pick(
    (r) => ['已提交', '审批中'].includes(r.approvalStatus) && r.voided === 'false'
  )
  const won = pick(
    (r) => r.bidResult === '已中标' && r.voided === 'false' && r.linkContract === 'yes'
  )
  ok(voidOf(rejected).includes('已驳回'), fails, `已驳回#${rejected} 不可作废`)
  ok(voidOf(inFlight).includes('审批'), fails, `审批在途#${inFlight} 不可作废`)
  eq(voidOf(won), 'ok', `已中标#${won} 可作废`)
  const d = call('GET', `/admin/crm/bidding/detail/${won}`) as any
  eq(d.voided, true, '作废后 voided=true')
  eq(d.bidResult, '已中标', '作废保留投标结果')
  eq(d.approvalStatus, '审批通过', '作废保留立项审批状态')
  eq(linkContractOf(won), 'no', '作废的中标项目不可关联合同')
  ok(voidOf(won).includes('已作废'), fails, '重复作废被拒')
  const listed = (v: any) =>
    (
      call('GET', '/admin/crm/bidding/list', {
        params: { page: 1, pageSize: 9999, voided: v }
      }) as any
    ).list.some((b: any) => b.id === won)
  eq(listed(undefined), false, '默认列表不含作废项目')
  eq(listed(true), true, '作废分区含作废项目')
  eq(
    errOf(() => call('POST', `/admin/crm/bidding/restore/${won}`)),
    'ok',
    '恢复成功'
  )
  const r = call('GET', `/admin/crm/bidding/detail/${won}`) as any
  eq(r.voided, false, '恢复后 voided=false')
  eq(r.approvalStatus, '审批通过', '恢复后立项审批状态原样保留')
  eq(r.bidResult, '已中标', '恢复后投标结果不变')
  eq(linkContractOf(won), 'yes', '恢复后可再关联合同')
  return fails
}
function ok(cond: boolean, fails: string[], label: string) {
  if (!cond) fails.push(label)
}

async function main() {
  reg = await boot()
  const rows = snapshot()
  const projectCount = Object.keys(rows).filter((k) => k.startsWith('bidding#')).length
  if (process.env.PROBE_MODE === 'record') {
    fs.writeFileSync(BASELINE, JSON.stringify(rows, null, 1))
    const voided = Object.values(rows).filter((r) => r.voided === 'true').length
    out(
      `基线已写入 ${BASELINE}：项目 ${projectCount} 条（作废 ${voided}），记录 ${Object.keys(rows).length} 条`
    )
    return
  }
  const base = JSON.parse(fs.readFileSync(BASELINE, 'utf8'))
  const diffs: string[] = []
  let expected = 0
  const keys = new Set([...Object.keys(base), ...Object.keys(rows)])
  keys.forEach((k) => {
    const a = base[k] || {}
    const b = rows[k] || {}
    if (!base[k] || !rows[k]) return diffs.push(`${k}｜${base[k] ? '记录消失' : '新增记录'}`)
    new Set([...Object.keys(a), ...Object.keys(b)]).forEach((f) => {
      if (a[f] === b[f]) return
      if (expectedChange(k, f, a[f], b[f])) return void expected++
      diffs.push(`${k}.${f}｜基线=${a[f]} 现在=${b[f]}`)
    })
  })
  diffs.slice(0, 40).forEach((d) => out(`  差异 ${d}`))
  // 作废接口断言：PROBE_VOID=0 时跳过（批次 A 之前的旧代码没有该接口）
  const voidFails = process.env.PROBE_VOID === '0' ? [] : voidChecks(rows)
  voidFails.forEach((f) => out(`  作废断言失败 ${f}`))
  out(
    `对照完成：记录 ${keys.size} 条，预期变化 ${expected} 处，非预期差异 ${diffs.length} 处，作废断言失败 ${voidFails.length} 处`
  )
  if (diffs.length || voidFails.length) process.exitCode = 1
}

main().catch((e) => {
  out(`探针异常：${e?.stack || e}`)
  process.exitCode = 1
})
