// 标书审核规则探针（疑点 5/6/7/8/9/13）
//   5) 节点处理人取登录会话，请求体 operatorId 冒充无效；节点无审核人时只有超管可处理
//   6) 通过时两项校验结果必填且不能「未校验」
//   7) 定稿锁定/解锁已整体移除（端点与派生字段均不存在），已通过轮次为终态
//   8) 只有已驳回 / 已撤回的轮次可重新发起
//   9) 通用新增 / 修改 / 删除端点已删除
//   13) 撤回只允许申请人本人或管理员
//   D83) 申请人筛选按人员档案编号精确匹配，同名另一人查不到、非法参数按未选/无结果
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
  ok(actual === expected, `${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
function throws(fn: () => unknown, label: string, msg = '') {
  asserted++
  try {
    fn()
    failures.push(`${label}｜应抛错却成功`)
  } catch (e: any) {
    if (msg && !String(e?.message).includes(msg)) failures.push(`${label}｜错误信息=${e?.message}`)
    else passed++
  }
}
const out = (s: string) => process.stdout.write(s + '\n')

let reg: any
let audit: any
const call = (method: string, url: string, ctx: any = {}) => {
  const h = reg.matchMock(method, url)
  if (!h) throw new Error(`端点未注册：${method} ${url}`)
  return h({ ...ctx, url })
}
const asUser = (name: string, id: number | null) => audit.setAuditOperator(name, id)
const asAdmin = () => asUser('超级管理员', 1)
const R = '/admin/crm/bidding/doc/review'
const reviews = (biddingId: number) =>
  call('GET', `${R}/list`, { params: { biddingId, page: 1, pageSize: 500 } }).list as any[]
const handle = (data: any) => call('POST', `${R}/handle`, { data })
const PASS_CHECK = { formatCheckStatus: '通过', requiredCheckStatus: '通过' }
const activeOf = (r: any) => (r.reviewFlow || []).find((n: any) => n.status === '待审核')
// 申请人（标书制作负责人）：须是有招投标数据范围的非审核人，见 setup 注释
const APPLICANT = '赵六'
const APPLICANT_ID = 5

/**
 * 新建一份「制作完成」的标书并提交审核（申请人赵六；初审李四、终审无审核人）
 * 招投标数据范围已收紧为「本人 + 所有下属 + 超管」，审核列表随项目过滤：样本项目必须同时落在
 * 申请人与初审人的数据范围内，否则切换身份后列表为空。原申请人王五（技术部）名下与下属均无项目，
 * 改用市场部负责人赵六：其下属张伟有项目，李四作为上级分公司负责人同样可见
 */
function setup() {
  const listAs = (name: string, id: number) => {
    asUser(name, id)
    return call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 500 } })
      .list as any[]
  }
  const visibleToReviewer = new Set(listAs('李四', 3).map((b) => b.id))
  const biddings = listAs(APPLICANT, APPLICANT_ID).filter((b) => visibleToReviewer.has(b.id))
  asAdmin()
  for (const b of biddings) {
    try {
      const m = call('POST', '/admin/crm/bidding/doc/making/add', {
        data: {
          biddingId: b.id,
          biddingName: b.name,
          docName: '探针标书-审核规则',
          version: 1,
          owner: APPLICANT,
          makingStatus: '制作完成'
        }
      })
      call('POST', '/admin/crm/bidding/doc/making/submit-review', {
        data: {
          id: m.id,
          reviewType: '内部审核',
          reviewFlow: [
            { node: '初审', reviewer: '李四', reviewerId: 3 },
            { node: '终审', reviewer: '', reviewerId: null }
          ]
        }
      })
      return b.id
    } catch {
      // 作废 / 立项在途等不可写项目跳过，换下一个
    }
  }
  return null
}

function probeEndpointsRemoved() {
  ok(!reg.matchMock('POST', `${R}/add`), '通用新增端点已删除')
  ok(!reg.matchMock('PUT', `${R}/update`), '通用修改端点已删除')
  ok(!reg.matchMock('DELETE', `${R}/delete/1`), '通用删除端点已删除')
}

/** 撤回权限（13）与重新发起状态（8，撤回分支） */
function probeWithdraw(bid: number) {
  const r = reviews(bid)[0]
  asUser('李四', 3)
  ok(reviews(bid)[0].withdrawAllowed === false, '非申请人列表行 withdrawAllowed=false')
  throws(
    () => call('POST', `${R}/withdraw`, { data: { id: r.id, operatorId: APPLICANT_ID } }),
    '非申请人撤回被拒',
    '仅申请人本人或管理员'
  )
  asUser(APPLICANT, APPLICANT_ID)
  ok(reviews(bid)[0].withdrawAllowed === true, '申请人列表行 withdrawAllowed=true')
  call('POST', `${R}/withdraw`, { data: { id: r.id } })
  eq(reviews(bid)[0].reviewStatus, '已撤回', '申请人本人可撤回')
  call('POST', `${R}/resubmit`, { data: { id: r.id } })
  eq(reviews(bid)[0].reviewStatus, '待审核', '已撤回轮次可重新发起')
  asAdmin()
}

/** 节点处理人（5）与校验结果必填（6） */
function probeHandle(bid: number) {
  const r = reviews(bid)[0]
  const n1 = activeOf(r)
  asUser(APPLICANT, APPLICANT_ID)
  throws(
    () =>
      handle({ id: r.id, nodeOrder: n1.nodeOrder, result: '通过', operatorId: 3, ...PASS_CHECK }),
    '非审核人带审核人编号冒充被拒',
    '不是当前节点的审核人'
  )
  asUser('李四', 3)
  throws(
    () => handle({ id: r.id, nodeOrder: n1.nodeOrder, result: '通过' }),
    '通过时校验结果留空被拒',
    '必须填写'
  )
  throws(
    () =>
      handle({
        id: r.id,
        nodeOrder: n1.nodeOrder,
        result: '通过',
        formatCheckStatus: '未校验',
        requiredCheckStatus: '通过'
      }),
    '通过时校验结果为未校验被拒',
    '未校验'
  )
  throws(
    () => call('POST', `${R}/resubmit`, { data: { id: r.id } }),
    '审核在途轮次重新发起被拒',
    '已有在途审核'
  )
  handle({ id: r.id, nodeOrder: n1.nodeOrder, result: '通过', ...PASS_CHECK })
  const r2 = reviews(bid)[0]
  eq(r2.reviewStatus, '审核中', '初审本人通过后审核中')
  const n2 = activeOf(r2)
  throws(
    () =>
      handle({ id: r.id, nodeOrder: n2.nodeOrder, result: '通过', operatorId: 1, ...PASS_CHECK }),
    '无审核人节点非超管处理被拒'
  )
  asAdmin()
  handle({ id: r.id, nodeOrder: n2.nodeOrder, result: '通过', ...PASS_CHECK })
  eq(reviews(bid)[0].reviewStatus, '已通过', '无审核人节点超管可处理')
}

/**
 * 已通过即终态（8）：定稿锁定/解锁已从 api、mock 端点、种子字段与审核页面整体移除，
 * 「已通过不可重新发起」改由 resubmit 的状态判据直接兜住，不再依赖锁定态
 */
function probePassedFinal(bid: number) {
  const r = reviews(bid)[0]
  throws(
    () => call('POST', `${R}/resubmit`, { data: { id: r.id } }),
    '已通过轮次重新发起被拒',
    '仅已驳回或已撤回'
  )
  asUser('李四', 3)
  throws(
    () => call('POST', `${R}/resubmit`, { data: { id: r.id } }),
    '已通过轮次审核人重新发起同样被拒',
    '仅已驳回或已撤回'
  )
  asAdmin()
  ok(!reg.matchMock('POST', `${R}/lock`), '锁定/解锁端点已移除')
  ok(!('lockStatus' in r) && !('unlockAllowed' in r), '列表行不再下发锁定派生字段')
  eq(reviews(bid)[0].reviewStatus, '已通过', '被拒的重新发起不改动已通过轮次')
}

/** 标书审核全量列表（超管视角，不限项目） */
const listAll = (params: any = {}) =>
  call('GET', `${R}/list`, { params: { page: 1, pageSize: 500, ...params } }).list as any[]

/**
 * 申请人筛选按人员档案编号精确匹配（D83）：编号命中、字符串编号等价、非法编号按未选、
 * 不存在的编号无结果、旧姓名参数不生效；同名另一人的编号查不到原申请人的轮次
 * （放在最后跑：造出重名后按唯一姓名解析会变成 null）
 */
async function probeApplicantFilter() {
  asAdmin()
  const all = listAll()
  const sample =
    all.find((r) => r.applicantId != null && r.applicantId !== 1) ||
    all.find((r) => r.applicantId != null)
  ok(!!sample, '申请人｜存在带人员档案编号的审核轮次样本')
  if (!sample) return
  const id = Number(sample.applicantId)
  const hit = listAll({ applicantId: id })
  ok(
    hit.length > 0 && hit.every((r) => Number(r.applicantId) === id),
    '申请人｜按编号命中且结果全是该编号'
  )
  eq(
    hit.length,
    all.filter((r) => r.applicantId != null && Number(r.applicantId) === id).length,
    '申请人｜按编号召回数与手算一致'
  )
  eq(listAll({ applicantId: String(id) }).length, hit.length, '申请人｜字符串编号与数字编号等价')
  eq(listAll({ applicantId: 'abc' }).length, all.length, '申请人｜非法编号 abc 按未选处理')
  eq(listAll({ applicantId: 999999 }).length, 0, '申请人｜不存在的编号 999999 无结果')
  eq(
    listAll({ applicant: sample.applicant }).length,
    all.length,
    '申请人｜旧姓名参数 applicant 不再生效'
  )
  const org: any = await import('@/mock/organization')
  org.addUserMock({
    name: sample.applicant,
    username: 'doc_review_dup',
    departmentId: 41,
    positionId: 4
  })
  const dupId = org
    .getUserRowsForMockAudit()
    .find((u: any) => u.name === sample.applicant && u.id !== id)?.id
  ok(typeof dupId === 'number' && dupId !== id, '申请人｜已造出同名不同编号的人员')
  eq(
    listAll({ applicantId: dupId }).filter((r) => Number(r.applicantId) === id).length,
    0,
    '申请人｜同名另一人的编号查不到原申请人的轮次'
  )
  eq(listAll({ applicantId: id }).length, hit.length, '申请人｜造出同名后原编号召回不变')
}

async function main() {
  reg = await boot()
  audit = await import('@/mock/auditLog')
  probeEndpointsRemoved()
  const bid = setup()
  ok(bid != null, '构造样本成功')
  if (bid != null) {
    probeWithdraw(bid)
    probeHandle(bid)
    probePassedFinal(bid)
  }
  await probeApplicantFilter()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 全部分支执行时断言数为 31（锁定/解锁移除后 21 + 申请人筛选 10），低于 29 说明有分支没跑到
  if (asserted < 29) out(`  ✗ 断言数 ${asserted} 低于阈值 29，探针疑似空跑`)
  process.exit(failures.length || asserted < 29 ? 1 : 0)
}
main()
