// 投标费用：还款（与往来款解耦）/ 费用转化 / 经营费用报销 / 终止支付 探针
// mock 全 @ts-nocheck，规则写错 vue-tsc/eslint 查不出，必须实跑。
import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
const out = (s: string) => process.stdout.write(s + '\n')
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
type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
/** mock 模块：探针专用置位函数（出款成功无端点可达） */
let feeMock: any
const paidOut = (id: number) => feeMock.markFeePaidOutForProbe(id)
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
function throws(fn: () => unknown, label: string, includes?: string) {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错但成功`)
  } catch (e: any) {
    const msg = String(e?.message || e)
    if (includes && !msg.includes(includes))
      failures.push(`${label}｜文案不含「${includes}」：${msg}`)
    else passed++
  }
}
const fee = (id: number) => call('GET', `/admin/crm/bidding/fee/detail/${id}`)
const flows = (id: number) =>
  call('GET', '/admin/sys/approval-flow/list', {
    params: { entityType: 'biddingFee', entityId: id }
  }) as any[]
function handle(feeId: number, category: string, result: '通过' | '驳回') {
  const f = flows(feeId).find((x) => x.category === category && x.status === '审批中')
  if (!f) throw new Error(`无在途审批：${category}`)
  call('POST', '/admin/sys/approval-flow/handle', {
    data: { id: f.id, result, comment: '探针意见', operatorId: 1 }
  })
}
const today = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
/** 还款：费用21（投标保证金 30 万）。还款直接填金额，与往来款无任何关联 */
function partRepay() {
  // 往来款与费用解耦：关联到款 / 解绑端点不再注册
  ok(!reg.matchMock('GET', '/admin/crm/bidding/fee/repay/receipts'), '无「还款可关联到款」端点')
  ok(!reg.matchMock('POST', '/admin/crm/bidding/fee/repay/unbind'), '无「解绑到款」端点')

  const url = '/admin/crm/bidding/fee/repay/add'
  // 前提：审批通过 + 出款成功（费用21 种子为财务出款中）
  throws(
    () => call('POST', url, { data: { feeId: 21, amount: 1 } }),
    '未出款成功不可还款',
    '出款成功'
  )
  paidOut(21)
  throws(() => call('POST', url, { data: { feeId: 21, amount: 0 } }), '金额为 0 拒绝', '大于 0')
  throws(
    () => call('POST', url, { data: { feeId: 21, amount: 300000.01 } }),
    '超过可还款金额拒绝',
    '可还款金额'
  )

  // 提交即待审核（不再有客商一致自动通过）
  const first = call('POST', url, { data: { feeId: 21, amount: 170000, remark: '退回' } })
  eq(first.status, '待审核', '提交后待审核')
  ok(!('links' in first) && !('autoApproved' in first), '还款单不再带关联到款字段')
  eq(fee(21).confirmingAmount, 170000, '待审核进入确认流程中')
  handle(21, '费用还款', '通过')
  let f = fee(21)
  eq(f.repaidAmount, 170000, '通过计入还款金额')
  eq(f.unconfirmedAmount, 130000, '未确认冲减')
  eq(f.confirmingAmount, 0, '通过释放确认流程中')
  const flow = flows(21).find((x) => x.serialNo === first.code)
  ok(!!flow && !String(flow.subject).includes('到款'), '审批流摘要不含到款')

  // 可还款上限扣在途：剩余 13 万，先挂 8 万在途，再申请 5.0001 万超限
  const pend = call('POST', url, { data: { feeId: 21, amount: 80000 } })
  eq(fee(21).confirmingAmount, 80000, '第二笔待审核')
  throws(
    () => call('POST', url, { data: { feeId: 21, amount: 50000.01 } }),
    '扣在途后超限拒绝',
    '可还款金额'
  )
  handle(21, '费用还款', '驳回')
  f = fee(21)
  eq(f.confirmingAmount, 0, '驳回释放确认流程中')
  eq(f.repaidAmount, 170000, '驳回不动还款金额')
  const list = call('GET', `/admin/crm/bidding/fee/repay/list/${21}`) as any[]
  eq(list.find((x) => x.id === pend.id)?.status, '驳回', '驳回后还款单状态')
}
function expense(items: { projectId: number; amount: number }[]) {
  return {
    payContent: '结转',
    applyDeptId: 1,
    payDate: today(),
    payMethod: '转账',
    items: items.map((it) => ({ ...it, content: '结转费用', tax: 0 })),
    accounts: []
  }
}

/** 拆分演示种子：开箱即有「拆分生成」数据，三种审批结果都有，金额口径与真实审批一致 */
function partSplitSeed() {
  const list = call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 999 } })
    .list as any[]
  const gen = list.filter((x) => x.splitType === '拆分生成')
  ok(gen.length >= 18, `种子拆分生成 ≥ 18 条（实际 ${gen.length}）`)
  // 一笔费用可拆多条：至少有源费用拆出 4 条以上
  const perSrc = new Map<number, number>()
  gen.forEach((x) => perSrc.set(x.sourceFeeId, (perSrc.get(x.sourceFeeId) || 0) + 1))
  const maxPerSrc = Math.max(0, ...perSrc.values())
  ok(maxPerSrc >= 4, `存在一笔费用拆出 ≥ 4 条（最多 ${maxPerSrc}）`)
  ;['审批通过', '审批中', '已驳回'].forEach((s) =>
    ok(
      gen.some((x) => x.applyStatus === s),
      `种子拆分生成含「${s}」`
    )
  )
  ;['招标代理费', '履约保证金'].forEach((t) =>
    ok(
      gen.some((x) => x.feeType === t),
      `种子拆分生成含${t}`
    )
  )
  gen.forEach((x) => {
    const src = list.find((s) => s.id === x.sourceFeeId)
    ok(!!src && src.splitType === '已拆分', `拆出#${x.id} 源费用存在且为已拆分`)
    ok(x.relatedFeeCodes === src?.code, `拆出#${x.id} 关联费用ID 指回源费用`)
    ok(src?.relatedFeeCodes.includes(x.code), `源费用#${src?.id} 关联费用ID 含拆出编号`)
    eq(x.payoutStatus, '无需出款', `拆出#${x.id} 无需出款`)
    const want = x.applyStatus === '审批通过' ? x.amount : 0
    eq(x.unconfirmedAmount, want, `拆出#${x.id} 未确认金额口径`)
    // 审批记录：拆出费用显示所属转化单的审批，状态与费用一致
    const fl = flows(x.id)
    eq(fl.length, 1, `拆出#${x.id} 只有一条转化审批`)
    const map: Record<string, string> = { 审批通过: '审批通过', 审批中: '审批中', 已驳回: '已退回' }
    eq(fl[0]?.status, map[x.applyStatus], `拆出#${x.id} 审批流状态`)
  })
  // 源费用金额守恒：已转 + 未确认 = 申请金额（种子源费用无还款）；在途 ≤ 未确认
  list
    .filter((x) => x.splitType === '已拆分' && !x.repaidAmount)
    .forEach((s) => {
      eq(
        round(s.transferredAmount + s.unconfirmedAmount),
        round(s.amount),
        `源费用#${s.id} 金额守恒`
      )
      ok(s.confirmingAmount <= s.unconfirmedAmount, `源费用#${s.id} 在途不超未确认`)
    })
}
const round = (n: number) => Math.round((Number(n) || 0) * 100) / 100

function partConvert() {
  const conv = '/admin/crm/bidding/fee/convert/fee'
  const tomorrow = '2099-12-31'
  // 前提：审批通过 + 出款成功；种子 id%5==0 已满足（25/30），费用11 为财务出款中先拒后置位
  throws(
    () =>
      call('POST', '/admin/crm/bidding/fee/transfer/add', {
        data: {
          feeId: 11,
          projectType: '支撑型项目（客户承担）',
          expense: expense([{ projectId: 10, amount: 1 }])
        }
      }),
    '未出款成功不可转项目成本',
    '出款成功'
  )
  ;[11, 26].forEach(paidOut)
  // 投标保证金（费用25，已中标，62 万）转履约保证金：预计回款时间选填，填了须当日及以后
  throws(
    () =>
      call('POST', conv, {
        data: {
          feeId: 25,
          target: '履约保证金',
          bills: [{ amount: 100, expectedRefundDate: '2000-01-01' }]
        }
      }),
    '预计回款时间早于今天',
    '当日及以后'
  )
  throws(
    () =>
      call('POST', conv, {
        data: { feeId: 25, target: '项目成本', bills: [{ amount: 100 }] }
      }),
    '非法目标类型',
    '不可转'
  )
  throws(
    () =>
      call('POST', conv, {
        data: {
          feeId: 25,
          target: '履约保证金',
          bills: [{ amount: 620001, expectedRefundDate: tomorrow }]
        }
      }),
    '超可转化金额',
    '可转化金额'
  )
  const before = call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 999 } })
    .pagination.total
  const r = call('POST', conv, {
    data: {
      feeId: 25,
      target: '履约保证金',
      bills: [
        { amount: 400000, expectedRefundDate: tomorrow },
        { amount: 200000, expectedRefundDate: '2099-06-30' }
      ]
    }
  })
  eq(r.status, '待审核', '转化待审核')
  eq(fee(25).confirmingAmount, 600000, '转化进入确认流程中')
  // 提交审批即拆出（审批中），源费用拆分记录可见
  const mid = call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 999 } })
  eq(mid.pagination.total, before + 2, '提交即拆出两张')
  eq(
    fee(25).splitFees?.filter((s: any) => s.applyStatus === '审批中').length,
    2,
    '拆分记录两条审批中'
  )
  handle(25, '费用转化', '通过')
  const f25 = fee(25)
  eq(f25.transferredAmount, 600000, '转化计入已转金额')
  eq(f25.unconfirmedAmount, 20000, '转化冲减未确认')
  eq(f25.transferFeeType, '履约保证金', '转费用类型')
  const after = call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 999 } })
  eq(after.pagination.total, before + 2, '生成两张新费用')
  const created = after.list.filter((x: any) => x.sourceFeeId === 25)
  eq(created.length, 2, '新费用关联源费用')
  ok(
    created.every(
      (x: any) =>
        x.feeType === '履约保证金' &&
        x.payoutStatus === '无需出款' &&
        x.applyStatus === '审批通过' &&
        x.payeeAccount === '1111不需支付'
    ),
    '新费用：履约保证金/无需出款/审批通过/1111'
  )
  ok(
    created.some((x: any) => x.expectedRefundDate === '2099-06-30'),
    '新费用带预计回款时间'
  )

  // 转招标代理费弹窗只填金额（2026-10-16 截图）：承诺开票时间选填，填了仍须当日及以后
  throws(
    () =>
      call('POST', conv, {
        data: {
          feeId: 30,
          target: '招标代理费',
          bills: [{ amount: 100, promisedInvoiceDate: '2000-01-01' }]
        }
      }),
    '承诺开票早于今天',
    '当日及以后'
  )
  // 招标文件费：已投标未出结果（费用6）不可转代理费
  throws(
    () =>
      call('POST', conv, {
        data: {
          feeId: 6,
          target: '招标代理费',
          bills: [{ amount: 100, promisedInvoiceDate: tomorrow }]
        }
      }),
    '未中标文件费不可转代理费',
    '中标'
  )
  // 招标文件费已中标（费用30，900 元）可转代理费：提交即拆出一条「审批中」的招标代理费
  const r1 = call('POST', conv, {
    data: {
      feeId: 30,
      target: '招标代理费',
      bills: [{ amount: 400, promisedInvoiceDate: tomorrow }]
    }
  }) as any
  eq(r1.createdFeeIds?.length, 1, '提交即拆出一条')
  const childId = r1.createdFeeIds?.[0]
  const child = fee(childId)
  eq(child.feeType, '招标代理费', '拆出费用类型')
  eq(child.applyStatus, '审批中', '拆出费用审批中')
  eq(child.amount, 400, '拆出金额')
  eq(child.sourceFeeCode, fee(30).code, '拆出费用带源费用编号')
  eq(child.unconfirmedAmount, 0, '审批中拆出费用不重复计未确认')
  ok(
    fee(30).splitFees?.some((s: any) => s.id === childId && s.applyStatus === '审批中'),
    '源费用拆分记录可见拆出费用'
  )
  eq(fee(30).confirmingAmount, 400, '源费用转化金额进确认流程中')
  ok(!flows(childId).some((x) => x.category === '投标费用申请'), '拆出费用不派生费用申请审批')
  ok(
    flows(childId).some((x) => x.category === '费用转化' && x.status === '审批中'),
    '拆出费用可见转化审批'
  )
  // 在拆出费用上驳回 → 拆出费用保留并置「已驳回」，源费用释放在途
  handle(childId, '费用转化', '驳回')
  eq(fee(childId).applyStatus, '已驳回', '驳回后拆出费用保留为已驳回')
  eq(fee(childId).unconfirmedAmount, 0, '已驳回不计未确认')
  ok(
    fee(30).splitFees?.some((s: any) => s.id === childId && s.applyStatus === '已驳回'),
    '驳回后拆分记录仍可查看'
  )
  throws(
    () =>
      call('POST', '/admin/crm/bidding/fee/repay/add', {
        data: { feeId: childId, amount: 1 }
      }),
    '已驳回不可还款',
    '已驳回'
  )
  throws(
    () =>
      call('POST', '/admin/crm/bidding/fee/convert/fee', {
        data: { feeId: childId, target: '履约保证金', bills: [{ amount: 1 }] }
      }),
    '已驳回不可转化',
    '已驳回'
  )
  eq(fee(30).confirmingAmount, 0, '转化驳回释放')
  eq(fee(30).transferredAmount, 0, '驳回不计已转')
  // 再提交并在源费用上审批通过 → 拆出费用生效
  const r2 = call('POST', conv, {
    data: { feeId: 30, target: '招标代理费', bills: [{ amount: 900 }] }
  }) as any
  const child2 = r2.createdFeeIds?.[0]
  handle(30, '费用转化', '通过')
  const c2 = fee(child2)
  eq(c2.applyStatus, '审批通过', '通过后拆出费用生效')
  eq(c2.unconfirmedAmount, 900, '通过后拆出费用金额转未确认')
  eq(c2.payoutStatus, '无需出款', '拆出费用无需出款')
  // 无需出款不满足「出款成功」前提：拆出费用不可再还款
  throws(
    () => call('POST', '/admin/crm/bidding/fee/repay/add', { data: { feeId: child2, amount: 1 } }),
    '无需出款的拆出费用不可还款',
    '出款成功'
  )
  eq(r2.createdFeeIds?.length, 1, '通过不重复生成')
  eq(fee(30).transferredAmount, 900, '源费用计已转')
  eq(fee(30).unconfirmedAmount, 0, '源费用未确认冲减')
  eq(fee(30).splitFees?.length, 2, '源费用拆分记录：已驳回一条 + 已通过一条')
  // 拆分类型字段 + 筛选；关联费用ID 双向可见
  const listBy = (splitType: string) =>
    call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 999, splitType } })
      .list as any[]
  const gen = listBy('拆分生成')
  const parents = listBy('已拆分')
  const plain = listBy('未拆分')
  ok(gen.length >= 4 && gen.every((x) => x.splitType === '拆分生成' && x.sourceFeeId), '筛拆分生成')
  ok(parents.some((x) => x.id === 30) && parents.some((x) => x.id === 25), '筛已拆分含源费用')
  ok(
    parents.every((x) => x.splitType === '已拆分' && !x.sourceFeeId),
    '已拆分口径'
  )
  ok(!plain.some((x) => x.id === 30 || x.sourceFeeId), '未拆分不含拆分双方')
  const all = call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 999 } })
  eq(gen.length + parents.length + plain.length, all.pagination.total, '三类合计等于全部')
  const g2 = gen.find((x) => x.id === child2)
  eq(g2?.relatedFeeCodes, fee(30).code, '拆出费用关联费用ID=源费用')
  const p30 = parents.find((x) => x.id === 30)
  eq(p30?.relatedFees?.length, 2, '源费用关联费用列出两条拆出')
  ok(p30?.relatedFeeCodes.includes(c2.code), '源费用关联费用ID含拆出编号')

  // 招标文件费转项目成本：未中标拒绝
  const tf = '/admin/crm/bidding/fee/transfer/add'
  throws(
    () =>
      call('POST', tf, {
        data: {
          feeId: 6,
          projectType: '支撑型项目（公司承担）',
          expense: expense([{ projectId: 2, amount: 100 }])
        }
      }),
    '未中标文件费不可转成本',
    '中标'
  )
  // 现金流额度：项目10（130 万 → 额度 39 万）
  const projects = call('GET', '/admin/crm/bidding/fee/transfer/projects', {
    params: { deliveryCategory: '支撑型/自营型' }
  }) as any[]
  const p10 = projects.find((p) => p.id === 10)
  eq(p10?.cashQuota, 390000, '项目10 额度')
  call('POST', tf, {
    data: {
      feeId: 11,
      projectType: '支撑型项目（客户承担）',
      expense: expense([{ projectId: 10, amount: 370000 }])
    }
  })
  const p10b = (
    call('GET', '/admin/crm/bidding/fee/transfer/projects', { params: {} }) as any[]
  ).find((p) => p.id === 10)
  eq(p10b?.cashRemaining, 20000, '占用后剩余额度')
  throws(
    () =>
      call('POST', tf, {
        data: {
          feeId: 26,
          projectType: '自营型项目',
          expense: expense([{ projectId: 10, amount: 30000 }])
        }
      }),
    '超现金流额度',
    '现金流剩余额度'
  )
  // 公司承担不占额度
  call('POST', tf, {
    data: {
      feeId: 26,
      projectType: '支撑型项目（公司承担）',
      expense: expense([{ projectId: 10, amount: 30000 }])
    }
  })
  // 紧密型（下游承担）走通用结算并占额度：项目1（320 万 → 96 万）
  call('POST', tf, {
    data: {
      feeId: 26,
      projectType: '紧密型项目（下游承担）',
      expense: expense([{ projectId: 1, amount: 1000 }])
    }
  })
  const p1 = (
    call('GET', '/admin/crm/bidding/fee/transfer/projects', { params: {} }) as any[]
  ).find((p) => p.id === 1)
  eq(p1?.cashUsed, 1000, '紧密型下游承担占额度')
  throws(
    () =>
      call('POST', tf, {
        data: {
          feeId: 26,
          projectType: '紧密型项目',
          expense: expense([{ projectId: 1, amount: 1 }])
        }
      }),
    '旧紧密型类型已下线',
    '项目类型'
  )
}
/** 报销明细行 */
function rItem(p: Record<string, unknown> = {}) {
  return {
    subject: '投标费用',
    content: '标书购买',
    biddingId: null,
    occurDate: '2026-10-01',
    billCount: 1,
    isVatSpecial: false,
    amount: 0,
    tax: 0,
    netAmount: null,
    isLongAmortize: false,
    amortizeStart: '',
    amortizeEnd: '',
    shareDeptId: null,
    feeYear: '',
    ...p
  }
}
/** 报销申请表单：日常默认带项目；公摊在基本信息填科目/内容、明细选项目 */
function rExpense(
  type: '日常报销' | '公摊报销',
  biddingId: number,
  amt: number,
  p: Record<string, unknown> = {}
) {
  const shared = type === '公摊报销'
  return {
    reimburseType: type,
    deptId: 1,
    reimburserId: 1,
    payerUnit: '中城工联',
    biddingId: shared ? null : biddingId,
    subject: shared ? '投标费用' : '',
    content: shared ? '未中标文件费转经营费用' : '',
    mergeInvoice: false,
    allElectronicInvoice: false,
    offsetAmount: amt,
    accounts: [],
    items: [rItem({ amount: amt, biddingId: shared ? biddingId : null })],
    remark: '',
    attachments: [],
    otherAttachments: [],
    ...p
  }
}
function partReimburse() {
  const url = '/admin/crm/bidding/fee/convert/reimburse'
  // 非招标文件费（费用21 投标保证金）不可报销
  throws(
    () => call('POST', url, { data: { feeId: 21, expense: rExpense('日常报销', 1, 100) } }),
    '非招标文件费不可报销',
    '仅招标文件费'
  )
  const all = call('GET', '/admin/crm/bidding/fee/list', {
    params: { page: 1, pageSize: 999 }
  }).list
  // 不限投标结果：已中标 / 未出结果的招标文件费，有可用额度就能报销
  const repayable = (x: any) =>
    (Number(x.unconfirmedAmount) || 0) - (Number(x.confirmingAmount) || 0)
  // 投标结果为空串即「未出结果」
  ;['已中标', ''].forEach((result) => {
    const st = result || '未出结果'
    const s = all.find(
      (x: any) =>
        x.feeType === '招标文件费' &&
        (x.biddingResult || '') === result &&
        x.applyStatus === '审批通过' &&
        x.voidStatus !== '已作废' &&
        repayable(fee(x.id)) >= 1
    )
    ok(!!s, `存在${st}且有额度的招标文件费样本`)
    if (!s) return
    paidOut(s.id)
    const before = fee(s.id).confirmingAmount
    call('POST', url, { data: { feeId: s.id, expense: rExpense('日常报销', s.biddingId, 1) } })
    eq(fee(s.id).confirmingAmount, before + 1, `${st}招标文件费可报销`)
  })
  // 再找一条未中标的招标文件费走完整流程，未审批的先走通过
  const lost = all.find(
    (x: any) =>
      x.feeType === '招标文件费' &&
      ['未中标', '已流标', '已废标'].includes(x.biddingResult) &&
      ['已提交', '审批中', '审批通过'].includes(x.applyStatus) &&
      x.voidStatus !== '已作废'
  )
  ok(!!lost, '存在未中标的招标文件费样本')
  if (!lost) return
  if (lost.applyStatus !== '审批通过') handle(lost.id, '投标费用申请', '通过')
  if (fee(lost.id).payoutStatus !== '出款成功') {
    throws(
      () =>
        call('POST', url, {
          data: { feeId: lost.id, expense: rExpense('日常报销', lost.biddingId, 1) }
        }),
      '未出款成功不可报销',
      '出款成功'
    )
    paidOut(lost.id)
  }
  const amt = fee(lost.id).unconfirmedAmount
  ok(amt > 0, '样本有可报销金额')
  const bid = lost.biddingId
  const post = (expense: unknown) => call('POST', url, { data: { feeId: lost.id, expense } })
  throws(
    () => post({ ...rExpense('日常报销', bid, amt), reimburseType: 'x' }),
    '非法报销类型',
    '报销类型'
  )
  throws(() => post(rExpense('日常报销', bid, amt, { biddingId: null })), '日常缺项目', '项目名称')
  throws(() => post(rExpense('日常报销', bid, amt, { reimburserId: null })), '缺报销人', '报销人')
  throws(
    () => post(rExpense('日常报销', bid, amt, { items: [rItem({ amount: amt, content: '' })] })),
    '日常明细缺报销内容',
    '报销内容'
  )
  throws(
    () => post(rExpense('日常报销', bid, amt, { items: [rItem({ amount: amt, billCount: 0 })] })),
    '单据张数为0',
    '单据张数'
  )
  throws(
    () => post(rExpense('日常报销', bid, amt, { items: [rItem({ amount: amt - 1 })] })),
    '明细合计≠冲销金额',
    '须等于冲销金额'
  )
  throws(
    () => post(rExpense('日常报销', bid, amt + 1, { items: [rItem({ amount: amt + 1 })] })),
    '冲销超过可冲销',
    '可冲销金额'
  )
  throws(
    () =>
      post(
        rExpense('日常报销', bid, amt, {
          items: [
            rItem({ amount: amt, isLongAmortize: true, amortizeStart: '2026-10', amortizeEnd: '' })
          ]
        })
      ),
    '长期摊销缺结束月份',
    '摊销结束月份'
  )
  throws(
    () =>
      post(
        rExpense('日常报销', bid, amt, {
          items: [
            rItem({
              amount: amt,
              isLongAmortize: true,
              amortizeStart: '2026-10',
              amortizeEnd: '2026-09'
            })
          ]
        })
      ),
    '摊销结束早于开始',
    '不能早于'
  )
  throws(() => post(rExpense('公摊报销', bid, amt, { subject: '' })), '公摊缺预算科目', '预算科目')
  throws(
    () =>
      post(rExpense('公摊报销', bid, amt, { items: [rItem({ amount: amt, biddingId: null })] })),
    '公摊明细缺项目',
    '项目名称'
  )
  throws(
    () =>
      post(
        rExpense('公摊报销', bid, amt, {
          items: [rItem({ amount: amt, biddingId: bid, netAmount: amt + 1 })]
        })
      ),
    '不含税超过含税',
    '不含税'
  )
  // 草稿：存而不校验、不占额度，按报销类型区分，提交后清掉
  const draftUrl = '/admin/crm/bidding/fee/convert/reimburse/draft'
  call('POST', draftUrl, {
    data: {
      feeId: lost.id,
      expense: rExpense('公摊报销', bid, amt, { content: '草稿内容', subject: '' })
    }
  })
  eq(
    call('GET', draftUrl, { params: { feeId: lost.id, reimburseType: '公摊报销' } })?.content,
    '草稿内容',
    '草稿回读'
  )
  eq(
    call('GET', draftUrl, { params: { feeId: lost.id, reimburseType: '日常报销' } }),
    null,
    '草稿按类型隔离'
  )
  eq(fee(lost.id).confirmingAmount, 0, '草稿不占额度')
  // 公摊两条明细（一条导入带不含税值、一条长期摊销），合计 = 冲销金额
  const half = Math.round((amt / 2) * 100) / 100
  post(
    rExpense('公摊报销', bid, amt, {
      items: [
        rItem({ amount: half, biddingId: bid, netAmount: half, shareDeptId: 1, feeYear: '2019' }),
        rItem({
          amount: Math.round((amt - half) * 100) / 100,
          biddingId: bid,
          isLongAmortize: true,
          amortizeStart: '2026-10',
          amortizeEnd: '2027-09'
        })
      ]
    })
  )
  eq(fee(lost.id).confirmingAmount, amt, '提交后冲销金额进确认流程中')
  eq(
    call('GET', draftUrl, { params: { feeId: lost.id, reimburseType: '公摊报销' } }),
    null,
    '提交后清草稿'
  )
  const conv = (call('GET', `/admin/crm/bidding/fee/convert/list/${lost.id}`) as any[]).find(
    (c) => c.kind === 'reimburse'
  )
  eq(conv?.expense?.items?.length, 2, '报销记录保留明细')
  eq(conv?.expense?.items?.[1]?.amortizeEnd, '2027-09', '摊销月份落库')
  eq(conv?.expense?.items?.[0]?.subject, '', '公摊明细不存科目（基本信息填一次）')
  handle(lost.id, '经营费用报销', '通过')
  const f = fee(lost.id)
  eq(f.transferredAmount, amt, '报销计入已转')
  eq(f.transferFeeType, '经营费用（公摊报销）', '报销转费用类型')
  eq(f.unconfirmedAmount, 0, '报销冲减未确认')
}

function partTerminate() {
  const url = '/admin/crm/bidding/fee/convert/terminate'
  throws(
    () => call('POST', url, { data: { feeId: 10, reason: 'x' } }),
    '出款成功不可终止',
    '已付出'
  )
  const draft = call('GET', '/admin/crm/bidding/fee/list', {
    params: { page: 1, pageSize: 999 }
  }).list.find((x: any) => x.applyStatus === '未提交' && x.voidStatus !== '已作废')
  if (draft)
    throws(
      () => call('POST', url, { data: { feeId: draft.id, reason: 'x' } }),
      '草稿不可终止',
      '审批通过'
    )
  // 费用21 已在还款段置为出款成功，终止改用一条未动过的费用（审批通过 / 财务出款中）
  const t = call('GET', '/admin/crm/bidding/fee/list', {
    params: { page: 1, pageSize: 999 }
  }).list.find(
    (x: any) =>
      x.applyStatus === '审批通过' &&
      x.payoutStatus === '财务出款中' &&
      x.voidStatus !== '已作废' &&
      !(call('GET', `/admin/crm/bidding/detail/${x.biddingId}`) as any)?.voided &&
      !x.sourceFeeId &&
      !(Number(x.confirmingAmount) > 0) &&
      !(Number(x.repaidAmount) > 0) &&
      !(Number(x.transferredAmount) > 0)
  )
  ok(!!t, '存在可终止的投标保证金样本')
  if (!t) return
  throws(() => call('POST', url, { data: { feeId: t.id, reason: '' } }), '缺终止原因', '终止原因')
  throws(
    () => call('POST', url, { data: { feeId: 21, reason: 'x' } }),
    '出款成功的费用21不可终止',
    '已付出'
  )
  call('POST', url, { data: { feeId: t.id, reason: '招标取消，款项未付' } })
  throws(
    () =>
      call('POST', '/admin/crm/bidding/fee/repay/add', {
        data: { feeId: t.id, amount: 1 }
      }),
    '终止审批中不可还款',
    '终止支付审批中'
  )
  handle(t.id, '终止支付', '通过')
  const f = fee(t.id)
  eq(f.payoutStatus, '已终止', '终止后出款状态')
  eq(f.unconfirmedAmount, 0, '终止后未确认清零')
  throws(
    () =>
      call('POST', '/admin/crm/bidding/fee/convert/fee', {
        data: {
          feeId: t.id,
          target: '履约保证金',
          bills: [{ amount: 1, expectedRefundDate: '2099-01-01' }]
        }
      }),
    '已终止不可转化',
    '已终止'
  )
  ok(
    flows(t.id).some((x) => x.category === '终止支付' && x.status === '审批通过'),
    '终止支付审批流'
  )
}

async function main() {
  reg = await boot()
  feeMock = await import('@/mock/biddingFee')
  const parts: [string, () => void][] = [
    ['还款', partRepay],
    ['拆分种子', partSplitSeed],
    ['转化', partConvert],
    ['报销', partReimburse],
    ['终止', partTerminate]
  ]
  for (const [name, fn] of parts) {
    try {
      fn()
    } catch (e: any) {
      failures.push(`[${name}段崩溃] ${e?.message || e}`)
    }
  }
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  const empty = asserted < 70
  if (empty) out(`[空跑警告] 断言数 ${asserted} < 70，本次结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length || empty ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
