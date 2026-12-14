// 招投标快捷创建探针（创建方式：常规创建 / 快捷创建）
//
// mock 全 @ts-nocheck，tsc/eslint 对以下运行时关系零感知，只能实跑：
//   1) 种子项目创建方式全部兜底为「常规创建」
//   2) 快捷创建：缺必填拒绝且不入库；成功即「已中标」+「审批通过」+ createMode=快捷创建，submitMode 不落库
//   3) 常规创建（草稿/提交）仍为「待审核」+ createMode=常规创建，行为不变
//   4) 列表 createMode 筛选精确命中，与立项方式 createType 互不串
//   5) 快捷创建项目不被立项审批锁定：可登记开标结果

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

const list = (params: any = {}) =>
  (call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 500, ...params } }) as any)
    .list as any[]
const detail = (id: number) => call('GET', `/admin/crm/bidding/detail/${id}`) as any
const add = (data: any) => call('POST', '/admin/crm/bidding/add', { data }) as any

const FULL = {
  customerId: 3,
  bidderUnit: '中城工联上海',
  bidType: '新标',
  ownerId: 1,
  ownerName: '超级管理员'
}

function probeSeed() {
  const all = list()
  ok(all.length > 20, `种子数量充足（${all.length}）`)
  // 快捷创建种子 id 50-57，其余全部兜底为常规创建
  const quickSeeds = all.filter((b) => b.createMode === '快捷创建')
  eq(quickSeeds.length, 8, '快捷创建种子 8 条')
  ok(
    quickSeeds.every((b) => b.id >= 50 && b.id <= 57),
    '快捷创建种子 id 落在 50-57'
  )
  eq(
    all.filter((b) => b.createMode !== '常规创建' && b.createMode !== '快捷创建').length,
    0,
    '其余种子创建方式兜底为常规创建'
  )
  eq(list({ createMode: '快捷创建' }).length, 8, '按快捷创建筛选命中 8 条种子')
  ok(
    quickSeeds.every((b) => b.bidResult === '已中标' && b.approvalStatus === '审批通过'),
    '快捷种子全部已中标 + 审批通过'
  )
  const seed = detail(50)
  eq(seed.openResult?.resultStatus, '已中标', '快捷种子补齐开标结果明细')
  ok(seed.winAmount != null, '快捷种子带中标金额')
  // 操作日志基线：只出快捷创建一步，不出编标/投标/立项审批
  const logs = (
    call('GET', '/admin/sys/audit-log/list', {
      params: { entityType: 'bidding', entityId: 50 }
    }) as any[]
  ).map((l) => String(l.summary || ''))
  ok(
    logs.some((s: string) => s.includes('快捷创建')),
    `快捷种子日志含快捷创建（${logs.join('｜')}）`
  )
  ok(
    !logs.some(
      (s: string) => s.includes('编标中') || s.includes('完成投标') || s.includes('立项审批')
    ),
    '快捷种子日志不出编标/投标/立项审批'
  )
  // 新增 id 从 58 起，不与种子撞号
  const fresh = add({ submitMode: 'draft', name: '探针撞号检查' })
  ok(fresh.id >= 58, `新增 id 从 58 起（实际 ${fresh.id}）`)
}

function probeQuickCreate() {
  const before = list().length
  throws(() => add({ submitMode: 'quick', name: '缺必填' }), '快捷创建缺必填拒绝')
  eq(list().length, before, '快捷创建校验失败不入库')

  const q = add({ submitMode: 'quick', ...FULL, name: '探针快捷项目' })
  ok(!('submitMode' in q), 'submitMode 不落库')
  const d = detail(q.id)
  eq(d.createMode, '快捷创建', '快捷创建 createMode')
  eq(d.bidResult, '已中标', '快捷创建投标结果=已中标')
  eq(d.approvalStatus, '审批通过', '快捷创建项目状态=审批通过')
  eq(d.createType, '独立新建', '立项方式维度不受影响')
  eq(d.openResult?.resultStatus, '已中标', '快捷创建落最小开标结果明细')
  eq(d.openResult?.winnerUnit, '我方', '开标结果中标单位=我方')
  // 开标时间只在基本信息里完善：创建时可填，已中标后仍可改，列表直接读项目值
  const q2 = add({
    submitMode: 'quick',
    ...FULL,
    name: '探针快捷带开标',
    openTime: '2026-11-11 09:00:00'
  })
  eq(detail(q2.id).openTime, '2026-11-11 09:00:00', '快捷创建可填开标时间')
  call('PUT', '/admin/crm/bidding/update', {
    data: { id: q.id, openTime: '2026-12-12 10:00:00' }
  })
  eq(detail(q.id).openTime, '2026-12-12 10:00:00', '快捷创建已中标后可补开标时间')
  eq(
    list().find((x: any) => x.id === q.id)?.openTime,
    '2026-12-12 10:00:00',
    '列表读到补填的开标时间'
  )

  const draft = add({ submitMode: 'draft', name: '探针常规草稿' })
  eq(detail(draft.id).createMode, '常规创建', '草稿 createMode=常规创建')
  eq(detail(draft.id).openResult ?? null, null, '常规创建无开标结果明细')
  eq(detail(draft.id).bidResult, '', '草稿无投标结果')
  const sub = add({ submitMode: 'submit', ...FULL, name: '探针常规提交' })
  eq(detail(sub.id).createMode, '常规创建', '提交审批 createMode=常规创建')
  eq(detail(sub.id).approvalStatus, '已提交', '提交审批项目状态=已提交')

  // 筛选：快捷创建只命中 q；常规创建不含 q；与立项方式组合筛选
  const quickList = list({ createMode: '快捷创建' })
  eq(quickList.length, 10, '按快捷创建筛选命中 8 种子 + 2 新增')
  ok(
    quickList.some((b) => b.id === q.id),
    '命中结果含新增的快捷创建项目'
  )
  ok(!list({ createMode: '常规创建' }).some((b) => b.id === q.id), '常规筛选不含快捷项目')
  eq(list({ createMode: '快捷创建', createType: '商机转化' }).length, 0, '与立项方式组合筛选互不串')
  // 已中标项目默认就在进行中 Tab：不传 createMode 时总数 +4
  eq(list().length, before + 4, '四条新增全部进入列表')

  // 不被立项审批锁定：可登记开标结果（改判未中标也能落地）
  // 新口径：中标/未中标须附开标一览表；登记改为先提交审批，超级管理员审批通过后才落库
  call('POST', `/admin/crm/bidding/result/register/${q.id}`, {
    data: {
      result: 1,
      winAmount: 100,
      openSummaryAttachments: [{ name: '探针开标一览表.pdf', size: 1 }]
    }
  })
  const apply = [...submissions]
    .reverse()
    .find((s) => s.biddingId === q.id && s.status === '审批中')
  ok(!!apply, '快捷创建项目登记结果生成在途提交审批')
  if (apply) {
    call('POST', '/admin/crm/approval-center/handle', {
      data: {
        sourceType: 'biddingResultSubmit',
        sourceId: apply.id,
        action: 'approve',
        comment: '探针审批通过',
        operatorId: 1
      }
    })
  }
  eq(detail(q.id).winAmount, 100, '快捷创建项目可登记开标结果')
  eq(detail(q.id).createMode, '快捷创建', '登记结果后创建方式不变')
}

// 开标结果提交审批记录（main 中加载，与 mock 共用同一模块实例）
let submissions: any[] = []

async function main() {
  reg = await boot()
  submissions = (await import('../src/mock/data/biddingResultApproval.store'))
    .mockBiddingResultSubmissions
  probeSeed()
  probeQuickCreate()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 空跑守卫：断言数低于阈值说明某组提前返回，结论不可采信
  if (asserted < 18) out(`  ✗ 断言数 ${asserted} 低于阈值 18，探针疑似空跑`)
  process.exit(failures.length || asserted < 18 ? 1 : 0)
}
main()
