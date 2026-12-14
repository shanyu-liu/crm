// 投标费用新字段探针（2026-10-16 字段表：列表 25 列 + 是否作废）
//
// 被测对象（mock @ts-nocheck，静态检查零感知）：
//   1) 种子：每条费用都带齐新字段；费用类型已迁到 招标文件费/招标代理费，无旧名残留
//   2) 状态：申请/出款状态都在枚举内；审批通过才有审核通过时间
//   3) 筛选：applyStatus / payoutStatus 精确匹配且非空跑
//   4) 新增：系统维护字段落默认值，表单字段原样落库
//   5) 列表编排：FEE_LIST 每个 dictCode 在接口返回行上都是真实键（防编排僵尸列）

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
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
const feeList = (params: any = {}) =>
  (
    call('GET', '/admin/crm/bidding/fee/list', {
      params: { page: 1, pageSize: 999, ...params }
    }) as any
  ).list as any[]

/** 还款入参：直接填金额（与往来款无关联），提交即待审核 */
function repayData(data: any) {
  return { feeId: data.feeId, amount: data.amount, remark: data.remark || '探针还款' }
}

const NEW_KEYS = [
  'projectCategory',
  'businessSegment',
  'businessType',
  'industryLine',
  'applyDeptName',
  'payerUnit',
  'expectedRefundDate',
  'payeeAccount',
  'applyStatus',
  'payoutStatus',
  'approveTime',
  'transferFeeType',
  'transferredAmount',
  'lastTransferTime',
  'repaidAmount',
  'lastRepayTime',
  'unconfirmedAmount',
  'confirmingAmount',
  'applyDeptId',
  'payoutDate',
  'accounts',
  'remark',
  'attachments'
]

/** 相对今天偏移 n 天的本地日期 YYYY-MM-DD（日期下限断言不随运行日期失效） */
function dayOffset(n: number) {
  const d = new Date()
  d.setDate(d.getDate() + n)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * 履约保证金提交样本：找一个有投标单位/行业线、且有「已签订 + 客户与项目一致」合同的项目
 * （履约保证金提交须关联这样的合同，2026-11 方案 四/投标费用 1）
 */
function bondTarget(): { bidding: any; contract: any } | null {
  const biddings = (
    call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 999 } }) as any
  ).list as any[]
  for (const b of biddings) {
    if (!b.bidderUnit || !b.industryLine || b.voided) continue
    const cs = (
      call('GET', '/admin/crm/contract/list', {
        params: { biddingId: b.id, page: 1, pageSize: 999 }
      }) as any
    ).list as any[]
    const c = cs.find(
      (x) =>
        ['审批通过', '扫描件已归档'].includes(x.status) &&
        Number(x.customerId) === Number(b.customerId)
    )
    if (c) return { bidding: b, contract: c }
  }
  return null
}

const sumAcc = (r: any) =>
  Math.round((r.accounts || []).reduce((s: number, a: any) => s + a.amount * 100, 0)) / 100

let api: any
/** mock 模块：探针专用置位函数（出款成功无端点可达） */
let feeMock: any
function probeSeed() {
  const rows = feeList()
  const biddingById = new Map(
    (
      (call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 999 } }) as any)
        .list as any[]
    ).map((b) => [b.id, b])
  )
  let segHits = 0
  rows.forEach((r) => {
    if (biddingById.get(r.biddingId)?.ownerDeptName) segHits++
  })
  ok(segHits > 10, `有投标负责人部门的费用样本应 >10，实际 ${segHits}`)
  ok(rows.length >= 40, `种子条数应≥40，实际 ${rows.length}`)
  rows.forEach((r) => {
    NEW_KEYS.forEach((k) => ok(k in r, `费用#${r.id} 缺字段 ${k}`))
    ok(api.FEE_TYPE_OPTIONS.includes(r.feeType), `费用#${r.id} 费用类型不在枚举：${r.feeType}`)
    ok(api.FEE_APPLY_STATUS_OPTIONS.includes(r.applyStatus), `费用#${r.id} 申请状态越界`)
    ok(api.FEE_PAYOUT_STATUS_OPTIONS.includes(r.payoutStatus), `费用#${r.id} 出款状态越界`)
    eq(!!r.approveTime, r.applyStatus === '审批通过', `费用#${r.id} 审核通过时间与状态一致`)
    eq(sumAcc(r), Number(r.amount), `费用#${r.id} 申请金额=账号金额合计`)
    ok(
      r.accounts.every((a: any) => api.FEE_PAYEE_TYPE_OPTIONS.includes(a.payeeType)),
      `费用#${r.id} 收款对象越界`
    )
    // 投标负责人部门：按关联项目实时反查
    const bd = biddingById.get(r.biddingId)
    if (bd)
      eq(r.businessSegment, bd.ownerDeptName || '', `费用#${r.id} 投标负责人部门=项目负责人部门`)
    ok(!!r.applyDeptName, `费用#${r.id} 申请部门名称反查为空（applyDeptId=${r.applyDeptId}）`)
    eq(
      r.payeeAccount,
      r.accounts.map((a: any) => a.accountName).join('、'),
      `费用#${r.id} 收款账户=帐户名拼接`
    )
  })
  // 种子状态值都有样本，筛选才有东西可筛；「已驳回」只由转化申请驳回产生（fee-convert 探针覆盖）
  api.FEE_APPLY_STATUS_OPTIONS.filter((s: string) => s !== '已驳回').forEach((s: string) =>
    ok(
      rows.some((r) => r.applyStatus === s),
      `申请状态「${s}」无样本`
    )
  )
  ok(!rows.some((r) => /投标报名费|投标代理费/.test(r.feeType)), '仍有旧费用类型名残留')
  // 演示数据不违反规则（方案 G）：已提交的履约保证金申请都关联本项目已签订、客户一致的合同；
  // 转化拆出的（splitType=拆分生成）不走申请入口，不在此列
  const bonds = rows.filter(
    (r) => r.feeType === '履约保证金' && r.applyStatus !== '未提交' && r.splitType !== '拆分生成'
  )
  ok(bonds.length >= 5, `已提交履约保证金申请样本应 ≥5，实际 ${bonds.length}`)
  bonds.forEach((r) => {
    const projList = (
      call('GET', '/admin/crm/contract/list', {
        params: { biddingId: r.biddingId, page: 1, pageSize: 999 }
      }) as any
    ).list as any[]
    // 关联合同已改为选填（未选归项目首份合同汇总，见 biddingFee.ts assertBondContract）：只校验选了的
    if (r.contractId == null) return
    const c = projList.find((x) => x.id === r.contractId)
    ok(
      !!c &&
        ['审批通过', '扫描件已归档'].includes(c.status) &&
        Number(c.customerId) === Number(biddingById.get(r.biddingId)?.customerId),
      `费用#${r.id} 履约保证金未关联本项目已签订同客户合同（contractId=${r.contractId}）`
    )
  })
  // 合同只属履约保证金
  ok(
    rows.every((r) => r.feeType === '履约保证金' || r.contractId == null),
    '非履约保证金不应带关联合同'
  )
}

function probeFilter() {
  const all = feeList().length
  const hit = feeList({ applyStatus: '审批中' })
  ok(hit.length > 0 && hit.length < all, `申请状态筛选应命中部分记录，实际 ${hit.length}/${all}`)
  ok(
    hit.every((r) => r.applyStatus === '审批中'),
    '申请状态筛选混入他值'
  )
  const hit2 = feeList({ payoutStatus: '出款成功' })
  ok(hit2.length > 0 && hit2.length < all, `出款状态筛选应命中部分记录，实际 ${hit2.length}/${all}`)
  ok(
    hit2.every((r) => r.payoutStatus === '出款成功'),
    '出款状态筛选混入他值'
  )

  // 核心字段筛选：每项都应命中部分记录（非空跑、非全量）且结果全满足条件
  const rows = feeList()
  const partial = (label: string, params: any, pred: (r: any) => boolean) => {
    const got = feeList(params)
    ok(got.length > 0 && got.length < all, `${label}筛选应命中部分记录，实际 ${got.length}/${all}`)
    ok(got.every(pred), `${label}筛选混入不满足条件的记录`)
    // 与按同口径在全量上手算的结果数一致（防漏召回）
    eq(got.length, rows.filter(pred).length, `${label}筛选召回数`)
  }
  const sample = rows.find((r) => r.applyDeptId && r.applicant && r.payeeAccount)
  if (sample) {
    partial(
      '申请部门',
      { applyDeptId: sample.applyDeptId },
      (r) => r.applyDeptId === sample.applyDeptId
    )
    // 发起人按人员档案编号精确匹配（D83），不再按姓名包含匹配
    ok(sample.applicantId != null, '发起人样本应带人员档案编号')
    partial(
      '发起人',
      { applicantId: sample.applicantId },
      (r) => r.applicantId === sample.applicantId
    )
    const acc = String(sample.payeeAccount).split('、')[0].slice(0, 4)
    const accHit = feeList({ payeeAccount: acc })
    ok(
      accHit.length > 0 && accHit.every((r) => String(r.payeeAccount).includes(acc)),
      '收款账户模糊筛选'
    )
  }
  const line = rows.find((r) => r.industryLine)?.industryLine
  if (line) partial('行业线', { industryLine: line }, (r) => r.industryLine === line)
  const unit = rows.find((r) => r.payerUnit)?.payerUnit
  if (unit) {
    const uHit = feeList({ payerUnit: unit })
    ok(uHit.length > 0 && uHit.every((r) => String(r.payerUnit).includes(unit)), '出款单位筛选')
  }
  // 是否作废：种子可能全为正常（作废样本在其他探针里造），故只校验结果口径与召回
  const normal = feeList({ voidStatus: '正常' })
  ok(
    normal.every((r) => (r.voidStatus || '正常') === '正常'),
    '是否作废=正常筛选口径'
  )
  eq(
    normal.length,
    rows.filter((r) => (r.voidStatus || '正常') === '正常').length,
    '是否作废召回数'
  )
  eq(
    feeList({ voidStatus: '已作废' }).length,
    rows.filter((r) => r.voidStatus === '已作废').length,
    '是否作废=已作废召回数'
  )
  // 日期区间：含起止当日；按申请时间取样本当天
  const ymd = (v: string) => {
    const m = String(v || '').match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
    return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''
  }
  const day = ymd(rows.find((r) => r.createTime)?.createTime)
  if (day) {
    const dHit = feeList({ applyStart: day, applyEnd: day })
    ok(dHit.length > 0 && dHit.every((r) => ymd(r.createTime) === day), '申请时间区间含当日')
  }
  const aDay = ymd(rows.find((r) => r.approveTime)?.approveTime)
  if (aDay) {
    const aHit = feeList({ approveStart: aDay, approveEnd: aDay })
    ok(aHit.length > 0 && aHit.every((r) => ymd(r.approveTime) === aDay), '审核通过时间区间')
  }
  const rDay = rows.find((r) => r.expectedRefundDate)?.expectedRefundDate
  if (rDay) {
    const rHit = feeList({ refundStart: rDay })
    ok(
      rHit.length > 0 && rHit.every((r) => r.expectedRefundDate >= rDay),
      '预计回款时间区间（只填起）'
    )
  }
  // 组合筛选取交集
  if (sample) {
    const combo = feeList({ applyDeptId: sample.applyDeptId, feeType: sample.feeType })
    ok(
      combo.every((r) => r.applyDeptId === sample.applyDeptId && r.feeType === sample.feeType),
      '组合筛选取交集'
    )
  }
}

function probeAdd() {
  // 挑未作废项目：作废项目禁止新增费用（assertBiddingEditable），取首条费用的项目可能撞上
  const biddings = (
    call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 500 } }) as any
  ).list as any[]
  // 须有投标单位与行业线，否则提交校验（出款单位/行业线必填）会拦下
  const bidding = biddings.find((b) => !b.voided && b.bidderUnit && b.industryLine)
  ok(!!bidding, '找到未作废且有投标单位/行业线的项目')
  const detail = call('GET', `/admin/crm/bidding/detail/${bidding.id}`) as any
  const acc = (name: string, amount: number) => ({
    accountName: name,
    bankName: '中国银行',
    branchName: '中国银行北京分行营业部',
    accountNo: '6222000011112222',
    amount,
    payeeType: '企业'
  })
  const add = (data: any) => call('POST', '/admin/crm/bidding/fee/add', { data }) as any
  const base = {
    biddingId: bidding.id,
    feeType: '投标保证金',
    payoutDate: dayOffset(1),
    expectedRefundDate: dayOffset(30),
    applyDeptId: 22,
    accounts: [acc('甲公司', 100.1), acc('乙公司', 0.2)]
  }

  // 提交：金额按账号合计重算，前端传的 amount/状态/派生值一律不落库
  const created = add({
    ...base,
    amount: 999,
    payerUnit: '伪造出款单位',
    applyStatus: '审批通过',
    unconfirmedAmount: 999,
    submit: true
  })
  eq(created.amount, 100.3, '申请金额=账号合计（浮点按分取整）')
  eq(created.payeeAccount, '甲公司、乙公司', '收款账户=帐户名拼接')
  eq(created.applyDeptName, '市场部', '申请部门名称按 id 反查')
  eq(created.payerUnit, bidding.bidderUnit, '出款单位取项目投标单位')
  eq(created.industryLine, bidding.industryLine, '行业线取项目行业线')
  eq(created.businessSegment, detail.ownerDeptName || '', '投标负责人部门取项目负责人部门')
  eq(created.biddingName, bidding.name, '项目名称取项目档案')
  eq(created.applyStatus, '已提交', '提交后申请状态=已提交')
  eq(created.payoutStatus, '业务单审核中', '提交后出款状态=业务单审核中')
  eq(created.unconfirmedAmount, 100.3, '未确认金额按申请金额，不受前端回传影响')
  eq(created.confirmingAmount, 100.3, '提交未审批通过：整笔在确认流程中')
  eq(add({ ...base }).confirmingAmount, 0, '草稿确认流程中金额为 0')
  ok(
    feeList().some((r) => r.id === created.id),
    '新增后列表可读回'
  )

  // 提交必填拦截
  const rejects = (data: any, label: string) => {
    asserted++
    try {
      add({ ...base, ...data, submit: true })
      failures.push(`${label}｜应拒绝却成功`)
    } catch {
      passed++
    }
  }
  rejects({ feeType: '' }, '提交缺费用类型')
  rejects({ payoutDate: '' }, '提交缺出款时间')
  rejects({ accounts: [] }, '提交无账号')
  rejects({ accounts: [{ ...acc('丙', 10), payeeType: '' }] }, '提交缺收款对象')
  rejects({ accounts: [{ ...acc('丙', 10), payeeType: '供应商' }] }, '收款对象只允许个人/企业')
  rejects({ accounts: [acc('丙', 0)] }, '提交金额为 0')
  rejects({ payoutDate: dayOffset(-1) }, '出款时间早于今天')
  const today = add({ ...base, payoutDate: dayOffset(0), submit: true })
  eq(today.payoutDate, dayOffset(0), '出款时间可选当日')

  // 账号扩展列：是否基本户默认「是」，打款备注落库
  eq(created.accounts[0].isBasicAccount, '是', '是否基本户缺省为是')
  const extAcc = add({
    ...base,
    accounts: [{ ...acc('己', 5), isBasicAccount: '否', payRemark: '投标保证金款' }],
    submit: true
  })
  eq(extAcc.accounts[0].isBasicAccount, '否', '是否基本户可选否')
  eq(extAcc.accounts[0].payRemark, '投标保证金款', '打款备注落库')

  // 招标代理费：承诺提供发票时间必填、当日及以后，提交后给发起人派提醒待办
  const agency = { ...base, feeType: '招标代理费' }
  rejects({ ...agency }, '招标代理费缺承诺开票时间')
  rejects({ ...agency, promisedInvoiceDate: dayOffset(-1) }, '承诺开票时间早于今天')
  const reminders = () => call('GET', '/admin/crm/reminder/list', { params: {} }) as any[]
  const before = reminders().length
  const ag = add({ ...agency, promisedInvoiceDate: dayOffset(10), submit: true })
  eq(ag.promisedInvoiceDate, dayOffset(10), '承诺开票时间落库')
  const hit = reminders().filter(
    (r) => r.sourceType === 'biddingFeeInvoice' && r.sourceId === ag.id
  )
  eq(hit.length, 1, '招标代理费提交派发一条提醒待办')
  eq(hit[0]?.deadline, `${dayOffset(10)} 18:00`, '待办截止=承诺日 18:00')
  eq(hit[0]?.type, '费用处理', '待办类型=费用处理')
  eq(reminders().length, before + 1, '只新增一条待办')
  // 草稿不派待办；草稿再提交才派
  const agDraft = add({ ...agency, promisedInvoiceDate: dayOffset(3) })
  eq(
    reminders().filter((r) => r.sourceType === 'biddingFeeInvoice' && r.sourceId === agDraft.id)
      .length,
    0,
    '草稿不派待办'
  )
  call('PUT', '/admin/crm/bidding/fee/update', { data: { id: agDraft.id, submit: true } })
  eq(
    reminders().filter((r) => r.sourceType === 'biddingFeeInvoice' && r.sourceId === agDraft.id)
      .length,
    1,
    '草稿提交后派待办'
  )
  // 非招标代理费不带承诺开票时间、不派待办
  const nonAgency = add({ ...base, promisedInvoiceDate: dayOffset(5), submit: true })
  eq(nonAgency.promisedInvoiceDate, null, '非招标代理费清空承诺开票时间')
  const blank = {
    accountName: '',
    bankName: '',
    branchName: '',
    accountNo: '',
    amount: 0,
    payeeType: ''
  }
  rejects({ accounts: [blank] }, '提交只有一行空白账号（不算一条）')
  rejects({ accounts: [{ ...acc('丙', 10), accountNo: '' }] }, '提交缺银行账号')
  rejects({ accounts: [{ ...acc('', 10) }] }, '提交缺帐户')
  // 有效账号 + 空白行：空白行不影响提交
  const withBlank = add({ ...base, accounts: [acc('戊', 8), blank], submit: true })
  eq(withBlank.applyStatus, '已提交', '有效账号+空白行可提交')
  eq(withBlank.amount, 8, '空白行不影响金额')

  // 保存：不校验必填，落未提交草稿
  const draft = add({ biddingId: bidding.id, accounts: [] })
  eq(draft.applyStatus, '未提交', '保存后申请状态=未提交')
  eq(draft.payoutStatus, '业务单填写中', '保存后出款状态=业务单填写中')
  eq(draft.amount, 0, '空账号草稿金额为 0')

  // 草稿修改：金额重算、未回传键不被清空
  const upd = (data: any) => call('PUT', '/admin/crm/bidding/fee/update', { data })
  upd({ id: draft.id, ...base, accounts: [acc('丁', 50)] })
  const after = feeList().find((r) => r.id === draft.id)
  eq(after.applyStatus, '未提交', '草稿修改保存仍未提交')
  eq(after.amount, 50, '编辑后金额重算')
  upd({ id: draft.id, remark: '只改备注' })
  const after2 = feeList().find((r) => r.id === draft.id)
  eq(after2.remark, '只改备注', '局部更新落备注')
  eq(after2.feeType, '投标保证金', '局部更新未回传的费用类型保留')
  eq(after2.amount, 50, '局部更新未回传账号时金额保留')

  // 列表行「提交」：只传 id + submit，按已保存内容校验
  upd({ id: draft.id, submit: true })
  const after3 = feeList().find((r) => r.id === draft.id)
  eq(after3.applyStatus, '已提交', '列表行提交后=已提交')
  eq(after3.payoutStatus, '业务单审核中', '列表行提交后出款状态')
  eq(after3.amount, 50, '列表行提交不改金额')

  // 提交后表单锁定：再修改/再提交都拒绝
  const locked = (data: any, label: string) => {
    asserted++
    try {
      upd(data)
      failures.push(`${label}｜应拒绝却成功`)
    } catch {
      passed++
    }
  }
  // 延期申请：保证金类提交后仍可申请（不受表单锁定），非保证金类拒绝
  // 履约保证金延期新增交付/市场抄送人必填（FEE_EXTENSION_CC_ROLES），默认各填在职的超级管理员
  const ccRecipients = { delivery: [1], market: [1] }
  const ext = (feeId: number, extra: any = {}) =>
    call('POST', '/admin/crm/bidding/fee/extension/add', {
      data: { feeId, newDueDate: dayOffset(60), reason: '探针延期', ccRecipients, ...extra }
    })
  const extList = (id: number) =>
    call('GET', `/admin/crm/bidding/fee/extension/list/${id}`) as any[]
  const review = (id: number, pass: boolean, comment = '') =>
    call('POST', '/admin/crm/bidding/fee/extension/review', { data: { id, pass, comment } })
  const refuse = (fn: () => unknown, label: string) => {
    asserted++
    try {
      fn()
      failures.push(`${label}｜应拒绝却成功`)
    } catch {
      passed++
    }
  }
  // 延期前提：审批通过 + 出款成功；已提交未出款拒绝，置为出款成功后再测
  refuse(() => ext(draft.id), '未审批通过/未出款成功不可延期')
  feeMock.markFeePaidOutForProbe(draft.id)
  // 预计回款时间 = 30 天后；延期须晚于它、最长 6 个月
  eq(
    feeList().find((r) => r.id === draft.id).expectedRefundDate,
    dayOffset(30),
    '保证金落预计回款时间'
  )
  refuse(() => ext(draft.id, { newDueDate: dayOffset(30) }), '延期日期不晚于原预计回款时间')
  refuse(() => ext(draft.id, { newDueDate: dayOffset(30 + 200) }), '延期超过 6 个月')
  refuse(() => ext(draft.id, { reason: '' }), '延期缺原因')
  const e1 = ext(draft.id) as any
  eq(e1.status, '待审核', '延期提交后待审核')
  eq(e1.oldDueDate, dayOffset(30), '延期记录原预计回款时间快照')
  eq(
    feeList().find((r) => r.id === draft.id).expectedRefundDate,
    dayOffset(30),
    '审批前不改预计回款时间'
  )
  ok(
    extList(draft.id).some((e) => e.id === e1.id),
    '出款成功的保证金费用可申请延期'
  )
  refuse(() => ext(draft.id, { newDueDate: dayOffset(61) }), '审批中不可重复申请')
  refuse(() => review(e1.id, false), '驳回须填意见')
  review(e1.id, true, '同意')
  eq(
    feeList().find((r) => r.id === draft.id).expectedRefundDate,
    dayOffset(60),
    '通过后预计回款时间更新'
  )
  const rh = reminders().filter(
    (r) => r.sourceType === 'biddingFeeRefund' && r.sourceId === draft.id && r.status === 1
  )
  eq(rh.length, 1, '通过后派一条回款提醒待办')
  eq(rh[0]?.deadline, `${dayOffset(60)} 23:59`, '回款待办截止=新日期当日 23:59')
  refuse(() => review(e1.id, true), '已审批不可重复审批')
  // 再次延期：起点变为新日期；旧待办关闭、新待办派发
  const e2 = ext(draft.id, { newDueDate: dayOffset(90) }) as any
  review(e2.id, true)
  const rh2 = reminders().filter(
    (r) => r.sourceType === 'biddingFeeRefund' && r.sourceId === draft.id && r.status === 1
  )
  eq(rh2.length, 1, '再次延期只保留一条待处理回款待办')
  eq(rh2[0]?.deadline, `${dayOffset(90)} 23:59`, '待办截止随最新延期')
  // 驳回不改日期
  const e3 = ext(draft.id, { newDueDate: dayOffset(100) }) as any
  review(e3.id, false, '不同意')
  eq(
    feeList().find((r) => r.id === draft.id).expectedRefundDate,
    dayOffset(90),
    '驳回不改预计回款时间'
  )

  // 审批记录接入：费用申请 + 各次延期，按类别排；延期在费用详情只读，只能经工作台审批中心处理
  const flows = (id: number) =>
    call('GET', '/admin/sys/approval-flow/list', {
      params: { entityType: 'biddingFee', entityId: id }
    }) as any[]
  const fl = flows(draft.id)
  eq(fl[0]?.category, '投标费用申请', '审批记录首条为费用申请')
  ok(!!fl[0]?.initiateTime, '费用申请审批记录有提交时间')
  eq(fl.filter((f) => f.category === '费用延期').length, 3, '三次延期各一条审批记录')
  ok(
    fl.filter((f) => f.category === '费用延期').every((f) => !f.handleable),
    '已审批延期不可再处理'
  )
  const e4 = ext(draft.id, { newDueDate: dayOffset(120) }) as any
  // 按新增的那条取待审核延期，不依赖 handleable（详情侧已一律置为只读）
  const seenFlowIds = new Set(fl.map((f) => f.id))
  const pendingFlow = flows(draft.id).find(
    (f) => f.category === '费用延期' && !seenFlowIds.has(f.id)
  )
  ok(!!pendingFlow, '新延期在审批记录里有对应条目')
  // 取不到就尽早失败：否则后续只读断言与 refuse 会因 undefined / TypeError 被误判通过
  if (!pendingFlow) throw new Error('未找到新增延期审批记录')
  ok(!pendingFlow.handleable, '待审核延期在费用详情审批记录里只读')
  eq(
    pendingFlow?.subject,
    `预计回款时间 ${dayOffset(90)} → ${dayOffset(120)}`,
    '审批记录展示原→新日期'
  )
  // 通用就地审批入口拒绝延期号段；改由工作台审批中心处理
  refuse(
    () =>
      call('POST', '/admin/sys/approval-flow/handle', {
        data: { id: pendingFlow.id, result: '通过', comment: '详情就地通过', operatorId: 1 }
      }),
    '费用详情不可就地审批延期'
  )
  call('POST', '/admin/crm/approval-center/handle', {
    data: {
      sourceType: 'biddingFee',
      sourceId: pendingFlow.id,
      action: 'approve',
      comment: '审批中心通过',
      operatorId: 1
    }
  })
  eq(extList(draft.id).find((e) => e.id === e4.id)?.status, '已通过', '审批中心处理回写延期申请')
  eq(
    feeList().find((r) => r.id === draft.id).expectedRefundDate,
    dayOffset(120),
    '审批记录通过后改预计回款时间'
  )
  eq(
    flows(draft.id).find((f) => f.id === pendingFlow.id)?.status,
    '审批通过',
    '审批记录状态随之通过'
  )
  // 草稿没有费用申请审批记录
  eq(flows(add({ biddingId: bidding.id, accounts: [] }).id).length, 0, '未提交草稿无审批记录')
  // 详情接口与列表同口径
  const dt = call('GET', `/admin/crm/bidding/fee/detail/${draft.id}`) as any
  eq(dt.code, draft.code, '详情接口返回费用')
  eq(dt.voidStatus, '正常', '详情带作废派生状态')

  // 履约保证金申请：关联合同选填；选了须为本项目已签订、客户一致的合同
  const bt = bondTarget()
  ok(!!bt, '应有带已签订同客户合同的项目（履约保证金样本）')
  if (!bt) return
  const bondBase = { ...base, biddingId: bt.bidding.id, feeType: '履约保证金' }
  const noContract = add({ ...bondBase, submit: true })
  eq(noContract.applyStatus, '已提交', '履约保证金未关联合同可提交（合同选填）')
  eq(noContract.contractId, null, '未选合同不落关联合同')
  rejects({ ...bondBase, contractId: 999999 }, '履约保证金关联非本项目合同')
  const otherContracts = (
    call('GET', '/admin/crm/contract/list', {
      params: { biddingId: bt.bidding.id, page: 1, pageSize: 999 }
    }) as any
  ).list as any[]
  const unsigned = otherContracts.find((c) => !['审批通过', '扫描件已归档'].includes(c.status))
  if (unsigned) rejects({ ...bondBase, contractId: unsigned.id }, '履约保证金关联未签订合同')
  // 草稿不校验关联合同（允许分次填写）
  eq(add({ ...bondBase }).applyStatus, '未提交', '履约保证金草稿可不选合同')
  // 项目类别 / 业务类型：申请时从关联项目带出
  eq(created.projectCategory, bidding.projectType || '', '项目类别取关联项目的项目类型')
  // 业务类型取来源商机的项目类型（1 支撑型 / 2 紧密型），无来源商机为空
  const oppTypes: number[] = bidding.opportunityId
    ? (call('GET', `/admin/crm/opportunity/detail/${bidding.opportunityId}`) as any)
        ?.businessTypes || []
    : []
  const BT: Record<number, string> = { 1: '服务外包（支撑型）', 2: '业务分包（紧密型）' }
  eq(
    created.businessType,
    oppTypes
      .map((t) => BT[Number(t)])
      .filter(Boolean)
      .join('、'),
    '业务类型取来源商机项目类型'
  )
  ok(
    feeList().some((r) => r.id === created.id && r.businessType === created.businessType),
    '业务类型落库可读回'
  )

  // 履约保证金延期：须关联本项目合同，或写原因 + 附件
  const perf = add({ ...bondBase, contractId: bt.contract.id, submit: true })
  eq(perf.contractId, bt.contract.id, '履约保证金关联合同落库')
  feeMock.markFeePaidOutForProbe(perf.id)
  refuse(() => ext(perf.id), '履约保证金未关联合同且无原因')
  refuse(() => ext(perf.id, { noContractReason: '合同未签' }), '履约保证金无合同缺附件')
  refuse(() => ext(perf.id, { contractId: 999999 }), '履约保证金关联非本项目合同')
  refuse(
    () =>
      ext(perf.id, {
        noContractReason: '合同未签',
        attachments: [{ name: '说明.pdf', size: 1 }],
        ccRecipients: { market: [1] }
      }),
    '履约保证金延期缺交付抄送人'
  )
  const perfExt = ext(perf.id, {
    noContractReason: '合同未签',
    attachments: [{ name: '说明.pdf', size: 1 }]
  }) as any
  eq(perfExt.noContractReason, '合同未签', '无合同原因落库')
  review(perfExt.id, false, '退回')
  const projContracts = (
    call('GET', '/admin/crm/contract/list', {
      params: { biddingId: bt.bidding.id, page: 1, pageSize: 999 }
    }) as any
  ).list as any[]
  ok(
    projContracts.every((c) => Number(c.biddingId) === Number(bt.bidding.id)),
    '合同列表按项目筛选'
  )
  if (projContracts[0]) {
    const withC = ext(perf.id, { contractId: projContracts[0].id }) as any
    eq(withC.contractId, projContracts[0].id, '关联合同落库')
    eq(withC.noContractReason, '', '关联合同时不存原因')
  }
  // 保证金缺预计回款时间 / 早于今天：提交拦截
  rejects({ expectedRefundDate: '' }, '保证金缺预计回款时间')
  rejects({ expectedRefundDate: dayOffset(-1) }, '预计回款时间早于今天')
  eq(
    add({ ...base, feeType: '招标文件费', submit: true }).expectedRefundDate,
    null,
    '非保证金清空预计回款时间'
  )
  const nonBond = add({ ...base, feeType: '招标文件费', submit: true })
  locked({ id: nonBond.id, remark: 'x' }, '非保证金已提交不可修改')
  asserted++
  try {
    ext(nonBond.id)
    failures.push('非保证金类延期｜应拒绝却成功')
  } catch {
    passed++
  }
  locked({ id: draft.id, remark: '提交后再改' }, '已提交不可修改')
  locked({ id: draft.id, submit: true }, '已提交不可重复提交')
  eq(feeList().find((r) => r.id === draft.id).remark, '只改备注', '被拒的修改未落库')

  // 列表行直接提交一条缺项草稿：按已保存内容拦截
  const thin = add({ biddingId: bidding.id, accounts: [] })
  locked({ id: thin.id, submit: true }, '缺项草稿行提交被拒')
  eq(feeList().find((r) => r.id === thin.id).applyStatus, '未提交', '被拒提交不改状态')
}

async function probeColumns() {
  const { mockFieldPlacements } = await import('@/mock/dict/fieldPlacements')
  const { mockDictDefinitions } = await import('@/mock/dictionary')
  const { dataKeyOf, resolvePlacementDefinition } = await import('@/mock/dict/resolveDefinition')
  const cols = (mockFieldPlacements as any[]).filter(
    (p) => p.subPage === 'bidding_fee' && p.subModule === 'fee_list_column'
  )
  eq(cols.length, 27, '费用列表列数（24 + 是否作废 + 拆分类型 + 关联费用ID）')
  const row = feeList()[0]
  // 行按数据键存值：编码与属性名由 dataKey 解耦，按数据键判断
  cols.forEach((c) => {
    const key = dataKeyOf(resolvePlacementDefinition(c, mockDictDefinitions), c)
    ok(key in row, `列 ${c.columnLabel}(${c.dictCode}) 的数据键 ${key} 不是行数据键`)
  })
  const orders = cols.map((c) => c.orderNum)
  eq(new Set(orders).size, orders.length, '列 orderNum 不重复')
  // 是否作废紧跟出款状态，拆分类型 / 关联费用ID 随后（用户要求）
  const seq = [...cols].sort((a, b) => a.orderNum - b.orderNum).map((c) => c.dictCode)
  const at = seq.indexOf('payoutStatus')
  eq(
    seq.slice(at, at + 4).join(','),
    'payoutStatus,voidStatus,splitType,relatedFeeCodes',
    '是否作废紧跟出款状态、拆分列随后'
  )
}

/** 投标还款申请：四种费用都可申请；金额进确认流程中，审批通过才计入还款、冲减未确认 */
function probeRepay() {
  const feeList = () =>
    (call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 500 } }) as any)
      .list as any[]
  const byId = (id: number) => feeList().find((f) => f.id === id)
  const repay = (data: any) =>
    call('POST', '/admin/crm/bidding/fee/repay/add', { data: repayData(data) }) as any
  const flows = (id: number) =>
    call('GET', '/admin/sys/approval-flow/list', {
      params: { entityType: 'biddingFee', entityId: id }
    }) as any[]
  const handle = (id: number, result: string, comment = '') =>
    call('POST', '/admin/sys/approval-flow/handle', {
      data: { id, result, comment, operatorId: 1 }
    })
  const refuse = (fn: () => unknown, label: string) => {
    asserted++
    try {
      fn()
      failures.push(`${label}｜应拒绝却成功`)
    } catch {
      passed++
    }
  }
  // 种子口径：已提交/审批中 → 整笔在确认流程中；审批通过 → 流程中为 0、未确认=申请金额；草稿全 0
  // 只看未拆分费用：拆分双方按转化口径（拆出的审批中记 0、源费用部分已转/在途），fee-convert 探针覆盖
  const seeds = feeList().filter((x) => x.splitType === '未拆分')
  ok(seeds.length >= 30, '未拆分费用样本充足（防过滤后空跑）')
  ok(
    seeds
      .filter((x) => ['已提交', '审批中'].includes(x.applyStatus))
      .every((x) => x.confirmingAmount === x.amount && x.unconfirmedAmount === x.amount),
    '未审批通过的费用金额全在确认流程中'
  )
  ok(
    seeds
      .filter((x) => x.applyStatus === '审批通过' && !x.repaidAmount)
      .every((x) => x.confirmingAmount === 0 && x.unconfirmedAmount === x.amount),
    '审批通过的费用确认流程中为 0'
  )
  ok(
    seeds
      .filter((x) => x.applyStatus === '未提交')
      .every((x) => x.confirmingAmount === 0 && x.unconfirmedAmount === 0),
    '草稿金额为 0'
  )
  // 已提交未审批通过的费用不可申请还款（金额全在流程中）
  const pendingFee = seeds.find(
    (x) => x.applyStatus === '已提交' && x.amount > 0 && x.voidStatus === '正常'
  )
  // 作废项目下的费用一律不可写（服务端 assertBiddingEditable），样本须避开
  const projectAlive = (id: number) =>
    !(call('GET', `/admin/crm/bidding/detail/${id}`) as any)?.voided
  if (pendingFee && projectAlive(pendingFee.biddingId)) {
    refuse(() => repay({ feeId: pendingFee.id, amount: 1 }), '未审批通过的费用不可还款')
  }
  // 审批通过但未出款成功（财务出款中）：不可还款
  const notPaid = feeList().find(
    (x) =>
      x.applyStatus === '审批通过' &&
      x.payoutStatus === '财务出款中' &&
      x.unconfirmedAmount - x.confirmingAmount > 0 &&
      x.voidStatus === '正常' &&
      projectAlive(x.biddingId)
  )
  ok(!!notPaid, '存在审批通过未出款成功的样本')
  if (notPaid) refuse(() => repay({ feeId: notPaid.id, amount: 1 }), '未出款成功的费用不可还款')
  const types = ['招标文件费', '投标保证金', '招标代理费', '履约保证金']
  types.forEach((t) => {
    const f = feeList().find(
      (x) =>
        x.feeType === t &&
        x.unconfirmedAmount - x.confirmingAmount > 0 &&
        x.payoutStatus === '出款成功' &&
        x.voidStatus === '正常' &&
        projectAlive(x.biddingId)
    )
    ok(!!f, `${t}：应有可还款样本`)
    if (!f) return
    const u0 = f.unconfirmedAmount
    const r0 = f.repaidAmount || 0
    refuse(() => repay({ feeId: f.id, amount: 0 }), `${t}：还款金额为 0 拒绝`)
    refuse(() => repay({ feeId: f.id, amount: u0 + 1 }), `${t}：超过未确认金额拒绝`)
    const part = Math.round(u0 * 0.4 * 100) / 100
    const r1 = repay({ feeId: f.id, amount: part, remark: '探针还款' })
    eq(r1.status, '待审核', `${t}：还款申请待审核`)
    eq(byId(f.id).confirmingAmount, part, `${t}：提交后计入确认流程中`)
    eq(byId(f.id).unconfirmedAmount, u0, `${t}：审批前未确认金额不变`)
    // 在途金额不能重复申请
    refuse(() => repay({ feeId: f.id, amount: u0 - part + 0.01 }), `${t}：超过可还款（扣在途）拒绝`)
    const flow = flows(f.id).find((x) => x.category === '费用还款' && x.handleable)
    ok(!!flow, `${t}：审批记录有可处理的费用还款`)
    refuse(() => handle(flow.id, '驳回'), `${t}：驳回须填意见`)
    handle(flow.id, '通过', '同意')
    const after = byId(f.id)
    eq(after.repaidAmount, Math.round((r0 + part) * 100) / 100, `${t}：通过后计入还款金额`)
    eq(after.unconfirmedAmount, Math.round((u0 - part) * 100) / 100, `${t}：通过后冲减未确认金额`)
    eq(after.confirmingAmount, 0, `${t}：通过后释放确认流程中`)
    ok(!!after.lastRepayTime, `${t}：写入最后还款时间`)
    refuse(() => handle(flow.id, '通过'), `${t}：已审批不可重复处理`)
    // 驳回：释放在途，不改还款/未确认
    const r2 = repay({ feeId: f.id, amount: 1 })
    const f2 = flows(f.id).find((x) => x.id === 640000 + r2.id)
    handle(f2.id, '驳回', '金额有误')
    const rej = byId(f.id)
    eq(rej.confirmingAmount, 0, `${t}：驳回释放确认流程中`)
    eq(rej.repaidAmount, after.repaidAmount, `${t}：驳回不改还款金额`)
    eq(rej.unconfirmedAmount, after.unconfirmedAmount, `${t}：驳回不改未确认金额`)
    // 还清余额
    const rest = rej.unconfirmedAmount
    const r3 = repay({ feeId: f.id, amount: rest })
    handle(640000 + r3.id, '通过')
    eq(byId(f.id).unconfirmedAmount, 0, `${t}：还清后未确认为 0`)
    refuse(() => repay({ feeId: f.id, amount: 0.01 }), `${t}：无未确认金额不可再申请`)
  })
  // 草稿（未确认为 0）不可申请
  const draft = feeList().find(
    (x) => x.applyStatus === '未提交' && x.voidStatus === '正常' && projectAlive(x.biddingId)
  )
  if (draft) refuse(() => repay({ feeId: draft.id, amount: 1 }), '未确认为 0 的费用不可还款')
}

/** 转项目成本：招标文件费/履约保证金/招标代理费；与还款共用可用额度；审批通过计入已转金额 */
function probeTransfer() {
  const feeList = () =>
    (call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 500 } }) as any)
      .list as any[]
  const byId = (id: number) => feeList().find((f) => f.id === id)
  const transfer = (data: any) =>
    call('POST', '/admin/crm/bidding/fee/transfer/add', { data }) as any
  const repay = (data: any) =>
    call('POST', '/admin/crm/bidding/fee/repay/add', { data: repayData(data) }) as any
  const handle = (id: number, result: string, comment = '') =>
    call('POST', '/admin/sys/approval-flow/handle', {
      data: { id, result, comment, operatorId: 1 }
    })
  const refuse = (fn: () => unknown, label: string) => {
    asserted++
    try {
      fn()
      failures.push(`${label}｜应拒绝却成功`)
    } catch {
      passed++
    }
  }
  const alive = (id: number) => !(call('GET', `/admin/crm/bidding/detail/${id}`) as any)?.voided
  const avail = (x: any) => x.unconfirmedAmount - x.confirmingAmount
  const pick = (t: string) =>
    feeList().find(
      (x) =>
        x.feeType === t &&
        avail(x) > 0 &&
        x.payoutStatus === '出款成功' &&
        x.voidStatus === '正常' &&
        alive(x.biddingId) &&
        // 招标文件费须项目中标后才能转项目成本
        (t !== '招标文件费' || x.biddingResult === '已中标')
    )
  // 投标保证金不可转项目成本
  ;['投标保证金'].forEach((t) => {
    const f = pick(t)
    if (f) {
      refuse(
        () => transfer({ feeId: f.id, projectType: '自营型项目', amount: 1 }),
        `${t}不可转项目成本`
      )
    }
  })
  ;['招标文件费', '履约保证金', '招标代理费'].forEach((t, i) => {
    const f = pick(t)
    ok(!!f, `${t}：应有可结转样本`)
    if (!f) return
    const u0 = f.unconfirmedAmount
    refuse(() => transfer({ feeId: f.id, projectType: '', amount: 1 }), `${t}：未选项目类型拒绝`)
    refuse(
      () => transfer({ feeId: f.id, projectType: '未知类型', amount: 1 }),
      `${t}：非法项目类型拒绝`
    )
    refuse(
      () => transfer({ feeId: f.id, projectType: '自营型项目', amount: avail(f) + 1 }),
      `${t}：超过可结转金额拒绝`
    )
    const type = ['支撑型项目（公司承担）', '支撑型项目（客户承担）', '紧密型项目（公司承担）'][i]
    const part = Math.round(avail(f) * 0.5 * 100) / 100
    const r = transfer({ feeId: f.id, projectType: type, amount: part, remark: '探针结转' })
    eq(byId(f.id).confirmingAmount, part, `${t}：提交后计入确认流程中`)
    // 与还款共用额度：在途结转不能再被还款
    refuse(
      () => repay({ feeId: f.id, amount: avail(f) - part + 0.01 }),
      `${t}：结转在途占用还款额度`
    )
    const fl = (
      call('GET', '/admin/sys/approval-flow/list', {
        params: { entityType: 'biddingFee', entityId: f.id }
      }) as any[]
    ).find((x) => x.id === 650000 + r.id)
    eq(fl?.category, '费用结转', `${t}：审批记录类别=费用结转`)
    ok(!!fl?.handleable, `${t}：结转可在审批记录就地处理`)
    handle(fl.id, '通过', '同意')
    const a = byId(f.id)
    eq(a.transferredAmount, part, `${t}：通过后计入已转金额`)
    eq(a.unconfirmedAmount, Math.round((u0 - part) * 100) / 100, `${t}：通过后冲减未确认金额`)
    eq(a.confirmingAmount, 0, `${t}：通过后释放确认流程中`)
    eq(a.transferFeeType, `项目成本（${type}）`, `${t}：记录转费用类型`)
    ok(!!a.lastTransferTime, `${t}：写入最后结转时间`)
    // 驳回不改金额
    const r2 = transfer({ feeId: f.id, projectType: '紧密型项目（下游承担）', amount: 1 })
    refuse(() => handle(650000 + r2.id, '驳回'), `${t}：驳回须填意见`)
    handle(650000 + r2.id, '驳回', '类型选错')
    const b = byId(f.id)
    eq(b.transferredAmount, part, `${t}：驳回不改已转金额`)
    eq(b.confirmingAmount, 0, `${t}：驳回释放确认流程中`)
  })
}

/** 费用申请审批：审批记录里就地通过/驳回；通过后金额转为未确认，四种费用都能申请还款 */
function probeApplyReview() {
  const feeList = () =>
    (call('GET', '/admin/crm/bidding/fee/list', { params: { page: 1, pageSize: 500 } }) as any)
      .list as any[]
  const byId = (id: number) => feeList().find((f) => f.id === id)
  const bidding = (
    (call('GET', '/admin/crm/bidding/list', { params: { page: 1, pageSize: 999 } }) as any)
      .list as any[]
  ).find((b) => !b.voided && b.industryLine && b.bidderUnit)
  ok(!!bidding, '审批样本：应有可提交费用的项目')
  if (!bidding) return
  const handle = (id: number, result: string, comment = '') =>
    call('POST', '/admin/sys/approval-flow/handle', {
      data: { id, result, comment, operatorId: 1 }
    })
  const applyFlow = (id: number) =>
    (
      call('GET', '/admin/sys/approval-flow/list', {
        params: { entityType: 'biddingFee', entityId: id }
      }) as any[]
    ).find((x) => x.category === '投标费用申请')
  // 履约保证金须关联本项目已签订、客户一致的合同：换到有这类合同的项目提交
  const bt = bondTarget()
  ;['招标文件费', '投标保证金', '招标代理费', '履约保证金'].forEach((t) => {
    const bond = t === '履约保证金' && bt
    const f = call('POST', '/admin/crm/bidding/fee/add', {
      data: {
        biddingId: bond ? bt.bidding.id : bidding.id,
        contractId: bond ? bt.contract.id : null,
        feeType: t,
        payoutDate: dayOffset(1),
        expectedRefundDate: dayOffset(30),
        promisedInvoiceDate: dayOffset(20),
        applyDeptId: 22,
        accounts: [
          {
            accountName: '探针',
            bankName: '中国银行',
            branchName: '中国银行北京分行营业部',
            accountNo: '1',
            amount: 50,
            payeeType: '企业'
          }
        ],
        submit: true
      }
    }) as any
    const fl = applyFlow(f.id)
    ok(!!fl?.handleable, `${t}：已提交费用申请可在审批记录就地审批`)
    asserted++
    try {
      handle(fl.id, '驳回')
      failures.push(`${t}：驳回须填意见｜应拒绝却成功`)
    } catch {
      passed++
    }
    handle(fl.id, '通过', '同意')
    const a = byId(f.id)
    eq(a.applyStatus, '审批通过', `${t}：通过后申请状态=审批通过`)
    eq(a.payoutStatus, '财务出款中', `${t}：通过后出款状态=财务出款中`)
    eq(a.confirmingAmount, 0, `${t}：通过后确认流程中归 0`)
    eq(a.unconfirmedAmount, 50, `${t}：通过后金额转为未确认`)
    ok(!!a.approveTime, `${t}：写入审核通过时间`)
    eq(applyFlow(f.id)?.handleable, false, `${t}：审批通过后不可再处理`)
    // 审批通过但仍在财务出款中：不可还款；出款成功后才可申请
    asserted++
    try {
      call('POST', '/admin/crm/bidding/fee/repay/add', {
        data: repayData({ feeId: f.id, amount: 10 })
      })
      failures.push(`${t}：未出款成功不可还款｜应拒绝却成功`)
    } catch {
      passed++
    }
    feeMock.markFeePaidOutForProbe(f.id)
    const r = call('POST', '/admin/crm/bidding/fee/repay/add', {
      data: repayData({ feeId: f.id, amount: 10 })
    }) as any
    eq(r.status, '待审核', `${t}：审批通过后可申请还款`)
    // 收口：驳回这笔还款，不把在途金额留给后续探针
    handle(640000 + r.id, '驳回', '探针收口')
  })
  // 驳回：退回未提交、金额清零，可修改后重新提交
  const g = call('POST', '/admin/crm/bidding/fee/add', {
    data: {
      biddingId: bidding.id,
      feeType: '招标文件费',
      payoutDate: dayOffset(1),
      applyDeptId: 22,
      accounts: [
        {
          accountName: '探针',
          bankName: '中国银行',
          branchName: '中国银行北京分行营业部',
          accountNo: '1',
          amount: 30,
          payeeType: '企业'
        }
      ],
      submit: true
    }
  }) as any
  handle(applyFlow(g.id).id, '驳回', '金额有误')
  const rj = byId(g.id)
  eq(rj.applyStatus, '未提交', '驳回后退回未提交')
  eq(rj.confirmingAmount, 0, '驳回后确认流程中归 0')
  eq(rj.unconfirmedAmount, 0, '驳回后未确认为 0')
  call('PUT', '/admin/crm/bidding/fee/update', { data: { id: g.id, submit: true } })
  eq(byId(g.id).applyStatus, '已提交', '驳回后可重新提交')
}

async function main() {
  reg = await boot()
  api = await import('@/api/biddingFee')
  feeMock = await import('@/mock/biddingFee')
  probeSeed()
  probeFilter()
  probeAdd()
  probeApplyReview()
  probeRepay()
  probeTransfer()
  await probeColumns()
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  if (asserted < 500) out(`[空跑警告] 断言数 ${asserted} < 500，结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 500 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
