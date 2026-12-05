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
const allBiddings = () => [...list(), ...list({ status: '项目作废' })]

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

// 未中标 → 线索：客户名取所属客户现名
function probeLossClue() {
  const b = list({ status: '未中标' })[0]
  ok(!!b, '线索｜找到未中标项目')
  if (!b) return
  call('POST', `/admin/crm/bidding/result/attribution/${b.id}`, {
    // 归因原因服务端校验 10-1000 字（与 AttributionForm 同口径）
    data: { types: ['价格'], reason: '探针归因：报价高于中标单位约百分之五', suggestion: '' }
  })
  const summary = (
    call('GET', '/admin/sys/audit-log/list', {
      params: { entityType: 'biddingResult', entityId: b.id }
    }) as any[]
  )
    .map((l) => String(l.summary || ''))
    // 摘要措辞已改为「提交未中标归因后按「未中标线索生成规则」生成跟进线索「客户名」（线索编号：X）」
    .find((s) => s.startsWith('提交未中标归因后按「未中标线索生成规则」生成跟进线索'))
  ok(!!summary, `线索｜项目#${b.id} 生成了未中标线索`)
  const clueName = summary?.match(/生成跟进线索「(.*?)」（线索编号：/)?.[1]
  eq(clueName, b.customerName, '线索｜客户名=所属客户现名')
}

async function main() {
  reg = await boot()
  probeSeed()
  probeInitApproval()
  probeWrite()
  probeLossClue()
  // 改名放最后：会改动客户 #3 档案
  probeLiveDerive()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 空跑守卫：断言数低于阈值说明某组提前返回，结论不可采信
  if (asserted < 55) out(`  ✗ 断言数 ${asserted} 低于阈值 55，探针疑似空跑`)
  process.exit(failures.length || asserted < 55 ? 1 : 0)
}
main()
