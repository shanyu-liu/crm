// 招投标「所属客户」探针（招标单位文本 → 客户档案下拉，行业线随客户派生）
//
// mock 全 @ts-nocheck，tsc/eslint/build 对以下运行时关系零感知，只能实跑：
//   1) 种子：每个项目都有所属客户，名称/行业线与客户档案现值一致，存储不残留 bidUnit/名称/行业线
//   2) 种子一致性：被收入合同回指的项目客户 = 合同客户；有来源商机且无合同的 = 商机客户
//   3) 派生非快照：改客户名称/行业线后，招投标详情与列表即时跟随（改源再读）
//   4) 列表按所属客户名称筛选、立项审批单带出客户名称
//   5) 写入：新增/编辑存 customerId，回传名称/行业线不落库；悬空客户 id 拒绝；换客户留日志
//   6) 未中标线索带出客户名与客户单位

import { boot, approveCustomerPending, PROBE_APPROVER } from './entry'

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
function throws(fn: () => unknown, label: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜应抛错却成功`)
  } catch {
    passed++
  }
}
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

const pageList = (url: string, params: any = {}) =>
  (call('GET', url, { params: { page: 1, pageSize: 500, ...params } }) as any).list as any[]
const list = (params: any = {}) => pageList('/admin/crm/bidding/list', params)
const detail = (id: number) => call('GET', `/admin/crm/bidding/detail/${id}`) as any
const customer = (id: number) => call('GET', `/admin/crm/customer/detail/${id}`) as any
const opportunity = (id: number) => call('GET', `/admin/crm/opportunity/detail/${id}`) as any
const contracts = () => pageList('/admin/crm/contract/list')
const logs = (id: number) =>
  call('GET', '/admin/sys/audit-log/list', {
    params: { entityType: 'bidding', entityId: id }
  }) as any[]

/** 全部项目（含作废 Tab），用于种子全量核对 */
const allBiddings = () => [...list(), ...list({ voided: true })]
/** 审批通过、尚未登记投标结果的项目（原「已投标、无结果」样本） */
const noResult = () => list({ approvalStatus: '审批通过' }).filter((x: any) => !x.bidResult)

function probeSeed() {
  const rows = allBiddings()
  ok(rows.length >= 40, `种子｜项目总数 ${rows.length} 应 ≥40（防空跑）`)
  let named = 0
  let lineMatched = 0
  rows.forEach((b) => {
    const c = customer(b.customerId)
    if (c && b.customerName === c.name) named++
    if (c && b.industryLine === c.industryLine && b.industryLine) lineMatched++
  })
  eq(named, rows.length, '种子｜每个项目都有所属客户且名称=档案现名')
  eq(lineMatched, rows.length, '种子｜每个项目行业线=所属客户行业线且非空')
  const d = detail(rows[0].id)
  ok(!('bidUnit' in d), '种子｜详情不再返回 bidUnit')

  // 被收入合同回指的项目：两侧客户必须一致（中标即签约）
  let checked = 0
  contracts()
    .filter((c) => c.biddingId != null)
    .forEach((c) => {
      const b = detail(Number(c.biddingId))
      checked++
      eq(b.customerId, c.customerId, `种子｜合同#${c.id} 回指项目#${c.biddingId} 客户一致`)
    })
  ok(checked >= 8, `种子｜合同回指样本 ${checked} 应 ≥8`)

  // 有来源商机、且未被合同回指的项目：客户从商机带出
  const contractBidIds = new Set(contracts().map((c) => Number(c.biddingId)))
  let fromOpp = 0
  rows
    .filter((b) => b.opportunityId != null && !contractBidIds.has(b.id))
    .forEach((b) => {
      const o = opportunity(b.opportunityId)
      if (!o?.customerId) return
      fromOpp++
      eq(b.customerId, o.customerId, `种子｜项目#${b.id} 客户=来源商机#${o.id} 客户`)
    })
  ok(fromOpp >= 5, `种子｜商机带出样本 ${fromOpp} 应 ≥5（防 backfill 空跑）`)
}

// 改源再读：证明名称/行业线是读取时派生而非快照
function probeLiveDerive() {
  const b = list().find((x) => x.customerId === 3)
  ok(!!b, '派生｜找到所属客户为 #3 的项目')
  if (!b) return
  const before = customer(3)
  const newLine = before.industryLine === '电信' ? '移动' : '电信'
  call('PUT', '/admin/crm/customer/update', {
    data: { id: 3, name: '探针改名客户', industryLine: newLine, ...PROBE_APPROVER }
  })
  approveCustomerPending(call, 3)
  eq(customer(3).name, '探针改名客户', '派生｜客户改名已审批生效')
  eq(detail(b.id).customerName, '探针改名客户', '派生｜详情客户名称跟随档案改名')
  eq(detail(b.id).industryLine, newLine, '派生｜详情行业线跟随档案改行业线')
  const row = list().find((x) => x.id === b.id)
  eq(row?.customerName, '探针改名客户', '派生｜列表客户名称跟随')
  eq(row?.industryLine, newLine, '派生｜列表行业线跟随')
  // 筛选按现名命中，旧名不再命中
  ok(
    list({ customerName: '探针改名' }).some((x) => x.id === b.id),
    '筛选｜按客户现名命中'
  )
  ok(
    !list({ customerName: before.name }).some((x) => x.customerId === 3),
    '筛选｜按旧名不再命中该客户的项目'
  )
  const filtered = list({ customerName: '探针改名' })
  ok(
    filtered.length > 0 && filtered.every((x) => x.customerName.includes('探针改名')),
    '筛选｜结果全部匹配'
  )
}

// 立项审批单带出客户名称
function probeInitApproval() {
  const rows = pageList('/admin/crm/bidding/init-approval/list')
  ok(rows.length > 0, '审批单｜有样本')
  let matched = 0
  rows.forEach((r) => {
    if (r.customerName && r.customerName === detail(r.biddingId).customerName) matched++
  })
  eq(matched, rows.length, '审批单｜客户名称与项目所属客户一致')
  ok(
    rows.every((r) => !('bidUnit' in r)),
    '审批单｜不再返回 bidUnit'
  )
}

function probeWrite() {
  const created = call('POST', '/admin/crm/bidding/add', {
    data: {
      name: '探针所属客户项目',
      customerId: 9,
      // 回传名称/行业线不应落库
      customerName: '伪造名称',
      industryLine: '伪造行业线',
      bidderUnit: '中城工联上海',
      bidType: '新标'
    }
  }) as any
  const id = created.id
  ok(!('customerName' in created) && !('industryLine' in created), '新增｜存储不落名称/行业线')
  eq(detail(id).customerId, 9, '新增｜存 customerId')
  eq(detail(id).customerName, customer(9).name, '新增｜名称按档案派生（忽略回传值）')
  eq(detail(id).industryLine, customer(9).industryLine, '新增｜行业线按档案派生')
  throws(
    () => call('POST', '/admin/crm/bidding/add', { data: { name: '悬空客户', customerId: 99999 } }),
    '新增｜悬空客户 id 拒绝'
  )
  // 提交审批时所属客户必填
  throws(
    () =>
      call('POST', '/admin/crm/bidding/add', {
        data: {
          name: '无客户提交',
          bidderUnit: '中城工联上海',
          bidType: '新标',
          submitMode: 'submit'
        }
      }),
    '新增｜提交模式缺所属客户拒绝'
  )

  // 编辑：换客户，回传旧名称/行业线不覆盖派生；日志出现所属客户变更
  const oldName = detail(id).customerName
  call('PUT', '/admin/crm/bidding/update', {
    data: { ...detail(id), id, customerId: 10, customerName: oldName, industryLine: '伪造' }
  })
  eq(detail(id).customerId, 10, '编辑｜换客户生效')
  eq(detail(id).customerName, customer(10).name, '编辑｜名称随新客户')
  eq(detail(id).industryLine, customer(10).industryLine, '编辑｜行业线随新客户')
  // 只看编辑日志：新建快照里也有 customerName，不限定 action 会被它假满足（反向验证时暴露）
  const change = logs(id)
    .filter((l) => l.action === 'update')
    .flatMap((l) => l.changes || [])
    .find((c: any) => c.field === 'customerName')
  ok(!!change, '编辑｜日志记录所属客户变更')
  eq(change?.label, '所属客户', '编辑｜日志标签为所属客户')
  eq(change?.after, customer(10).name, '编辑｜日志变更后为新客户名')
  throws(
    () => call('PUT', '/admin/crm/bidding/update', { data: { id, customerId: 99999 } }),
    '编辑｜悬空客户 id 拒绝'
  )
  // 原样回传（不换客户）不产生所属客户日志。全系统口径已改为「点了保存就留痕」：
  // 无字段变化时仍记一条「保存（内容无变化）」，该条不得带任何字段变更（尤其所属客户）
  const before = logs(id).length
  call('PUT', '/admin/crm/bidding/update', { data: { ...detail(id), id } })
  const afterLogs = logs(id)
  eq(afterLogs.length, before + 1, '编辑｜原样回传只留一条保存痕迹')
  eq(afterLogs[0]?.summary, '保存（内容无变化）', '编辑｜原样回传记为内容无变化')
  eq((afterLogs[0]?.changes || []).length, 0, '编辑｜原样回传不产生字段变更')
}

// 未中标 → 线索：客户名取所属客户现名。
// 生成时点是开标结果「审批通过、结果生效」时（applyResultSubmissionSnapshot），不是提交归因时
async function probeLossClue() {
  const store = await import('../src/mock/data/biddingResultApproval.store')
  const subs = store.mockBiddingResultSubmissions
  const pending = (id: number) => subs.find((a: any) => a.biddingId === id && a.status === '审批中')
  // 审批通过、未登记结果、无在途提交的项目
  const b = noResult().find((x: any) => !(detail(x.id).openResults || []).length && !pending(x.id))
  ok(!!b, '线索｜找到审批通过且未登记结果的项目')
  if (!b) return
  // 结束时间取今天，落在「招投标未中标线索规则」窗口内
  const today = new Date().toISOString().slice(0, 10)
  call('POST', `/admin/crm/bidding/result/register/${b.id}`, {
    data: {
      result: 2,
      projectEndTime: today,
      openSummaryAttachments: [{ name: '探针开标一览表.pdf', size: 1 }]
    }
  })
  const apply = pending(b.id)
  ok(!!apply, '线索｜登记后生成在途开标结果提交')
  if (!apply) return
  call('POST', '/admin/crm/approval-center/handle', {
    data: {
      sourceType: 'biddingResultSubmit',
      sourceId: apply.id,
      action: 'approve',
      comment: '探针审批通过',
      operatorId: 1
    }
  })
  const summary = (
    call('GET', '/admin/sys/audit-log/list', {
      params: { entityType: 'biddingResult', entityId: b.id }
    }) as any[]
  )
    .map((l) => String(l.summary || ''))
    // 摘要：「登记开标结果为「X」后按「招投标未中标线索规则」生成跟进线索「客户名」（线索编号：X）」
    .find((s) => s.includes('按「招投标未中标线索规则」生成跟进线索'))
  ok(!!summary, `线索｜项目#${b.id} 审批通过后生成了未中标线索`)
  const clueName = summary?.match(/生成跟进线索「(.*?)」（线索编号：/)?.[1]
  eq(clueName, b.customerName, '线索｜客户名=所属客户现名')
  // 所属地区：线索区域=项目所属地区（省市数组原样带入，不再拆文本）
  const clueMod = await import('../src/mock/clue')
  const clueOf = (code?: string) =>
    (clueMod as any).mockClues?.find((c: any) => c.code === code) as any
  const clueCode = summary?.match(/（线索编号：(.*?)）/)?.[1]
  const projectRegionRaw = detail(b.id).region
  ok(Array.isArray(projectRegionRaw) && projectRegionRaw.length > 0, '线索｜项目有所属地区')
  ok(!!clueOf(clueCode), '线索｜找到生成的线索')
  eq(
    JSON.stringify(clueOf(clueCode)?.regionPath),
    JSON.stringify(projectRegionRaw),
    '线索｜区域=项目所属地区'
  )
  await probeLossClueRegionFallback(pending, clueOf)
}

// 项目未填所属地区：线索区域回退取所属客户的客户所在地
async function probeLossClueRegionFallback(
  pending: (id: number) => any,
  clueOf: (c?: string) => any
) {
  const b = noResult().find(
    (x: any) => !(detail(x.id).openResults || []).length && !pending(x.id) && x.customerId != null
  )
  ok(!!b, '线索回退｜找到未登记结果且有所属客户的项目')
  if (!b) return
  call('PUT', '/admin/crm/bidding/update', { data: { id: b.id, region: [] } })
  eq(JSON.stringify(detail(b.id).region), '[]', '线索回退｜所属地区可清空为 []')
  const today = new Date().toISOString().slice(0, 10)
  call('POST', `/admin/crm/bidding/result/register/${b.id}`, {
    data: {
      result: 2,
      projectEndTime: today,
      openSummaryAttachments: [{ name: '一览表.pdf', size: 1 }]
    }
  })
  const apply = pending(b.id)
  if (!apply) return ok(false, '线索回退｜登记后生成在途开标结果提交')
  call('POST', '/admin/crm/approval-center/handle', {
    data: {
      sourceType: 'biddingResultSubmit',
      sourceId: apply.id,
      action: 'approve',
      operatorId: 1
    }
  })
  const summary = (
    call('GET', '/admin/sys/audit-log/list', {
      params: { entityType: 'biddingResult', entityId: b.id }
    }) as any[]
  )
    .map((l) => String(l.summary || ''))
    .find((s) => s.includes('按「招投标未中标线索规则」生成跟进线索'))
  const c = customer(b.customerId)
  const expected = c.city && c.city !== c.province ? [c.province, c.city] : [c.province]
  const fallbackClue = clueOf(summary?.match(/（线索编号：(.*?)）/)?.[1])
  eq(
    JSON.stringify(fallbackClue?.regionPath),
    JSON.stringify(expected),
    '线索回退｜区域=客户所在地'
  )
  // 旁路写入自由文本、非法省市被拒
  throws(
    () => call('PUT', '/admin/crm/bidding/update', { data: { id: b.id, region: '江苏 南京' } }),
    '校验｜所属地区文本被拒'
  )
  throws(
    () =>
      call('PUT', '/admin/crm/bidding/update', {
        data: { id: b.id, region: ['江苏省', '杭州市'] }
      }),
    '校验｜市不属于省被拒'
  )
}

async function main() {
  reg = await boot()
  probeSeed()
  probeInitApproval()
  probeWrite()
  await probeLossClue()
  // 改名放最后：会改动客户 #3 档案
  probeLiveDerive()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 空跑守卫：断言数低于阈值说明某组提前返回，结论不可采信
  if (asserted < 55) out(`  ✗ 断言数 ${asserted} 低于阈值 55，探针疑似空跑`)
  process.exit(failures.length || asserted < 55 ? 1 : 0)
}
main()
