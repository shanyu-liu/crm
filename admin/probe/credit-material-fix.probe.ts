// 企业资信库 / 标书材料库缺陷修复探针（3.5.5.4-1~6、3.5.5.5-2、3.5.5.5-4）
//
// 被测对象（mock @ts-nocheck 故静态检查零感知）：
//   1) 投标主体服务端必填与长度（新增、编辑按合并后记录）
//   2) 证照服务端发证日期必填、有效期截止不早于起始
//   3) 财务信息：字段定义说明为元；详情财务列 13 项全编排、表头带(元)
//   4) 借阅记录可按「已撤回」筛选
//   5) 删除证照作废其待审批借阅，审批中心不能再处理
//   6) 上传审核含已撤回、可按已撤回筛选；已驳回/已撤回可删除进回收站；已驳回可编辑
//   7) 分类删除保护只计未删除的材料（回收站材料不拦）

import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
}
const ok = (cond: boolean, label: string) => eq(!!cond, true, label)
const out = (s: string) => process.stdout.write(s + '\n')

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
/** 执行 fn，返回抛错信息；未抛错返回空串 */
function throws(fn: () => unknown): string {
  try {
    fn()
    return ''
  } catch (e: any) {
    return String(e?.message || e)
  }
}

const BASIC_OK = {
  companyName: '探针投标主体有限公司',
  creditCode: '91110000PROBE0001X',
  legalPerson: '探针法人',
  registerAddress: '探针注册地址',
  businessScope: '探针经营范围',
  licenseFile: '探针营业执照.pdf'
}
const LIC_OK = {
  licenseType: 'lic_safety_construction',
  licenseName: '探针修复证照',
  licenseNo: 'PROBE-FIX-001',
  issuer: '探针发证机关',
  subjectId: 1,
  issueDate: '2024-01-01',
  validStart: '2024-01-01',
  validEnd: '2030-12-31',
  licenseFile: '探针证照.pdf'
}
/** 3.5.5.4-1 投标主体服务端必填与长度 */
function probeBasicRequired() {
  const add = (patch: any) =>
    throws(() => call('POST', '/admin/crm/credit/basic/add', { data: { ...BASIC_OK, ...patch } }))
  eq(add({ companyName: '  ' }), '请填写公司名称', '[4-1] 新增公司名称空被拒')
  eq(add({ companyName: '甲' }), '至少2个字符', '[4-1] 公司名称不足 2 字被拒')
  eq(add({ companyName: '甲'.repeat(101) }), '至多100个字符', '[4-1] 公司名称超 100 字被拒')
  eq(add({ creditCode: '' }), '请输入统一社会信用代码', '[4-1] 信用代码空被拒')
  eq(add({ creditCode: '9111' }), '统一社会信用代码须为 18 位', '[4-1] 信用代码非 18 位被拒')
  eq(add({ legalPerson: '' }), '请输入法定代表人', '[4-1] 法定代表人空被拒')
  eq(
    add({ legalPerson: '甲'.repeat(51) }),
    '法定代表人不能超过 50 个字',
    '[4-1] 法定代表人超长被拒'
  )
  eq(add({ registerAddress: '' }), '请输入注册地址', '[4-1] 注册地址空被拒')
  eq(
    add({ registerAddress: '甲'.repeat(201) }),
    '注册地址不能超过 200 个字',
    '[4-1] 注册地址超长被拒'
  )
  eq(add({ businessScope: '' }), '请输入经营范围', '[4-1] 经营范围空被拒')
  eq(
    add({ businessScope: '甲'.repeat(2001) }),
    '经营范围不能超过 2000 个字',
    '[4-1] 经营范围超长被拒'
  )
  eq(add({ licenseFile: '' }), '请上传营业执照', '[4-1] 营业执照空被拒')
  const created = call('POST', '/admin/crm/credit/basic/add', { data: BASIC_OK }) as any
  ok(!!created?.id, '[4-1] 必填齐全可新增')
  const upd = (patch: any) =>
    throws(() =>
      call('PUT', '/admin/crm/credit/basic/update', { data: { id: created.id, ...patch } })
    )
  eq(upd({ legalPerson: '' }), '请输入法定代表人', '[4-1] 编辑清空法定代表人被拒')
  eq(upd({ remark: '只改备注' }), '', '[4-1] 编辑未提交必填字段时沿用原值放行')
  call('DELETE', `/admin/crm/credit/basic/delete/${created.id}`)
}

/** 3.5.5.4-2 / -3 证照发证日期必填、有效期截止不早于起始 */
function probeLicenseDates() {
  const add = (patch: any) =>
    throws(() => call('POST', '/admin/crm/credit/license/add', { data: { ...LIC_OK, ...patch } }))
  eq(add({ issueDate: '' }), '请选择发证日期', '[4-2] 新增发证日期空被拒')
  eq(
    add({ validStart: '2025-06-01', validEnd: '2025-05-31' }),
    '有效期截止不能早于有效期起始',
    '[4-3] 新增截止早于起始被拒'
  )
  eq(add({ validStart: '2025-06-01', validEnd: '2025-06-01' }), '', '[4-3] 截止等于起始放行')
  const lic = (call('GET', '/admin/crm/credit/license/list', { params: { pageSize: 999 } }) as any)
    .list[0]
  eq(
    throws(() =>
      call('PUT', '/admin/crm/credit/license/update', { data: { id: lic.id, issueDate: '' } })
    ),
    '请选择发证日期',
    '[4-2] 编辑清空发证日期被拒'
  )
  eq(
    throws(() =>
      call('PUT', '/admin/crm/credit/license/update', {
        data: { id: lic.id, validEnd: '1999-01-01' }
      })
    ),
    '有效期截止不能早于有效期起始',
    '[4-3] 编辑只改截止为早于原起始被拒（按合并后记录）'
  )
}
const FINANCE_CODES = [
  'year',
  'totalAssets',
  'currentAssets',
  'nonCurrentAssets',
  'totalLiabilities',
  'currentLiabilities',
  'nonCurrentLiabilities',
  'revenue',
  'totalProfit',
  'netProfit',
  'operatingCashFlow',
  'auditReportFile',
  'taxCertFile'
]

/** 3.5.5.4-4 财务单位统一为元，详情财务列展示 13 个录入项 */
async function probeFinanceUnit() {
  const { mockDictDefinitions } = await import('@/mock/dictionary')
  const { mockFieldPlacements } = await import('@/mock/dict/fieldPlacements')
  const credit = (mockDictDefinitions as any[]).filter((d) => d.subPage === 'bidding_credit')
  eq(
    credit.filter((d) => String(d.remark || '').includes('万元')).length,
    0,
    '[4-4] 企业资信字段定义说明不再写万元'
  )
  const formAmount = credit.filter(
    (d) => d.subModule === 'credit_basic_finance_form' && d.fieldType === 'number'
  )
  ok(
    formAmount.length === 10 && formAmount.every((d) => String(d.remark).includes('（元')),
    '[4-4] 财务录入 10 个金额字段说明均为元'
  )
  const cols = (mockFieldPlacements as any[])
    .filter((p) => p.subModule === 'credit_basic_finance_column' && p.nodeType === 'column')
    .sort((a, b) => a.orderNum - b.orderNum)
  eq(
    cols.map((c) => c.dictCode).join(','),
    FINANCE_CODES.join(','),
    '[4-4] 详情财务列为 13 个录入项且顺序同录入'
  )
  const amountCols = cols.filter(
    (c) => !['year', 'auditReportFile', 'taxCertFile'].includes(c.dictCode)
  )
  ok(
    amountCols.length === 10 && amountCols.every((c) => c.columnLabel.endsWith('(元)')),
    '[4-4] 详情财务金额列表头均带(元)'
  )
  const colDefs = credit.filter((d) => d.subModule === 'credit_basic_finance_column')
  ok(
    FINANCE_CODES.every((code) => colDefs.some((d) => d.dictCode === code)),
    '[4-4] 财务信息列 13 项均有本位置定义'
  )
  const basic = (
    call('GET', '/admin/crm/credit/basic/list', { params: { pageSize: 999 } }) as any
  ).list.find((b: any) => b.id === 1)
  const f = basic?.finances?.[0]
  ok(!!f?.auditReportFile && !!f?.taxCertFile, '[4-4] 种子财务记录带审计报告与完税证明附件')
  ok(f?.totalAssets >= 1e8, '[4-4] 种子金额按元录入（亿级数值）')
}

/** 3.5.5.4-5 借阅记录可按已撤回筛选 */
function probeBorrowWithdrawnFilter() {
  const res = call('GET', '/admin/crm/bidding/material/borrow/list', {
    params: { status: '已撤回', page: 1, pageSize: 500 }
  }) as any
  ok(res.list.length > 0, '[4-5] 按已撤回筛选有结果')
  ok(
    res.list.every((b: any) => b.status === '已撤回'),
    '[4-5] 按已撤回筛选只返回已撤回记录'
  )
}
const borrowsOf = (licenseId: number) =>
  (
    call('GET', '/admin/crm/bidding/material/borrow/list', {
      params: { page: 1, pageSize: 1000 }
    }) as any
  ).list.filter((b: any) => b.materialId === licenseId)
const centerTask = (view: string, sourceId: number) =>
  (
    call('GET', '/admin/crm/approval-center/list', {
      params: { view, sourceType: 'materialBorrow', current: '1', size: '1000' }
    }) as any
  ).records.find((t: any) => Number(t.sourceId) === sourceId)

/** 3.5.5.4-6 删除证照作废其待审批借阅，审批中心不能再处理 */
function probeLicenseDeleteVoidsBorrow() {
  const lic = call('POST', '/admin/crm/credit/license/add', {
    data: { ...LIC_OK, licenseName: '探针作废借阅证照' }
  }) as any
  const apply = (purpose: string) =>
    call('POST', '/admin/crm/bidding/material/borrow/apply', {
      data: {
        targetType: 'license',
        targetId: lic.id,
        purpose,
        startDate: '2026-12-01',
        endDate: '2026-12-31'
      }
    }) as any
  const pending = apply('探针待审批借阅')
  const approved = apply('探针已借出借阅')
  call('POST', `/admin/crm/bidding/material/borrow/approve/${approved.id}`, {
    data: { pass: true }
  })
  ok(!!centerTask('pending', pending.id), '[4-6] 删除前待审批借阅在审批中心待我审批')
  call('DELETE', `/admin/crm/credit/license/delete/${lic.id}`)
  const after = borrowsOf(lic.id)
  const p = after.find((b: any) => b.id === pending.id)
  const a = after.find((b: any) => b.id === approved.id)
  eq(p?.status, '已驳回', '[4-6] 删除证照后待审批借阅作废为已驳回')
  eq(p?.approveRemark, '借阅证照已删除，申请自动作废', '[4-6] 作废原因写入驳回理由')
  eq(p?.approver, '系统', '[4-6] 作废审批人记系统')
  eq(a?.status, '已借出', '[4-6] 已借出的借阅记录保留不动')
  eq(p?.licenseNo, '', '[4-6] 证照删除后对象编号为空')
  eq(centerTask('pending', pending.id), undefined, '[4-6] 作废后不在审批中心待我审批')
  eq(centerTask('handled', pending.id), undefined, '[4-6] 作废单不记入当前人我已审批')
  eq(
    throws(() =>
      call('POST', '/admin/crm/approval-center/handle', {
        data: { sourceType: 'materialBorrow', sourceId: pending.id, action: 'approve', comment: '' }
      })
    ),
    '该审批已被处理',
    '[4-6] 审批中心再审批作废单被拒'
  )
  eq(
    throws(() =>
      call('POST', `/admin/crm/bidding/material/borrow/approve/${pending.id}`, {
        data: { pass: true }
      })
    ),
    '该审批已被处理',
    '[4-6] 借阅审批接口再审批作废单被拒'
  )
  const logs = call('GET', '/admin/sys/audit-log/list', {
    params: { entityType: 'creditLicense', entityId: lic.id }
  }) as any[]
  ok(
    logs.some(
      (l: any) =>
        l.summary === '证照已删除，借阅申请自动作废：「探针作废借阅证照」，申请人：超级管理员' &&
        l.operator === '系统'
    ),
    '[4-6] 作废记入证照操作日志，操作人为系统'
  )
}
const M = '/admin/crm/bidding/material'
const auditList = (params: any = {}) =>
  (call('GET', `${M}/audit/list`, { params: { page: 1, pageSize: 1000, ...params } }) as any).list
const recycleIds = () =>
  (call('GET', `${M}/recycle/list`, { params: { page: 1, pageSize: 1000 } }) as any).list.map(
    (m: any) => m.id
  )
const upload = (name: string, categoryId: number) =>
  call('POST', `${M}/upload`, {
    data: {
      materialName: name,
      categoryId,
      attachments: [{ fileName: `${name}.pdf`, fileFormat: 'PDF', fileSize: 10 }]
    }
  }) as any

/** 3.5.5.5-2 / -4 已撤回进上传审核、可筛选；已驳回可编辑；已驳回/已撤回可删除；分类保护只计未删除 */
function probeMaterialAudit() {
  const cat = call('POST', `${M}/category/add`, {
    data: { name: '探针修复分类', parentId: null }
  }) as any
  const withdrawn = upload('探针撤回材料', cat.id)
  call('POST', '/admin/crm/approval-center/handle', {
    data: { sourceType: 'materialAudit', sourceId: withdrawn.id, action: 'withdraw' }
  })
  ok(
    auditList().some((m: any) => m.id === withdrawn.id && m.auditStatus === '已撤回'),
    '[5-2] 已撤回材料出现在上传审核列表'
  )
  const onlyWithdrawn = auditList({ auditStatus: '已撤回' })
  ok(
    onlyWithdrawn.length > 0 && onlyWithdrawn.every((m: any) => m.auditStatus === '已撤回'),
    '[5-2] 上传审核可按已撤回筛选'
  )
  ok(
    !(call('GET', `${M}/list`, { params: { page: 1, pageSize: 1000 } }) as any).list.some(
      (m: any) => m.id === withdrawn.id
    ),
    '[5-2] 已撤回材料不进知识库'
  )
  const rejected = upload('探针驳回材料', cat.id)
  call('POST', `${M}/audit/${rejected.id}`, { data: { pass: false, auditRemark: '探针驳回' } })
  const edited = call('PUT', `${M}/update/${rejected.id}`, {
    data: { materialName: '探针驳回材料-改', categoryId: cat.id, description: '' }
  }) as any
  eq(edited.materialName, '探针驳回材料-改', '[5-4] 已驳回材料可编辑')
  eq(edited.auditStatus, '已驳回', '[5-4] 编辑不改变审核状态')
  eq(
    throws(() => call('DELETE', `${M}/category/delete/${cat.id}`)),
    '该分类下存在材料，无法删除',
    '[5-4] 分类下有未删除的已驳回/已撤回材料时拦截'
  )
  eq(
    throws(() => call('DELETE', `${M}/delete/${rejected.id}`)),
    '',
    '[5-4] 已驳回材料可删除'
  )
  eq(
    throws(() => call('DELETE', `${M}/delete/${withdrawn.id}`)),
    '',
    '[5-2] 已撤回材料可删除'
  )
  const bin = recycleIds()
  ok(bin.includes(rejected.id) && bin.includes(withdrawn.id), '[5-2/5-4] 删除后进回收站')
  ok(
    !auditList().some((m: any) => m.id === rejected.id || m.id === withdrawn.id),
    '[5-2/5-4] 删除后移出上传审核列表'
  )
  eq(
    throws(() => call('DELETE', `${M}/category/delete/${cat.id}`)),
    '',
    '[5-4] 材料都在回收站时分类可删除'
  )
}

const materialCenterTask = (sourceId: number) =>
  (
    call('GET', '/admin/crm/approval-center/list', {
      params: { view: 'pending', sourceType: 'materialAudit', current: '1', size: '1000' }
    }) as any
  ).records.find((t: any) => Number(t.sourceId) === sourceId)

/** 3.5.5.5-1 材料库页面可撤回；3.5.5.5-3 已驳回、已撤回可修改后重新提交，编号不变 */
function probeMaterialWithdrawResubmit() {
  const cat = call('POST', `${M}/category/add`, {
    data: { name: '探针重提分类', parentId: null }
  }) as any
  const m = upload('探针页面撤回材料', cat.id)
  eq(
    throws(() => call('POST', `${M}/resubmit/${m.id}`)),
    '仅已驳回、已撤回的材料可重新提交',
    '[5-3] 待审核材料不可重新提交'
  )
  eq(
    throws(() => call('POST', `${M}/withdraw/${m.id}`)),
    '',
    '[5-1] 上传人可在材料库撤回'
  )
  eq(auditList().find((x: any) => x.id === m.id)?.auditStatus, '已撤回', '[5-1] 撤回后状态为已撤回')
  eq(materialCenterTask(m.id), undefined, '[5-1] 撤回后不在审批中心待我审批')
  eq(
    throws(() => call('POST', `${M}/withdraw/${m.id}`)),
    '仅待审核材料可撤回',
    '[5-1] 已撤回的不能再撤回'
  )
  call('PUT', `${M}/update/${m.id}`, {
    data: { materialName: '探针页面撤回材料-改', categoryId: cat.id, description: '' }
  })
  const re = call('POST', `${M}/resubmit/${m.id}`) as any
  eq(re.id, m.id, '[5-3] 重新提交材料编号不变')
  eq(re.materialCode, m.materialCode, '[5-3] 重新提交业务编号不变')
  eq(re.materialName, '探针页面撤回材料-改', '[5-3] 重新提交带上修改后的内容')
  eq(re.auditStatus, '待审核', '[5-3] 已撤回重新提交后为待审核')
  ok(!!re.submitTime, '[5-3] 重新提交记录提交时间')
  // 审批中心统一按 normalizeTime 精确到分钟显示，按分钟比对
  eq(
    materialCenterTask(m.id)?.submitTime,
    String(re.submitTime).slice(0, 16),
    '[5-3] 审批中心按重新提交时间显示'
  )
  eq(
    throws(() => call('PUT', `${M}/update/${m.id}`, { data: { materialName: '审核中改名' } })),
    '材料审核中，审核完成前不可修改',
    '[5-3] 重新提交后审核完成前不可修改'
  )
  call('POST', `${M}/audit/${m.id}`, { data: { pass: false, auditRemark: '探针再驳回' } })
  const again = call('POST', `${M}/resubmit/${m.id}`) as any
  eq(again.auditStatus, '待审核', '[5-3] 已驳回重新提交后为待审核')
  eq(again.auditRemark, '', '[5-3] 重新提交清空上次驳回理由')
  eq(
    auditList().filter((x: any) => x.materialName === '探针页面撤回材料-改').length,
    1,
    '[5-3] 重新提交不生成新记录'
  )
}

async function main() {
  reg = await boot()
  const audit: any = await import('@/mock/auditLog')
  audit.setAuditOperator('超级管理员', 1)
  probeBasicRequired()
  probeLicenseDates()
  await probeFinanceUnit()
  probeBorrowWithdrawnFilter()
  probeLicenseDeleteVoidsBorrow()
  probeMaterialAudit()
  probeMaterialWithdrawResubmit()
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  if (asserted < 50) out(`[空跑警告] 断言数 ${asserted} < 50，结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 50 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
