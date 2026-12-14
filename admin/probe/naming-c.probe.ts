// C 组命名/文案统一探针（用户 2026-12-09 裁决：以页面列表列/表单叫法为准，只改显示名不改数据键）
//
// 3.5.6.1-1 合同详情状态标签与列表同口径：扫描件已归档显示为「审批通过」；导出同口径
// 3.5.6.1-4 导入模板/筛选标签与列表列、表单同名
// 3.5.6.2-1/-2 无合同报备「合同预计签订时间」「垫资备注」在日志、详情、系统提示同名
// 3.5.6.3-1 档案归档筛选与日志字段同列表/表单叫法
// 3.5.7.2-1 待办反馈日志写「已反馈」；3.5.7.2-3 拜访日志字段、筛选、导入导出同页面叫法
// mock 全 @ts-nocheck，静态检查测不到，须实跑；被测模块一律 boot 之后动态导入

import { readFileSync } from 'node:fs'
import path from 'node:path'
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
const readSrc = (rel: string) => readFileSync(path.resolve(process.cwd(), 'src', rel), 'utf8')
const has = (src: string, s: string) => src.includes(s)

// ==================== 3.5.6.1-1 / 3.5.6.1-4 合同 ====================
async function checkContract() {
  const rules: any = await import('@/config/contractRules')
  eq(rules.getContractStatusDisplay('扫描件已归档'), '审批通过', '[3.5.6.1-1] 状态显示名')
  const exp: any = await import('@/views/contract/list/exportConfig')
  eq(
    exp.contractExportFormatters.status('扫描件已归档', {}),
    '审批通过',
    '[3.5.6.1-1] 导出状态同列表'
  )
  eq(
    exp.contractExportFormatters.status('扫描件已归档', { pendingAction: '终止审批中' }),
    '审批通过（终止审批中）',
    '[3.5.6.1-1] 导出状态附在途标识'
  )
  const detail = readSrc('views/contract/list/components/ContractDetail.vue')
  ok(has(detail, '{{ displayStatus }}'), '[3.5.6.1-1] 详情状态标签取显示名')
  const basic = readSrc('views/contract/list/components/ContractBasicView.vue')
  ok(has(basic, '#detail:status'), '[3.5.6.1-1] 详情合同状态字段取显示名')
  ok(
    has(readSrc('views/contract/list/exportConfig.ts'), "label: '我方主体编号'"),
    '[3.5.6.1-4] 导出固定列同列表'
  )

  const imp: any = await import('@/views/contract/draft/importConfig')
  const fields: any[] = await imp.loadContractImportFields()
  const labelOf = (prop: string) => fields.find((f) => f.prop === prop)?.label
  eq(labelOf('grossProfit'), '合同预估毛利(元)', '[3.5.6.1-4] 导入毛利列名')
  eq(labelOf('customerPhone'), '客户联系电话', '[3.5.6.1-4] 导入联系电话列名')
  eq(labelOf('effectiveDate'), '生效日期', '[3.5.6.1-4] 导入开始日期列名')
  eq(labelOf('expiryDate'), '到期日期', '[3.5.6.1-4] 导入结束日期列名')
  eq(labelOf('customerName'), '所属客户', '[3.5.6.1-4] 导入所属客户列名')
  ok(has(readSrc('views/contract/list/index.vue'), 'label="所属客户"'), '[3.5.6.1-4] 筛选所属客户')
  ok(
    has(readSrc('views/contract/list/components/ContractFilterFields.vue'), 'label="我方合同主体"'),
    '[3.5.6.1-4] 筛选我方合同主体'
  )
}
// ==================== 3.5.6.2-1 / -2 无合同报备 ====================
async function checkBlankDraft(audit: any) {
  const labels = audit.getEntityFieldLabels('blankDraftApproval')
  eq(labels.expectedSignDate, '合同预计签订时间', '[3.5.6.2-1] 日志字段名')
  eq(labels.advanceRemark, '垫资备注', '[3.5.6.2-2] 日志字段名')
  const bd: any = await import('@/mock/blankDraftApproval')
  let msg = ''
  try {
    bd.applyBlankDraftApprovalMock({ applyContent: '探针', applyItem: '无合同报备' })
  } catch (e: any) {
    msg = String(e?.message || e)
  }
  eq(msg, '合同预计签订时间不能为空', '[3.5.6.2-1] 系统提示同名')
  ok(
    has(
      readSrc('views/contract/blank-draft-approval/components/BlankDraftDetailDrawer.vue'),
      'label="合同预计签订时间"'
    ),
    '[3.5.6.2-1] 详情信息项同名'
  )
}

// ==================== 3.5.6.3-1 档案归档 ====================
function checkArchive() {
  const page = readSrc('views/contract/archive/index.vue')
  ok(has(page, 'label="所属客户"'), '[3.5.6.3-1] 筛选所属客户')
  ok(has(page, 'label="档案管理员"'), '[3.5.6.3-1] 筛选档案管理员')
  ok(has(page, 'label="审批状态"') && !has(page, 'label="归档状态"'), '[3.5.6.3-1] 筛选审批状态')
  const flow = readSrc('mock/contractFlow.ts')
  ok(
    has(flow, "label: '档案管理员'") && !has(flow, "label: '归档人'"),
    '[3.5.6.3-1] 日志档案管理员'
  )
  ok(has(flow, "label: '归档说明'") && !has(flow, "label: '申请说明'"), '[3.5.6.3-1] 日志归档说明')
}

// ==================== 3.5.7.2-1 / -3 拜访 ====================
async function checkVisit(audit: any) {
  const labels = audit.getEntityFieldLabels('visit')
  const want: Record<string, string> = {
    applicant: '申请人',
    applicantDept: '申请部门',
    customerName: '所属客户',
    keyContact: '客户关键人',
    contactDept: '所在部门',
    jobLevel: '职务层级'
  }
  for (const [k, v] of Object.entries(want)) eq(labels[k], v, `[3.5.7.2-3] 日志字段 ${k}`)

  // 实跑：新增一条拜访 + 待办（负责人=当前超管），提交反馈后看日志措辞
  const visit: any = await import('@/mock/visit')
  const today = new Date().toISOString().slice(0, 10)
  const v = visit.addVisitMock({
    visitDate: today,
    visitMethod: '上门拜访',
    customerName: '探针C组拜访客户',
    keyContact: '探针关键人',
    communication: '探针沟通内容',
    todoList: [{ content: '探针C组待办', assigneeId: 1, dueDate: `${today} 18:00` }]
  })
  const todo = (visit.getVisitDetailMock(v.id).todoList || [])[0]
  ok(!!todo, '[3.5.7.2-1] 前提：待办已建')
  if (todo) visit.submitVisitTodoFeedbackMock(v.id, todo.id, '探针反馈', [])
  const logs: any[] = audit.getAuditLogsMock({ entityType: 'visit', entityId: v.id })
  const fb = logs.find((l) => String(l.summary || '').includes('探针C组待办」的反馈'))
  ok(!!fb && fb.summary.endsWith('待办状态调整为「已反馈」'), '[3.5.7.2-1] 反馈日志摘要写已反馈')
  const st = (fb?.changes || []).find((c: any) => c.field === 'todo.status')
  eq(st?.after, '已反馈', '[3.5.7.2-1] 反馈日志状态后值')

  ok(has(readSrc('views/visit/index.vue'), 'label="所属客户"'), '[3.5.7.2-3] 筛选所属客户')
  ok(has(readSrc('views/visit/index.vue'), 'label="超时状态"'), '[3.5.7.2-3] 筛选超时状态')
  const imp: any = await import('@/views/visit/importConfig')
  eq(
    imp.VISIT_IMPORT_FIELDS.find((f: any) => f.prop === 'customerName')?.label,
    '所属客户',
    '[3.5.7.2-3] 导入所属客户'
  )
  const expSrc = readSrc('views/visit/exportConfig.ts')
  ok(has(expSrc, "{ prop: 'customerName', label: '所属客户' }"), '[3.5.7.2-3] 导出关联列所属客户')
  ok(has(expSrc, "{ prop: 'dueDate', label: '截止时间' }"), '[3.5.7.2-3] 导出截止时间')
  const fp = readSrc('mock/dict/fieldPlacements.ts')
  ok(!has(fp, "'TODO清单'"), '[3.5.7.2-3] 待办清单列名统一为 TO DO清单')
}

async function main() {
  await boot()
  const audit: any = await import('@/mock/auditLog')
  const labelsMod: any = await import('@/mock/auditFieldLabels')
  audit.setAuditOperator('超级管理员', 1)
  const ctx = { ...audit, getEntityFieldLabels: labelsMod.getEntityFieldLabels }
  for (const [name, fn] of [
    ['3.5.6.1', checkContract],
    ['3.5.6.2', () => checkBlankDraft(ctx)],
    ['3.5.6.3', checkArchive],
    ['3.5.7.2', () => checkVisit(ctx)]
  ] as const) {
    try {
      await fn()
    } catch (e: any) {
      failures.push(`[${name}段崩溃] ${e?.message || e}`)
    }
  }
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  const empty = asserted < 35
  if (empty) out(`[空跑警告] 断言数 ${asserted} < 35，本次结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length || empty ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
