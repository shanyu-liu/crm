// G6 组疑似缺陷修复探针（用户 2026-12-09 确认修复）
//
// 3.5.6.1-2 批量起拟「税金收取标准其他说明」按合同类别区分必填
// 3.5.6.2-3 无合同报备审批状态筛选含「已撤回」
// 3.5.6.3-5 扫描件附件最多 20 个：页面提示上限、超出拦截，服务端同口径
// 3.5.7.1-1 删除客户级联任一步失败整体回滚，不删一半；成功时客户删除日志必写
// 3.5.7.1-2 无权查看的上级客户只返回名称，编号置空
// 3.5.7.2-2 工作台只读打开拜访详情不显示可见范围切换
// 3.5.8.4-6 收入合同我方主体名称按主体实时取名
// mock 全 @ts-nocheck，静态检查测不到，须实跑；被测模块一律 boot 之后动态导入

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { boot, approveCustomerPending } from './entry'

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
function throws(fn: () => unknown, label: string, includes?: string): string {
  asserted++
  try {
    fn()
    failures.push(`${label}｜期望抛错但成功`)
    return ''
  } catch (e: any) {
    const msg = String(e?.message || e)
    if (includes && !msg.includes(includes)) {
      failures.push(`${label}｜错误文案不含「${includes}」：${msg}`)
    } else passed++
    return msg
  }
}

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
let audit: any
let org: any
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}
const POST = (url: string, data: unknown = {}) => call('POST', url, { data })
const readSrc = (rel: string) => readFileSync(path.resolve(process.cwd(), 'src', rel), 'utf8')

// ==================== 3.5.6.1-2 ====================
async function checkTaxStandardOther() {
  const { validateDeliveryInfo } = await import('@/views/contract/draft/importDelivery')
  const msg = '税金收取标准为其他时须填写其他说明'
  const base = { businessType: '岗位外包', taxStandard: '其他' }
  ok(
    validateDeliveryInfo('支撑型/自营型', { ...base }).includes(msg),
    '[3.5.6.1-2] 支撑型/自营型税金其他未填说明被拦'
  )
  ok(
    !validateDeliveryInfo('紧密型', { ...base }).includes(msg),
    '[3.5.6.1-2] 紧密型税金其他未填说明放行'
  )
  // 与表单编排同口径：支撑型位置必填、紧密型位置非必填
  const fp = readSrc('mock/dict/fieldPlacements.ts')
  ok(/dsupField\(\d+, 'taxStandardOther', \d+, 1,/.test(fp), '[3.5.6.1-2] 支撑型编排其他说明必填')
  ok(
    /dtightField\(\d+, 'taxStandardOther', \d+, 0,/.test(fp),
    '[3.5.6.1-2] 紧密型编排其他说明非必填'
  )
}
// ==================== 3.5.6.2-3 ====================
function checkBlankDraftWithdrawnFilter() {
  const page = call('GET', '/admin/crm/contract/blank-draft-approval/list', {
    params: { status: '已撤回', page: 1, pageSize: 9999 }
  })
  const list: any[] = page?.list || []
  ok(list.length > 0, '[3.5.6.2-3] 按「已撤回」筛出报备记录')
  ok(
    list.every((a) => a.status === '已撤回'),
    '[3.5.6.2-3] 筛出记录全部为已撤回'
  )
  const src = readSrc('views/contract/blank-draft-approval/index.vue')
  ok(
    /STATUS_OPTIONS[^=]*=\s*\[[^\]]*'已撤回'[^\]]*\]/.test(src),
    '[3.5.6.2-3] 页面审批状态筛选项含已撤回'
  )
}

// ==================== 3.5.6.3-5 ====================
function checkScanAttachmentLimit(contractId: number) {
  const apply = (count: number) =>
    POST('/admin/crm/contract/archive/apply', {
      contractId,
      archiveType: '扫描件',
      paperCount: 1,
      archivistId: 1,
      attachments: Array.from({ length: count }, (_, i) => `扫描件${i + 1}.pdf`)
    })
  throws(() => apply(21), '[3.5.6.3-5] 服务端拦截超过 20 个扫描件', '扫描件附件最多上传 20 个')
  const rec = apply(20)
  eq(rec?.attachments?.length, 20, '[3.5.6.3-5] 20 个扫描件可提交')
  const src = readSrc('views/contract/archive/components/ArchiveApplyDialog.vue')
  ok(/:limit="ARCHIVE_SCAN_MAX_COUNT"/.test(src), '[3.5.6.3-5] 上传控件数量上限取统一常量')
  ok(/:on-exceed="handleExceed"/.test(src), '[3.5.6.3-5] 超出上限有拦截提示')
  ok(/:max-count="ARCHIVE_SCAN_MAX_COUNT"/.test(src), '[3.5.6.3-5] 上传提示写明数量上限')
}
// ==================== 3.5.7.1-1 ====================
const APPROVER = { approverId: 1, approverName: '超级管理员' }
async function checkCustomerDeleteRollback() {
  const customerMod: any = await import('@/mock/customer')
  const created = POST('/admin/crm/customer/add', {
    name: '探针G6回滚客户',
    taxNumber: 'PROBE-G6-ROLLBACK',
    ownerId: 1
  })
  const cid = Number(created.id)
  approveCustomerPending(call, cid)
  const kp = POST('/admin/crm/customer/key-person/add', {
    customerId: cid,
    name: '探针G6关键人',
    phone: '13900009901',
    ...APPROVER
  })
  const unit = POST('/admin/crm/customer/business-unit/add', {
    customerId: cid,
    name: '探针G6单元',
    unitType: '分公司',
    ...APPROVER
  })
  approveCustomerPending(call, cid)
  const kpIds = () =>
    (call('GET', '/admin/crm/customer/key-person/list', { params: { customerId: cid } }) as any[])
      .concat()
      .map((p: any) => p.id)
  const unitIds = () => {
    const flat: number[] = []
    const walk = (nodes: any[]) =>
      (nodes || []).forEach((n) => {
        flat.push(n.id)
        walk(n.children)
      })
    walk(call('GET', '/admin/crm/customer/business-unit/tree', { params: { customerId: cid } }))
    return flat
  }
  const logsOf = (entityType: string, entityId: number) =>
    audit.getAuditLogsMock({ entityType, entityId }) as any[]
  ok(kpIds().includes(kp.id) && unitIds().includes(unit.id), '[3.5.7.1-1] 前提：关键人与单元已建')
  const kpLogBefore = logsOf('customerKeyPerson', kp.id).length
  const unitLogBefore = logsOf('customerBusinessUnit', unit.id).length

  // 注入一个只对本客户失败的级联步骤（排在关键人级联之后）：模拟删到一半失败
  let armed = true
  customerMod.registerCustomerDeleteCascade((id: number) => {
    if (armed && Number(id) === cid) throw new Error('探针注入的级联失败')
  })
  const del = () => call('DELETE', `/admin/crm/customer/delete/${cid}`)
  throws(del, '[3.5.7.1-1] 级联失败时删除报错', '已撤销本次删除')
  ok(!!call('GET', `/admin/crm/customer/detail/${cid}`), '[3.5.7.1-1] 失败后客户仍在')
  ok(kpIds().includes(kp.id), '[3.5.7.1-1] 失败后关键人恢复')
  ok(unitIds().includes(unit.id), '[3.5.7.1-1] 失败后经营单元恢复')
  eq(
    logsOf('customerKeyPerson', kp.id).length,
    kpLogBefore,
    '[3.5.7.1-1] 失败后不残留关键人级联日志'
  )
  eq(
    logsOf('customerBusinessUnit', unit.id).length,
    unitLogBefore,
    '[3.5.7.1-1] 失败后不残留单元级联日志'
  )
  ok(
    !logsOf('customer', cid).some((l) => l.action === 'delete'),
    '[3.5.7.1-1] 失败后无客户删除日志'
  )

  // 撤掉注入后正常删除：客户、关键人、单元一并删掉，客户删除日志必写
  armed = false
  del()
  throws(
    () => call('GET', `/admin/crm/customer/detail/${cid}`),
    '[3.5.7.1-1] 成功后客户已删',
    '客户不存在'
  )
  ok(
    logsOf('customer', cid).some(
      (l) => l.action === 'delete' && l.summary.includes('探针G6回滚客户')
    ),
    '[3.5.7.1-1] 成功后写入客户删除日志'
  )
  ok(
    logsOf('customerKeyPerson', kp.id).some((l) => l.summary.includes('级联删除关键人')),
    '[3.5.7.1-1] 成功后写入关键人级联删除日志'
  )
}
// ==================== 3.5.7.1-2 ====================
/** 现场挑两位互不为上下级、非超管的在职人员（认人只按档案编号） */
function pickTwoUnrelated(): [number, number] {
  const users: any[] = org.getUserListMock({ page: 1, pageSize: 9999 }).list || []
  const active = users.map((u) => Number(u.id)).filter((id) => id !== 1 && org.isUserActiveMock(id))
  for (const a of active) {
    const b = active.find(
      (x) => x !== a && !org.isUserSubordinateMock(x, a) && !org.isUserSubordinateMock(a, x)
    )
    if (b != null) return [a, b]
  }
  throw new Error('探针前提不成立：找不到两位互不为上下级的人员')
}
function checkHiddenParentCode() {
  const [A, B] = pickTwoUnrelated()
  const mk = (name: string, ownerId: number, parentId?: number) => {
    const c = POST('/admin/crm/customer/add', {
      name,
      taxNumber: `PROBE-G6-${name}`,
      ownerId,
      ...(parentId ? { parentId } : {})
    })
    approveCustomerPending(call, Number(c.id))
    return Number(c.id)
  }
  const parentId = mk('探针G6上级客户', A)
  const childId = mk('探针G6下级客户', B, parentId)
  const parentCode = call('GET', `/admin/crm/customer/detail/${parentId}`).code
  ok(!!parentCode, '[3.5.7.1-2] 前提：上级客户有编号')
  eq(
    call('GET', `/admin/crm/customer/detail/${childId}`).parentCode,
    parentCode,
    '[3.5.7.1-2] 超管看下级客户带上级编号'
  )
  audit.setAuditOperator(org.getUserNameByIdMock(B), B)
  try {
    const d = call('GET', `/admin/crm/customer/detail/${childId}`)
    eq(d.parentCode, '', '[3.5.7.1-2] 无权查看上级时详情不返回上级编号')
    eq(d.parentName, '探针G6上级客户', '[3.5.7.1-2] 无权查看上级时仍显示上级名称')
    const row = (
      call('GET', '/admin/crm/customer/list', {
        params: { page: 1, pageSize: 100, name: '探针G6下级客户' }
      }).list || []
    ).find((c: any) => Number(c.id) === childId)
    eq(row?.parentCode, '', '[3.5.7.1-2] 列表（导出同源）不返回上级编号')
    eq(
      call('GET', `/admin/crm/customer/relations/${childId}`).customer?.parentCode,
      '',
      '[3.5.7.1-2] 详情聚合不返回上级编号'
    )
  } finally {
    audit.setAuditOperator('超级管理员', 1)
  }
}

// ==================== 3.5.7.2-2 ====================
async function checkVisitVisibilityToggle() {
  const { shouldShowVisibilityToggle } = await import('@/views/visit/visitTodoPermissions')
  eq(
    shouldShowVisibilityToggle({ canChangeVisibility: true }, 'workbench'),
    false,
    '[3.5.7.2-2] 工作台只读不显示可见范围切换'
  )
  eq(
    shouldShowVisibilityToggle({ canChangeVisibility: true }, 'visit-management'),
    true,
    '[3.5.7.2-2] 拜访管理页申请人可切换'
  )
  const src = readSrc('views/visit/components/VisitDetailDrawer.vue')
  // 按钮权限接入后显示条件追加 canVisit('edit')，统一判定仍须在前
  ok(
    /v-if="shouldShowVisibilityToggle\(current, context\)( && canVisit\('edit'\))?"/.test(src),
    '[3.5.7.2-2] 详情抽屉按钮走统一判定'
  )
}

// ==================== 3.5.8.4-6 ====================
function checkSubjectLiveName(contractId: number, subjectId: number) {
  const page = { params: { page: 1, pageSize: 9999 } }
  const subjects: any[] = call('GET', '/admin/crm/contract-subject/list', page).list || []
  const subject = subjects.find((s) => Number(s.id) === subjectId)
  ok(!!subject, '[3.5.8.4-6] 前提：合同所选主体存在')
  const oldName = subject.subjectName
  const newName = `${oldName}-探针改名`
  call('PUT', '/admin/crm/contract-subject/update', { data: { ...subject, subjectName: newName } })
  try {
    const d = call('GET', `/admin/crm/contract/detail/${contractId}`)
    eq(d.signSubjectName, newName, '[3.5.8.4-6] 主体改名后合同详情显示新名称')
    eq(d.signSubjectCode, subject.code, '[3.5.8.4-6] 名称与编号同属一个主体')
    const row = (
      call('GET', '/admin/crm/contract/list', { params: { page: 1, pageSize: 9999 } }).list || []
    ).find((c: any) => c.id === contractId)
    eq(row?.signSubjectName, newName, '[3.5.8.4-6] 主体改名后合同列表显示新名称')
  } finally {
    call('PUT', '/admin/crm/contract-subject/update', {
      data: { ...subject, subjectName: oldName }
    })
  }
}

async function main() {
  reg = await boot()
  audit = await import('@/mock/auditLog')
  org = await import('@/mock/organization')
  audit.setAuditOperator('超级管理员', 1)
  // 已生效合同：供扫描件归档与主体实时取名两段使用
  const contracts: any[] =
    call('GET', '/admin/crm/contract/list', { params: { page: 1, pageSize: 9999 } }).list || []
  const effective = contracts.find(
    (c: any) =>
      c.status === '审批通过' &&
      c.archiveScan !== '是' &&
      !c.pendingAction &&
      c.signSubjectId != null
  )
  if (!effective) throw new Error('探针前提不成立：种子里没有可做扫描件归档的已生效合同')
  for (const [name, fn] of [
    ['3.5.6.1-2', checkTaxStandardOther],
    ['3.5.6.2-3', checkBlankDraftWithdrawnFilter],
    ['3.5.6.3-5', () => checkScanAttachmentLimit(effective.id)],
    ['3.5.7.1-1', checkCustomerDeleteRollback],
    ['3.5.7.1-2', checkHiddenParentCode],
    ['3.5.7.2-2', checkVisitVisibilityToggle],
    ['3.5.8.4-6', () => checkSubjectLiveName(effective.id, Number(effective.signSubjectId))]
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
