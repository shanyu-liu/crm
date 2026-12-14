// B 组（招投标）命名/文案统一探针（2026-12-09）
// 覆盖：3.5.5.1-2 质疑导出「回复状态」/ 3.5.5.4-9 资信日志字段名、实体名、服务端提示 /
//       3.5.5.5-8 材料详情编号排第 1 项 / 3.5.5.6-3 费用导出「延期记录」子表与「状态」列
// mock 与导出配置的文案写错 vue-tsc/eslint 查不出，必须实跑
import { boot } from './entry'

let passed = 0
let asserted = 0
const failures: string[] = []
const out = (s: string) => process.stdout.write(s + '\n')
function eq(actual: unknown, expected: unknown, label: string) {
  asserted++
  if (actual === expected) passed++
  else failures.push(`${label}｜期望=${String(expected)} 实际=${String(actual)}`)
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

type Registry = Awaited<ReturnType<typeof boot>>
let reg: Registry
function call(method: string, url: string, ctx: { params?: any; data?: any } = {}) {
  const handler = reg.matchMock(method, url)
  if (!handler) throw new Error(`端点未注册：${method} ${url}`)
  return handler({ ...ctx, url })
}

const LIC_OK = {
  licenseType: 'lic_safety_construction',
  licenseName: '探针命名证照',
  licenseNo: 'PROBE-NAMING-B',
  issuer: '探针发证机关',
  subjectId: 1,
  issueDate: '2024-01-01',
  validStart: '2024-01-01',
  validEnd: '2030-12-31',
  licenseFile: '探针证照.pdf'
}

/** 3.5.5.1-2 质疑导出表头为「回复状态」，待审核导出为「未回复」 */
async function probeChallengeExport() {
  const exp: any = await import('@/views/bidding/list/exportConfig')
  const sheet = exp.biddingDetailSheets.find((s: any) => s.name === '质疑')
  const labels: string[] = (sheet?.columns || []).map((c: any) => c.label)
  eq(labels.includes('回复状态'), true, '[1-2] 质疑导出含「回复状态」列')
  eq(labels.includes('审核状态'), false, '[1-2] 质疑导出不再有「审核状态」列')
  const col = sheet?.columns.find((c: any) => c.prop === 'status')
  eq(col?.formatter?.('待审核'), '未回复', '[1-2] 待审核导出为「未回复」')
  eq(col?.formatter?.('已回复'), '已回复', '[1-2] 已回复原样导出')
  eq(col?.formatter?.('已关闭'), '已关闭', '[1-2] 已关闭原样导出')
}
/** 3.5.5.4-9 资信日志字段名、实体名、服务端提示与表单/页签同名 */
async function probeCreditNaming() {
  const labels: any = await import('@/mock/auditFieldLabels')
  const entities: any = await import('@/config/auditEntities')
  for (const type of ['creditBasic', 'creditLicense']) {
    const map = labels.getEntityFieldLabels(type)
    eq(map.companyName, '公司名称', `[4-9] ${type} 日志字段 companyName 为「公司名称」`)
    eq(map.validStart, '有效期起始', `[4-9] ${type} 日志字段 validStart 为「有效期起始」`)
    eq(map.validEnd, '有效期截止', `[4-9] ${type} 日志字段 validEnd 为「有效期截止」`)
  }
  eq(entities.getAuditEntityLabel('creditLicense'), '资质与证照', '[4-9] 证照日志实体名同页签')
  const add = (patch: any) =>
    throws(() => call('POST', '/admin/crm/credit/license/add', { data: { ...LIC_OK, ...patch } }))
  eq(add({ validStart: '' }), '请选择有效期起始', '[4-9] 有效期起始空提示同表单名')
  eq(add({ validEnd: '' }), '请选择有效期截止', '[4-9] 有效期截止空提示同表单名')
  // 编辑证照有效期截止，日志变更项标签取「有效期截止」
  const lic = call('POST', '/admin/crm/credit/license/add', { data: LIC_OK }) as any
  call('PUT', '/admin/crm/credit/license/update', { data: { id: lic.id, validEnd: '2031-12-31' } })
  const logs = call('GET', '/admin/sys/audit-log/list', {
    params: { entityType: 'creditLicense', entityId: lic.id }
  }) as any[]
  const change = logs.flatMap((l: any) => l.changes || []).find((c: any) => c.field === 'validEnd')
  eq(change?.label, '有效期截止', '[4-9] 编辑日志变更项标签为「有效期截止」')
  call('DELETE', `/admin/crm/credit/license/delete/${lic.id}`)
}

/** 3.5.5.5-8 材料详情中材料编号排第 1 项，与列表列同序 */
function probeMaterialDetailOrder() {
  const handler = reg.matchMock('GET', '/admin/sys/dict/placement/fields-by-location')
  const res = handler({
    params: { menu: 'bidding', subPage: 'bidding_material', subModule: 'material_detail' },
    url: ''
  }) as any
  const codes = ((res?.list ?? []) as any[])
    .filter((f) => f.nodeType === 'field')
    .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
    .map((f) => f.dictCode)
  eq(codes[0], 'materialCode', '[5-8] 材料详情第 1 项为材料编号')
  eq(codes.length, 8, '[5-8] 材料详情仍为 8 项')
}

/** 3.5.5.6-3 费用导出子表名「延期记录」、状态列表头「状态」（明细定义在组合式内部，按源码核对） */
async function probeFeeExportNaming() {
  const src: string = (await import('@/views/bidding/fee/exportConfig.ts?raw')).default
  eq(src.includes("name: '延期记录'"), true, '[6-3] 费用导出子表名为「延期记录」')
  eq(src.includes("name: '展期记录'"), false, '[6-3] 费用导出不再有「展期记录」子表')
  eq(
    src.includes("{ prop: 'status', label: '状态' }"),
    true,
    '[6-3] 延期记录子表状态列表头为「状态」'
  )
}

async function main() {
  reg = await boot()
  const audit: any = await import('@/mock/auditLog')
  audit.setAuditOperator('超级管理员', 1)
  await probeChallengeExport()
  await probeCreditNaming()
  probeMaterialDetailOrder()
  await probeFeeExportNaming()
  out(`断言执行数：${asserted}`)
  out(`通过：${passed}`)
  out(`失败：${failures.length}`)
  if (asserted < 20) out(`[空跑警告] 断言数 ${asserted} < 20，结果不可采信`)
  failures.forEach((f, i) => out(`  ${i + 1}. ${f}`))
  process.exit(failures.length > 0 || asserted < 20 ? 1 : 0)
}

main().catch((e) => {
  out(`[探针崩溃] ${e?.stack || e?.message || String(e)}`)
  process.exit(2)
})
