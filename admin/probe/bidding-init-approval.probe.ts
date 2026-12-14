// 招投标立项审批探针（项目状态五态 / 草稿 / 两节点串行 / 在途锁定 / 筛选 / 审批流派生）
//
// mock 全 @ts-nocheck，tsc/eslint/build 对以下运行时关系零感知，只能实跑：
//   1) 种子五态各有样本，列表 approvalStatus 筛选命中且与导出同参
//   2) 草稿：只填名称可存（待提交）；提交模式缺必填拒绝且不入库
//   3) 提交 → 已提交（锁定，update 拒绝）→ 首节点通过 → 审批中 → 末节点通过 → 审批通过 + 已立项
//   4) 驳回无意见拒绝；驳回后可编辑、可重新提交（新单），旧单留痕
//   5) 权限：非当前节点审批人拒绝；审批通过前不可调投标状态
//   6) 审批流程 Tab 派生「投标立项」，静态种子已删
//   7) 提交人筛选按人员档案编号精确匹配（D83），同名另一人查不到、非法参数按未选/无结果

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
let audit: any
/** 切换登录人（mock 侧操作人） */
const asUser = (name: string, id: number | null) => audit.setAuditOperator(name, id)
const asAdmin = () => asUser('超级管理员', 1)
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
const update = (data: any) => call('PUT', '/admin/crm/bidding/update', { data })
const submit = (id: number) => call('POST', `/admin/crm/bidding/init-approval/submit/${id}`)
const approvals = (params: any = {}) =>
  (
    call('GET', '/admin/crm/bidding/init-approval/list', {
      params: { page: 1, pageSize: 500, ...params }
    }) as any
  ).list as any[]
const handle = (id: number, result: string, operatorId: number, comment = '') =>
  call('POST', '/admin/crm/bidding/init-approval/handle', {
    data: { id, result, comment, operatorId }
  })
const flows = (id: number) =>
  (
    call('GET', '/admin/sys/approval-flow/list', {
      params: { entityType: 'bidding', entityId: id }
    }) as any[]
  ).filter((f) => f.category === '投标立项')
/** 取项目最新一张审批单 */
const latestOf = (biddingId: number) => approvals().find((a) => a.biddingId === biddingId)

// 投标负责人取李四的下属张伟：立项审批处理已加数据范围校验（本人 + 所有下属 + 超管），
// 负责人若是超管，末节点审批人李四访问不到该项目、无法审批
const FULL = {
  name: '探针立项项目',
  customerId: 3,
  bidderUnit: '中城工联上海',
  bidType: '新标',
  ownerId: 205,
  ownerName: '张伟'
}
function probeSeed() {
  const expect: Record<number, string> = {
    38: '待提交',
    43: '已提交',
    49: '已提交',
    48: '审批中',
    44: '已驳回',
    46: '审批通过'
  }
  Object.entries(expect).forEach(([id, s]) =>
    eq(detail(Number(id)).approvalStatus, s, `种子#${id} 项目状态`)
  )
  ;[38, 43, 48, 44].forEach((id) => eq(detail(id).bidResult, '', `种子#${id} 未出投标结果`))
  const all = list()
  ok(
    all.every((b) => !!b.approvalStatus),
    '列表每行都有项目状态（存量兜底审批通过）'
  )
  ;['待提交', '已提交', '审批中', '审批通过', '已驳回'].forEach((s) => {
    const hit = list({ approvalStatus: s })
    ok(hit.length > 0, `筛选「${s}」有命中`)
    ok(
      hit.every((b) => b.approvalStatus === s),
      `筛选「${s}」结果全部匹配`
    )
  })
  // 种子新增 300-303 四张审批中心演示用的已提交单（见 bidding.ts SEED_INIT_REQUESTS）：2 + 4
  eq(approvals({ pendingMine: 1, operatorId: 1 }).length, 6, '超管待本人审批=六张已提交单')
  // 「待我审批」只认登录人、不采信 operatorId：须切到李四登录再查；超管冒传 3 只能看到自己的待办
  eq(approvals({ pendingMine: 1, operatorId: 3 }).length, 6, '超管冒传李四编号仍只看到自己的待办')
  asUser('李四', 3)
  eq(approvals({ pendingMine: 1, operatorId: 1 }).length, 1, '李四待本人审批=一张审批中单')
  asAdmin()
  eq(flows(1).length, 0, '静态「投标立项」种子已删（项目#1）')
  eq(flows(44)[0]?.status, '已退回', '驳回单派生审批流为已退回')
  // 种子铺设审批不触发「审批通过」回调：#46 最近更新时间不随加载漂移成今天
  const today = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
  ok(
    !String(detail(46).updateTime || '').startsWith(todayKey),
    `种子#46 更新时间不漂移成当天（实际=${detail(46).updateTime}）`
  )
}

function probeDraftAndFlow() {
  throws(() => add({ submitMode: 'draft', name: '' }), '草稿无名称拒绝')
  const before = list().length
  throws(() => add({ submitMode: 'submit', name: '缺必填' }), '提交模式缺必填拒绝')
  eq(list().length, before, '提交校验失败不入库')
  const draft = add({ submitMode: 'draft', name: '探针草稿' })
  eq(draft.approvalStatus, '待提交', '草稿项目状态=待提交')
  ok(!('submitMode' in draft), 'submitMode 不落库')
  throws(() => submit(draft.id), '草稿缺必填直接提交拒绝')
  update({ id: draft.id, ...FULL, name: '探针草稿' })
  submit(draft.id)
  eq(detail(draft.id).approvalStatus, '已提交', '补全后提交=已提交')
  throws(() => update({ id: draft.id, name: '改名' }), '已提交锁定不可编辑')
  throws(() => submit(draft.id), '已提交不可重复提交')
  const req = latestOf(draft.id)
  // 操作人取登录会话：请求体 operatorId 不再参与判定，切换登录人验证
  asUser('李四', 3)
  throws(() => handle(req.id, '通过', 1), '非当前节点审批人拒绝（请求体冒充超管无效）')
  asAdmin()
  handle(req.id, '通过', 1)
  eq(detail(draft.id).approvalStatus, '审批中', '首节点通过=审批中')
  throws(() => update({ id: draft.id, name: '改名' }), '审批中锁定不可编辑')
  asUser('张伟', null)
  throws(() => handle(req.id, '通过', 3, '同意'), '非审批人冒充末节点审批人编号被拒')
  asUser('李四', 3)
  handle(req.id, '通过', 3, '同意')
  asAdmin()
  const handlers = latestOf(draft.id).nodes.map((n: any) => n.handler)
  eq(handlers[1], '李四', '末节点由本人处理时处理人为本人')
  const d = detail(draft.id)
  eq(d.approvalStatus, '审批通过', '末节点通过=审批通过')
  update({ id: draft.id, name: '探针草稿-通过后改名' })
  eq(detail(draft.id).name, '探针草稿-通过后改名', '审批通过后可编辑')
  eq(flows(draft.id)[0]?.status, '审批通过', '审批流派生为审批通过')
}

function probeRejectAndResubmit() {
  const b = add({ submitMode: 'submit', ...FULL, name: '探针驳回项目' })
  eq(detail(b.id).approvalStatus, '已提交', '新建即提交=已提交')
  const req = latestOf(b.id)
  throws(() => handle(req.id, '驳回', 1, ''), '驳回无意见拒绝')
  eq(req.nodes[0].approverName, '超级管理员', '首节点审批人取审批人配置（默认超管）')
  eq(req.nodes[1].approverName, '李四', '末节点审批人取审批人配置（默认李四）')
  throws(() => update({ id: b.id, name: '在途改名' }), '审批在途锁定不可编辑')
  throws(() => call('POST', `/admin/crm/bidding/void/${b.id}`), '审批在途不可作废')
  handle(req.id, '驳回', 1, '资料不全')
  eq(detail(b.id).approvalStatus, '已驳回', '驳回=已驳回')
  throws(() => call('POST', `/admin/crm/bidding/void/${b.id}`), '已驳回不可作废')
  update({ id: b.id, name: '探针驳回项目-整改' })
  eq(detail(b.id).name, '探针驳回项目-整改', '已驳回可编辑')
  submit(b.id)
  eq(detail(b.id).approvalStatus, '已提交', '驳回后重新提交=已提交')
  const mine = approvals().filter((a) => a.biddingId === b.id)
  eq(mine.length, 2, '重新提交新开审批单，旧单留痕')
  eq(mine[1].status, '已驳回', '旧单保持已驳回')
  eq(mine[0].biddingName, '探针驳回项目-整改', '审批单项目名称取现值')
}

/** 操作日志摘要（含基线派生） */
const logs = (id: number) =>
  (
    call('GET', '/admin/sys/audit-log/list', {
      params: { entityType: 'bidding', entityId: id }
    }) as any[]
  ).map((l) => String(l.summary || ''))

// 审计基线 derive 只读种子快照：运行时处理种子项目不能重复记日志、不能抹掉种子驳回历史
function probeSeedAuditHistory() {
  const req43 = latestOf(43)
  handle(req43.id, '通过', 1)
  eq(
    logs(43).filter((s) => s.includes('「部门负责人审批」通过')).length,
    1,
    '种子#43 运行时处理首节点后日志不重复'
  )
  // 超管代审末节点（李四）：处理人记「超级管理员（代 李四）」
  handle(req43.id, '通过', 1)
  eq(latestOf(43).nodes[1].handler, '超级管理员（代 李四）', '超管代审处理人注明代审对象')
  eq(
    flows(43)[0]?.nodes.find((n: any) => n.nodeName === '分管领导审批')?.approver,
    '超级管理员（代 李四）',
    '审批流派生显示代审处理人（不再嵌套两层括号）'
  )
  update({ id: 44, ...FULL, name: detail(44).name })
  submit(44)
  const l44 = logs(44)
  ok(
    l44.some((s) => s.includes('驳回：项目预算与我方成本倒挂')),
    '种子#44 重新提交后种子驳回历史仍在'
  )
  eq(l44.filter((s) => s === '提交立项审批').length, 1, '种子#44 派生「提交」只有种子那一条')
}

/**
 * 7) 提交人筛选按人员档案编号精确匹配（D83）：编号命中、字符串编号等价、非法编号按未选、
 *    不存在的编号无结果、旧姓名参数不生效；同名另一人的编号查不到原提交人的单
 *    （放在最后跑：造出重名后按唯一姓名解析会变成 null）
 */
async function probeSubmitterFilter() {
  asAdmin()
  const all = approvals()
  const sample =
    all.find((a) => a.submitterId != null && a.submitterId !== 1) ||
    all.find((a) => a.submitterId != null)
  ok(!!sample, '提交人｜存在带人员档案编号的审批单样本')
  if (!sample) return
  const id = Number(sample.submitterId)
  const hit = approvals({ submitterId: id })
  ok(hit.length > 0 && hit.every((a) => a.submitterId === id), '提交人｜按编号命中且结果全是该编号')
  eq(hit.length, all.filter((a) => a.submitterId === id).length, '提交人｜按编号召回数与手算一致')
  eq(approvals({ submitterId: String(id) }).length, hit.length, '提交人｜字符串编号与数字编号等价')
  eq(approvals({ submitterId: 'abc' }).length, all.length, '提交人｜非法编号 abc 按未选处理')
  eq(approvals({ submitterId: 999999 }).length, 0, '提交人｜不存在的编号 999999 无结果')
  eq(
    approvals({ submitter: sample.submitter }).length,
    all.length,
    '提交人｜旧姓名参数 submitter 不再生效'
  )
  const org: any = await import('@/mock/organization')
  org.addUserMock({
    name: sample.submitter,
    username: 'init_approval_dup',
    departmentId: 41,
    positionId: 4
  })
  const dupId = org
    .getUserRowsForMockAudit()
    .find((u: any) => u.name === sample.submitter && u.id !== id)?.id
  ok(typeof dupId === 'number' && dupId !== id, '提交人｜已造出同名不同编号的人员')
  const dupHit = approvals({ submitterId: dupId })
  eq(
    dupHit.filter((a) => a.submitterId === id).length,
    0,
    '提交人｜同名另一人的编号查不到原提交人的单'
  )
  eq(approvals({ submitterId: id }).length, hit.length, '提交人｜造出同名后原编号召回不变')
}

async function main() {
  reg = await boot()
  audit = await import('@/mock/auditLog')
  probeSeed()
  probeDraftAndFlow()
  probeRejectAndResubmit()
  probeSeedAuditHistory()
  await probeSubmitterFilter()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 空跑守卫：断言数低于阈值说明某组提前返回，结论不可采信
  if (asserted < 50) out(`  ✗ 断言数 ${asserted} 低于阈值 50，探针疑似空跑`)
  process.exit(failures.length || asserted < 50 ? 1 : 0)
}
main()
