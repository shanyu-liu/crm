// 招投标「交付负责人」+ 交付/市场负责人筛选探针
//
// mock 全 @ts-nocheck，以下运行时关系只能实跑：
//   1) 种子：交付负责人 id/姓名同指一个用户档案；有空白样本；市场负责人有演示值
//   2) 列表按投标/交付/市场负责人的人员档案编号精确筛选（D1）
//   3) 写入：新增/编辑以 id 为准反查姓名（不采信回传姓名）、清空成对清、只传姓名被忽略；换人留日志

import { boot } from './entry'

let passed = 0
let asserted = 0
// 种子逐行断言的行数：空跑阈值 = 固定断言下限 + 种子行数，随种子规模走，不写死
let seedRows = 0
const FIXED_ASSERT_FLOOR = 20
const failures: string[] = []
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
const ok = (cond: boolean, label: string) => eq(cond, true, label)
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
const userName = (id: number) => (call('GET', `/admin/sys/user/detail/${id}`) as any)?.name
const logs = (id: number) =>
  call('GET', '/admin/sys/audit-log/list', {
    params: { entityType: 'bidding', entityId: id }
  }) as any[]

function probeSeed() {
  const all = list()
  ok(all.length > 10, '种子｜列表非空')
  const withDelivery = all.filter((b) => b.deliveryOwnerId != null)
  seedRows = withDelivery.length
  ok(withDelivery.length > 0, '种子｜有交付负责人样本')
  ok(
    all.every((b) => b.deliveryOwnerId != null),
    '种子｜全部项目已指定交付负责人'
  )
  withDelivery.forEach((b) =>
    eq(b.deliveryOwnerName, userName(b.deliveryOwnerId), `种子｜#${b.id} id/姓名同指一人`)
  )
  ok(all.filter((b) => b.marketOwner).length > all.length / 2, '种子｜市场负责人演示值过半')
}

// 人员筛选按人员档案编号精确匹配（D1），不再按姓名包含匹配
const deliveryIdsOf = (b: any): number[] =>
  b.deliveryOwnerIds ?? (b.deliveryOwnerId == null ? [] : [b.deliveryOwnerId])

function probeFilter() {
  const all = list()
  // 交付负责人：多名交付负责人中任一编号命中即可
  const sample = all.find((b) => b.deliveryOwnerId != null)
  const wanted = sample.deliveryOwnerId
  const hit = list({ deliveryOwnerId: wanted })
  ok(hit.length > 0 && hit.length < all.length, '筛选｜交付负责人收窄')
  ok(
    hit.every((b) => deliveryIdsOf(b).includes(wanted)),
    '筛选｜交付命中'
  )
  // 投标负责人：编号相等
  const oHit = list({ ownerId: all[0].ownerId })
  ok(oHit.length > 0, '筛选｜投标负责人命中')
  ok(
    oHit.every((b) => b.ownerId === all[0].ownerId),
    '筛选｜投标负责人全部匹配'
  )
  // 市场负责人：条目中任一编号命中即可，无编号的历史原文不命中
  const mRef = all.flatMap((b) => b.marketOwners || []).find((r: any) => r.id != null)
  ok(mRef != null, '种子｜市场负责人有编号样本')
  if (mRef) {
    const mHit = list({ marketOwnerId: mRef.id })
    ok(mHit.length > 0, '筛选｜市场负责人命中')
    ok(
      mHit.every((b) => (b.marketOwners || []).some((r: any) => r.id === mRef.id)),
      '筛选｜市场负责人全部匹配'
    )
  }
  // 旧的姓名参数不再参与筛选；查无此编号为空；非法编号忽略
  eq(
    list({ deliveryOwnerName: sample.deliveryOwnerName }).length,
    all.length,
    '筛选｜姓名参数不再生效'
  )
  eq(list({ deliveryOwnerId: 999999 }).length, 0, '筛选｜无匹配为空')
  eq(list({ deliveryOwnerId: 'abc' }).length, all.length, '筛选｜非法编号忽略')
}

function probeWrite() {
  // 新增：回传姓名是假的，落库按 id 反查
  const created = call('POST', '/admin/crm/bidding/add', {
    data: {
      name: '探针-交付负责人',
      customerId: list()[0].customerId,
      deliveryOwnerId: 5,
      deliveryOwnerName: '假名'
    }
  }) as any
  eq(detail(created.id).deliveryOwnerName, userName(5), '新增｜姓名按 id 反查')
  const blank = call('POST', '/admin/crm/bidding/add', {
    data: { name: '探针-未指定', customerId: list()[0].customerId, deliveryOwnerName: '假名' }
  }) as any
  eq(detail(blank.id).deliveryOwnerId, null, '新增｜未选 id 为 null')
  eq(detail(blank.id).deliveryOwnerName, '', '新增｜未选姓名为空')

  // 编辑换人
  const id = created.id
  call('PUT', '/admin/crm/bidding/update', {
    data: { id, deliveryOwnerId: 6, deliveryOwnerName: '假名' }
  })
  eq(detail(id).deliveryOwnerId, 6, '编辑｜换人 id')
  eq(detail(id).deliveryOwnerName, userName(6), '编辑｜换人姓名按 id 反查')
  ok(
    logs(id).some((l: any) => JSON.stringify(l).includes('交付负责人')),
    '编辑｜换人留操作日志'
  )
  // 只传姓名：忽略
  call('PUT', '/admin/crm/bidding/update', { data: { id, deliveryOwnerName: '旁路' } })
  eq(detail(id).deliveryOwnerName, userName(6), '编辑｜只传姓名被忽略')
  // 不带这两键：不动
  call('PUT', '/admin/crm/bidding/update', { data: { id, region: ['江苏省', '南京市'] } })
  eq(detail(id).deliveryOwnerId, 6, '编辑｜无关字段不清交付负责人')
  // 悬空 id：拒绝且不落库
  const rejected = (fn: () => unknown) => {
    try {
      fn()
      return false
    } catch {
      return true
    }
  }
  ok(
    rejected(() =>
      call('PUT', '/admin/crm/bidding/update', { data: { id, deliveryOwnerId: 99999 } })
    ),
    '编辑｜悬空 id 被拒'
  )
  eq(detail(id).deliveryOwnerId, 6, '编辑｜悬空 id 不落库')
  ok(
    rejected(() =>
      call('POST', '/admin/crm/bidding/add', {
        data: { name: '探针-悬空', customerId: list()[0].customerId, deliveryOwnerId: 99999 }
      })
    ),
    '新增｜悬空 id 被拒'
  )
  // 清空：成对清
  call('PUT', '/admin/crm/bidding/update', {
    data: { id, deliveryOwnerId: null, deliveryOwnerName: '' }
  })
  eq(detail(id).deliveryOwnerId, null, '编辑｜清空 id')
  eq(detail(id).deliveryOwnerName, '', '编辑｜清空姓名')
}

async function main() {
  reg = await boot()
  probeSeed()
  probeFilter()
  probeWrite()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  const minAsserted = FIXED_ASSERT_FLOOR + seedRows
  if (asserted < minAsserted) out(`  ✗ 断言数 ${asserted} 低于阈值 ${minAsserted}，探针疑似空跑`)
  process.exit(failures.length || asserted < minAsserted ? 1 : 0)
}
main()
