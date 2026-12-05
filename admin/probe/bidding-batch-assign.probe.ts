// 招投标立项批量指定探针（待办按商机 ID 匹配 / 同名商机互不误关 / 整批校验）
//
// mock 全 @ts-nocheck，待办匹配口径 tsc/eslint 零感知，只能实跑：
//   1) 转招投标生成的「待指定投标负责人」待办带来源商机 ID
//   2) 两条同名商机同批指定：各自留一条「请创建招投标项目」待办
//   3) 单条改派其中一条：只关它自己的旧待办，同名另一条不受影响
//   4) 批量含已立项 / 未转招投标商机：整批拒绝，不产生任何写入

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
function throws(fn: () => unknown, label: string, expect?: RegExp) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜应抛错却成功`)
  } catch (e) {
    // 传了 expect 时必须匹配报错文案，避免 TypeError、端点未注册等无关错误也被算作通过
    const msg = e instanceof Error ? e.message : String(e)
    if (expect && !expect.test(msg)) failures.push(`${label}｜报错文案不符｜实际=${msg}`)
    else passed++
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

const SAME_NAME = '探针同名商机-批量指定'
const oppList = () =>
  (call('GET', '/admin/crm/opportunity/list', { params: { page: 1, pageSize: 1000 } }) as any)
    .list as any[]
const detail = (id: number) => call('GET', `/admin/crm/opportunity/detail/${id}`) as any
// 立项分配列表已改为分页返回，探针取足量单页
const assignList = () =>
  (
    call('GET', '/admin/crm/opportunity/bidding-assign/list', {
      params: { page: 1, pageSize: 1000 }
    }) as any
  ).list as any[]
const reminders = () => call('GET', '/admin/crm/reminder/list') as any[]
const batch = (data: any) =>
  call('POST', '/admin/crm/opportunity/bidding-assign/batch-assign', { data })
const single = (data: any) => call('POST', '/admin/crm/opportunity/bidding-assign/assign', { data })
// 某商机待处理的立项待办（按来源 ID + 关键字）
const pending = (oppId: number, keyword: string) =>
  reminders().filter(
    (r) =>
      r.status === 1 &&
      r.sourceType === 'opportunity' &&
      r.sourceId === oppId &&
      r.content.includes(keyword)
  )

/** 取两条谈判中商机，改成同名后转招投标并审批通过，返回其 id */
function prepareSameName(): [number, number] {
  // 转招投标审批中的商机被锁定不可编辑，跳过
  const picks = oppList()
    .filter((o) => o.stage === 3 && o.convertStatus !== 'pending')
    .slice(0, 2)
  if (picks.length < 2) throw new Error('种子中可转招投标的谈判中商机不足 2 条，探针无法构造样本')
  picks.forEach((o) => {
    call('PUT', '/admin/crm/opportunity/update', { data: { ...detail(o.id), name: SAME_NAME } })
    // 成本测算已归属招投标项目，不再是转招投标前置条件；转招投标改为先提交审批，审批通过后才进入立项分配列表（stage=4、待分配）
    const { requestId } = call('POST', `/admin/crm/opportunity/convert-to-bidding/${o.id}`) as any
    call('POST', '/admin/crm/approval-center/handle', {
      data: {
        sourceType: 'opportunityConvert',
        sourceId: requestId,
        action: 'approve',
        comment: '探针审批通过',
        operatorId: 1
      }
    })
  })
  return [picks[0].id, picks[1].id]
}

function probeSameNameBatch(a: number, b: number) {
  eq(detail(a).name, SAME_NAME, '样本A已改为同名')
  eq(detail(b).name, SAME_NAME, '样本B已改为同名')
  eq(pending(a, '待指定投标负责人').length, 1, '转招投标后A有一条待指定待办（带来源ID）')
  eq(pending(b, '待指定投标负责人').length, 1, '转招投标后B有一条待指定待办（带来源ID）')

  eq(
    batch({ opportunityIds: [a, b], assigneeId: 1, assigneeName: '超级管理员' }),
    2,
    '批量返回条数'
  )
  const rows = assignList().filter((o) => o.id === a || o.id === b)
  ok(rows.length === 2 && rows.every((o) => o.biddingAssignStatus === '已分配'), '两条均为已分配')
  eq(pending(a, '待指定投标负责人').length, 0, 'A待指定待办已关闭')
  eq(pending(b, '待指定投标负责人').length, 0, 'B待指定待办已关闭')
  eq(pending(a, '请创建招投标项目').length, 1, '同名同批：A保留自己的创建待办')
  eq(pending(b, '请创建招投标项目').length, 1, '同名同批：B保留自己的创建待办')
}

function probeReassignIsolation(a: number, b: number) {
  const before = pending(b, '请创建招投标项目')[0]?.id
  single({ opportunityId: a, assigneeId: 3, assigneeName: '李四' })
  const aNew = pending(a, '请创建招投标项目')
  eq(aNew.length, 1, '改派A后A只剩一条创建待办')
  eq(aNew[0]?.assigneeId, 3, '改派A后待办归新负责人')
  eq(pending(b, '请创建招投标项目')[0]?.id, before, '改派A不影响同名B的待办')
}

function probeBatchReject(a: number) {
  const done = assignList().find((o) => o.biddingAssignStatus === '已立项')
  ok(!!done, '种子存在已立项样本（否则下一条断言空跑）')
  const countBefore = reminders().length
  if (done) {
    throws(
      () => batch({ opportunityIds: [a, done.id], assigneeId: 1, assigneeName: '超级管理员' }),
      '含已立项商机整批拒绝',
      /已立项/
    )
  }
  const notConverted = oppList().find((o) => o.stage === 3)
  ok(!!notConverted, '种子存在未转招投标样本（否则下一条断言空跑）')
  if (notConverted) {
    throws(
      () =>
        batch({ opportunityIds: [a, notConverted.id], assigneeId: 1, assigneeName: '超级管理员' }),
      '含未转招投标商机整批拒绝',
      /未转招投标/
    )
  }
  throws(() => batch({ opportunityIds: [], assigneeId: 1 }), '空勾选拒绝', /请先勾选/)
  eq(reminders().length, countBefore, '拒绝的批次不产生任何待办')
  eq(pending(a, '请创建招投标项目')[0]?.assigneeId, 3, '拒绝的批次未改写A的负责人')
}

async function main() {
  reg = await boot()
  const [a, b] = prepareSameName()
  probeSameNameBatch(a, b)
  probeReassignIsolation(a, b)
  probeBatchReject(a)
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 空跑守卫：断言数低于阈值说明某组提前返回，结论不可采信
  if (asserted < 18) out(`  ✗ 断言数 ${asserted} 低于阈值 18，探针疑似空跑`)
  process.exit(failures.length || asserted < 18 ? 1 : 0)
}
main()
