// 线索转商机审批 + 新增商机去掉指定负责人 探针
//
// mock 全 @ts-nocheck，以下运行时关系 tsc/eslint 零感知，只能实跑：
//   1) 种子：#13 审批中、#19 已驳回，详情审批流程页签派生对应流程
//   2) 提交：转商机端点只提交审批不生成商机；补选客户单位存申请单、线索在通过前不回写
//   3) 在途锁定：编辑/标记无效/分配/重复提交拒绝
//   4) 驳回无意见拒绝；驳回后线索回到可提交、可重新提交（新单）、旧单留痕
//   5) 通过：生成商机、负责人沿用线索负责人、线索已转化；非审批人拒绝、超管可代审
//   6) 审批中心「线索转商机」来源可列出、可就地处理；审批流端点 690000 段可就地处理
//   7) 手工新增商机传了负责人也被忽略（按分配规则确定）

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
const asUser = (name: string, id: number | null) => audit.setAuditOperator(name, id)
const asAdmin = () => asUser('超级管理员', 1)
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

const detail = (id: number) => call('GET', `/admin/crm/clue/detail/${id}`) as any
const submit = (id: number, data?: any) => call('POST', `/admin/crm/clue/convert/${id}`, { data })
const flows = (id: number) =>
  call('GET', '/admin/sys/approval-flow/list', {
    params: { entityType: 'clue', entityId: id }
  }) as any[]
const handleFlow = (id: number, result: string, comment = '') =>
  call('POST', '/admin/sys/approval-flow/handle', { data: { id, result, comment, operatorId: 1 } })
const center = (view = 'pending') =>
  call('GET', '/admin/crm/approval-center/list', {
    params: { view, sourceType: 'clueConvert', size: 100, operatorId: 1 }
  }) as any
const centerHandle = (sourceId: number, action: string, comment = '') =>
  call('POST', '/admin/crm/approval-center/handle', {
    data: { sourceType: 'clueConvert', sourceId, action, comment, operatorId: 1 }
  })
let clueMod: any
/** 种子申请单 #13 定格的客户单位 id（来源：src/mock/clue.ts 的 seedClueConvertApprovals 第二项），种子改动时同步此处 */
const SEED_CLUE13_CUSTOMER_ID = 5
/** 取一条可提交转商机的线索（有负责人、未转化、有效、非爬虫待审/无效、无在途审批） */
function pickConvertable(withUnit: boolean, exclude: number[] = []) {
  return clueMod.mockClues.find(
    (c: any) =>
      !exclude.includes(c.id) &&
      !!c.ownerId &&
      !c.converted &&
      c.validStatus !== 2 &&
      c.auditStatus !== 1 &&
      c.auditStatus !== 3 &&
      !c.convertApprovalStatus &&
      (withUnit ? c.customerId != null : c.customerId == null)
  )
}

/** 1) 种子 */
function probeSeed() {
  eq(detail(13).convertApprovalStatus, '审批中', '种子#13 审批中')
  eq(detail(19).convertApprovalStatus, '已驳回', '种子#19 已驳回')
  eq(flows(13)[0]?.status, '审批中', '#13 审批流程派生审批中')
  eq(flows(19)[0]?.status, '已退回', '#19 审批流程派生已退回')
  eq(flows(13)[0]?.category, '线索转商机', '审批流类别')
  ok(flows(13)[0]?.id >= 690000, '审批流实例 id 在 690000 段')
  eq(flows(1).length, 0, '未发起线索无审批流')
  // 已转化种子 #4 → 商机 68：线索与商机两侧都能看到同一张已通过申请单
  eq(detail(4).converted, true, '种子#4 已转化')
  eq(flows(4)[0]?.status, '审批通过', '#4 审批流程派生审批通过')
  const oppFlows = call('GET', '/admin/sys/approval-flow/list', {
    params: { entityType: 'opportunity', entityId: 68 }
  }) as any[]
  const of = oppFlows.find((f: any) => f.category === '线索转商机')
  ok(!!of, '商机68 审批流程含线索转商机')
  eq(of?.id, flows(4)[0]?.id, '商机侧与线索侧同一张申请单')
  eq(of?.handleable, false, '商机侧已通过不可处理')
  eq(of?.entityType, 'opportunity', '商机侧实体类型改挂商机')
  // 每条已转化线索都必须有已通过申请单，否则「已转商机」查不到审批流
  const orphan = clueMod.mockClues.filter(
    (c: any) => c.converted && !flows(c.id).some((f: any) => f.status === '审批通过')
  )
  eq(orphan.length, 0, '已转化线索均有已通过的转商机审批')
}

/** 1b) 转化状态筛选（列表接口，与 clueConvertStateOf 同口径） */
function probeConvertFilter() {
  const list = (convertState?: string) =>
    (
      call('GET', '/admin/crm/clue/list', {
        params: { convertState, validStatus: 1, pageSize: 100 }
      }) as any
    ).list as any[]
  const all = list()
  const keyOf = (c: any) =>
    c.converted
      ? 'converted'
      : c.convertApprovalStatus === '审批中'
        ? 'pending'
        : c.convertApprovalStatus === '已驳回'
          ? 'rejected'
          : 'none'
  let sum = 0
  for (const k of ['none', 'pending', 'rejected', 'converted']) {
    const rows = list(k)
    sum += rows.length
    ok(rows.length > 0, `转化状态「${k}」有样本`)
    ok(
      rows.every((c: any) => keyOf(c) === k),
      `转化状态「${k}」筛选结果口径一致`
    )
  }
  eq(sum, all.length, '四种转化状态之和等于不筛选总数')
  ok(all.length < 100, '列表未被分页截断（总和比对有效）')
}

/** 2-5) 补选客户单位 → 锁定 → 驳回 → 重新提交 → 通过 */
function probeFlow() {
  asAdmin()
  // 种子里爬虫/手工线索已由 customer.ts 的 backfillClueCustomers 全部补齐客户单位，
  // 现存「未关联客户单位」只剩系统衍生线索（来源项目无所属客户）一条路径，按该路径造前置样本
  clueMod.addSystemClueMock(
    { customerName: '探针无档案客户', regionPath: [], detail: '探针：来源项目无所属客户' },
    { sourceType: 4, source: '投标未中标', preferOwnerId: 1 }
  )
  const c = pickConvertable(false)
  ok(!!c, '存在未关联客户单位的可转线索样本')
  if (!c) return
  const oppCount = (
    call('GET', '/admin/crm/opportunity/list', { params: { pageSize: 100 } }) as any
  ).pagination.total
  throws(() => submit(c.id), '未关联客户单位且未补选拒绝')
  submit(c.id, { customerId: 1 })
  const d1 = detail(c.id)
  eq(d1.convertApprovalStatus, '审批中', '提交后审批中')
  eq(d1.converted, false, '提交后未转化')
  eq(d1.customerId, null, '通过前补选客户单位不回写线索')
  eq(
    (call('GET', '/admin/crm/opportunity/list', { params: { pageSize: 100 } }) as any).pagination
      .total,
    oppCount,
    '提交不生成商机'
  )
  // 在途锁定
  throws(() => submit(c.id, { customerId: 1 }), '在途重复提交拒绝')
  throws(() => call('PUT', `/admin/crm/clue/update/${c.id}`, { data: { ...d1 } }), '在途编辑拒绝')
  throws(
    () => call('POST', `/admin/crm/clue/void/${c.id}`, { data: { invalidReason: 'x' } }),
    '在途标记无效拒绝'
  )
  throws(
    () => call('POST', '/admin/crm/clue/assign', { data: { id: c.id, ownerId: 3 } }),
    '在途分配拒绝'
  )
  // 驳回
  const f1 = flows(c.id)[0]
  throws(() => handleFlow(f1.id, '驳回', ''), '驳回无意见拒绝')
  handleFlow(f1.id, '驳回', '请补充需求')
  eq(detail(c.id).convertApprovalStatus, '已驳回', '驳回后已驳回')
  throws(() => handleFlow(f1.id, '通过'), '已处理单不可再处理')
  // 重新提交 + 非审批人拒绝 + 通过
  submit(c.id, { customerId: 1 })
  eq(flows(c.id).length, 2, '重新提交新开申请单，旧单留痕')
  const f2 = flows(c.id).find((f: any) => f.status === '审批中')
  asUser('李四', 3)
  throws(() => handleFlow(f2.id, '通过'), '非节点审批人不可处理')
  asAdmin()
  handleFlow(f2.id, '通过', '同意')
  const d2 = detail(c.id)
  eq(d2.converted, true, '通过后已转化')
  eq(d2.convertApprovalStatus, null, '通过后审批状态清空')
  eq(d2.customerId, 1, '通过后客户单位回写线索')
  const opp = call('GET', `/admin/crm/opportunity/detail/${d2.convertedOpportunityId}`) as any
  eq(opp.ownerId, c.ownerId, '商机负责人沿用线索负责人')
  eq(opp.source, 5, '商机来源为线索转化')
  eq(opp.sourceClueId, c.id, '商机追溯来源线索')
}
/** 断言抛错且错误信息含指定文案 */
function throwsMsg(fn: () => unknown, msgPart: string, label: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜应抛错却成功`)
  } catch (e: any) {
    const msg = String(e?.message ?? e)
    if (msg.includes(msgPart)) passed++
    else failures.push(`${label}｜错误信息不含「${msgPart}」，实际：${msg}`)
  }
}

/** 找一个对 ownerId 无数据范围的非超管人员（非本人、非上级） */
function outsiderOf(ownerId: number) {
  const org = orgMod
  for (let id = 2; id < 200; id++) {
    const name = org.getUserNameByIdMock(id)
    if (!name || id === ownerId || org.isUserSubordinateMock(id, ownerId)) continue
    return { id, name }
  }
  return null
}
let orgMod: any

/** FIX-9 3-7) 作废 / 恢复有效按负责人数据范围校验 */
function probeVoidRestoreScope() {
  asAdmin()
  const c = pickConvertable(true)
  ok(!!c, '3-7｜存在有负责人的有效线索样本')
  if (!c) return
  const outsider = outsiderOf(c.ownerId)
  ok(!!outsider, '3-7｜存在越权人员样本')
  if (!outsider) return
  asUser(outsider.name, outsider.id)
  throwsMsg(
    () => call('POST', `/admin/crm/clue/void/${c.id}`, { data: { invalidReason: '越权' } }),
    '无权访问该线索',
    '3-7｜越权作废被拒'
  )
  asAdmin()
  eq(detail(c.id).validStatus !== 2, true, '3-7｜越权作废未落库')
  call('POST', `/admin/crm/clue/void/${c.id}`, { data: { invalidReason: '探针作废' } })
  asUser(outsider.name, outsider.id)
  throwsMsg(
    () => call('POST', `/admin/crm/clue/restore/${c.id}`),
    '无权访问该线索',
    '3-7｜越权恢复有效被拒'
  )
  // 负责人本人可恢复
  asUser(orgMod.getUserNameByIdMock(c.ownerId), c.ownerId)
  call('POST', `/admin/crm/clue/restore/${c.id}`)
  asAdmin()
  eq(detail(c.id).validStatus, 1, '3-7｜负责人本人恢复有效成功')
}

/** FIX-9 6-1) 公海线索详情、跟进记录所有人可看；添加跟进仍按负责人校验 */
function probeSeaPoolDetail() {
  asAdmin()
  const sea = (
    call('GET', '/admin/crm/clue-sea/list', { params: { page: 1, pageSize: 100 } }) as any
  ).list as any[]
  const s = sea[0]
  ok(!!s, '6-1｜公海池有线索样本')
  if (!s) return
  asUser('李四', 3)
  let viewed: any = null
  try {
    viewed = detail(s.id)
  } catch {
    viewed = null
  }
  eq(viewed?.id, s.id, '6-1｜非超管可查看公海线索详情')
  let follows: any = null
  try {
    follows = call('GET', `/admin/crm/clue/follow/list/${s.id}`)
  } catch {
    follows = null
  }
  ok(Array.isArray(follows), '6-1｜非超管可查看公海线索跟进记录')
  throwsMsg(
    () =>
      call('POST', '/admin/crm/clue/follow/add', {
        data: { clueId: s.id, followType: '电话', content: '探针公海线索跟进内容' }
      }),
    '无权访问',
    '6-1｜未认领不能添加跟进'
  )
  throwsMsg(
    () => call('PUT', `/admin/crm/clue/update/${s.id}`, { data: { ...s } }),
    '认领后才能编辑',
    '6-1｜未认领不能编辑'
  )
  // 非公海的他人线索仍按数据范围拦截
  asAdmin()
  const owned = pickConvertable(true)
  const outsider = owned && outsiderOf(owned.ownerId)
  if (owned && outsider) {
    asUser(outsider.name, outsider.id)
    throwsMsg(() => detail(owned.id), '无权访问该线索', '6-1｜非公海他人线索详情仍拦截')
  }
  asAdmin()
}

/** FIX-9 6-3) 超时释放跳过转商机在途线索；在途线索不可认领 */
function probeStaleReleaseLocked() {
  asAdmin()
  const pending = clueMod.mockClues.find((c: any) => c.convertApprovalStatus === '审批中')
  ok(!!pending, '6-3｜存在转商机审批中线索样本')
  if (!pending) return
  const ownerBefore = pending.ownerId
  ok(ownerBefore != null, '6-3｜在途样本有负责人')
  // 对照组：未在途、有负责人的有效线索，开启后应被释放，证明扫描确实执行了。
  // 须排除今天刚生成的线索：系统定时检查在读取线索时也会生成合同到期线索（插在最前），这类线索未满 1 天本就不该释放
  const today = new Date().toISOString().slice(0, 10)
  const fresh = clueMod.mockClues
    .filter((c: any) => String(c.createTime || '').slice(0, 10) >= today)
    .map((c: any) => c.id)
  const control = pickConvertable(true, fresh)
  // 开启线索超时释放、阈值 1 天：种子跟进时间都早于今天，候选全部超时
  call('PUT', '/admin/crm/stale-lead-release-rule', { data: { clueEnabled: true, clueDays: 1 } })
  call('GET', '/admin/crm/clue/list', { params: { page: 1, pageSize: 20 } })
  call('PUT', '/admin/crm/stale-lead-release-rule', { data: { clueEnabled: false } })
  eq(control?.ownerId ?? null, null, '6-3｜对照组未在途线索已被超时释放（扫描生效）')
  eq(pending.ownerId, ownerBefore, '6-3｜转商机审批中线索未被超时释放')
  // 认领守卫：构造在途且无负责人的线索（旁路请求场景）
  const saved = { ownerId: pending.ownerId, ownerName: pending.ownerName }
  pending.ownerId = null
  pending.ownerName = ''
  throwsMsg(
    () => call('POST', `/admin/crm/clue-sea/claim/${pending.id}`),
    '该线索转商机审批中，不可认领',
    '6-3｜转商机审批中线索认领被拒'
  )
  Object.assign(pending, saved)
}

/** 6) 审批中心来源 */
function probeCenter() {
  asAdmin()
  const pending = center('pending')
  const t13 = pending.records.find((t: any) => t.bizTarget?.id === 13)
  ok(!!t13, '待我审批含种子#13')
  if (!t13) return
  eq(t13.typeName, '线索转商机', '类型名')
  eq(t13.handleable, true, '超管可就地处理')
  ok(
    pending.typeCounts.some((t: any) => t.sourceType === 'clueConvert' && t.count >= 1),
    '类型导航含线索转商机计数'
  )
  const dt = call('GET', '/admin/crm/approval-center/detail', {
    params: { sourceType: 'clueConvert', sourceId: t13.sourceId, operatorId: 1 }
  }) as any
  eq(dt.form?.kind, 'clueConvert', '详情申请内容 kind')
  eq(dt.form?.entity?.customerId, SEED_CLUE13_CUSTOMER_ID, '申请内容客户单位取申请单定格值')
  eq(dt.related?.[0]?.kind, 'customerBrief', '关联信息附所选客户单位')
  eq(dt.history?.length, 2, '审批记录两步')
  throws(() => centerHandle(t13.sourceId, 'reject', ''), '审批中心驳回无意见拒绝')
  centerHandle(t13.sourceId, 'approve')
  eq(detail(13).converted, true, '审批中心通过后#13 已转化')
  ok(
    center('handled').records.some((t: any) => t.sourceId === t13.sourceId),
    '通过后进入我已审批'
  )
  eq(
    center('pending').records.some((t: any) => t.sourceId === t13.sourceId),
    false,
    '通过后移出待我审批'
  )
}

/** 7) 手工新增商机忽略指定负责人 */
function probeManualOwner() {
  asAdmin()
  const opp = call('POST', '/admin/crm/opportunity/add', {
    data: {
      name: '探针商机-负责人',
      customerId: 1,
      contactName: '张三',
      contactPhone: '13800000000',
      // 手工新增商机业务区域必填（3.5.4.1-4），样本须带上
      businessRegion: '北京市/北京市',
      budget: 10,
      businessTypes: [1],
      industryLine: '能源',
      source: 1,
      leadLevel: 'A',
      leadObtainDate: '2026-11-01',
      ownerId: 3,
      ownerName: '李四'
    }
  }) as any
  ok(opp.ownerId !== 3, '传入的指定负责人被忽略')
  // 手工新建商机固定归创建人（当前登录超管 id=1），直接为已分配，不再走分配规则
  eq(opp.ownerId, 1, '手工新建商机归属创建人')
  eq(opp.assignStatus, 2, '手工新建商机直接已分配')
}

async function main() {
  reg = await boot()
  audit = await import('@/mock/auditLog')
  clueMod = await import('@/mock/clue')
  probeSeed()
  probeConvertFilter()
  probeFlow()
  orgMod = await import('@/mock/organization')
  probeVoidRestoreScope()
  probeSeaPoolDetail()
  probeStaleReleaseLocked()
  probeCenter()
  probeManualOwner()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 空跑守卫：断言数低于阈值说明某组提前返回，结论不可采信
  if (asserted < 40) out(`  ✗ 断言数 ${asserted} 低于阈值 40，探针疑似空跑`)
  process.exit(failures.length || asserted < 40 ? 1 : 0)
}
main()
