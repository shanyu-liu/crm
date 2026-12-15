// 工作台审批中心探针（汇总列表 / 三视角 / 类型计数 / 就地处理 / 权限与守卫）
//
// mock 全 @ts-nocheck，适配器字段名写错 tsc 零感知，只能实跑：
//   1) 超管待我审批覆盖多来源，key 唯一、时间格式统一、计数与 total 一致
//   2) 类型筛选不影响 typeCounts，关键字/分页生效
//   3) 各可处理来源通过/驳回后从待我审批移出、进入我已审批，业务记录状态同步
//   4) 守卫：非审批人拒绝、驳回无意见拒绝、重复处理拒绝、标书审核拒绝就地处理
//   5) 待办里不再出现「审批任务」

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
function throws(fn: () => unknown, label: string, includes?: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜应抛错却成功`)
  } catch (e: any) {
    if (includes && !String(e?.message).includes(includes)) {
      failures.push(`${label}｜错误信息不符：${e?.message}`)
    } else passed++
  }
}
const out = (s: string) => process.stdout.write(s + '\n')

/** 发起表单位置上被拆分编码的字段：编码 → 记录属性名（dataKey），回显必须按 dataKey 读 */
const SPLIT_DATA_KEYS: Record<string, Record<string, string>> = {
  bidding: {
    biddingBudget: 'budget',
    biddingOwnerId: 'ownerId',
    biddingOwnerDeptName: 'ownerDeptName'
  },
  feeApply: { feeApplicant: 'applicant' },
  blankDraft: { blankApplyDetail: 'detail' }
}
/**
 * 逐个断言拆分编码字段存在、fields-by-location 返回的 dataKey 等于旧属性名，
 * 且 entity 上该属性真的有值（字段对得上但记录没值，回显照样是空的）
 */
function checkSplitDataKeys(kind: string, fields: any[], entity: Record<string, any>) {
  for (const [dictCode, dataKey] of Object.entries(SPLIT_DATA_KEYS[kind] || {})) {
    const f = fields.find((x: any) => x.dictCode === dictCode)
    ok(!!f, `${kind} 发起表单含拆分编码字段 ${dictCode}`)
    if (f) eq(f.dataKey, dataKey, `${kind} ${dictCode} 的 dataKey`)
    const v = entity?.[dataKey]
    ok(v !== null && v !== undefined && v !== '', `${kind} 记录属性 ${dataKey} 有值`)
  }
}

/** 商机详情/列表、立项分配、开标结果里被拆分编码的位置：位置 → 编码 → 记录属性名（dataKey） */
const SPLIT_BY_LOCATION: Record<string, Record<string, string>> = {
  'opportunity/opportunity_detail/basic_info': {
    opportunityContactAddress: 'contactAddress',
    opportunityDetail: 'detail',
    opportunityBudget: 'budget'
  },
  'opportunity/opportunity_list/list_column': { opportunityBudget: 'budget' },
  'opportunity/opportunity_pending/list_column': { opportunityBudget: 'budget' },
  'opportunity/opportunity_sea/list_column': { opportunityBudget: 'budget' },
  'bidding/bidding_assign/assign_basic': {
    biddingAssignContactAddress: 'contactAddress',
    biddingAssignBudget: 'budget'
  },
  'bidding/bidding_assign/list_column': { biddingAssignBudget: 'budget' },
  'bidding/bidding_detail/result': { biddingResultUpdateTime: 'updateTime' }
}
/** 按位置直接断言 fields-by-location 返回的 dataKey，不依赖发起表单样本 */
function probeSplitDataKeysByLocation() {
  for (const [path, codes] of Object.entries(SPLIT_BY_LOCATION)) {
    const [menu, subPage, subModule] = path.split('/')
    const fields = (
      call('GET', '/admin/sys/dict/placement/fields-by-location', {
        params: { menu, subPage, subModule }
      }) as any
    ).list as any[]
    for (const [dictCode, dataKey] of Object.entries(codes)) {
      const f = fields.find((x: any) => x.dictCode === dictCode)
      ok(!!f, `${path} 含拆分编码字段 ${dictCode}`)
      if (f) eq(f.dataKey, dataKey, `${path} ${dictCode} 的 dataKey`)
    }
  }
}

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

// query 值在真实请求里都是字符串，这里同样传字符串模拟
// 审批身份只认 mock 侧当前登录人（默认超管），不认请求里的 operatorId；换身份一律走 asUser
const list = (params: any = {}) =>
  call('GET', '/admin/crm/approval-center/list', {
    params: { view: 'pending', current: '1', size: '1000', ...params }
  }) as any
const handle = (data: any) => call('POST', '/admin/crm/approval-center/handle', { data })
// boot() 之后在 main 里 await import
let audit: any
/** 以 name/id 身份登录执行 fn，结束（含抛错）后切回超管 */
function asUser<T>(name: string, id: number | null, fn: () => T): T {
  audit.setAuditOperator(name, id)
  try {
    return fn()
  } finally {
    audit.setAuditOperator('超级管理员', 1)
  }
}
const asWangWu = <T>(fn: () => T) => asUser('王五', 4, fn)
// 人员档案里没有此人：登录人编号为空，既不是任何单的审批人也不是超管
const asOutsider = <T>(fn: () => T) => asUser('探针无关人', 99, fn)
const keyOf = (t: any) => t.key
const findPending = (sourceType: string) => list({ sourceType }).records[0]
/** 1) 汇总结构 */
function probeList() {
  const res = list()
  const recs = res.records as any[]
  out(`待我审批(超管) total=${res.total}`)
  out('  ' + res.typeCounts.map((t: any) => `${t.typeName}:${t.count}`).join(' '))
  eq(recs.length, res.total, 'size=1000 时一页取全')
  eq(new Set(recs.map(keyOf)).size, recs.length, '组合 key 唯一')
  const sum = res.typeCounts.reduce((s: number, t: any) => s + t.count, 0)
  eq(sum, res.total, '类型计数之和 = total')
  // 12 个既有来源 + 往来款领款审核 / 领款撤回
  // 2026-11 补「往来付款」来源（方案 往来款 1），14 → 15；2026-11-06 补「线索转商机」，15 → 16
  // 2026-11 起审批来源扩到 23 类（含成本测算、开标结果提交、商机创建/转投标、合同归档等）
  // 往来款三类（领款审核 / 领款撤回 / 往来付款）随模块下线移除
  // 2026-12 投标费用拆出「费用延期」「超期反馈」两类，20 → 22
  // 2026-12-15 档案归档改为提交即归档，移除合同归档 / 归档作废 / 恢复归档有效三类，22 → 19
  eq(res.typeCounts.length, 19, '类型导航 19 项（含 0）')
  ok(
    recs.every((t) => /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(t.submitTime)),
    '提交时间统一 YYYY-MM-DD HH:mm'
  )
  ok(
    recs.every((t) => t.status === '待审批'),
    '待我审批全部为待审批状态'
  )
  ok(
    recs.every((t) => t.title && t.typeName && t.sourceType),
    '标题/类型名/来源齐全'
  )
  ok(
    recs.every((t) => !('_pending' in t)),
    '视角标记已剥离'
  )
  // 超管口径下至少覆盖 5 类来源，否则适配器疑似空跑
  const covered = res.typeCounts.filter((t: any) => t.count > 0).length
  ok(covered >= 5, `待我审批覆盖来源数 ${covered} ≥ 5`)
  // 待我审批按提交时间升序
  ok(
    recs.every((t, i) => i === 0 || recs[i - 1].submitTime <= t.submitTime),
    '待我审批按提交时间升序'
  )

  // 类型筛选不影响 typeCounts
  const first = res.typeCounts.find((t: any) => t.count > 0)
  const typed = list({ sourceType: first.sourceType })
  eq(typed.total, first.count, `类型筛选 ${first.typeName} total = 计数`)
  ok(
    typed.records.every((t: any) => t.sourceType === first.sourceType),
    '类型筛选结果同类'
  )
  eq(JSON.stringify(typed.typeCounts), JSON.stringify(res.typeCounts), '类型筛选不改变 typeCounts')

  // 分页
  const p1 = list({ size: '3', current: '1' })
  const p2 = list({ size: '3', current: '2' })
  eq(p1.records.length, Math.min(3, res.total), '分页第 1 页条数')
  ok(!p2.records.some((t: any) => p1.records.some((x: any) => x.key === t.key)), '分页两页不重叠')

  // 关键字
  const kw = recs[0].title.slice(0, 2)
  const kwRes = list({ keyword: kw })
  ok(kwRes.total >= 1 && kwRes.total <= res.total, `关键字「${kw}」命中`)
  ok(
    kwRes.records.every(
      (t: any) => t.title.includes(kw) || t.applicantName.includes(kw) || t.summary?.includes(kw)
    ),
    '关键字结果均含关键字'
  )
  eq(list({ keyword: '不存在的关键字zzz' }).total, 0, '关键字无命中为 0')
}

/** 2) 非超管视角 */
function probeNonAdmin() {
  // 王五（id=4）是标书审核种子的节点审核人之一，但不是超管：超管口径来源对其为空
  const res = asWangWu(() => list())
  const adminOnly = [
    'contract',
    'contractChange',
    'biddingFee',
    'feeExtension',
    'feeOverdue',
    'biddingVoid',
    'materialAudit',
    'materialBorrow'
  ]
  const leaked = res.records.filter((t: any) => adminOnly.includes(t.sourceType))
  ok(
    !leaked.length,
    `非超管看不到超管口径来源的待我审批（漏出：${leaked.map((t: any) => t.key).join(',')}）`
  )
  const adminTotal = list().total
  ok(res.total < adminTotal, '非超管待我审批少于超管')
  eq(asOutsider(() => list()).total, 0, '以无待审单的人（档案外账号）登录时待我审批为空')

  // 防回退：王五登录、请求里伪造 operatorId=1，不能获得超管视角
  const forged = asWangWu(() => list({ operatorId: '1' }))
  eq(forged.total, res.total, '防回退｜王五传 operatorId=1 待我审批条数与王五本人一致')
  const forgedLeak = forged.records.filter((t: any) => adminOnly.includes(t.sourceType))
  ok(
    !forgedLeak.length,
    `防回退｜王五传 operatorId=1 看不到超管名下单（漏出：${forgedLeak.map((t: any) => t.key).join(',')}）`
  )
  ok(forged.total < adminTotal, '防回退｜王五传 operatorId=1 待我审批仍少于超管')
}
const HANDLEABLE = [
  'customer',
  'keyPerson',
  'businessUnit',
  'contract',
  'contractChange',
  'biddingInit',
  'blankDraft',
  'biddingFee',
  // 费用延期、超期反馈单列来源类型后也要逐类验证就地通过（3.5.5.6-5）
  'feeExtension',
  'feeOverdue',
  'biddingVoid',
  'materialAudit',
  'materialBorrow'
]

/** 3) 每类可处理来源：通过一条 → 移出待我审批、进入我已审批且状态已通过 */
function probeApproveEach() {
  let exercised = 0
  let forged = 0
  for (const type of HANDLEABLE) {
    const task = findPending(type)
    if (!task) continue
    exercised++
    eq(task.handleable, true, `${type} 待我审批可就地处理`)
    // 以非审批人（档案外账号）登录处理：拒绝
    throws(
      () =>
        asOutsider(() => handle({ sourceType: type, sourceId: task.sourceId, action: 'approve' })),
      `${type} 以非审批人身份登录处理被拒`
    )
    // 防回退：王五登录、请求里伪造 operatorId=1，不能处理他不是审批人的超管名下单
    // 「不是他的单」以王五本人的待我审批为准，不猜各来源的审批人字段名
    const wangWuPending = asWangWu(() => list()).records.some((t: any) => t.key === task.key)
    if (!wangWuPending) {
      throws(
        () =>
          asWangWu(() =>
            handle({ sourceType: type, sourceId: task.sourceId, action: 'approve', operatorId: 1 })
          ),
        `防回退｜${type} 王五传 operatorId=1 处理超管名下单被拒`
      )
      forged++
      eq(
        list().records.find((t: any) => t.key === task.key)?.currentNode,
        task.currentNode,
        `防回退｜${type} 伪造被拒后单据未被推进`
      )
    }
    throws(
      () => handle({ sourceType: type, sourceId: task.sourceId, action: 'reject', comment: '  ' }),
      `${type} 驳回无意见被拒`,
      '驳回时请填写审批意见'
    )
    handle({ sourceType: type, sourceId: task.sourceId, action: 'approve' })
    const after = list().records.find((t: any) => t.key === task.key)
    const done = list({ view: 'handled' }).records.find((t: any) => t.key === task.key)
    // 多节点来源（立项/合同）非末节点通过后仍在途：超管可代审下一节点，故仍在待我审批但节点已推进
    const multiNode = ['biddingInit', 'contract', 'contractChange'].includes(type)
    const stillPending = !!after
    if (multiNode && after) {
      ok(after.currentNode !== task.currentNode, `${type} 非末节点通过后节点推进`)
    } else {
      ok(!after, `${type} 通过后移出待我审批`)
    }
    if (!multiNode) {
      eq(done?.status, '已通过', `${type} 我已审批里状态为已通过`)
      throws(
        () => handle({ sourceType: type, sourceId: task.sourceId, action: 'approve' }),
        `${type} 重复处理被拒`
      )
    } else {
      ok(!!done || stillPending, `${type} 首节点通过后进入我已审批或仍在途`)
    }
  }
  out(`就地通过覆盖来源 ${exercised} 类，伪造 operatorId 防回退覆盖 ${forged} 类`)
  ok(exercised >= 5, `就地通过覆盖来源 ${exercised} ≥ 5`)
  ok(forged >= 5, `伪造 operatorId 防回退覆盖来源 ${forged} ≥ 5`)
}

/** 4) 驳回一条：状态已驳回 */
function probeReject() {
  // 费用类三种来源（投标费用 / 费用延期 / 超期反馈）驳回后会联动费用状态，不拿来做通用驳回样本
  const feeTypes = ['biddingFee', 'feeExtension', 'feeOverdue']
  const task = list().records.find((t: any) => t.handleable && !feeTypes.includes(t.sourceType))
  if (!task) {
    ok(false, '驳回样本不存在')
    return
  }
  handle({
    sourceType: task.sourceType,
    sourceId: task.sourceId,
    action: 'reject',
    comment: '探针驳回'
  })
  ok(!list().records.some((t: any) => t.key === task.key), `${task.sourceType} 驳回后移出待我审批`)
}

/** 5) 标书审核只读 + 未知来源 */
function probeGuards() {
  const doc = asWangWu(() => list({ sourceType: 'bidDocReview' })).records[0]
  const anyDoc =
    doc ||
    list({ view: 'initiated', sourceType: 'bidDocReview' }).records[0] ||
    list({ sourceType: 'bidDocReview' }).records[0]
  ok(!!anyDoc, '标书审核样本存在')
  if (doc) eq(doc.handleable, false, '标书审核不可就地处理')
  throws(
    () =>
      asWangWu(() =>
        handle({ sourceType: 'bidDocReview', sourceId: anyDoc?.sourceId ?? 1, action: 'approve' })
      ),
    '标书审核就地处理被拒',
    // 兜底文案已统一为「该类审批不支持在工作台处理」（不再引导前往业务页面）
    '不支持在工作台处理'
  )
  throws(() => handle({ sourceType: 'xxx', sourceId: 1, action: 'approve' }), '未知来源被拒')
  throws(
    () => handle({ sourceType: 'materialAudit', sourceId: 1, action: 'pass' }),
    '非法动作被拒',
    '审批结果无效'
  )
}

/** 6) 我发起的 / 我已审批 视角可查询且状态合法；待办不再含审批任务 */
function probeViews() {
  const STATUSES = ['待审批', '已通过', '已驳回', '已撤回']
  for (const view of ['handled', 'initiated']) {
    const res = list({ view })
    ok(
      res.records.every((t: any) => STATUSES.includes(t.status)),
      `${view} 状态值合法`
    )
    ok(
      res.records.every(
        (t: any, i: number, arr: any[]) => i === 0 || arr[i - 1].submitTime >= t.submitTime
      ),
      `${view} 按时间倒序`
    )
    out(`${view} total=${res.total}`)
  }
  ok(list({ view: 'handled' }).total > 0, '我已审批非空（含本探针处理的单）')
  const reminders = call('GET', '/admin/crm/reminder/list', { params: { status: 1 } }) as any[]
  ok(!reminders.some((r) => r.type === '审批任务'), '待办不再含「审批任务」')
}

/** 7) 审批单详情：三视角全部任务都能取到审批内容与审批记录 */
function probeDetail() {
  const RESULTS = ['提交', '通过', '驳回', '待处理', '撤回', '未开始']
  const seen = new Map<string, any>()
  for (const view of ['pending', 'handled', 'initiated']) {
    list({ view }).records.forEach((t: any) => seen.set(t.key, t))
  }
  let bad = 0
  const typesSeen = new Set<string>()
  const kindCount: Record<string, number> = {}
  const kindSample: Record<string, any> = {}
  for (const t of seen.values()) {
    const d = call('GET', '/admin/crm/approval-center/detail', {
      params: { sourceType: t.sourceType, sourceId: String(t.sourceId) }
    }) as any
    typesSeen.add(t.sourceType)
    const kind = d.form?.kind
    if (kind) {
      kindCount[kind] = (kindCount[kind] || 0) + 1
      kindSample[kind] ??= d
    }
    // 关联业务信息另见 approval-related 探针
    const okShape =
      d.task.key === t.key &&
      !!kind &&
      d.form.entity &&
      typeof d.form.entity === 'object' &&
      Array.isArray(d.related) &&
      d.history.length >= 2 &&
      d.history[0].result === '提交' &&
      d.history.every((s: any) => RESULTS.includes(s.result) && s.node) &&
      Array.isArray(d.changes) &&
      // 业务对象定位：材料/报备类无详情抽屉可为空；其余必须带 type+id
      (['materialAudit', 'materialBorrow', 'blankDraft'].includes(t.sourceType) ||
        (t.bizTarget && t.bizTarget.type && Number(t.bizTarget.id) > 0))
    // 待审批的单必须有且仅有一个「待处理」节点
    const pendingOk =
      t.status !== '待审批' || d.history.filter((s: any) => s.result === '待处理').length === 1
    if (!okShape || !pendingOk) {
      bad++
      if (bad <= 5)
        out(`  详情异常 ${t.key} ${JSON.stringify(d.history.map((s: any) => s.result))}`)
    }
  }
  out(`详情覆盖 ${seen.size} 单 / ${typesSeen.size} 类来源：${[...typesSeen].join(' ')}`)
  out(
    `  表单分布：${Object.entries(kindCount)
      .map(([k, v]) => `${k}:${v}`)
      .join(' ')}`
  )
  eq(bad, 0, '全部审批单详情结构完整')
  // 表单类型必须是前端回显组件认得的值（同 api ApprovalFormKind），否则申请内容整块空白
  const KNOWN_KINDS = [
    'customer',
    'keyPerson',
    'businessUnit',
    'contract',
    'contractVoid',
    'contractTerminate',
    'contractExtend',
    'bidding',
    'bidDocReview',
    'biddingVoid',
    'feeApply',
    'feeExtension',
    'feeConversion',
    'feeRepay',
    'feeTransfer',
    'feeOverdue',
    'blankDraft',
    'material',
    'materialBorrow',
    'clueConvert',
    'biddingCost',
    'biddingResultSubmit',
    'opportunityCreate',
    'opportunityConvert'
  ]
  const unknownKinds = Object.keys(kindCount).filter((k) => !KNOWN_KINDS.includes(k))
  eq(unknownKinds.length, 0, `表单类型均可被前端识别（未识别 ${unknownKinds.join('、') || '无'}）`)
  ok(typesSeen.size >= 9, `详情覆盖来源 ${typesSeen.size} ≥ 9`)
  // 每类发起表单都要真的回显出值：按发起表单的字段编排，统计 entity 上有值的字段数
  const PLACEMENT: Record<string, [string, string, string]> = {
    customer: ['customer', 'customer_detail', 'basic_info'],
    contract: ['contract', 'contract_detail', 'basic_info'],
    contractVoid: ['contract', 'contract_list', 'contract_void'],
    contractTerminate: ['contract', 'contract_list', 'contract_terminate'],
    bidding: ['bidding', 'bidding_detail', 'basic_info'],
    feeApply: ['bidding', 'bidding_fee', 'fee_form'],
    blankDraft: ['contract', 'contract_blank_draft_approval', 'apply_form']
  }
  // 拆分编码断言依赖这几类发起表单的样本；抽不到样本时要显式失败，不能静默跳过
  for (const kind of Object.keys(SPLIT_DATA_KEYS)) {
    ok(kind in kindSample, `${kind} 发起表单样本存在`)
    ok(kind in PLACEMENT, `${kind} 已登记发起表单编排位置（PLACEMENT）`)
  }
  for (const [kind, d] of Object.entries(kindSample)) {
    // 其余表单类型本来就没有发起表单编排位置，跳过是有意的；拆分类型的登记由上面的断言兜底
    const loc = PLACEMENT[kind]
    if (!loc) continue
    const [menu, subPage, subModule] = loc
    // 原始列表留给拆分编码断言：字段被隐藏/停用时应报回显问题，不能报成「字段不存在」
    const rawFields = (
      call('GET', '/admin/sys/dict/placement/fields-by-location', {
        params: { menu, subPage, subModule }
      }) as any
    ).list as any[]
    const fields = rawFields.filter(
      (f: any) =>
        f.nodeType === 'field' && Number(f.status ?? 1) !== 0 && Number(f.visible ?? 1) !== 0
    )
    const filled = fields.filter((f: any) => {
      // 字段编码与实体属性名可能由 dataKey 解耦，优先读 dataKey
      const v = d.form.entity[f.dataKey || f.dictCode]
      return v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)
    })
    // 作废/终止表单只有原因字段：至少一项有值；其余表单过半字段有值
    const need = fields.length <= 2 ? 1 : Math.ceil(fields.length / 2)
    ok(
      fields.length > 0 && filled.length >= need,
      `${kind} 发起表单回显 ${filled.length}/${fields.length} 个字段有值`
    )
    checkSplitDataKeys(kind, rawFields, d.form.entity)
  }
  const change = kindSample.contract
  if (change)
    out(`  合同记录：${change.history.map((s: any) => `${s.node}/${s.result}`).join(' → ')}`)
  throws(
    () =>
      call('GET', '/admin/crm/approval-center/detail', {
        params: { sourceType: 'contract', sourceId: '999999' }
      }),
    '不存在的审批单报错'
  )
}

/** 0) 补样本：种子里客户审批与作废申请为空，各造一条让这两类来源的列表/详情/处理路径跑到 */
function seedSamples() {
  call('POST', '/admin/crm/customer/add', {
    data: {
      name: '探针审批中心客户',
      shortName: '探针中心',
      taxNumber: 'PROBE-AC-001',
      ownerId: 1,
      approverId: 1,
      approverName: '超级管理员'
    }
  })
  const fees = call('GET', '/admin/crm/bidding/fee/list', {
    params: { page: 1, pageSize: 500 }
  }) as any
  // 逐个尝试：所属项目已作废/有业务守卫的费用会被拒，取第一条能申请的
  for (const fee of fees.list as any[]) {
    try {
      call('POST', '/admin/crm/bidding/void/apply', {
        data: { targetType: 'fee', targetId: fee.id, reason: '探针作废' }
      })
      break
    } catch {
      /* 换下一条 */
    }
  }
  const types = new Set(list().records.map((t: any) => t.sourceType))
  ok(types.has('customer'), '补样本后待我审批含客户')
  ok(types.has('biddingVoid'), '补样本后待我审批含作废')
}

/** 8) 工作台规则：演示待办符合生成规则、完成/忽略守卫、报备意见落库、详情权限、两栏记录 */
async function probeWorkbenchRules() {
  const org = (await import('@/mock/organization')) as any
  const rems = () => call('GET', '/admin/crm/reminder/list', { params: {} }) as any[]
  const byId = (id: number) => rems().find((r) => r.id === id)
  // 演示数据不违反规则：派发人是「系统提醒」(编号空) 或档案真人(编号与姓名同一人)；处理人编号与姓名同一人
  const all = rems()
  ok(
    all.every((r) =>
      r.assigner === '系统提醒'
        ? r.assignerId == null
        : org.getUserNameByIdMock(r.assignerId) === r.assigner
    ),
    '待办派发人为「系统提醒」或与编号同一档案人员'
  )
  ok(
    all.every((r) => !r.assigneeName || org.getUserNameByIdMock(r.assigneeId) === r.assigneeName),
    '待办处理人编号与姓名同一人（含拜访待办）'
  )
  ok(all.filter((r) => r.type === '拜访待办').length > 0, '拜访待办样本存在')
  eq(byId(3)?.sourceTodoId, 12, '#3 带来源单据标记')
  eq(byId(4)?.sourceTodoId, 13, '#4 带来源单据标记')
  // #7：指定投标负责人后自动关闭
  call('POST', '/admin/crm/opportunity/bidding-assign/assign', {
    data: { opportunityId: 40, assigneeId: 1, assigneeName: '超级管理员' }
  })
  eq(byId(7)?.status, 2, '#7 指定投标负责人后自动关闭')
  // 完成/忽略守卫：非处理人拒绝、重复操作拒绝
  const notMine = rems().find((r) => r.status === 1 && r.assigneeId !== 1)
  // 超管可处理任何待办，须先切成非超管的无关人员再验「非处理人被拒」，验完立即切回
  const auditSwitch = (await import('@/mock/auditLog')) as any
  auditSwitch.setAuditOperator('探针无关人', 99)
  try {
    throws(
      () => call('POST', `/admin/crm/reminder/complete/${notMine.id}`),
      '非处理人完成被拒',
      '该待办'
    )
  } finally {
    auditSwitch.setAuditOperator('超级管理员', 1)
  }
  // 靠业务反馈关闭的来源不允许手动完成（与 mock 守卫同一份清单），须挑可手动关闭的样本
  const { isFeedbackCompletedSource } = (await import('@/utils/reminderFeedbackSource')) as any
  const mine = rems().find(
    (r) => r.status === 1 && r.assigneeId === 1 && !isFeedbackCompletedSource(r.sourceType)
  )
  ok(!!mine, '样本｜存在超管名下可手动完成的待办')
  if (!mine) return
  call('POST', `/admin/crm/reminder/complete/${mine.id}`)
  throws(
    () => call('POST', `/admin/crm/reminder/complete/${mine.id}`),
    '已完成待办再完成被拒',
    '不能重复'
  )
  // 待办不提供忽略：忽略接口已下线
  throws(
    () => call('POST', `/admin/crm/reminder/ignore/${mine.id}`),
    '忽略接口已下线',
    '端点未注册'
  )
  // 报备：超管代审驳回，意见与「代 XX」写入审批记录
  // 审批人非超管的在途报备（种子 #3 审批人李慧敏），超管处理即为代审
  const blankList = call('GET', '/admin/crm/contract/blank-draft-approval/list', {
    params: { status: '审批中', page: 1, pageSize: 100 }
  }) as any
  const blankId = blankList.list.find((a: any) => a.approver !== '超级管理员')?.id
  ok(blankId != null, '代审报备样本存在')
  handle({ sourceType: 'blankDraft', sourceId: blankId, action: 'reject', comment: '探针驳回原因' })
  const d = call('GET', '/admin/crm/approval-center/detail', {
    params: { sourceType: 'blankDraft', sourceId: String(blankId) }
  }) as any
  const step = d.history[1]
  ok(step.comment === '探针驳回原因' && step.result === '驳回', '报备驳回原因写入审批记录')
  ok(/代 /.test(step.operator), `报备超管代审记录「代 XX」：${step.operator}`)
  // 详情权限：无关人员不能看。操作人姓名取 mock 登录人，须同时切成无关人员，否则默认「超级管理员」按姓名被认作审批人
  const audit = (await import('@/mock/auditLog')) as any
  const anyTask = list().records.find(
    (t: any) => t.sourceType === 'contract' && t.applicantName !== '探针无关人'
  )
  ok(!!anyTask, '详情权限样本存在')
  audit.setAuditOperator('探针无关人', 99)
  if (anyTask)
    throws(
      () =>
        call('GET', '/admin/crm/approval-center/detail', {
          params: { sourceType: 'contract', sourceId: String(anyTask.sourceId) }
        }),
      // 合同审批单先过数据范围（listContractApprovalTasksMock），范围外的人在取数层就查不到，
      // 报「审批单不存在或已删除」；「无权查看」只在范围内、但既非申请人也非审批人时才出现
      '无关人员查看审批单被拒',
      // 两种报错文案都含「审批单」，借此排除网络/参数类无关异常
      '审批单'
    )
  audit.setAuditOperator('超级管理员', 1)
  // 两栏：未处理节点的处理人为「待处理」
  const pend = list().records[0]
  const pd = call('GET', '/admin/crm/approval-center/detail', {
    params: { sourceType: pend.sourceType, sourceId: String(pend.sourceId) }
  }) as any
  // 现行口径（同 handler.integration.test.ts）：人员列只放姓名，不被状态文案覆盖
  const unhandled = pd.history.filter((s: any) => s.result === '待处理' || s.result === '未开始')
  // every 在空数组上恒真：先断言样本里确有未处理节点，避免空跑通过
  ok(unhandled.length > 0, '样本｜详情含未处理节点')
  ok(
    unhandled.every((s: any) => s.operator !== '待处理' && s.operator !== '未开始'),
    '未处理节点处理人列不被状态文案覆盖'
  )
}

/** 9) 工作台已定口径：待办类型精简、拜访待办截止日期必填 */
/** 2026-12-08 需求文档疑点修复：超期反馈页签 / 按钮权限进待我审批 / 撤回留在我已审批 / 补签待办只一条 */
async function probeSuspectFixes() {
  // 2-1：超期反馈审批的业务详情打开超期反馈页签
  // 超期反馈已单列来源类型 feeOverdue（3.5.5.6-5）
  const overdue = list({ view: 'handled', sourceType: 'feeOverdue' })
    .records.concat(list({ sourceType: 'feeOverdue' }).records)
    .find((t: any) => t.typeName === '超期反馈')
  ok(!!overdue, '样本｜存在超期反馈审批')
  if (overdue) eq(overdue.bizTarget?.tab, 'overdue', '超期反馈｜业务详情打开超期反馈页签')

  // 2-2：导航类型名与列表行类型名一致
  const borrowCount = list({}).typeCounts.find((c: any) => c.sourceType === 'materialBorrow')
  eq(borrowCount?.typeName, '证照借阅', '类型名｜借阅导航名为「证照借阅」')

  // 2-3：有按钮权限的非超管账号，材料审核/证照借阅进其待我审批
  const org = (await import('@/mock/organization')) as any
  const perm = (await import('@/mock/permission')) as any
  // getUserListMock 分页参数为 page / pageSize，传错会只取默认 10 条，持有者可能漏取
  const users = org.getUserListMock({ page: 1, pageSize: 1000 })
  const userRows: any[] = users?.records ?? users?.list ?? []
  const holder = userRows.find(
    (u: any) =>
      u.id !== 1 &&
      perm.hasRoleButtonPermissionMock(org.getUserRoleIdsMock(u.id), 'bidding:material:audit')
  )
  if (holder) {
    const pend = asUser(holder.name || holder.nickName, holder.id, () =>
      list({ sourceType: 'materialAudit' })
    )
    ok(pend.total > 0, `按钮权限｜非超管 ${holder.id} 有材料审核权限可见待我审批`)
  } else {
    // 演示数据里没有带该权限的非超管：给王五（id 4）的首个角色临时授权后验证，结束恢复
    const roleId = org.getUserRoleIdsMock(4)[0]
    const flat = (nodes: any[]): any[] => nodes.flatMap((n) => [n, ...flat(n.children || [])])
    const btn = flat(perm.getMenuListMock()).find(
      (m: any) => m.type === 2 && m.perms === 'bidding:material:audit'
    )
    ok(roleId != null && !!btn, '样本｜王五有角色且存在材料审核按钮')
    if (roleId != null && btn) {
      const before = [...perm.getRoleMenusMock(roleId)]
      perm.setRoleMenusMock(roleId, [...before, btn.id])
      try {
        const pend = asWangWu(() => list({ sourceType: 'materialAudit' }))
        ok(pend.total > 0, '按钮权限｜授权后非超管可在待我审批看到材料审核')
      } finally {
        perm.setRoleMenusMock(roleId, before)
      }
    }
  }
  const none = asOutsider(() => list({ sourceType: 'materialAudit' }))
  eq(none.total, 0, '按钮权限｜无权限账号看不到材料审核待我审批')

  // 2-8：多节点审批，处理过前序节点后被撤回，仍留在处理人的我已审批，状态已撤回
  const init = (await import('@/mock/biddingInitApproval')) as any
  const req = init
    .getInitApprovalListMock?.({ page: 1, pageSize: 1000 })
    ?.list?.find(
      (r: any) =>
        r.status === '审批中' &&
        r.submitterId != null &&
        r.nodes?.some((n: any) => n.result === '通过' && n.handlerId != null)
    )
  if (req) {
    const handler = req.nodes.find((n: any) => n.result === '通过' && n.handlerId != null)
    const key = `biddingInit:${req.id}`
    const subName = org.getUserNameByIdMock(req.submitterId)
    asUser(subName, Number(req.submitterId), () =>
      handle({ sourceType: 'biddingInit', sourceId: req.id, action: 'withdraw' })
    )
    const hName = org.getUserNameByIdMock(handler.handlerId)
    const done = asUser(hName, Number(handler.handlerId), () =>
      list({ view: 'handled', sourceType: 'biddingInit' })
    ).records.find((t: any) => t.key === key)
    ok(!!done, '撤回｜前序节点处理人的我已审批仍有该单')
    if (done) eq(done.status, '已撤回', '撤回｜我已审批中状态为已撤回')
    const mine = asUser(subName, Number(req.submitterId), () =>
      list({ view: 'handled', sourceType: 'biddingInit' })
    ).records.find((t: any) => t.key === key)
    ok(
      !mine || Number(req.submitterId) === Number(handler.handlerId),
      '撤回｜申请人本人不因撤回进入我已审批'
    )
  } else {
    // 构造样本：超管先通过一张多节点合同审批的首节点（仍在途），再由申请人撤回
    const cf = (await import('@/mock/contractFlow')) as any
    const t = cf
      .listContractApprovalTasksMock()
      .find(
        (x: any) =>
          x.status === '审批中' &&
          x.initiatorId != null &&
          Number(x.initiatorId) !== 1 &&
          !(x.handlerIds || []).length
      )
    ok(!!t, '样本｜存在申请人非超管、尚无人处理的在途合同审批')
    if (t) {
      const sourceType = (
        list({ view: 'pending' }).records.find(
          (r: any) => String(r.sourceId) === String(t.id) && r.sourceType.startsWith('contract')
        ) || {}
      ).sourceType
      ok(!!sourceType, '样本｜合同审批在超管待我审批中')
      if (sourceType) {
        handle({ sourceType, sourceId: t.id, action: 'approve' })
        const still = cf.listContractApprovalTasksMock().find((x: any) => x.id === t.id)
        if (still?.status === '审批中') {
          const subName = org.getUserNameByIdMock(t.initiatorId)
          asUser(subName, Number(t.initiatorId), () =>
            handle({ sourceType, sourceId: t.id, action: 'withdraw' })
          )
          const key = `${sourceType}:${t.id}`
          const done = list({ view: 'handled', sourceType }).records.find((x: any) => x.key === key)
          ok(!!done, '撤回｜前序节点处理人的我已审批仍有该单')
          if (done) eq(done.status, '已撤回', '撤回｜我已审批中状态为已撤回')
          const mine = asUser(subName, Number(t.initiatorId), () =>
            list({ view: 'handled', sourceType })
          ).records.find((x: any) => x.key === key)
          ok(!mine, '撤回｜申请人本人不因撤回进入我已审批')
        } else out('  （首节点通过后审批已结束，单节点流程，2-8 样本跳过）')
      }
    }
  }

  // 2-9：每条审批通过的报备只有一条补签待办
  const rems = call('GET', '/admin/crm/reminder/list', { params: {} }) as any[]
  const draft = (await import('@/mock/blankDraftApproval')) as any
  const allRems = [1, 2, 4].flatMap(
    (status) => call('GET', '/admin/crm/reminder/list', { params: { status } }) as any[]
  )
  const bySrc = new Map<number, number>()
  allRems
    .filter((r) => r.sourceType === 'blankDraftApproval')
    .forEach((r) => bySrc.set(r.sourceId, (bySrc.get(r.sourceId) || 0) + 1))
  const dup = [...bySrc.entries()].filter(([, n]) => n > 1)
  eq(dup.length, 0, `补签待办｜每条报备至多一条（重复：${JSON.stringify(dup)}）`)
  ok(bySrc.size > 0, `补签待办｜有样本（${bySrc.size} 条报备）`)
  // 审批通过后立即读取待办，只多出一条
  const pendingDraft = draft
    .getBlankDraftApprovalListMock({ status: '审批中', page: 1, pageSize: 100 })
    .list.find((a: any) => a.expectedSignDate && a.approverId != null)
  if (pendingDraft) {
    handle({ sourceType: 'blankDraft', sourceId: pendingDraft.id, action: 'approve' })
    const after = [1, 2, 4]
      .flatMap((status) => call('GET', '/admin/crm/reminder/list', { params: { status } }) as any[])
      .filter((r) => r.sourceType === 'blankDraftApproval' && r.sourceId === pendingDraft.id)
    eq(after.length, 1, '补签待办｜新通过的报备只派一条')
  }
  ok(!rems.some((r) => r.status === 3), '待办｜没有已忽略状态')
}

async function probeWorkbenchDecisions() {
  // 待办类型：无来源的 4 种类型不再出现，未登记类型归「其他」
  const removed = ['标书任务', '商机跟进', '线索分配', '投标文件审核']
  const rems = call('GET', '/admin/crm/reminder/list', { params: {} }) as any[]
  ok(!rems.some((r) => removed.includes(r.type)), '待办｜不含 4 种已删除类型')
  const rm = (await import('@/mock/reminder')) as any
  eq(
    rm.addReminderMock({ type: '不存在的类型', content: '探针' }).type,
    '其他',
    '待办｜未登记类型归「其他」'
  )
  eq(
    rm.addReminderMock({ type: '标书任务', content: '探针' }).type,
    '其他',
    '待办｜已删除类型归「其他」'
  )

  // 拜访待办截止日期必填：单条新增、单条编辑、随拜访保存三条路径都拦
  const visit = (
    call('GET', '/admin/crm/visit/list', { params: { page: 1, pageSize: 50 } }) as any
  ).list.find((v: any) => (v.todoList || []).some((t: any) => t.status === 'pending'))
  ok(!!visit, '拜访｜有待反馈待办的样本')
  const todo = visit.todoList.find((t: any) => t.status === 'pending')
  throws(
    () =>
      call('POST', '/admin/crm/visit/todo/add', {
        data: { visitId: visit.id, content: '探针待办', assigneeId: todo.assigneeId, dueDate: '' }
      }),
    '拜访｜单条新增缺截止日期被拒',
    '截止时间'
  )
  throws(
    () =>
      call('PUT', '/admin/crm/visit/todo/update', {
        data: {
          visitId: visit.id,
          todoId: todo.id,
          content: todo.content,
          assigneeId: todo.assigneeId,
          dueDate: ''
        }
      }),
    '拜访｜单条编辑清空截止日期被拒',
    '截止时间'
  )
  throws(
    () =>
      call('PUT', '/admin/crm/visit/update', {
        data: { id: visit.id, todoList: [{ ...todo, dueDate: '' }] }
      }),
    '拜访｜随拜访保存缺截止日期被拒',
    '截止时间'
  )
  const ok1 = call('POST', '/admin/crm/visit/todo/add', {
    data: {
      visitId: visit.id,
      content: '探针待办',
      assigneeId: todo.assigneeId,
      dueDate: '2026-12-31'
    }
  }) as any
  // 只有日期的截止时间入库时归一为「当天 23:59」（getVisitTodoDeadline，D77）
  eq(ok1.dueDate, '2026-12-31 23:59', '拜访｜带截止日期可新增')
}

// 开标质疑作废（2026-12-07 补种子）：工作台能看到在途与已办样例，在途可由超管审批
function probeChallengeVoid() {
  const isChallengeVoid = (t: any) =>
    t.sourceType === 'biddingVoid' && t.typeName === '开标质疑作废'
  const pending = list({ view: 'pending' }).records.filter(isChallengeVoid)
  ok(pending.length >= 1, `开标质疑作废：待我审批有在途样例（实际 ${pending.length}）`)
  const handled = list({ view: 'handled' }).records.filter(isChallengeVoid)
  ok(handled.length >= 2, `开标质疑作废：我已审批有通过/驳回样例（实际 ${handled.length}）`)
  ok(
    pending.every((t: any) => t.handleable),
    '开标质疑作废：在途样例超管可处理'
  )
}

async function main() {
  reg = await boot()
  audit = await import('@/mock/auditLog')
  await probeWorkbenchRules()
  await probeWorkbenchDecisions()
  seedSamples()
  probeDetail()
  probeSplitDataKeysByLocation()
  probeList()
  probeNonAdmin()
  probeApproveEach()
  probeReject()
  probeGuards()
  probeViews()
  probeChallengeVoid()
  await probeSuspectFixes()
  out(`断言 ${passed}/${asserted} 通过`)
  failures.forEach((f) => out(`  ✗ ${f}`))
  // 空跑守卫：断言数低于阈值说明某组提前返回，结论不可采信
  if (asserted < 60) out(`  ✗ 断言数 ${asserted} 低于阈值 60，探针疑似空跑`)
  process.exit(failures.length || asserted < 60 ? 1 : 0)
}
main()
